import pool from "../db.js";
import {
    sendBookingReminderEmail,
    sendBookingAutoCancelledEmail,
    sendPaymentRejectedEmail,
    sendPaymentVerificationWarningEmail,
    sendRefundReminderEmail,
    sendAreaAdminDisputeEmail,
    sendSuperAdminEscalationEmail
} from "./notificationService.js";
import { createNotification } from "./inAppNotificationService.js";

/**
 * Distributed lock utility using PostgreSQL pg_try_advisory_lock to prevent multi-instance race conditions
 */
export const runWithLock = async (lockName, _timeoutSeconds, fn) => {
    const connection = await pool.connect();
    let lockAcquired = false;
    try {
        const lockResult = await connection.query("SELECT pg_try_advisory_lock(hashtext($1)) AS acquired", [lockName]);
        lockAcquired = lockResult.rows[0]?.acquired === true;
        if (!lockAcquired) {
            return;
        }
        await fn();
    } finally {
        if (lockAcquired) {
            try {
                await connection.query("SELECT pg_advisory_unlock(hashtext($1))", [lockName]);
            } catch (relErr) {
                console.error(`[Job Runner] Error releasing lock ${lockName}:`, relErr);
            }
        }
        connection.release();
    }
};

/**
 * Checks owner booking acceptance timeouts:
 * 1. At 2 hours: Sends a reminder SMS once to the owner.
 * 2. At 4 hours: Automatically cancels the pending booking, records cancelled_at and reason,
 *    restores equipment availability if appropriate, handles any existing payment safely,
 *    and notifies both farmer and owner via SMS.
 */
export const checkBookingAcceptanceTimeouts = async () => {
    try {
        // --- 1. Owner 2-Hour Reminder ---
        const { rows: reminderBookings } = await pool.query(
            `SELECT
                b.id AS booking_id,
                b.created_at,
                u.id AS owner_user_id,
                u.email AS owner_email,
                u.full_name AS owner_name,
                u.phone AS owner_phone,
                e.name AS equipment_name
             FROM bookings b
             JOIN equipment e ON b.equipment_id = e.id
             JOIN owners o ON e.owner_id = o.id
             JOIN users u ON o.user_id = u.id
             WHERE b.status = 'PENDING'
               AND b.created_at <= NOW() - INTERVAL '2 hours'
               AND b.created_at > NOW() - INTERVAL '4 hours'
               AND b.acceptance_reminder_sent_at IS NULL`
        );

        for (const booking of reminderBookings) {
            // Update timestamp first to guarantee idempotency and prevent duplicate reminders
            const updateResult = await pool.query(
                `UPDATE bookings
                 SET acceptance_reminder_sent_at = NOW()
                 WHERE id = $1 AND acceptance_reminder_sent_at IS NULL AND status = 'PENDING'`,
                [booking.booking_id]
            );

            if (updateResult.rowCount > 0) {
                sendBookingReminderEmail({
                    ownerEmail: booking.owner_email,
                    ownerName: booking.owner_name,
                    bookingId: booking.booking_id,
                    equipmentName: booking.equipment_name
                }).catch(err => console.error("Booking reminder email error:", err));

                if (booking.owner_user_id) {
                    createNotification({
                        userId: booking.owner_user_id,
                        title: `Reminder: Booking Request Waiting (#${booking.booking_id})`,
                        titleTe: `గుర్తు: బుకింగ్ అభ్యర్థన వేచి ఉంది (#${booking.booking_id})`,
                        message: `Please accept or decline booking #${booking.booking_id} for ${booking.equipment_name} soon before it expires.`,
                        messageTe: `${booking.equipment_name} బుకింగ్ #${booking.booking_id} గడువు ముగియకముందే త్వరగా ఆమోదించండి లేదా తిరస్కరించండి.`,
                        notificationType: "BOOKING_ACCEPTANCE_REMINDER",
                        category: "BOOKING",
                        priority: "ACTION",
                        relatedEntityType: "BOOKING",
                        relatedEntityId: Number(booking.booking_id),
                        actionUrl: "/owner/bookings?tab=requests",
                        dedupKey: `bk-rem-own-${booking.booking_id}`
                    });
                }
            }
        }

        // --- 2. Owner 4-Hour Automatic Cancellation ---
        const { rows: expiredBookings } = await pool.query(
            `SELECT
                b.id AS booking_id,
                b.equipment_id,
                b.created_at,
                ou.id AS owner_user_id,
                ou.email AS owner_email,
                ou.full_name AS owner_name,
                ou.phone AS owner_phone,
                fu.id AS farmer_user_id,
                fu.email AS farmer_email,
                fu.full_name AS farmer_name,
                fu.phone AS farmer_phone,
                e.name AS equipment_name
             FROM bookings b
             JOIN equipment e ON b.equipment_id = e.id
             JOIN owners o ON e.owner_id = o.id
             JOIN users ou ON o.user_id = ou.id
             JOIN farmers f ON b.farmer_id = f.id
             JOIN users fu ON f.user_id = fu.id
             WHERE b.status = 'PENDING'
               AND b.created_at <= NOW() - INTERVAL '4 hours'`
        );

        for (const booking of expiredBookings) {
            const connection = await pool.connect();
            try {
                await connection.query("BEGIN");

                // 1. Lock booking row and re-verify status
                const { rows: lockedRows } = await connection.query(
                    `SELECT id, status, equipment_id
                     FROM bookings
                     WHERE id = $1 AND status = 'PENDING'
                     FOR UPDATE`,
                    [booking.booking_id]
                );

                if (lockedRows.length === 0) {
                    await connection.query("ROLLBACK");
                    continue;
                }

                // 2. Check whether any payment has already been submitted or verified
                const { rows: payments } = await connection.query(
                    `SELECT id, status, refund_status, amount
                     FROM booking_payments
                     WHERE booking_id = $1
                     FOR UPDATE`,
                    [booking.booking_id]
                );

                if (payments.length > 0) {
                    for (const p of payments) {
                        if (p.status === "PAYMENT_PENDING" || p.status === "PAYMENT_VERIFIED") {
                            await connection.query(
                                `UPDATE booking_payments
                                 SET status = 'PAYMENT_REJECTED',
                                     refund_status = 'REFUND_REQUIRED',
                                     refund_required_at = NOW(),
                                     refund_deadline = NOW() + INTERVAL '24 hours',
                                     rejection_reason = 'Booking auto-cancelled after owner acceptance timeout'
                                 WHERE id = $1`,
                                [p.id]
                            );
                        }
                    }
                }

                // 3. Update booking status to CANCELLED
                const cancelResult = await connection.query(
                    `UPDATE bookings
                     SET status = 'CANCELLED',
                         cancellation_reason = 'Owner did not respond within the 4-hour deadline',
                         cancelled_at = NOW()
                     WHERE id = $1 AND status = 'PENDING'`,
                    [booking.booking_id]
                );

                // 4. Check whether equipment should be restored to AVAILABLE
                const { rows: otherActive } = await connection.query(
                    `SELECT id FROM bookings
                     WHERE equipment_id = $1
                     AND status IN ('CONFIRMED', 'IN_PROGRESS')
                     AND id != $2`,
                    [booking.equipment_id, booking.booking_id]
                );

                if (otherActive.length === 0) {
                    await connection.query(
                        `UPDATE equipment
                         SET status = 'AVAILABLE'
                         WHERE id = $1 AND status = 'BOOKED'`,
                        [booking.equipment_id]
                    );
                }

                await connection.query("COMMIT");

                // 5. Send cancellation notifications only if the row was indeed updated (via Brevo Email)
                if (cancelResult.rowCount > 0) {
                    sendBookingAutoCancelledEmail({
                        recipientEmail: booking.farmer_email,
                        recipientName: booking.farmer_name,
                        recipientRole: "FARMER",
                        bookingId: booking.booking_id,
                        equipmentName: booking.equipment_name
                    }).catch(err => console.error("Farmer auto-cancel email error:", err));

                    sendBookingAutoCancelledEmail({
                        recipientEmail: booking.owner_email,
                        recipientName: booking.owner_name,
                        recipientRole: "OWNER",
                        bookingId: booking.booking_id,
                        equipmentName: booking.equipment_name
                    }).catch(err => console.error("Owner auto-cancel email error:", err));

                    if (booking.farmer_user_id) {
                        createNotification({
                            userId: booking.farmer_user_id,
                            title: `Booking Expired & Cancelled (#${booking.booking_id})`,
                            titleTe: `గడువు ముగిసినందున బుకింగ్ రద్దైంది (#${booking.booking_id})`,
                            message: `Owner did not reply in time for ${booking.equipment_name}. You can try another nearby equipment.`,
                            messageTe: `${booking.equipment_name} కోసం యజమాని సమయానికి స్పందించలేదు. మీరు దగ్గరలోని మరో యంత్రం బుక్ చేసుకోవచ్చు.`,
                            notificationType: "BOOKING_TIMEOUT_CANCELLED",
                            category: "BOOKING",
                            priority: "WARNING",
                            relatedEntityType: "BOOKING",
                            relatedEntityId: Number(booking.booking_id),
                            actionUrl: "/farmer/equipment",
                            dedupKey: `bk-exp-frm-${booking.booking_id}`
                        });
                    }
                    if (booking.owner_user_id) {
                        createNotification({
                            userId: booking.owner_user_id,
                            title: `Booking Expired & Cancelled (#${booking.booking_id})`,
                            titleTe: `గడువు ముగిసినందున బుకింగ్ రద్దైంది (#${booking.booking_id})`,
                            message: `Booking #${booking.booking_id} for ${booking.equipment_name} expired because it was not accepted within 4 hours.`,
                            messageTe: `${booking.equipment_name} బుకింగ్ #${booking.booking_id} 4 గంటల్లో ఆమోదించనందున రద్దైంది.`,
                            notificationType: "BOOKING_TIMEOUT_CANCELLED",
                            category: "BOOKING",
                            priority: "WARNING",
                            relatedEntityType: "BOOKING",
                            relatedEntityId: Number(booking.booking_id),
                            actionUrl: "/owner/bookings",
                            dedupKey: `bk-exp-own-${booking.booking_id}`
                        });
                    }
                }

            } catch (err) {
                await connection.query("ROLLBACK").catch(() => {});
                console.error(`Error auto-cancelling booking ${booking.booking_id}:`, err);
            } finally {
                connection.release();
            }
        }

    } catch (error) {
        console.error("Booking acceptance timeout service error:", error.message || error);
    }
};

/**
 * Checks Payment Verification Timeouts and Refund Escalations:
 * 1. Owner 2-Hour Payment Verification Warning.
 * 2. Grace Period Expired: Auto-reject payment, require refund, cancel booking.
 * 3. Farmer Refund 24-Hour Response Timeout: Mark REFUND_OUTSTANDING and assign Area Admin dispute.
 * 4. 48-Hour Dispute Escalation: Escalate unresolved disputes to Super Admin.
 */
export const checkPaymentVerificationTimeouts = async () => {
    try {
        // --- 0. Accepted Booking Payment Submission Deadline Timeout ---
        // Cancel ACCEPTED bookings whose payment_deadline expired without an active payment
        const { rows: expiredAcceptedBookings } = await pool.query(
            `SELECT
                b.id AS booking_id,
                b.equipment_id,
                ou.email AS owner_email,
                ou.full_name AS owner_name,
                fu.email AS farmer_email,
                fu.full_name AS farmer_name,
                e.name AS equipment_name
             FROM bookings b
             JOIN equipment e ON b.equipment_id = e.id
             JOIN owners o ON e.owner_id = o.id
             JOIN users ou ON o.user_id = ou.id
             JOIN farmers f ON b.farmer_id = f.id
             JOIN users fu ON f.user_id = fu.id
             WHERE b.status = 'ACCEPTED'
               AND b.payment_deadline IS NOT NULL
               AND b.payment_deadline <= NOW()
               AND NOT EXISTS (
                   SELECT 1 FROM booking_payments bp
                   WHERE bp.booking_id = b.id
                     AND bp.status IN ('PAYMENT_PENDING', 'PAYMENT_VERIFIED')
               )`
        );

        for (const booking of expiredAcceptedBookings) {
            const connection = await pool.connect();
            try {
                await connection.query("BEGIN");

                const { rows: locked } = await connection.query(
                    `SELECT id FROM bookings
                     WHERE id = $1 AND status = 'ACCEPTED' AND payment_deadline <= NOW()
                     FOR UPDATE`,
                    [booking.booking_id]
                );

                if (locked.length === 0) {
                    await connection.query("ROLLBACK");
                    continue;
                }

                const { rows: activePay } = await connection.query(
                    `SELECT id FROM booking_payments
                     WHERE booking_id = $1 AND status IN ('PAYMENT_PENDING', 'PAYMENT_VERIFIED')
                     FOR UPDATE`,
                    [booking.booking_id]
                );

                if (activePay.length > 0) {
                    await connection.query("ROLLBACK");
                    continue;
                }

                await connection.query(
                    `UPDATE bookings
                     SET status = 'CANCELLED',
                         cancellation_reason = 'Payment deadline expired',
                         cancelled_at = NOW()
                     WHERE id = $1 AND status = 'ACCEPTED'`,
                    [booking.booking_id]
                );

                await connection.query("COMMIT");
            } catch (err) {
                await connection.query("ROLLBACK").catch(() => {});
                console.error(`Error auto-cancelling expired ACCEPTED booking ${booking.booking_id}:`, err);
            } finally {
                connection.release();
            }
        }

        // --- 1. Owner Payment Verification Grace Warning (12-hour grace period) ---
        const { rows: warningPayments } = await pool.query(
            `SELECT 
                bp.id, 
                bp.booking_id, 
                bp.verification_deadline, 
                bp.admin_warning_sent_at, 
                bp.admin_grace_deadline,
                ou.email AS owner_email,
                ou.phone AS owner_phone,
                ou.full_name AS owner_name,
                e.name AS equipment_name
             FROM booking_payments bp
             JOIN bookings b ON bp.booking_id = b.id
             JOIN equipment e ON b.equipment_id = e.id
             JOIN owners o ON e.owner_id = o.id
             JOIN users ou ON o.user_id = ou.id
             WHERE bp.status = 'PAYMENT_PENDING' 
               AND bp.verification_deadline <= NOW() 
               AND bp.admin_warning_sent_at IS NULL`
        );

        for (const payment of warningPayments) {
            const updateResult = await pool.query(
                `UPDATE booking_payments 
                 SET admin_warning_sent_at = NOW(), 
                     admin_grace_deadline = NOW() + INTERVAL '12 hours'
                 WHERE id = $1 AND admin_warning_sent_at IS NULL AND status = 'PAYMENT_PENDING'`,
                [payment.id]
            );

            if (updateResult.rowCount > 0) {
                console.log(
                    `⚠️ Payment verification 12-hour grace period initiated for payment ${payment.id}. Booking #${payment.booking_id}.`
                );
                if (payment.owner_email) {
                    sendPaymentVerificationWarningEmail({
                        ownerEmail: payment.owner_email,
                        ownerName: payment.owner_name,
                        bookingId: payment.booking_id,
                        equipmentName: payment.equipment_name,
                        graceDeadlineHours: 12
                    }).catch(err => console.error("Payment grace warning email error:", err));
                }
            }
        }

        // --- 2. Grace Period Expired: Auto-reject payment and cancel booking ---
        const { rows: expiredGracePayments } = await pool.query(
            `SELECT 
                bp.id, 
                bp.booking_id,
                bp.amount,
                b.equipment_id,
                ou.email AS owner_email,
                ou.phone AS owner_phone,
                ou.full_name AS owner_name,
                fu.email AS farmer_email,
                fu.phone AS farmer_phone,
                fu.full_name AS farmer_name
             FROM booking_payments bp
             JOIN bookings b ON bp.booking_id = b.id
             JOIN equipment e ON b.equipment_id = e.id
             JOIN owners o ON e.owner_id = o.id
             JOIN users ou ON o.user_id = ou.id
             JOIN farmers f ON b.farmer_id = f.id
             JOIN users fu ON f.user_id = fu.id
             WHERE bp.status = 'PAYMENT_PENDING' 
               AND bp.admin_grace_deadline <= NOW() 
               AND bp.auto_rejected_at IS NULL`
        );

        for (const payment of expiredGracePayments) {
            const connection = await pool.connect();
            try {
                await connection.query("BEGIN");

                const { rows: lockedPayments } = await connection.query(
                    `SELECT id, status FROM booking_payments WHERE id = $1 AND status = 'PAYMENT_PENDING' FOR UPDATE`,
                    [payment.id]
                );

                if (lockedPayments.length === 0) {
                    await connection.query("ROLLBACK");
                    continue;
                }

                await connection.query(
                    `UPDATE booking_payments 
                     SET status = 'PAYMENT_REJECTED', 
                         auto_rejected_at = NOW(), 
                         refund_required_at = NOW(), 
                         refund_status = 'REFUND_REQUIRED',
                         refund_deadline = NOW() + INTERVAL '24 hours', 
                         rejection_reason = 'Owner did not verify payment within the allowed time' 
                     WHERE id = $1`,
                    [payment.id]
                );

                await connection.query(
                    `UPDATE bookings 
                     SET status = 'CANCELLED', 
                         cancellation_reason = 'Payment verification timeout' 
                     WHERE id = $1`,
                    [payment.booking_id]
                );

                // Release equipment if no other confirmed or in-progress booking
                const { rows: otherActive } = await connection.query(
                    `SELECT id FROM bookings
                     WHERE equipment_id = $1
                     AND status IN ('CONFIRMED', 'IN_PROGRESS')
                     AND id != $2`,
                    [payment.equipment_id, payment.booking_id]
                );

                if (otherActive.length === 0) {
                    await connection.query(
                        `UPDATE equipment
                         SET status = 'AVAILABLE'
                         WHERE id = $1 AND status = 'BOOKED'`,
                        [payment.equipment_id]
                    );
                }

                await connection.query("COMMIT");

                sendPaymentRejectedEmail({
                    farmerEmail: payment.farmer_email,
                    farmerName: payment.farmer_name,
                    bookingId: payment.booking_id,
                    amount: payment.amount,
                    reason: "Owner did not verify payment within the allowed time"
                }).catch(err => console.error("Auto-reject farmer email error:", err));

            } catch (err) {
                await connection.query("ROLLBACK").catch(() => {});
                console.error(`Error auto-rejecting payment ${payment.id}:`, err);
            } finally {
                connection.release();
            }
        }

        // --- 3. Farmer Refund 24-Hour Response Timeout Escalation ---
        // When owner submitted refund, but farmer has not responded within 24 hours
        const { rows: expiredFarmerRefunds } = await pool.query(
            `SELECT 
                bp.id, 
                bp.booking_id,
                bp.amount,
                bp.farmer_refund_response_deadline,
                e.location_id,
                fu.id AS farmer_user_id,
                fu.email AS farmer_email,
                fu.phone AS farmer_phone,
                fu.full_name AS farmer_name
             FROM booking_payments bp
             JOIN bookings b ON bp.booking_id = b.id
             JOIN equipment e ON b.equipment_id = e.id
             JOIN farmers f ON b.farmer_id = f.id
             JOIN users fu ON f.user_id = fu.id
             WHERE bp.refund_status = 'REFUND_SUBMITTED'
               AND bp.farmer_refund_response_deadline <= NOW()
               AND bp.farmer_refund_followup_required_at IS NULL`
        );

        for (const payment of expiredFarmerRefunds) {
            const connection = await pool.connect();
            try {
                await connection.query("BEGIN");

                const { rows: lockedPayments } = await connection.query(
                    `SELECT id, refund_status FROM booking_payments WHERE id = $1 AND refund_status = 'REFUND_SUBMITTED' FOR UPDATE`,
                    [payment.id]
                );

                if (lockedPayments.length === 0) {
                    await connection.query("ROLLBACK");
                    continue;
                }

                // Update payment to REFUND_OUTSTANDING and record followup timestamp
                await connection.query(
                    `UPDATE booking_payments
                     SET farmer_refund_followup_required_at = NOW(),
                         refund_status = 'REFUND_OUTSTANDING'
                     WHERE id = $1`,
                    [payment.id]
                );

                // Find assigned Area Admin for the booking location
                const { rows: adminRows } = await connection.query(
                    `SELECT aa.id, aa.user_id, u.email AS admin_email, u.phone AS admin_phone, u.full_name AS admin_name
                     FROM area_admins aa
                     JOIN users u ON aa.user_id = u.id
                     WHERE aa.location_id = $1
                     LIMIT 1`,
                    [payment.location_id]
                );

                const assignedAdmin = adminRows.length > 0 ? adminRows[0] : null;

                // Check if dispute record exists
                const { rows: existingDisputes } = await connection.query(
                    `SELECT id FROM refund_disputes WHERE payment_id = $1 FOR UPDATE`,
                    [payment.id]
                );

                let disputeId;
                if (existingDisputes.length === 0) {
                    const disputeResult = await connection.query(
                        `INSERT INTO refund_disputes
                            (payment_id, booking_id, dispute_reason, dispute_category, raised_by_user_id, raised_by_role, status, assigned_area_admin_id)
                         VALUES ($1, $2, 'Farmer did not confirm refund within 24-hour response deadline', 'REFUND_CONFIRMATION_TIMEOUT', $3, 'FARMER', 'UNDER_ADMIN_REVIEW', $4)
                         RETURNING id`,
                        [
                            payment.id,
                            payment.booking_id,
                            payment.farmer_user_id,
                            assignedAdmin ? assignedAdmin.id : null
                        ]
                    );
                    disputeId = disputeResult.rows[0].id;
                } else {
                    disputeId = existingDisputes[0].id;
                }

                await connection.query("COMMIT");

                // Send Email notifications (non-blocking via Brevo Email)
                sendRefundReminderEmail({
                    farmerEmail: payment.farmer_email,
                    farmerName: payment.farmer_name,
                    bookingId: payment.booking_id,
                    amount: payment.amount
                }).catch(err => console.error("Farmer refund reminder email error:", err));

                if (assignedAdmin && assignedAdmin.admin_email) {
                    sendAreaAdminDisputeEmail({
                        adminEmail: assignedAdmin.admin_email,
                        adminName: assignedAdmin.admin_name,
                        bookingId: payment.booking_id,
                        disputeId,
                        disputeReason: "Farmer did not confirm refund within 24-hour response deadline"
                    }).catch(err => console.error("Area admin dispute email error:", err));
                }

            } catch (err) {
                await connection.query("ROLLBACK").catch(() => {});
                console.error(`Error escalating refund response timeout for payment ${payment.id}:`, err);
            } finally {
                connection.release();
            }
        }

        // --- 4. 48-Hour Dispute Escalation to Super Admin ---
        // Disputes remaining in OPEN or UNDER_ADMIN_REVIEW past 48 hours escalate to Super Admin
        const { rows: escalationDisputes } = await pool.query(
            `SELECT
                rd.id AS dispute_id,
                rd.payment_id,
                rd.booking_id,
                su.email AS super_admin_email,
                su.phone AS super_admin_phone,
                su.full_name AS super_admin_name
             FROM refund_disputes rd
             CROSS JOIN (
                 SELECT email, phone, full_name
                 FROM users
                 WHERE role = 'SUPER_ADMIN' AND status = 'ACTIVE'
                 LIMIT 1
             ) su
             WHERE rd.status IN ('OPEN', 'UNDER_ADMIN_REVIEW')
               AND rd.created_at <= NOW() - INTERVAL '48 hours'
               AND rd.escalated_at IS NULL`
        );

        for (const dispute of escalationDisputes) {
            const connection = await pool.connect();
            try {
                await connection.query("BEGIN");

                const { rows: lockedDisputes } = await connection.query(
                    `SELECT id, status FROM refund_disputes WHERE id = $1 AND status IN ('OPEN', 'UNDER_ADMIN_REVIEW') FOR UPDATE`,
                    [dispute.dispute_id]
                );

                if (lockedDisputes.length === 0) {
                    await connection.query("ROLLBACK");
                    continue;
                }

                await connection.query(
                    `UPDATE refund_disputes
                     SET status = 'ESCALATED_TO_SUPER_ADMIN',
                         escalation_reason = 'Dispute unresolved within 48-hour deadline. Escalated to Super Admin for final resolution.',
                         escalated_at = NOW()
                     WHERE id = $1`,
                    [dispute.dispute_id]
                );

                await connection.query("COMMIT");

                if (dispute.super_admin_email) {
                    sendSuperAdminEscalationEmail({
                        superAdminEmail: dispute.super_admin_email,
                        superAdminName: dispute.super_admin_name,
                        disputeId: dispute.dispute_id,
                        bookingId: dispute.booking_id,
                        reason: "Exceeded 48-hour resolution deadline"
                    }).catch(err => console.error("Super Admin escalation email error:", err));
                }

            } catch (err) {
                await connection.query("ROLLBACK").catch(() => {});
                console.error(`Error escalating dispute ${dispute.dispute_id}:`, err);
            } finally {
                connection.release();
            }
        }

    } catch (error) {
        console.error("Payment timeout service error:", error.message || error);
    }
};

/**
 * Scheduled OTP Cleaner:
 * Automatically prunes OTP records older than 24 hours or already used OTPs older than 1 hour
 */
export const cleanExpiredOTPs = async () => {
    try {
        const result = await pool.query(
            `DELETE FROM user_otps 
             WHERE expires_at <= NOW() - INTERVAL '24 hours' 
                OR (is_used = TRUE AND created_at <= NOW() - INTERVAL '1 hour')`
        );
        if (result.rowCount > 0) {
            console.log(`[OTP Cleaner] Pruned ${result.rowCount} expired/used OTPs.`);
        }
    } catch (error) {
        console.error("OTP cleaner error:", error.message || error);
    }
};
