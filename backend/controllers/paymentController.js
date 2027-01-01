import pool from "../db.js";
import {
    sendPaymentSubmittedEmail,
    sendPaymentVerifiedEmail,
    sendPaymentRejectedEmail,
    sendRefundInitiatedEmail,
    sendRefundDisputeEmail,
    sendAreaAdminDisputeEmail
} from "../services/notificationService.js";
import { createNotification, notifyLocationAreaAdmins, notifySuperAdmins } from "../services/inAppNotificationService.js";
import { extractClientIp, logSecurityEvent } from "../services/securityAuditService.js";
import { parsePositiveInt } from "../utils/responseHelper.js";

/**
 * Farmer submits advance payment for an accepted booking.
 * Access: Authenticated FARMER associated with the booking.
 */
export const submitPayment = async (req, res) => {
    const connection = await pool.connect();
    try {
        const { booking_id, transaction_id, payment_method } = req.body;

        if (!booking_id || !transaction_id || String(transaction_id).trim() === "" || !payment_method) {
            return res.status(400).json({
                success: false,
                message: "booking_id, transaction_id and payment_method are required"
            });
        }

        if (!["UPI", "BANK_TRANSFER"].includes(payment_method)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment method"
            });
        }

        await connection.query("BEGIN");

        const { rows: bookings } = await connection.query(
            `SELECT 
                b.id,
                b.farmer_id,
                b.advance_amount,
                b.status,
                b.payment_deadline,
                (b.payment_deadline > NOW()) AS payment_window_open,
                f.user_id AS farmer_user_id,
                o.user_id AS owner_user_id,
                ou.email AS owner_email,
                ou.phone AS owner_phone,
                ou.full_name AS owner_name,
                e.name AS equipment_name
            FROM bookings b
            JOIN farmers f ON b.farmer_id = f.id
            JOIN equipment e ON b.equipment_id = e.id
            JOIN owners o ON e.owner_id = o.id
            JOIN users ou ON o.user_id = ou.id
            WHERE b.id = $1
            FOR UPDATE OF b`,
            [booking_id]
        );

        if (bookings.length === 0) {
            await connection.query("ROLLBACK");
            return res.status(404).json({
                success: false,
                message: "Booking not found"
            });
        }

        const booking = bookings[0];

        // IDOR Prevention: Only the farmer associated with this booking can pay
        if (booking.farmer_user_id !== req.user.id) {
            await connection.query("ROLLBACK");
            return res.status(403).json({
                success: false,
                message: "You are not authorized to submit payment for this booking"
            });
        }

        if (booking.status !== "ACCEPTED") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Payment can only be submitted for an accepted booking"
            });
        }

        if (!booking.payment_window_open) {
            await connection.query(
                `UPDATE bookings
                 SET status = 'CANCELLED',
                     cancellation_reason = 'Payment deadline expired'
                 WHERE id = $1`,
                [booking_id]
            );
            await connection.query("COMMIT");

            return res.status(400).json({
                success: false,
                message: "Payment deadline has expired. Booking has been cancelled."
            });
        }

        const { rows: existingPayment } = await connection.query(
            `SELECT id
             FROM booking_payments
             WHERE booking_id = $1
             AND status IN ('PAYMENT_PENDING', 'PAYMENT_VERIFIED')
             FOR UPDATE`,
            [booking_id]
        );

        if (existingPayment.length > 0) {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Payment has already been submitted for this booking"
            });
        }

        const { rows: existingTxn } = await connection.query(
            `SELECT id FROM booking_payments WHERE transaction_id = $1`,
            [transaction_id.trim()]
        );

        if (existingTxn.length > 0) {
            await connection.query("ROLLBACK");
            await Promise.allSettled([
                logSecurityEvent({
                    userId: req.user.id,
                    actorRole: req.user.role,
                    eventType: "DUPLICATE_TRANSACTION_ID",
                    severity: "WARNING",
                    entityType: "BOOKING",
                    entityId: Number(booking_id),
                    ipAddress: extractClientIp(req),
                    details: `Attempted reuse of transaction reference for booking #${booking_id}`
                }),
                notifySuperAdmins({
                    title: "Payment Safeguard: Duplicate Transaction Reference Blocked",
                    titleTe: "చెల్లింపు రక్షణ: నకిలీ ట్రాన్సాక్షన్ ఐడి నిరోధించబడింది",
                    message: `A duplicate transaction ID attempt on Booking #${booking_id} was rejected automatically.`,
                    messageTe: `బుకింగ్ #${booking_id} పై నకిలీ ట్రాన్సాక్షన్ ఐడి ప్రయత్నం నిరోధించబడింది.`,
                    notificationType: "FRAUD_MONITOR_DUPLICATE_TXN",
                    category: "PAYMENT",
                    priority: "WARNING",
                    relatedEntityType: "BOOKING",
                    relatedEntityId: Number(booking_id),
                    actionUrl: "/super-admin/payments",
                    dedupKey: `sec-dup-txn-${req.user.id}-${booking_id}`
                })
            ]);
            return res.status(400).json({
                success: false,
                message: "This transaction ID has already been recorded"
            });
        }

        const result = await connection.query(
            `INSERT INTO booking_payments (
                booking_id,
                amount,
                transaction_id,
                payment_method,
                status,
                verification_deadline
            )
            VALUES ($1, $2, $3, $4, 'PAYMENT_PENDING', NOW() + INTERVAL '2 hours')
            RETURNING id`,
            [
                booking_id,
                booking.advance_amount,
                transaction_id.trim(),
                payment_method
            ]
        );
        const insertedPaymentId = result.rows[0].id;

        await connection.query("COMMIT");

        // Send Email notification to owner (Event 6)
        sendPaymentSubmittedEmail({
            ownerEmail: booking.owner_email,
            ownerName: booking.owner_name,
            bookingId: booking_id,
            amount: booking.advance_amount,
            transactionId: transaction_id.trim(),
            equipmentName: booking.equipment_name
        }).catch(err => console.error("Payment submitted email error:", err));

        const advText = Number(booking.advance_amount || 0).toLocaleString("en-IN");
        const paySubNotifs = [];
        if (booking.farmer_user_id) {
            paySubNotifs.push(createNotification({
                userId: booking.farmer_user_id,
                title: `Advance Payment Sent (#${insertedPaymentId})`,
                titleTe: `అడ్వాన్స్ చెల్లింపు వివరాలు పంపబడ్డాయి (#${insertedPaymentId})`,
                message: `Your advance payment of ₹${advText} for ${booking.equipment_name} was sent and is waiting for owner check.`,
                messageTe: `${booking.equipment_name} కోసం ₹${advText} అడ్వాన్స్ చెల్లింపు వివరాలు పంపబడ్డాయి. యజమాని నిర్ధారణ కోసం వేచి ఉంది.`,
                notificationType: "PAYMENT_SUBMITTED",
                category: "PAYMENT",
                priority: "INFO",
                relatedEntityType: "PAYMENT",
                relatedEntityId: insertedPaymentId,
                actionUrl: "/farmer/payments",
                dedupKey: `pay-sub-frm-${insertedPaymentId}`
            }));
        }
        if (booking.owner_user_id) {
            paySubNotifs.push(createNotification({
                userId: booking.owner_user_id,
                title: `Payment Needs Verification (#${insertedPaymentId})`,
                titleTe: `చెల్లింపు నిర్ధారణ అవసరం (#${insertedPaymentId})`,
                message: `Farmer sent ₹${advText} advance payment details for ${booking.equipment_name}. Please check and verify.`,
                messageTe: `రైతు ${booking.equipment_name} కోసం ₹${advText} అడ్వాన్స్ చెల్లింపు వివరాలు పంపారు. దయచేసి సరిచూసి ఆమోదించండి.`,
                notificationType: "PAYMENT_VERIFICATION_NEEDED",
                category: "PAYMENT",
                priority: "ACTION",
                relatedEntityType: "PAYMENT",
                relatedEntityId: insertedPaymentId,
                actionUrl: "/owner/payments",
                dedupKey: `pay-sub-own-${insertedPaymentId}`
            }));
        }
        if (paySubNotifs.length > 0) await Promise.allSettled(paySubNotifs);
        await logSecurityEvent({
            userId: req.user.id,
            actorRole: req.user.role,
            eventType: "PAYMENT_STATUS_CHANGED",
            severity: "INFO",
            entityType: "PAYMENT",
            entityId: insertedPaymentId,
            ipAddress: extractClientIp(req),
            details: `Advance payment #${insertedPaymentId} (${payment_method}) submitted for booking #${booking_id}`
        });

        return res.status(201).json({
            success: true,
            message: "Payment details submitted successfully. Waiting for owner verification.",
            data: {
                paymentId: insertedPaymentId,
                bookingId: Number(booking_id),
                amount: Number(booking.advance_amount),
                transactionId: transaction_id.trim(),
                paymentMethod: payment_method,
                status: "PAYMENT_PENDING"
            }
        });

    } catch (error) {
        try {
            await connection.query("ROLLBACK");
        } catch {
            // ignore
        }

        return res.status(500).json({
            success: false,
            message: "Failed to submit payment"
        });
    } finally {
        connection.release();
    }
};

/**
 * Owner verifies advance payment.
 * Protected with MySQL transactions and SELECT ... FOR UPDATE row locking.
 * Access: Authenticated equipment OWNER of this booking only.
 */
export const verifyPayment = async (req, res) => {
    const connection = await pool.connect();
    try {
        const { paymentId } = req.params;

        await connection.query("BEGIN");

        // Row-locking payment and booking records
        const { rows: payments } = await connection.query(
            `SELECT
                bp.id,
                bp.booking_id,
                bp.amount,
                bp.transaction_id,
                bp.status,
                b.status AS booking_status,
                b.equipment_id,
                o.user_id AS owner_user_id,
                f.user_id AS farmer_user_id,
                fu.email AS farmer_email,
                fu.phone AS farmer_phone,
                fu.full_name AS farmer_name,
                e.name AS equipment_name
             FROM booking_payments bp
             JOIN bookings b ON bp.booking_id = b.id
             JOIN equipment e ON b.equipment_id = e.id
             JOIN owners o ON e.owner_id = o.id
             JOIN farmers f ON b.farmer_id = f.id
             JOIN users fu ON f.user_id = fu.id
             WHERE bp.id = $1
             FOR UPDATE OF bp`,
            [paymentId]
        );

        if (payments.length === 0) {
            await connection.query("ROLLBACK");
            return res.status(404).json({
                success: false,
                message: "Payment not found"
            });
        }

        const payment = payments[0];

        // Authorization check: Only authorized owner of this booking can verify
        if (payment.owner_user_id !== req.user.id) {
            await connection.query("ROLLBACK");
            return res.status(403).json({
                success: false,
                message: "You are not authorized to verify payment for this booking"
            });
        }

        if (payment.status === "PAYMENT_VERIFIED") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Payment has already been verified"
            });
        }

        if (payment.status !== "PAYMENT_PENDING") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Only pending payments can be verified"
            });
        }

        if (payment.booking_status !== "ACCEPTED") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Booking is not in accepted status"
            });
        }

        // Lock booking row as well
        await connection.query(
            "SELECT id FROM bookings WHERE id = $1 FOR UPDATE",
            [payment.booking_id]
        );

        // Update payment status
        await connection.query(
            `UPDATE booking_payments
             SET status = 'PAYMENT_VERIFIED',
                 verified_at = CURRENT_TIMESTAMP
             WHERE id = $1`,
            [paymentId]
        );

        // Update booking status
        await connection.query(
            `UPDATE bookings
             SET status = 'CONFIRMED'
             WHERE id = $1`,
            [payment.booking_id]
        );

        // Update equipment status to BOOKED if it was AVAILABLE
        await connection.query(
            `UPDATE equipment
             SET status = 'BOOKED'
             WHERE id = $1 AND status = 'AVAILABLE'`,
            [payment.equipment_id]
        );

        await connection.query("COMMIT");

        // Send Email to Farmer (Event 7, non-blocking)
        sendPaymentVerifiedEmail({
            farmerEmail: payment.farmer_email,
            farmerName: payment.farmer_name,
            bookingId: payment.booking_id,
            amount: payment.amount,
            equipmentName: payment.equipment_name
        }).catch(err => console.error("Payment verified email error:", err));

        const payVerNotifs = [];
        if (payment.farmer_user_id) {
            payVerNotifs.push(createNotification({
                userId: payment.farmer_user_id,
                title: `Payment Verified — Ready for Handover (#${payment.booking_id})`,
                titleTe: `చెల్లింపు నిర్ధారించబడింది — యంత్రం తీసుకోవడానికి సిద్ధం (#${payment.booking_id})`,
                message: `Your advance payment for ${payment.equipment_name} is verified! Next step: confirm equipment collection check.`,
                messageTe: `${payment.equipment_name} కోసం మీ అడ్వాన్స్ చెల్లింపు నిర్ధారించబడింది! తదుపరి: యంత్రం తీసుకునే పరిశీలన పూర్తి చేయండి.`,
                notificationType: "PAYMENT_VERIFIED",
                category: "PAYMENT",
                priority: "SUCCESS",
                relatedEntityType: "BOOKING",
                relatedEntityId: payment.booking_id,
                actionUrl: `/farmer/inspections/${payment.booking_id}`,
                dedupKey: `pay-ver-frm-${paymentId}`
            }));
        }
        if (payment.owner_user_id) {
            payVerNotifs.push(createNotification({
                userId: payment.owner_user_id,
                title: `Payment Confirmed — Start Handover (#${payment.booking_id})`,
                titleTe: `చెల్లింపు ఖరారైంది — యంత్రం అప్పగింత ప్రారంభించండి (#${payment.booking_id})`,
                message: `Booking #${payment.booking_id} (${payment.equipment_name}) is confirmed. Complete the handover check before giving equipment.`,
                messageTe: `${payment.equipment_name} బుకింగ్ #${payment.booking_id} ఖరారైంది. యంత్రం ఇచ్చే ముందు పరిశీలన పూర్తి చేయండి.`,
                notificationType: "BOOKING_CONFIRMED_OWNER",
                category: "INSPECTION",
                priority: "ACTION",
                relatedEntityType: "BOOKING",
                relatedEntityId: payment.booking_id,
                actionUrl: `/owner/inspections/${payment.booking_id}`,
                dedupKey: `pay-ver-own-${paymentId}`
            }));
        }
        if (payVerNotifs.length > 0) await Promise.allSettled(payVerNotifs);
        await logSecurityEvent({
            userId: req.user.id,
            actorRole: req.user.role,
            eventType: "PAYMENT_STATUS_CHANGED",
            severity: "INFO",
            entityType: "PAYMENT",
            entityId: Number(paymentId),
            ipAddress: extractClientIp(req),
            details: `Payment #${paymentId} verified by owner for booking #${payment.booking_id}`
        });

        return res.status(200).json({
            success: true,
            message: "Payment verified successfully. Booking confirmed.",
            data: {
                paymentId: Number(paymentId),
                bookingId: payment.booking_id,
                amount: Number(payment.amount),
                transactionId: payment.transaction_id,
                paymentStatus: "PAYMENT_VERIFIED",
                bookingStatus: "CONFIRMED"
            }
        });

    } catch (error) {
        try {
            await connection.query("ROLLBACK");
        } catch {
            // ignore
        }
        console.error("Verify payment error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to verify payment"
        });
    } finally {
        connection.release();
    }
};

/**
 * Owner rejects advance payment.
 * Protected with PostgreSQL transactions and SELECT ... FOR UPDATE row locking.
 * Access: Authenticated equipment OWNER of this booking only.
 */
export const rejectPayment = async (req, res) => {
    const connection = await pool.connect();
    try {
        const { paymentId } = req.params;
        const { reason } = req.body;

        if (!reason || reason.trim() === "") {
            return res.status(400).json({
                success: false,
                message: "Rejection reason is required"
            });
        }

        await connection.query("BEGIN");

        const { rows: payments } = await connection.query(
            `SELECT
                bp.id,
                bp.booking_id,
                bp.amount,
                bp.status,
                b.status AS booking_status,
                b.equipment_id,
                o.user_id AS owner_user_id,
                f.user_id AS farmer_user_id,
                fu.email AS farmer_email,
                fu.phone AS farmer_phone,
                fu.full_name AS farmer_name
             FROM booking_payments bp
             JOIN bookings b ON bp.booking_id = b.id
             JOIN equipment e ON b.equipment_id = e.id
             JOIN owners o ON e.owner_id = o.id
             JOIN farmers f ON b.farmer_id = f.id
             JOIN users fu ON f.user_id = fu.id
             WHERE bp.id = $1
             FOR UPDATE OF bp`,
            [paymentId]
        );

        if (payments.length === 0) {
            await connection.query("ROLLBACK");
            return res.status(404).json({
                success: false,
                message: "Payment not found"
            });
        }

        const payment = payments[0];

        // Authorization check: Only authorized owner of this booking can reject
        if (payment.owner_user_id !== req.user.id) {
            await connection.query("ROLLBACK");
            return res.status(403).json({
                success: false,
                message: "You are not authorized to reject payment for this booking"
            });
        }

        if (payment.status !== "PAYMENT_PENDING") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Only pending payments can be rejected"
            });
        }

        if (payment.booking_status !== "ACCEPTED") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Booking is not in accepted status"
            });
        }

        await connection.query(
            "SELECT id FROM bookings WHERE id = $1 FOR UPDATE",
            [payment.booking_id]
        );

        // Update payment status and initiate refund requirements
        await connection.query(
            `UPDATE booking_payments
             SET status = 'PAYMENT_REJECTED',
                 rejection_reason = $1,
                 refund_status = 'REFUND_REQUIRED',
                 refund_required_at = NOW(),
                 refund_deadline = NOW() + INTERVAL '24 hours'
             WHERE id = $2`,
            [reason.trim(), paymentId]
        );

        // Update booking status
        await connection.query(
            `UPDATE bookings
             SET status = 'CANCELLED',
                 cancellation_reason = $1
             WHERE id = $2`,
            [`Payment rejected: ${reason.trim()}`, payment.booking_id]
        );

        // Release equipment if no other confirmed or in-progress booking
        const { rows: activeBookings } = await connection.query(
            `SELECT id FROM bookings
             WHERE equipment_id = $1
             AND status IN ('CONFIRMED', 'IN_PROGRESS')
             AND id != $2`,
            [payment.equipment_id, payment.booking_id]
        );

        if (activeBookings.length === 0) {
            await connection.query(
                `UPDATE equipment
                 SET status = 'AVAILABLE'
                 WHERE id = $1 AND status = 'BOOKED'`,
                [payment.equipment_id]
            );
        }

        await connection.query("COMMIT");

        // Send Email to Farmer (Event 8, non-blocking)
        sendPaymentRejectedEmail({
            farmerEmail: payment.farmer_email,
            farmerName: payment.farmer_name,
            bookingId: payment.booking_id,
            amount: payment.amount,
            reason: reason.trim()
        }).catch(err => console.error("Payment rejected email error:", err));

        if (payment.farmer_user_id) {
            createNotification({
                userId: payment.farmer_user_id,
                title: `Payment Not Accepted — Refund Due (#${payment.booking_id})`,
                titleTe: `చెల్లింపు తిరస్కరించబడింది — రీఫండ్ అందుతుంది (#${payment.booking_id})`,
                message: `Your payment was declined (${reason.trim()}). The owner is required to refund the amount within 24 hours.`,
                messageTe: `మీ చెల్లింపు తిరస్కరించబడింది (${reason.trim()}). యజమాని 24 గంటల్లో రీఫండ్ పంపాలి.`,
                notificationType: "PAYMENT_REJECTED",
                category: "REFUND",
                priority: "WARNING",
                relatedEntityType: "PAYMENT",
                relatedEntityId: Number(paymentId),
                actionUrl: "/farmer/refunds",
                dedupKey: `pay-rej-frm-${paymentId}`
            });
        }
        if (payment.owner_user_id) {
            createNotification({
                userId: payment.owner_user_id,
                title: `Payment Rejected — Refund Required (#${payment.booking_id})`,
                titleTe: `చెల్లింపు తిరస్కరించారు — రీఫండ్ అవసరం (#${payment.booking_id})`,
                message: `Please return the advance payment for Booking #${payment.booking_id} within 24 hours.`,
                messageTe: `బుకింగ్ #${payment.booking_id} కోసం అడ్వాన్స్ రీఫండ్ 24 గంటల్లో పంపండి.`,
                notificationType: "REFUND_REQUIRED_OWNER",
                category: "REFUND",
                priority: "ACTION",
                relatedEntityType: "PAYMENT",
                relatedEntityId: Number(paymentId),
                actionUrl: "/owner/refunds",
                dedupKey: `pay-rej-own-${paymentId}`
            });
        }

        return res.status(200).json({
            success: true,
            message: "Payment rejected successfully. Refund required within 24 hours.",
            data: {
                paymentId: Number(paymentId),
                bookingId: payment.booking_id,
                paymentStatus: "PAYMENT_REJECTED",
                refundStatus: "REFUND_REQUIRED",
                reason: reason.trim()
            }
        });

    } catch (error) {
        try {
            await connection.query("ROLLBACK");
        } catch {
            // ignore
        }
        console.error("Reject payment error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to reject payment"
        });
    } finally {
        connection.release();
    }
};

/**
 * Initiates/submits refund details for a rejected payment.
 * Protected with PostgreSQL transactions and SELECT ... FOR UPDATE row locking.
 * Access: Authorized OWNER, AREA_ADMIN (in area), SUPER_ADMIN.
 */
export const submitRefund = async (req, res) => {
    const connection = await pool.connect();
    try {
        const { paymentId } = req.params;
        const { refund_transaction_id } = req.body;

        if (!refund_transaction_id || refund_transaction_id.trim() === "") {
            return res.status(400).json({
                success: false,
                message: "Refund transaction ID is required"
            });
        }

        await connection.query("BEGIN");

        const { rows: payments } = await connection.query(
            `SELECT
                bp.id,
                bp.booking_id,
                bp.amount,
                bp.status,
                bp.refund_status,
                bp.refund_deadline,
                (bp.refund_deadline > NOW()) AS refund_window_open,
                o.user_id AS owner_user_id,
                f.user_id AS farmer_user_id,
                e.location_id,
                fu.email AS farmer_email,
                fu.phone AS farmer_phone,
                fu.full_name AS farmer_name
             FROM booking_payments bp
             JOIN bookings b ON bp.booking_id = b.id
             JOIN equipment e ON b.equipment_id = e.id
             JOIN owners o ON e.owner_id = o.id
             JOIN farmers f ON b.farmer_id = f.id
             JOIN users fu ON f.user_id = fu.id
             WHERE bp.id = $1
             FOR UPDATE OF bp`,
            [paymentId]
        );

        if (payments.length === 0) {
            await connection.query("ROLLBACK");
            return res.status(404).json({
                success: false,
                message: "Payment not found"
            });
        }

        const payment = payments[0];
        const user = req.user;

        // Role-based Access Control
        if (user.role === "OWNER") {
            if (payment.owner_user_id !== user.id) {
                await connection.query("ROLLBACK");
                return res.status(403).json({
                    success: false,
                    message: "You are not authorized to submit refund for this payment"
                });
            }
            if (!payment.refund_window_open) {
                await connection.query("ROLLBACK");
                return res.status(400).json({
                    success: false,
                    message: "Refund deadline has expired. Area Admin will handle the refund."
                });
            }
        } else if (user.role === "AREA_ADMIN") {
            if (!user.location_id || payment.location_id !== user.location_id) {
                await connection.query("ROLLBACK");
                return res.status(403).json({
                    success: false,
                    message: "Area Admin can only manage refunds within their assigned area"
                });
            }
        } else if (user.role !== "SUPER_ADMIN") {
            await connection.query("ROLLBACK");
            return res.status(403).json({
                success: false,
                message: "You are not authorized to perform this action"
            });
        }

        if (payment.status !== "PAYMENT_REJECTED" && payment.refund_status !== "REFUND_REQUIRED") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Refund can only be submitted for a rejected payment requiring refund"
            });
        }

        if (payment.refund_status === "REFUND_SUBMITTED") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Refund has already been submitted and is awaiting farmer confirmation"
            });
        }

        if (payment.refund_status === "REFUNDED") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Refund has already been completed"
            });
        }

        if (payment.refund_status !== "REFUND_REQUIRED") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Refund is not currently required"
            });
        }

        await connection.query(
            `UPDATE booking_payments
             SET refund_status = 'REFUND_SUBMITTED',
                 refund_transaction_id = $1,
                 refund_submitted_at = NOW(),
                 farmer_refund_response_deadline = NOW() + INTERVAL '24 hours'
             WHERE id = $2`,
            [
                refund_transaction_id.trim(),
                paymentId
            ]
        );

        const { rows: updatedRows } = await connection.query(
            `SELECT
                id,
                booking_id,
                amount,
                refund_status,
                refund_transaction_id,
                refund_submitted_at,
                farmer_refund_response_deadline
             FROM booking_payments
             WHERE id = $1`,
            [paymentId]
        );

        await connection.query("COMMIT");

        // Send Email to Farmer (Event 9, non-blocking)
        sendRefundInitiatedEmail({
            farmerEmail: payment.farmer_email,
            farmerName: payment.farmer_name,
            bookingId: payment.booking_id,
            amount: payment.amount,
            refundTransactionId: refund_transaction_id.trim()
        }).catch(err => console.error("Refund initiated email error:", err));

        if (payment.farmer_user_id) {
            createNotification({
                userId: payment.farmer_user_id,
                title: `Refund Sent — Confirm Receipt (#${payment.booking_id})`,
                titleTe: `రీఫండ్ పంపబడింది — నిర్ధారించండి (#${payment.booking_id})`,
                message: `₹${Number(payment.amount || 0).toLocaleString("en-IN")} refund submitted (Ref: ${refund_transaction_id.trim()}). Please confirm once received.`,
                messageTe: `₹${Number(payment.amount || 0).toLocaleString("en-IN")} రీఫండ్ పంపబడింది (Ref: ${refund_transaction_id.trim()}). అందిన తర్వాత నిర్ధారించండి.`,
                notificationType: "REFUND_SUBMITTED",
                category: "REFUND",
                priority: "ACTION",
                relatedEntityType: "PAYMENT",
                relatedEntityId: Number(paymentId),
                actionUrl: "/farmer/refunds",
                dedupKey: `ref-sub-frm-${paymentId}-${refund_transaction_id.trim()}`
            });
        }

        const updatedPayment = updatedRows[0];

        return res.status(200).json({
            success: true,
            message: "Refund submitted successfully. Farmer has 24 hours to confirm receipt.",
            data: {
                paymentId: Number(paymentId),
                bookingId: updatedPayment.booking_id,
                refundAmount: Number(updatedPayment.amount),
                refundTransactionId: updatedPayment.refund_transaction_id,
                refundSubmittedAt: updatedPayment.refund_submitted_at,
                farmerResponseDeadline: updatedPayment.farmer_refund_response_deadline,
                refundStatus: updatedPayment.refund_status
            }
        });

    } catch (error) {
        try {
            await connection.query("ROLLBACK");
        } catch {
            // ignore
        }
        console.error("Submit refund error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to submit refund"
        });
    } finally {
        connection.release();
    }
};

/**
 * Farmer confirms receipt of refund.
 * Protected with PostgreSQL transactions and row locking.
 * Access: Authenticated FARMER associated with the booking.
 */
export const confirmRefund = async (req, res) => {
    const connection = await pool.connect();
    try {
        const { paymentId } = req.params;

        await connection.query("BEGIN");

        const { rows: payments } = await connection.query(
            `SELECT
                bp.id,
                bp.booking_id,
                bp.amount,
                bp.refund_status,
                bp.refund_submitted_at,
                bp.farmer_refund_response_deadline,
                f.user_id AS farmer_user_id,
                o.user_id AS owner_user_id,
                fu.phone AS farmer_phone,
                fu.full_name AS farmer_name,
                ou.phone AS owner_phone,
                ou.full_name AS owner_name
             FROM booking_payments bp
             JOIN bookings b ON bp.booking_id = b.id
             JOIN farmers f ON b.farmer_id = f.id
             JOIN users fu ON f.user_id = fu.id
             JOIN equipment e ON b.equipment_id = e.id
             JOIN owners o ON e.owner_id = o.id
             JOIN users ou ON o.user_id = ou.id
             WHERE bp.id = $1
             FOR UPDATE OF bp`,
            [paymentId]
        );

        if (payments.length === 0) {
            await connection.query("ROLLBACK");
            return res.status(404).json({
                success: false,
                message: "Payment not found"
            });
        }

        const payment = payments[0];

        // Authorization check: Only associated farmer can confirm refund
        if (payment.farmer_user_id !== req.user.id) {
            await connection.query("ROLLBACK");
            return res.status(403).json({
                success: false,
                message: "You are not authorized to confirm refund for this booking"
            });
        }

        // Prevent confirming a refund before it has been initiated
        if (payment.refund_status === "NOT_REQUIRED" || payment.refund_status === "REFUND_REQUIRED") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Refund has not been initiated by the owner"
            });
        }

        // Prevent confirming the same refund multiple times
        if (payment.refund_status === "REFUNDED") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Refund has already been confirmed"
            });
        }

        if (payment.refund_status === "REFUND_DISPUTED") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Refund is currently under dispute and cannot be directly confirmed"
            });
        }

        if (payment.refund_status !== "REFUND_SUBMITTED") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Refund is not awaiting farmer confirmation"
            });
        }

        // Correct deadline comparison: If current time is past the response deadline,
        // the farmer can no longer confirm directly as it has escalated to Area Admin.
        if (
            payment.farmer_refund_response_deadline &&
            new Date() > new Date(payment.farmer_refund_response_deadline)
        ) {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Refund confirmation deadline has expired. This case has been escalated to Area Admin."
            });
        }

        await connection.query(
            `UPDATE booking_payments
             SET refund_status = 'REFUNDED',
                 refund_verified_at = NOW()
             WHERE id = $1`,
            [paymentId]
        );

        // Synchronize and close any associated dispute in refund_disputes
        const { rows: linkedDisputes } = await connection.query(
            `SELECT id, status, resolution_outcome 
             FROM refund_disputes 
             WHERE payment_id = $1 OR booking_id = $2`,
            [paymentId, payment.booking_id]
        );

        for (const ld of linkedDisputes) {
            if (ld.status !== "CLOSED") {
                await connection.query(
                    `UPDATE refund_disputes
                     SET status = 'CLOSED',
                         resolution_outcome = COALESCE(resolution_outcome, 'REFUND_CONFIRMED'),
                         resolved_at = COALESCE(resolved_at, NOW()),
                         admin_notes = CONCAT(COALESCE(admin_notes, ''), '\n[', NOW(), ' Farmer Refund Confirmed]: Farmer confirmed receipt of refund. Case formally closed.')
                     WHERE id = $1`,
                    [ld.id]
                );
            }
        }

        const { rows: updatedRows } = await connection.query(
            `SELECT
                id,
                booking_id,
                amount,
                refund_status,
                refund_submitted_at,
                refund_verified_at
             FROM booking_payments
             WHERE id = $1`,
            [paymentId]
        );

        await connection.query("COMMIT");

        if (payment.farmer_user_id) {
            createNotification({
                userId: payment.farmer_user_id,
                title: `Refund Completed (#${payment.booking_id})`,
                titleTe: `రీఫండ్ పూర్తయింది (#${payment.booking_id})`,
                message: `Your refund of ₹${Number(payment.amount || 0).toLocaleString("en-IN")} has been confirmed and completed.`,
                messageTe: `₹${Number(payment.amount || 0).toLocaleString("en-IN")} రీఫండ్ పూర్తయింది.`,
                notificationType: "REFUND_COMPLETED",
                category: "REFUND",
                priority: "SUCCESS",
                relatedEntityType: "PAYMENT",
                relatedEntityId: Number(paymentId),
                actionUrl: "/farmer/refunds",
                dedupKey: `ref-comp-frm-${paymentId}`
            });
        }
        if (payment.owner_user_id) {
            createNotification({
                userId: payment.owner_user_id,
                title: `Farmer Confirmed Refund (#${payment.booking_id})`,
                titleTe: `రైతు రీఫండ్ నిర్ధారించారు (#${payment.booking_id})`,
                message: `Farmer confirmed receiving the ₹${Number(payment.amount || 0).toLocaleString("en-IN")} refund for Booking #${payment.booking_id}.`,
                messageTe: `బుకింగ్ #${payment.booking_id} కోసం ₹${Number(payment.amount || 0).toLocaleString("en-IN")} రీఫండ్ అందినట్లు రైతు నిర్ధారించారు.`,
                notificationType: "REFUND_CONFIRMED_OWNER",
                category: "REFUND",
                priority: "SUCCESS",
                relatedEntityType: "PAYMENT",
                relatedEntityId: Number(paymentId),
                actionUrl: "/owner/refunds",
                dedupKey: `ref-comp-own-${paymentId}`
            });
        }

        const updatedPayment = updatedRows[0];

        return res.status(200).json({
            success: true,
            message: "Refund confirmed successfully",
            data: {
                paymentId: Number(paymentId),
                bookingId: updatedPayment.booking_id,
                refundAmount: Number(updatedPayment.amount),
                refundStatus: updatedPayment.refund_status,
                refundSubmittedAt: updatedPayment.refund_submitted_at,
                refundVerifiedAt: updatedPayment.refund_verified_at
            }
        });

    } catch (error) {
        try {
            await connection.query("ROLLBACK");
        } catch {
            // ignore
        }
        console.error("Confirm refund error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to confirm refund"
        });
    } finally {
        connection.release();
    }
};

/**
 * Farmer disputes a submitted refund (money not received).
 * Protected with PostgreSQL transactions and row locking.
 * Access: Authenticated FARMER associated with the booking.
 */
export const disputeRefund = async (req, res) => {
    const connection = await pool.connect();
    try {
        const { paymentId } = req.params;
        const { reason } = req.body;

        if (!reason || !reason.trim()) {
            return res.status(400).json({
                success: false,
                message: "Dispute reason is required"
            });
        }

        await connection.query("BEGIN");

        const { rows: payments } = await connection.query(
            `SELECT
                bp.id,
                bp.booking_id,
                bp.amount,
                bp.refund_status,
                bp.refund_submitted_at,
                f.user_id AS farmer_user_id,
                o.user_id AS owner_user_id,
                e.location_id,
                ou.email AS owner_email,
                ou.phone AS owner_phone,
                ou.full_name AS owner_name,
                fu.email AS farmer_email,
                fu.phone AS farmer_phone,
                fu.full_name AS farmer_name
             FROM booking_payments bp
             JOIN bookings b ON bp.booking_id = b.id
             JOIN farmers f ON b.farmer_id = f.id
             JOIN users fu ON f.user_id = fu.id
             JOIN equipment e ON b.equipment_id = e.id
             JOIN owners o ON e.owner_id = o.id
             JOIN users ou ON o.user_id = ou.id
             WHERE bp.id = $1
             FOR UPDATE OF bp`,
            [paymentId]
        );

        if (payments.length === 0) {
            await connection.query("ROLLBACK");
            return res.status(404).json({
                success: false,
                message: "Payment not found"
            });
        }

        const payment = payments[0];

        // Authorization check: Only associated farmer can raise dispute
        if (payment.farmer_user_id !== req.user.id) {
            await connection.query("ROLLBACK");
            return res.status(403).json({
                success: false,
                message: "You are not authorized to dispute refund for this booking"
            });
        }

        if (payment.refund_status === "REFUNDED") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Cannot dispute an already confirmed refund"
            });
        }

        if (payment.refund_status === "REFUND_DISPUTED") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Refund dispute has already been submitted for this payment"
            });
        }

        if (payment.refund_status !== "REFUND_SUBMITTED" && payment.refund_status !== "REFUND_OUTSTANDING") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Refund is not available for dispute"
            });
        }

        // Update payment status
        await connection.query(
            `UPDATE booking_payments
             SET refund_status = 'REFUND_DISPUTED',
                 refund_dispute_reason = $1
             WHERE id = $2`,
            [reason.trim(), paymentId]
        );

        // Find assigned Area Admin for the booking/equipment location
        const { rows: adminRows } = await connection.query(
            `SELECT aa.id, aa.user_id, u.email AS admin_email, u.phone AS admin_phone, u.full_name AS admin_name
             FROM area_admins aa
             JOIN users u ON aa.user_id = u.id
             WHERE aa.location_id = $1
             LIMIT 1`,
            [payment.location_id]
        );

        const assignedAreaAdminId = adminRows.length > 0 ? adminRows[0].id : null;
        const adminData = adminRows.length > 0 ? adminRows[0] : null;

        // Prevent duplicate dispute records
        const { rows: existingDisputes } = await connection.query(
            `SELECT id FROM refund_disputes WHERE payment_id = $1 FOR UPDATE`,
            [paymentId]
        );

        let disputeId;
        if (existingDisputes.length === 0) {
            const disputeResult = await connection.query(
                `INSERT INTO refund_disputes
                    (payment_id, booking_id, dispute_reason, dispute_category, raised_by_user_id, raised_by_role, status, assigned_area_admin_id)
                 VALUES ($1, $2, $3, 'REFUND_NOT_RECEIVED', $4, 'FARMER', 'OPEN', $5)
                 RETURNING id`,
                [
                    paymentId,
                    payment.booking_id,
                    reason.trim(),
                    req.user.id,
                    assignedAreaAdminId
                ]
            );
            disputeId = disputeResult.rows[0].id;
        } else {
            disputeId = existingDisputes[0].id;
        }

        await connection.query("COMMIT");

        // Send notifications (Event 11 & 12, non-blocking via Brevo Email)
        sendRefundDisputeEmail({
            recipientEmail: payment.farmer_email,
            recipientName: payment.farmer_name,
            bookingId: payment.booking_id,
            disputeReason: reason.trim()
        }).catch(err => console.error("Dispute farmer email error:", err));

        sendRefundDisputeEmail({
            recipientEmail: payment.owner_email,
            recipientName: payment.owner_name,
            bookingId: payment.booking_id,
            disputeReason: reason.trim()
        }).catch(err => console.error("Dispute owner email error:", err));

        if (adminData && adminData.admin_email) {
            sendAreaAdminDisputeEmail({
                adminEmail: adminData.admin_email,
                adminName: adminData.admin_name,
                bookingId: payment.booking_id,
                disputeId,
                disputeReason: reason.trim()
            }).catch(err => console.error("Dispute area admin email error:", err));
        }

        if (payment.farmer_user_id) {
            createNotification({
                userId: payment.farmer_user_id,
                title: `Refund Dispute Created (#${disputeId})`,
                titleTe: `రీఫండ్ ఫిర్యాదు నమోదైంది (#${disputeId})`,
                message: `Your refund dispute for Booking #${payment.booking_id} has been assigned to your Area Admin.`,
                messageTe: `బుకింగ్ #${payment.booking_id} రీఫండ్ ఫిర్యాదు ఏరియా అడ్మిన్‌కు పంపబడింది.`,
                notificationType: "DISPUTE_CREATED",
                category: "DISPUTE",
                priority: "WARNING",
                relatedEntityType: "DISPUTE",
                relatedEntityId: disputeId,
                actionUrl: "/farmer/disputes",
                dedupKey: `disp-ref-frm-${disputeId}`
            });
        }
        if (payment.owner_user_id) {
            createNotification({
                userId: payment.owner_user_id,
                title: `Refund Dispute Raised (#${disputeId})`,
                titleTe: `రీఫండ్ ఫిర్యాదు వచ్చింది (#${disputeId})`,
                message: `Farmer raised a refund dispute for Booking #${payment.booking_id}: ${reason.trim()}`,
                messageTe: `బుకింగ్ #${payment.booking_id} పై రైతు రీఫండ్ ఫిర్యాదు చేశారు: ${reason.trim()}`,
                notificationType: "DISPUTE_RAISED_OWNER",
                category: "DISPUTE",
                priority: "WARNING",
                relatedEntityType: "DISPUTE",
                relatedEntityId: disputeId,
                actionUrl: "/owner/disputes",
                dedupKey: `disp-ref-own-${disputeId}`
            });
        }
        if (payment.location_id) {
            notifyLocationAreaAdmins(payment.location_id, {
                title: `Dispute Requires Attention (#${disputeId})`,
                titleTe: `పరిశీలన అవసరమైన ఫిర్యాదు (#${disputeId})`,
                message: `Refund dispute raised for Booking #${payment.booking_id}. Please investigate.`,
                messageTe: `బుకింగ్ #${payment.booking_id} పై రీఫండ్ ఫిర్యాదు ఉంది. దయచేసి పరిశీలించండి.`,
                notificationType: "DISPUTE_ASSIGNED_AA",
                category: "DISPUTE",
                priority: "ACTION",
                relatedEntityType: "DISPUTE",
                relatedEntityId: disputeId,
                actionUrl: "/area-admin/complaints",
                dedupKey: `disp-ref-aa-${disputeId}`
            });
        }

        return res.status(200).json({
            success: true,
            message: "Refund dispute submitted successfully",
            data: {
                disputeId,
                paymentId: Number(paymentId),
                bookingId: payment.booking_id,
                refundAmount: Number(payment.amount),
                disputeReason: reason.trim(),
                refundStatus: "REFUND_DISPUTED",
                disputedAt: new Date()
            }
        });

    } catch (error) {
        try {
            await connection.query("ROLLBACK");
        } catch {
            // ignore
        }
        console.error("Dispute refund error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to submit refund dispute"
        });
    } finally {
        connection.release();
    }
};

export const getPaymentById = async (req, res) => {
    try {
        const paymentId = parsePositiveInt(req.params.paymentId);
        if (!paymentId) {
            return res.status(400).json({
                success: false,
                message: "Valid payment ID is required"
            });
        }
        const { rows } = await pool.query(
            `SELECT 
                bp.id AS payment_id,
                bp.booking_id,
                bp.amount,
                bp.payment_method,
                bp.transaction_id,
                bp.status AS payment_status,
                bp.verification_deadline,
                bp.verified_at,
                bp.auto_rejected_at,
                bp.rejection_reason,
                bp.refund_status,
                bp.refund_fine_amount,
                bp.refund_transaction_id,
                bp.refund_submitted_at,
                bp.refund_verified_at,
                bp.submitted_at,

                b.start_date,
                b.end_date,
                b.status AS booking_status,
                b.total_amount AS booking_total_amount,
                b.advance_amount AS booking_advance_amount,

                e.id AS equipment_id,
                e.name AS equipment_name,
                e.location_id AS equipment_location_id,

                f.id AS farmer_id,
                f.user_id AS farmer_user_id,
                f.location_id AS farmer_location_id,
                fu.full_name AS farmer_name,
                fu.phone AS farmer_phone,
                fu.email AS farmer_email,

                o.id AS owner_id,
                o.user_id AS owner_user_id,
                o.location_id AS owner_location_id,
                ou.full_name AS owner_name,
                ou.phone AS owner_phone,
                ou.email AS owner_email

             FROM booking_payments bp
             JOIN bookings b ON bp.booking_id = b.id
             JOIN equipment e ON b.equipment_id = e.id
             JOIN farmers f ON b.farmer_id = f.id
             JOIN users fu ON f.user_id = fu.id
             JOIN owners o ON e.owner_id = o.id
             JOIN users ou ON o.user_id = ou.id
             WHERE bp.id = $1`,
            [paymentId]
        );

        if (rows.length === 0) {
            return res.status(404).json({ success: false, message: "Payment not found" });
        }

        const payment = rows[0];
        const { role, id: userId, location_id: adminLocationId } = req.user;

        // RBAC & Ownership check
        if (role === "FARMER" && payment.farmer_user_id !== userId) {
            return res.status(403).json({ success: false, message: "You are not authorized to view this payment" });
        }
        if (role === "OWNER" && payment.owner_user_id !== userId) {
            return res.status(403).json({ success: false, message: "You are not authorized to view this payment" });
        }
        if (role === "AREA_ADMIN") {
            const matchesArea = (
                !adminLocationId ||
                payment.equipment_location_id === adminLocationId ||
                payment.farmer_location_id === adminLocationId ||
                payment.owner_location_id === adminLocationId
            );
            if (!matchesArea) {
                return res.status(403).json({ success: false, message: "You are not authorized to view payments outside your assigned area" });
            }
        } else if (role !== "SUPER_ADMIN" && role !== "FARMER" && role !== "OWNER") {
            return res.status(403).json({ success: false, message: "Unauthorized" });
        }

        const {
            farmer_user_id,
            owner_user_id,
            equipment_location_id,
            farmer_location_id,
            owner_location_id,
            ...paymentData
        } = payment;

        return res.status(200).json({ success: true, data: paymentData });
    } catch (error) {
        console.error("Get payment by ID error:", error.message || error);
        return res.status(500).json({ success: false, message: "Failed to retrieve payment details" });
    }
};

export const getBookingPayments = async (req, res) => {
    try {
        const { bookingId } = req.params;
        const { rows: bookingRows } = await pool.query(
            `SELECT 
                b.id,
                f.user_id AS farmer_user_id,
                f.location_id AS farmer_location_id,
                o.user_id AS owner_user_id,
                o.location_id AS owner_location_id,
                e.location_id AS equipment_location_id
             FROM bookings b
             JOIN equipment e ON b.equipment_id = e.id
             JOIN farmers f ON b.farmer_id = f.id
             JOIN owners o ON e.owner_id = o.id
             WHERE b.id = $1`,
            [bookingId]
        );

        if (bookingRows.length === 0) {
            return res.status(404).json({ success: false, message: "Booking not found" });
        }

        const booking = bookingRows[0];
        const { role, id: userId, location_id: adminLocationId } = req.user;

        if (role === "FARMER" && booking.farmer_user_id !== userId) {
            return res.status(403).json({ success: false, message: "You are not authorized to view payments for this booking" });
        }
        if (role === "OWNER" && booking.owner_user_id !== userId) {
            return res.status(403).json({ success: false, message: "You are not authorized to view payments for this booking" });
        }
        if (role === "AREA_ADMIN") {
            const matchesArea = (
                !adminLocationId ||
                booking.equipment_location_id === adminLocationId ||
                booking.farmer_location_id === adminLocationId ||
                booking.owner_location_id === adminLocationId
            );
            if (!matchesArea) {
                return res.status(403).json({ success: false, message: "You are not authorized to view payments outside your assigned area" });
            }
        } else if (role !== "SUPER_ADMIN" && role !== "FARMER" && role !== "OWNER") {
            return res.status(403).json({ success: false, message: "Unauthorized" });
        }

        const { rows: payments } = await pool.query(
            `SELECT 
                bp.id AS payment_id,
                bp.booking_id,
                bp.amount,
                bp.payment_method,
                bp.transaction_id,
                bp.status AS payment_status,
                bp.verification_deadline,
                bp.verified_at,
                bp.auto_rejected_at,
                bp.rejection_reason,
                bp.refund_status,
                bp.refund_fine_amount,
                bp.refund_transaction_id,
                bp.refund_submitted_at,
                bp.refund_verified_at,
                bp.submitted_at
             FROM booking_payments bp
             WHERE bp.booking_id = $1
             ORDER BY bp.submitted_at DESC`,
            [bookingId]
        );

        return res.status(200).json({ success: true, count: payments.length, data: payments });
    } catch (error) {
        console.error("Get booking payments error:", error.message || error);
        return res.status(500).json({ success: false, message: "Failed to retrieve booking payments" });
    }
};

export const getFarmerPayments = async (req, res) => {
    try {
        const { rows: farmerRows } = await pool.query("SELECT id FROM farmers WHERE user_id = $1", [req.user.id]);
        if (farmerRows.length === 0) {
            return res.status(404).json({ success: false, message: "Farmer profile not found" });
        }
        const farmerId = farmerRows[0].id;
        const { status, booking_id, page = 1, limit = 20 } = req.query;

        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
        const offset = (pageNum - 1) * limitNum;

        const params = [farmerId];
        const conditions = [`b.farmer_id = $${params.length}`];

        if (status) {
            params.push(status);
            conditions.push(`bp.status = $${params.length}`);
        }
        if (booking_id) {
            params.push(booking_id);
            conditions.push(`bp.booking_id = $${params.length}`);
        }

        const whereClause = `WHERE ${conditions.join(" AND ")}`;

        const { rows: countResult } = await pool.query(
            `SELECT COUNT(bp.id)::int AS total
             FROM booking_payments bp
             JOIN bookings b ON bp.booking_id = b.id
             ${whereClause}`,
            params
        );
        const total = countResult[0].total;

        const { rows: payments } = await pool.query(
            `SELECT 
                bp.id AS payment_id,
                bp.booking_id,
                bp.amount,
                bp.payment_method,
                bp.transaction_id,
                bp.status AS payment_status,
                bp.verification_deadline,
                bp.verified_at,
                bp.auto_rejected_at,
                bp.rejection_reason,
                bp.refund_status,
                bp.refund_fine_amount,
                bp.refund_transaction_id,
                bp.refund_submitted_at,
                bp.refund_verified_at,
                bp.submitted_at,
                e.name AS equipment_name,
                ou.full_name AS owner_name
             FROM booking_payments bp
             JOIN bookings b ON bp.booking_id = b.id
             JOIN equipment e ON b.equipment_id = e.id
             JOIN owners o ON e.owner_id = o.id
             JOIN users ou ON o.user_id = ou.id
             ${whereClause}
             ORDER BY bp.submitted_at DESC
             LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
            [...params, limitNum, offset]
        );

        return res.status(200).json({
            success: true,
            pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
            count: payments.length,
            data: payments
        });
    } catch (error) {
        console.error("Get farmer payments error:", error.message || error);
        return res.status(500).json({ success: false, message: "Failed to retrieve farmer payments" });
    }
};

export const getOwnerPayments = async (req, res) => {
    try {
        const { rows: ownerRows } = await pool.query("SELECT id FROM owners WHERE user_id = $1", [req.user.id]);
        if (ownerRows.length === 0) {
            return res.status(404).json({ success: false, message: "Owner profile not found" });
        }
        const ownerId = ownerRows[0].id;
        const { status, booking_id, page = 1, limit = 20 } = req.query;

        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
        const offset = (pageNum - 1) * limitNum;

        const params = [ownerId];
        const conditions = [`e.owner_id = $${params.length}`];

        if (status) {
            params.push(status);
            conditions.push(`bp.status = $${params.length}`);
        }
        if (booking_id) {
            params.push(booking_id);
            conditions.push(`bp.booking_id = $${params.length}`);
        }

        const whereClause = `WHERE ${conditions.join(" AND ")}`;

        const { rows: countResult } = await pool.query(
            `SELECT COUNT(bp.id)::int AS total
             FROM booking_payments bp
             JOIN bookings b ON bp.booking_id = b.id
             JOIN equipment e ON b.equipment_id = e.id
             ${whereClause}`,
            params
        );
        const total = countResult[0].total;

        const { rows: payments } = await pool.query(
            `SELECT 
                bp.id AS payment_id,
                bp.booking_id,
                bp.amount,
                bp.payment_method,
                bp.transaction_id,
                bp.status AS payment_status,
                bp.verification_deadline,
                bp.verified_at,
                bp.auto_rejected_at,
                bp.rejection_reason,
                bp.refund_status,
                bp.refund_fine_amount,
                bp.refund_transaction_id,
                bp.refund_submitted_at,
                bp.refund_verified_at,
                bp.submitted_at,
                e.name AS equipment_name,
                fu.full_name AS farmer_name,
                fu.phone AS farmer_phone
             FROM booking_payments bp
             JOIN bookings b ON bp.booking_id = b.id
             JOIN equipment e ON b.equipment_id = e.id
             JOIN farmers f ON b.farmer_id = f.id
             JOIN users fu ON f.user_id = fu.id
             ${whereClause}
             ORDER BY bp.submitted_at DESC
             LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
            [...params, limitNum, offset]
        );

        return res.status(200).json({
            success: true,
            pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
            count: payments.length,
            data: payments
        });
    } catch (error) {
        console.error("Get owner payments error:", error.message || error);
        return res.status(500).json({ success: false, message: "Failed to retrieve owner payments" });
    }
};

export const getRefunds = async (req, res) => {
    try {
        const { role, id: userId, location_id: adminLocationId } = req.user;
        const { refund_status, page = 1, limit = 20 } = req.query;

        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
        const offset = (pageNum - 1) * limitNum;

        const conditions = ["bp.refund_status IS NOT NULL"];
        const params = [];

        if (role === "OWNER") {
            const { rows: ownerRows } = await pool.query("SELECT id FROM owners WHERE user_id = $1", [userId]);
            if (ownerRows.length === 0) {
                return res.status(404).json({ success: false, message: "Owner profile not found" });
            }
            params.push(ownerRows[0].id);
            conditions.push(`e.owner_id = $${params.length}`);
        } else if (role === "FARMER") {
            const { rows: farmerRows } = await pool.query("SELECT id FROM farmers WHERE user_id = $1", [userId]);
            if (farmerRows.length === 0) {
                return res.status(404).json({ success: false, message: "Farmer profile not found" });
            }
            params.push(farmerRows[0].id);
            conditions.push(`b.farmer_id = $${params.length}`);
        } else if (role === "AREA_ADMIN") {
            if (adminLocationId) {
                params.push(adminLocationId, adminLocationId);
                conditions.push(`(e.location_id = $${params.length - 1} OR f.location_id = $${params.length})`);
            }
        } else if (role !== "SUPER_ADMIN") {
            return res.status(403).json({ success: false, message: "Unauthorized" });
        }

        if (refund_status) {
            params.push(refund_status);
            conditions.push(`bp.refund_status = $${params.length}`);
        }

        const whereClause = `WHERE ${conditions.join(" AND ")}`;

        const { rows: countResult } = await pool.query(
            `SELECT COUNT(bp.id)::int AS total
             FROM booking_payments bp
             JOIN bookings b ON bp.booking_id = b.id
             JOIN equipment e ON b.equipment_id = e.id
             JOIN farmers f ON b.farmer_id = f.id
             ${whereClause}`,
            params
        );
        const total = countResult[0].total;

        const { rows: refunds } = await pool.query(
            `SELECT 
                bp.id AS payment_id,
                bp.booking_id,
                bp.amount,
                bp.refund_status,
                bp.refund_fine_amount,
                bp.refund_transaction_id,
                bp.refund_required_at,
                bp.refund_deadline,
                bp.refund_submitted_at,
                bp.refund_verified_at,
                bp.rejection_reason,
                e.id AS equipment_id,
                e.name AS equipment_name,
                fu.full_name AS farmer_name,
                fu.phone AS farmer_phone,
                fu.email AS farmer_email,
                ou.full_name AS owner_name,
                ou.phone AS owner_phone,
                ou.email AS owner_email
             FROM booking_payments bp
             JOIN bookings b ON bp.booking_id = b.id
             JOIN equipment e ON b.equipment_id = e.id
             JOIN farmers f ON b.farmer_id = f.id
             JOIN users fu ON f.user_id = fu.id
             JOIN owners o ON e.owner_id = o.id
             JOIN users ou ON o.user_id = ou.id
             ${whereClause}
             ORDER BY bp.refund_required_at DESC, bp.submitted_at DESC
             LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
            [...params, limitNum, offset]
        );

        return res.status(200).json({
            success: true,
            pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
            count: refunds.length,
            data: refunds
        });
    } catch (error) {
        console.error("Get refunds error:", error.message || error);
        return res.status(500).json({ success: false, message: "Failed to retrieve refunds" });
    }
};
