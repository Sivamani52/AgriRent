import pool from "../db.js";
import {
    sendBookingRequestEmail,
    sendBookingAcceptedEmail,
    sendBookingRejectedEmail,
    sendBookingCancelledEmail
} from "../services/notificationService.js";
import { createNotification, notifyLocationAreaAdmins } from "../services/inAppNotificationService.js";
import { extractClientIp, logSecurityEvent, monitorBookingBurst } from "../services/securityAuditService.js";
import { applyBookingPickupPrivacy } from "../utils/pickupLocationHelper.js";

function maskBankAccount(acc) {
    if (!acc) return null;
    const str = String(acc);
    if (str.length <= 4) return "XXXX";
    return "X".repeat(Math.max(4, str.length - 4)) + str.slice(-4);
}

function maskUpiId(upi) {
    if (!upi) return null;
    const str = String(upi);
    const atIdx = str.indexOf("@");
    if (atIdx <= 1) return str;
    const prefix = str.slice(0, Math.min(2, atIdx));
    return `${prefix}***${str.slice(atIdx)}`;
}

function applyOwnerPayoutScoping(row, callerRole) {
    const rawUpi = row.owner_upi_id || null;
    const rawHolder = row.owner_account_holder_name || null;
    const rawAcc = row.owner_bank_account_number || null;
    const rawIfsc = row.owner_ifsc_code || null;
    const rawBank = row.owner_bank_name || null;

    const clean = { ...row };
    delete clean.owner_upi_id;
    delete clean.owner_account_holder_name;
    delete clean.owner_bank_account_number;
    delete clean.owner_ifsc_code;
    delete clean.owner_bank_name;

    const allowedRole = callerRole === "FARMER" || callerRole === "OWNER" || callerRole === "SUPER_ADMIN";
    if (!allowedRole) {
        return clean;
    }

    if (row.status === "ACCEPTED") {
        if (rawUpi) clean.owner_upi_id = rawUpi;
        if (rawHolder) clean.owner_account_holder_name = rawHolder;
        if (rawAcc) clean.owner_bank_account_number = rawAcc;
        if (rawIfsc) clean.owner_ifsc_code = rawIfsc;
        if (rawBank) clean.owner_bank_name = rawBank;
        return clean;
    }

    if (["CONFIRMED", "IN_PROGRESS", "COMPLETED", "DISPUTED"].includes(row.status)) {
        if (rawUpi) clean.owner_upi_id = maskUpiId(rawUpi);
        if (rawHolder) clean.owner_account_holder_name = rawHolder;
        if (rawAcc) clean.owner_bank_account_number = maskBankAccount(rawAcc);
        if (rawIfsc) clean.owner_ifsc_code = rawIfsc;
        if (rawBank) clean.owner_bank_name = rawBank;
        if (rawUpi || rawAcc) clean.owner_payout_masked = true;
    }

    return clean;
}

export const createBooking = async (req, res) => {
    try {
        const {
            equipment_id,
            farmer_id,
            start_date,
            end_date,
            notes,
            assistance_notes,
            delivery_preference
        } = req.body;

        if (
            !equipment_id ||
            !start_date ||
            !end_date ||
            (req.user.role === "AREA_ADMIN" && !farmer_id)
        ) {
            return res.status(400).json({
                success: false,
                message: req.user.role === "AREA_ADMIN"
                    ? "equipment_id, farmer_id, start_date and end_date are required"
                    : "equipment_id, start_date and end_date are required"
            });
        }

        const startDate = new Date(start_date);
        const endDate = new Date(end_date);

        if (
            Number.isNaN(startDate.getTime()) ||
            Number.isNaN(endDate.getTime())
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid start_date or end_date"
            });
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        let startDay;
        if (typeof start_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(start_date)) {
            const [y, m, d] = start_date.split("-").map(Number);
            startDay = new Date(y, m - 1, d, 0, 0, 0, 0);
        } else {
            startDay = new Date(startDate);
            startDay.setHours(0, 0, 0, 0);
        }

        if (startDay < today) {
            return res.status(400).json({
                success: false,
                message: "Rental start date cannot be in the past"
            });
        }

        if (endDate <= startDate) {
            return res.status(400).json({
                success: false,
                message: "End date must be after start date"
            });
        }

        let effectiveFarmerId;
        let effectiveFarmerUserId;
        let assistedByUserId = null;

        // Role-based farmer resolution and ownership check
        if (req.user.role === "FARMER") {
            const [farmerRows] = await pool.query(
                `SELECT id, location_id
                 FROM farmers
                 WHERE user_id = ?`,
                [req.user.id]
            );

            if (farmerRows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Farmer profile not found for authenticated user"
                });
            }

            effectiveFarmerId = farmerRows[0].id;
            effectiveFarmerUserId = req.user.id;
            assistedByUserId = null;

            // Reject if farmer attempts to specify a different farmer's ID
            if (farmer_id && Number(farmer_id) !== effectiveFarmerId) {
                return res.status(403).json({
                    success: false,
                    message: "You cannot create a booking on behalf of another farmer"
                });
            }
        } else if (req.user.role === "AREA_ADMIN") {
            // Assisted booking: Area Admin booking on behalf of a farmer
            const [farmerRows] = await pool.query(
                `SELECT f.id, f.user_id, f.location_id,
                        (SELECT area_admin_id FROM area_admin_assignments aaa WHERE aaa.user_id = f.user_id AND aaa.status = 'ACTIVE' LIMIT 1) AS assigned_area_admin_id
                 FROM farmers f
                 WHERE f.id = ?`,
                [farmer_id]
            );

            if (farmerRows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Farmer not found"
                });
            }

            const assistedFarmer = farmerRows[0];
            effectiveFarmerId = assistedFarmer.id;
            effectiveFarmerUserId = assistedFarmer.user_id;
            assistedByUserId = req.user.id;

            // Restrict Area Admin to farmers in their assigned jurisdiction or active assignment
            const adminLocationId = req.user.location_id;
            const adminProfileId = req.user.area_admin_id;
            const matchesAssignment = Boolean(adminProfileId && assistedFarmer.assigned_area_admin_id && Number(assistedFarmer.assigned_area_admin_id) === Number(adminProfileId));
            const matchesLocation = Boolean(adminLocationId && assistedFarmer.location_id && Number(assistedFarmer.location_id) === Number(adminLocationId));

            if (!matchesAssignment && assistedFarmer.location_id && !matchesLocation) {
                return res.status(403).json({
                    success: false,
                    message: "Area Admin cannot create bookings for farmers outside their assigned area"
                });
            }
        } else {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to create bookings"
            });
        }

        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();

            const [equipment] = await connection.query(
                `SELECT
                    e.id,
                    e.name,
                    e.price_per_day,
                    e.status,
                    e.verification_status,
                    e.location_id,
                    e.owner_id,
                    ou.id AS owner_user_id,
                    ou.email AS owner_email,
                    ou.phone AS owner_phone,
                    ou.full_name AS owner_name
                 FROM equipment e
                 JOIN owners o ON e.owner_id = o.id
                 JOIN users ou ON o.user_id = ou.id
                 WHERE e.id = ?
                 FOR UPDATE`,
                [equipment_id]
            );

            if (equipment.length === 0) {
                await connection.rollback();
                return res.status(404).json({
                    success: false,
                    message: "Equipment not found"
                });
            }

            const selectedEquipment = equipment[0];

            // Restrict Area Admin from booking equipment outside their assigned area
            if (req.user.role === "AREA_ADMIN" && req.user.location_id) {
                if (selectedEquipment.location_id && selectedEquipment.location_id !== req.user.location_id) {
                    await connection.rollback();
                    return res.status(403).json({
                        success: false,
                        message: "Area Admin cannot book equipment outside their assigned area"
                    });
                }
            }

            if (selectedEquipment.verification_status !== "VERIFIED") {
                await connection.rollback();
                return res.status(400).json({
                    success: false,
                    message: "Equipment is not verified"
                });
            }

            if (selectedEquipment.status !== "AVAILABLE") {
                await connection.rollback();
                return res.status(400).json({
                    success: false,
                    message: "Equipment is not currently available"
                });
            }

            // Lock and check overlapping bookings inside the transaction
            const [overlappingBookings] = await connection.query(
                `SELECT id
                 FROM bookings
                 WHERE equipment_id = ?
                 AND status IN (
                    'PENDING',
                    'ACCEPTED',
                    'CONFIRMED',
                    'IN_PROGRESS'
                 )
                 AND start_date < ?
                 AND end_date > ?
                 FOR UPDATE`,
                [
                    equipment_id,
                    end_date,
                    start_date
                ]
            );

            if (overlappingBookings.length > 0) {
                await connection.rollback();
                return res.status(409).json({
                    success: false,
                    message: "Equipment is already booked for the selected dates"
                });
            }

            const millisecondsPerDay = 1000 * 60 * 60 * 24;

            const rentalDays = Math.ceil(
                (endDate - startDate) / millisecondsPerDay
            );

            const pricePerDay = Number(
                selectedEquipment.price_per_day
            );

            if (!pricePerDay || pricePerDay <= 0) {
                await connection.rollback();
                return res.status(400).json({
                    success: false,
                    message: "Equipment does not have a valid daily rental price"
                });
            }

            const totalAmount = Number((rentalDays * pricePerDay).toFixed(2));

            const advanceAmount = Number((totalAmount * 0.20).toFixed(2));

            const bookingSource = assistedByUserId ? "AREA_ADMIN_ASSISTED" : "SELF";
            const ALLOWED_DELIVERY_PREFS = ["SELF_PICKUP", "OWNER_DELIVERY", "AREA_HUB_PICKUP"];
            const rawPref = String(delivery_preference || "SELF_PICKUP").trim().toUpperCase();
            const normalizedDeliveryPref = ALLOWED_DELIVERY_PREFS.includes(rawPref) ? rawPref : "SELF_PICKUP";
            const rawNotes = assistance_notes !== undefined ? assistance_notes : notes;
            const normalizedNotes = rawNotes ? String(rawNotes).trim().slice(0, 1000) : null;

            const [result] = await connection.query(
                `INSERT INTO bookings (
                    equipment_id,
                    farmer_id,
                    assisted_by_user_id,
                    booking_source,
                    delivery_preference,
                    assistance_notes,
                    start_date,
                    end_date,
                    price_per_day,
                    total_amount,
                    advance_amount,
                    status
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
                [
                    equipment_id,
                    effectiveFarmerId,
                    assistedByUserId,
                    bookingSource,
                    normalizedDeliveryPref,
                    normalizedNotes,
                    start_date,
                    end_date,
                    pricePerDay,
                    totalAmount,
                    advanceAmount
                ]
            );

            await connection.commit();

            sendBookingRequestEmail({
                ownerEmail: selectedEquipment.owner_email,
                ownerName: selectedEquipment.owner_name,
                equipmentName: selectedEquipment.name,
                bookingId: result.insertId,
                totalAmount,
                advanceAmount
            }).catch(err => console.error("Booking request email error:", err));

            // Persistent notifications for Farmer, Owner, and Area Admin (if assisted booking)
            const notifTasks = [];
            const isAssisted = bookingSource === "AREA_ADMIN_ASSISTED";
            if (effectiveFarmerUserId) {
                notifTasks.push(createNotification({
                    userId: effectiveFarmerUserId,
                    title: isAssisted
                        ? `Your Booking Request Has Been Submitted (#${result.insertId})`
                        : `Booking Request Sent (#${result.insertId})`,
                    titleTe: isAssisted
                        ? `మీ సహాయ బుకింగ్ అభ్యర్థన పంపబడింది (#${result.insertId})`
                        : `బుకింగ్ అభ్యర్థన పంపబడింది (#${result.insertId})`,
                    message: isAssisted
                        ? `Area Admin ${req.user.full_name} submitted a booking request on your behalf for ${selectedEquipment.name} (${start_date} to ${end_date}).`
                        : `Your request for ${selectedEquipment.name} (${start_date} to ${end_date}) has been sent to the owner.`,
                    messageTe: isAssisted
                        ? `ఏరియా అడ్మిన్ ${req.user.full_name} మీ తరఫున ${selectedEquipment.name} (${start_date} నుండి ${end_date} వరకు) బుకింగ్ అభ్యర్థనను పంపారు.`
                        : `${selectedEquipment.name} (${start_date} నుండి ${end_date} వరకు) కోసం మీ అభ్యర్థన యజమానికి పంపబడింది.`,
                    notificationType: "BOOKING_SUBMITTED",
                    category: "BOOKING",
                    priority: isAssisted ? "ACTION" : "INFO",
                    relatedEntityType: "BOOKING",
                    relatedEntityId: result.insertId,
                    actionUrl: "/farmer/bookings",
                    dedupKey: `bk-sub-frm-${result.insertId}`
                }));
            }

            if (selectedEquipment.owner_user_id) {
                notifTasks.push(createNotification({
                    userId: selectedEquipment.owner_user_id,
                    title: isAssisted
                        ? `New Assisted Booking Request (#${result.insertId})`
                        : `New Booking Request (#${result.insertId})`,
                    titleTe: `కొత్త బుకింగ్ అభ్యర్థన (#${result.insertId})`,
                    message: isAssisted
                        ? `Booking created with Area Admin assistance for ${selectedEquipment.name} (${start_date} to ${end_date}). Please accept or reject.`
                        : `A farmer requested ${selectedEquipment.name} (${start_date} to ${end_date}). Please accept or reject.`,
                    messageTe: isAssisted
                        ? `ఏరియా అడ్మిన్ సహాయంతో ${selectedEquipment.name} (${start_date} నుండి ${end_date} వరకు) బుకింగ్ అభ్యర్థన పంపబడింది. దయచేసి ఆమోదించండి లేదా తిరస్కరించండి.`
                        : `ఒక రైతు ${selectedEquipment.name} (${start_date} నుండి ${end_date} వరకు) బుకింగ్ అడిగారు. దయచేసి ఆమోదించండి లేదా తిరస్కరించండి.`,
                    notificationType: "BOOKING_REQUEST_RECEIVED",
                    category: "BOOKING",
                    priority: "ACTION",
                    relatedEntityType: "BOOKING",
                    relatedEntityId: result.insertId,
                    actionUrl: "/owner/bookings?tab=requests",
                    dedupKey: `bk-sub-own-${result.insertId}`
                }));
            }

            if (assistedByUserId && selectedEquipment.location_id) {
                notifTasks.push(notifyLocationAreaAdmins(selectedEquipment.location_id, {
                    title: `Assisted Booking Created (#${result.insertId})`,
                    titleTe: `సహాయ బుకింగ్ నమోదు చేయబడింది (#${result.insertId})`,
                    message: `Assisted booking for ${selectedEquipment.name} was submitted and is awaiting owner reply.`,
                    messageTe: `${selectedEquipment.name} కోసం సహాయ బుకింగ్ పంపబడింది. యజమాని సమాధానం కోసం వేచి ఉంది.`,
                    notificationType: "ASSISTED_BOOKING_CREATED",
                    category: "BOOKING",
                    priority: "INFO",
                    relatedEntityType: "BOOKING",
                    relatedEntityId: result.insertId,
                    actionUrl: "/area-admin/bookings",
                    dedupKey: `bk-sub-aa-${result.insertId}`
                }));
            }
            if (notifTasks.length > 0) await Promise.allSettled(notifTasks);

            await monitorBookingBurst({
                farmerId: effectiveFarmerId,
                farmerUserId: effectiveFarmerUserId,
                equipmentId: equipment_id,
                bookingId: result.insertId,
                ipAddress: extractClientIp(req)
            });

            return res.status(201).json({
                success: true,
                message: "Booking request created successfully",
                data: {
                    bookingId: result.insertId,
                    equipmentId: Number(equipment_id),
                    farmerId: Number(effectiveFarmerId),
                    assistedByUserId: assistedByUserId ? Number(assistedByUserId) : null,
                    bookingSource,
                    deliveryPreference: normalizedDeliveryPref,
                    assistanceNotes: normalizedNotes,
                    startDate: start_date,
                    endDate: end_date,
                    rentalDays,
                    pricePerDay,
                    totalAmount,
                    advanceAmount,
                    status: "PENDING"
                }
            });

        } catch (trxErr) {
            await connection.rollback();
            throw trxErr;
        } finally {
            connection.release();
        }

    } catch (error) {
        console.error(
            "Create booking error:",
            error.message || error
        );

        return res.status(500).json({
            success: false,
            message: "Failed to create booking"
        });
    }
};

export const acceptBooking = async (req, res) => {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const { bookingId } = req.params;

        // Retrieve authenticated owner profile
        const [ownerRows] = await connection.query(
            `SELECT id
             FROM owners
             WHERE user_id = ?`,
            [req.user.id]
        );

        if (ownerRows.length === 0) {
            await connection.rollback();
            return res.status(403).json({
                success: false,
                message: "Owner profile not found"
            });
        }

        const authenticatedOwnerId = ownerRows[0].id;

        const [bookings] = await connection.query(
            `SELECT
                b.id,
                b.equipment_id,
                b.status,
                b.advance_amount,
                b.created_at,
                (b.created_at <= DATE_SUB(NOW(), INTERVAL 4 HOUR)) AS is_expired,
                e.status AS equipment_status,
                e.name AS equipment_name,
                e.owner_id,
                e.pickup_address,
                e.pickup_village,
                e.pickup_mandal,
                e.pickup_district,
                e.pickup_pin_code,
                e.pickup_latitude,
                e.pickup_longitude,
                l.village AS loc_village,
                l.mandal AS loc_mandal,
                l.district AS loc_district,
                l.pin_code AS loc_pin_code,
                l.latitude AS loc_latitude,
                l.longitude AS loc_longitude,
                f.user_id AS farmer_user_id,
                fu.email AS farmer_email,
                fu.phone AS farmer_phone,
                fu.full_name AS farmer_name
             FROM bookings b
             JOIN equipment e ON b.equipment_id = e.id
             LEFT JOIN locations l ON e.location_id = l.id
             JOIN farmers f ON b.farmer_id = f.id
             JOIN users fu ON f.user_id = fu.id
             WHERE b.id = ?
             FOR UPDATE`,
            [bookingId]
        );

        if (bookings.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: "Booking not found"
            });
        }

        const booking = bookings[0];

        // Equipment ownership validation: Owner can only accept bookings for their own equipment
        if (booking.owner_id !== authenticatedOwnerId) {
            await connection.rollback();
            return res.status(403).json({
                success: false,
                message: "You are not authorized to accept bookings for equipment you do not own"
            });
        }

        if (booking.status !== "PENDING") {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: "Only pending bookings can be accepted"
            });
        }

        if (booking.is_expired) {
            await connection.query(
                `UPDATE bookings
                 SET status = 'CANCELLED',
                     cancellation_reason = 'Owner did not respond within the 4-hour deadline',
                     cancelled_at = NOW()
                 WHERE id = ? AND status = 'PENDING'`,
                [bookingId]
            );
            await connection.commit();

            return res.status(400).json({
                success: false,
                message: "Booking acceptance deadline has expired. This booking has been cancelled."
            });
        }

        if (booking.equipment_status !== "AVAILABLE") {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: "Equipment is no longer available"
            });
        }

        const paymentDeadline = new Date(
            Date.now() + 6 * 60 * 60 * 1000
        );

        const snapVillage = booking.pickup_village || booking.loc_village || null;
        const snapMandal = booking.pickup_mandal || booking.loc_mandal || null;
        const snapDistrict = booking.pickup_district || booking.loc_district || null;
        const snapPin = booking.pickup_pin_code || booking.loc_pin_code || null;
        const snapLat = booking.pickup_latitude !== null && booking.pickup_latitude !== undefined
            ? booking.pickup_latitude
            : booking.loc_latitude;
        const snapLng = booking.pickup_longitude !== null && booking.pickup_longitude !== undefined
            ? booking.pickup_longitude
            : booking.loc_longitude;
        const snapAddress = booking.pickup_address || (
            [snapVillage, snapMandal, snapDistrict].filter(Boolean).length > 0
                ? `${[snapVillage, snapMandal, snapDistrict].filter(Boolean).join(", ")} Equipment Yard`
                : null
        );

        await connection.query(
            `UPDATE bookings
            SET status = 'ACCEPTED',
                payment_deadline = ?,
                pickup_address = ?,
                pickup_village = ?,
                pickup_mandal = ?,
                pickup_district = ?,
                pickup_pin_code = ?,
                pickup_latitude = ?,
                pickup_longitude = ?,
                pickup_change_pending = 0
            WHERE id = ?`,
            [
                paymentDeadline,
                snapAddress,
                snapVillage,
                snapMandal,
                snapDistrict,
                snapPin,
                snapLat,
                snapLng,
                bookingId
            ]
        );

        await connection.commit();

        sendBookingAcceptedEmail({
            farmerEmail: booking.farmer_email,
            farmerName: booking.farmer_name,
            equipmentName: booking.equipment_name,
            bookingId: Number(bookingId),
            advanceAmount: booking.advance_amount
        }).catch(err => console.error("Booking accepted email error:", err));

        if (booking.farmer_user_id) {
            await createNotification({
                userId: booking.farmer_user_id,
                title: `Booking Accepted — Pickup Location Ready (#${bookingId})`,
                titleTe: `బుకింగ్ ఆమోదించబడింది — యంత్రం తీసుకునే చిరునామా (#${bookingId})`,
                message: `Your booking has been accepted. You can now view the equipment pickup location.`,
                messageTe: `మీ బుకింగ్ ఆమోదించబడింది. ఇప్పుడు మీరు యంత్రం తీసుకునే చిరునామాను చూడవచ్చు.`,
                notificationType: "BOOKING_ACCEPTED",
                category: "BOOKING",
                priority: "ACTION",
                relatedEntityType: "BOOKING",
                relatedEntityId: Number(bookingId),
                actionUrl: `/farmer/bookings?booking_id=${bookingId}`,
                dedupKey: `bk-acc-${bookingId}`
            });
        }

        await logSecurityEvent({
            userId: req.user.id,
            actorRole: req.user.role,
            eventType: "BOOKING_STATUS_CHANGED",
            severity: "INFO",
            entityType: "BOOKING",
            entityId: Number(bookingId),
            ipAddress: extractClientIp(req),
            details: `Booking #${bookingId} accepted by owner`
        });

        return res.status(200).json({
            success: true,
            message: "Booking accepted successfully",
            data: {
                bookingId: Number(bookingId),
                status: "ACCEPTED"
            }
        });

    } catch (error) {
        await connection.rollback();
        console.error(
            "Accept booking error:",
            error.message || error
        );

        return res.status(500).json({
            success: false,
            message: "Failed to accept booking"
        });
    } finally {
        connection.release();
    }
};

export const rejectBooking = async (req, res) => {
    const connection = await pool.getConnection();
    try {
        const { bookingId } = req.params;
        const { reason } = req.body;

        if (!reason || reason.trim() === "") {
            return res.status(400).json({
                success: false,
                message: "Rejection reason is required"
            });
        }

        await connection.beginTransaction();

        // Retrieve authenticated owner profile
        const [ownerRows] = await connection.query(
            `SELECT id
             FROM owners
             WHERE user_id = ?`,
            [req.user.id]
        );

        if (ownerRows.length === 0) {
            await connection.rollback();
            return res.status(403).json({
                success: false,
                message: "Owner profile not found"
            });
        }

        const authenticatedOwnerId = ownerRows[0].id;

        const [bookings] = await connection.query(
            `SELECT
                b.id,
                b.status,
                (b.created_at <= DATE_SUB(NOW(), INTERVAL 4 HOUR)) AS is_expired,
                e.owner_id,
                e.name AS equipment_name,
                f.user_id AS farmer_user_id,
                fu.email AS farmer_email,
                fu.phone AS farmer_phone,
                fu.full_name AS farmer_name
             FROM bookings b
             JOIN equipment e ON b.equipment_id = e.id
             JOIN farmers f ON b.farmer_id = f.id
             JOIN users fu ON f.user_id = fu.id
             WHERE b.id = ?
             FOR UPDATE`,
            [bookingId]
        );

        if (bookings.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: "Booking not found"
            });
        }

        const booking = bookings[0];

        // Equipment ownership validation: Owner can only reject bookings for their own equipment
        if (booking.owner_id !== authenticatedOwnerId) {
            await connection.rollback();
            return res.status(403).json({
                success: false,
                message: "You are not authorized to reject bookings for equipment you do not own"
            });
        }

        if (booking.status !== "PENDING") {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: "Only pending bookings can be rejected"
            });
        }

        if (booking.is_expired) {
            await connection.query(
                `UPDATE bookings
                 SET status = 'CANCELLED',
                     cancellation_reason = 'Owner did not respond within the 4-hour deadline',
                     cancelled_at = NOW()
                 WHERE id = ? AND status = 'PENDING'`,
                [bookingId]
            );
            await connection.commit();

            return res.status(400).json({
                success: false,
                message: "Booking acceptance deadline has expired. This booking has been cancelled."
            });
        }

        await connection.query(
            `UPDATE bookings
             SET status = 'REJECTED',
                 cancellation_reason = ?
             WHERE id = ?`,
            [reason.trim(), bookingId]
        );

        await connection.commit();

        sendBookingRejectedEmail({
            farmerEmail: booking.farmer_email,
            farmerName: booking.farmer_name,
            equipmentName: booking.equipment_name,
            bookingId: Number(bookingId),
            reason: reason.trim()
        }).catch(err => console.error("Booking rejected email error:", err));

        if (booking.farmer_user_id) {
            await createNotification({
                userId: booking.farmer_user_id,
                title: `Booking Not Accepted (#${bookingId})`,
                titleTe: `బుకింగ్ తిరస్కరించబడింది (#${bookingId})`,
                message: `${booking.equipment_name} could not be booked. Reason: ${reason.trim()}`,
                messageTe: `${booking.equipment_name} బుకింగ్ ఆమోదించబడలేదు. కారణం: ${reason.trim()}`,
                notificationType: "BOOKING_REJECTED",
                category: "BOOKING",
                priority: "WARNING",
                relatedEntityType: "BOOKING",
                relatedEntityId: Number(bookingId),
                actionUrl: "/farmer/bookings",
                dedupKey: `bk-rej-${bookingId}`
            });
        }

        await logSecurityEvent({
            userId: req.user.id,
            actorRole: req.user.role,
            eventType: "BOOKING_STATUS_CHANGED",
            severity: "INFO",
            entityType: "BOOKING",
            entityId: Number(bookingId),
            ipAddress: extractClientIp(req),
            details: `Booking #${bookingId} rejected by owner`
        });

        return res.status(200).json({
            success: true,
            message: "Booking rejected successfully",
            data: {
                bookingId: Number(bookingId),
                status: "REJECTED",
                reason: reason.trim()
            }
        });

    } catch (error) {
        await connection.rollback();
        console.error(
            "Reject booking error:",
            error.message || error
        );

        return res.status(500).json({
            success: false,
            message: "Failed to reject booking"
        });
    } finally {
        connection.release();
    }
};

/**
 * Cancel a booking (FARMER owner of booking, AREA_ADMIN in assigned area / who assisted, or SUPER_ADMIN).
 * Allowed when status is PENDING or ACCEPTED.
 */
export const cancelBooking = async (req, res) => {
    const connection = await pool.getConnection();
    try {
        const { bookingId } = req.params;
        const { reason } = req.body || {};

        await connection.beginTransaction();

        const [bookings] = await connection.query(
            `SELECT
                b.id,
                b.status,
                b.equipment_id,
                b.farmer_id,
                b.assisted_by_user_id,
                f.user_id AS farmer_user_id,
                f.location_id AS farmer_location_id,
                fu.email AS farmer_email,
                fu.phone AS farmer_phone,
                fu.full_name AS farmer_name,
                e.name AS equipment_name,
                e.owner_id,
                e.location_id AS equipment_location_id,
                ou.id AS owner_user_id,
                ou.email AS owner_email,
                ou.phone AS owner_phone,
                ou.full_name AS owner_name
             FROM bookings b
             JOIN equipment e ON b.equipment_id = e.id
             JOIN owners o ON e.owner_id = o.id
             JOIN users ou ON o.user_id = ou.id
             JOIN farmers f ON b.farmer_id = f.id
             JOIN users fu ON f.user_id = fu.id
             WHERE b.id = ?
             FOR UPDATE`,
            [bookingId]
        );

        if (bookings.length === 0) {
            await connection.rollback();
            return res.status(404).json({ success: false, message: "Booking not found" });
        }

        const booking = bookings[0];

        // Access control:
        // Only the farmer who created the booking, an Area Admin in the relevant area (or who assisted), or Super Admin can cancel
        const isBookingFarmer = req.user.role === "FARMER" && booking.farmer_user_id === req.user.id;
        const isAreaAdmin = req.user.role === "AREA_ADMIN" && (
            booking.assisted_by_user_id === req.user.id ||
            !req.user.location_id ||
            booking.farmer_location_id === req.user.location_id ||
            booking.equipment_location_id === req.user.location_id
        );
        const isSuperAdmin = req.user.role === "SUPER_ADMIN";

        if (!isBookingFarmer && !isAreaAdmin && !isSuperAdmin) {
            await connection.rollback();
            return res.status(403).json({
                success: false,
                message: "You are not authorized to cancel this booking"
            });
        }

        // Validate status: Only PENDING or ACCEPTED bookings can be cancelled
        if (booking.status === "CANCELLED") {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: "This booking is already cancelled"
            });
        }

        if (booking.status !== "PENDING" && booking.status !== "ACCEPTED") {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: `Cannot cancel a booking in '${booking.status}' status`
            });
        }

        const cancellationReason = (reason && reason.trim()) || "Cancelled by user";

        await connection.query(
            `UPDATE bookings
             SET status = 'CANCELLED',
                 cancellation_reason = ?,
                 cancelled_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [cancellationReason, bookingId]
        );

        // If there was an active payment, mark refund required
        await connection.query(
            `UPDATE booking_payments
             SET status = 'PAYMENT_REJECTED',
                 refund_status = 'REFUND_REQUIRED',
                 refund_required_at = CURRENT_TIMESTAMP,
                 refund_deadline = DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 24 HOUR)
             WHERE booking_id = ? AND status = 'PAYMENT_PENDING'`,
            [bookingId]
        );

        await connection.commit();

        // Dispatch notifications to owner and farmer (non-blocking)
        if (booking.farmer_email) {
            sendBookingCancelledEmail({
                recipientEmail: booking.farmer_email,
                recipientName: booking.farmer_name,
                recipientRole: "FARMER",
                bookingId: Number(bookingId),
                equipmentName: booking.equipment_name,
                reason: cancellationReason
            }).catch(err => console.error("Cancel booking farmer email error:", err));
        }

        if (booking.owner_email) {
            sendBookingCancelledEmail({
                recipientEmail: booking.owner_email,
                recipientName: booking.owner_name,
                recipientRole: "OWNER",
                bookingId: Number(bookingId),
                equipmentName: booking.equipment_name,
                reason: cancellationReason
            }).catch(err => console.error("Cancel booking owner email error:", err));
        }

        if (booking.farmer_user_id) {
            createNotification({
                userId: booking.farmer_user_id,
                title: `Booking Cancelled (#${bookingId})`,
                titleTe: `బుకింగ్ రద్దు చేయబడింది (#${bookingId})`,
                message: `Your booking for ${booking.equipment_name} was cancelled. Reason: ${cancellationReason}`,
                messageTe: `${booking.equipment_name} కోసం మీ బుకింగ్ రద్దు చేయబడింది. కారణం: ${cancellationReason}`,
                notificationType: "BOOKING_CANCELLED",
                category: "BOOKING",
                priority: "INFO",
                relatedEntityType: "BOOKING",
                relatedEntityId: Number(bookingId),
                actionUrl: "/farmer/bookings",
                dedupKey: `bk-can-frm-${bookingId}`
            });
        }
        if (booking.owner_user_id) {
            createNotification({
                userId: booking.owner_user_id,
                title: `Booking Cancelled (#${bookingId})`,
                titleTe: `బుకింగ్ రద్దు చేయబడింది (#${bookingId})`,
                message: `Booking #${bookingId} for ${booking.equipment_name} was cancelled. Reason: ${cancellationReason}`,
                messageTe: `${booking.equipment_name} బుకింగ్ #${bookingId} రద్దు చేయబడింది. కారణం: ${cancellationReason}`,
                notificationType: "BOOKING_CANCELLED",
                category: "BOOKING",
                priority: "INFO",
                relatedEntityType: "BOOKING",
                relatedEntityId: Number(bookingId),
                actionUrl: "/owner/bookings",
                dedupKey: `bk-can-own-${bookingId}`
            });
        }

        return res.status(200).json({
            success: true,
            message: "Booking cancelled successfully",
            data: {
                bookingId: Number(bookingId),
                status: "CANCELLED",
                cancellationReason
            }
        });

    } catch (error) {
        await connection.rollback();
        console.error("Cancel booking error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to cancel booking"
        });
    } finally {
        connection.release();
    }
};

export const getBookingById = async (req, res) => {
    try {
        const { bookingId } = req.params;

        const [bookings] = await pool.query(
            `SELECT
                b.id AS booking_id,
                b.start_date,
                b.end_date,
                b.price_per_day,
                b.total_amount,
                b.advance_amount,
                b.status,
                b.payment_deadline,
                b.assisted_by_user_id,
                b.booking_source,
                b.delivery_preference,
                b.assistance_notes,
                COALESCE(aa_assist.public_name, au.full_name) AS assisted_by_name,
                COALESCE(aa_assist.official_phone, au.phone) AS assisted_by_phone,
                COALESCE(aa_assist.official_email, au.email) AS assisted_by_email,
                b.cancellation_reason,
                b.pickup_address,
                b.pickup_village,
                b.pickup_mandal,
                b.pickup_district,
                b.pickup_pin_code,
                b.pickup_latitude,
                b.pickup_longitude,
                b.pickup_change_pending,
                b.pending_pickup_address,
                b.pending_pickup_village,
                b.pending_pickup_mandal,
                b.pending_pickup_district,
                b.pending_pickup_pin_code,
                b.pending_pickup_latitude,
                b.pending_pickup_longitude,
                b.pickup_confirmed_at,
                b.cancelled_at,
                b.handover_completed_at,
                b.return_completed_at,
                b.created_at,
                b.updated_at,

                e.id AS equipment_id,
                e.name AS equipment_name,
                e.equipment_type,
                e.location_id AS equipment_location_id,

                f.id AS farmer_id,
                f.user_id AS farmer_user_id,
                f.location_id AS farmer_location_id,
                u.full_name AS farmer_name,
                u.phone AS farmer_phone,

                o.id AS owner_id,
                o.user_id AS owner_user_id,
                o.location_id AS owner_location_id,
                o.upi_id AS owner_upi_id,
                o.account_holder_name AS owner_account_holder_name,
                o.bank_account_number AS owner_bank_account_number,
                o.ifsc_code AS owner_ifsc_code,
                o.bank_name AS owner_bank_name,
                ou.full_name AS owner_name,
                ou.phone AS owner_phone

             FROM bookings b

             JOIN equipment e
                ON b.equipment_id = e.id

             JOIN farmers f
                ON b.farmer_id = f.id

             JOIN users u
                ON f.user_id = u.id

             JOIN owners o
                ON e.owner_id = o.id

             JOIN users ou
                ON o.user_id = ou.id

             LEFT JOIN users au
                ON b.assisted_by_user_id = au.id

             LEFT JOIN area_admins aa_assist
                ON aa_assist.user_id = au.id

             WHERE b.id = ?`,
            [bookingId]
        );

        if (bookings.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Booking not found"
            });
        }

        const booking = bookings[0];
        const { role, id: userId, location_id: adminLocationId } = req.user;

        // Role-based Access and Ownership Validation
        if (role === "FARMER") {
            if (booking.farmer_user_id !== userId) {
                return res.status(403).json({
                    success: false,
                    message: "You are not authorized to view this booking"
                });
            }
        } else if (role === "OWNER") {
            if (booking.owner_user_id !== userId) {
                return res.status(403).json({
                    success: false,
                    message: "You are not authorized to view this booking"
                });
            }
        } else if (role === "AREA_ADMIN") {
            const matchesArea = (
                (adminLocationId && (
                    booking.equipment_location_id === adminLocationId ||
                    booking.farmer_location_id === adminLocationId ||
                    booking.owner_location_id === adminLocationId
                )) ||
                booking.assisted_by_user_id === userId
            );

            if (!matchesArea) {
                return res.status(403).json({
                    success: false,
                    message: "You are not authorized to view bookings outside your assigned area"
                });
            }
        } else if (role !== "SUPER_ADMIN") {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to view this booking"
            });
        }

        // Strip internal permission validation fields before sending response
        const {
            farmer_user_id,
            owner_user_id,
            equipment_location_id,
            farmer_location_id,
            owner_location_id,
            ...bookingData
        } = booking;

        return res.status(200).json({
            success: true,
            data: applyBookingPickupPrivacy(applyOwnerPayoutScoping(bookingData, role), role)
        });

    } catch (error) {
        console.error(
            "Get booking by ID error:",
            error.message || error
        );

        return res.status(500).json({
            success: false,
            message: "Failed to get booking"
        });
    }
};

export const getFarmerBookings = async (req, res) => {
    try {
        const { farmerId } = req.params;

        const [farmerRows] = await pool.query(
            `SELECT id, user_id, location_id
             FROM farmers
             WHERE id = ?`,
            [farmerId]
        );

        if (farmerRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Farmer not found"
            });
        }

        const farmer = farmerRows[0];
        const { role, id: userId, location_id: adminLocationId } = req.user;

        // Role-based Access and Ownership Check
        if (role === "FARMER") {
            if (farmer.user_id !== userId) {
                return res.status(403).json({
                    success: false,
                    message: "You are not authorized to view another farmer's bookings"
                });
            }
        } else if (role === "AREA_ADMIN") {
            if (!adminLocationId || (farmer.location_id && farmer.location_id !== adminLocationId)) {
                return res.status(403).json({
                    success: false,
                    message: "You are not authorized to view bookings for farmers outside your assigned area"
                });
            }
        } else if (role !== "SUPER_ADMIN") {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to perform this action"
            });
        }

        const [bookings] = await pool.query(
            `SELECT
                b.id AS booking_id,
                b.start_date,
                b.end_date,
                b.price_per_day,
                b.total_amount,
                b.advance_amount,
                b.status,
                b.payment_deadline,
                b.cancellation_reason,
                b.pickup_address,
                b.pickup_village,
                b.pickup_mandal,
                b.pickup_district,
                b.pickup_pin_code,
                b.pickup_latitude,
                b.pickup_longitude,
                b.pickup_change_pending,
                b.pending_pickup_address,
                b.pending_pickup_village,
                b.pending_pickup_mandal,
                b.pending_pickup_district,
                b.pending_pickup_pin_code,
                b.pending_pickup_latitude,
                b.pending_pickup_longitude,
                b.pickup_confirmed_at,
                b.cancelled_at,
                b.handover_completed_at,
                b.return_completed_at,
                b.created_at,
                b.updated_at,

                e.id AS equipment_id,
                e.name AS equipment_name,
                e.equipment_type,
                (SELECT file_url FROM equipment_media em WHERE em.equipment_id = e.id AND em.media_type = 'IMAGE' ORDER BY em.id ASC LIMIT 1) AS equipment_image,
                (SELECT bp.status FROM booking_payments bp WHERE bp.booking_id = b.id ORDER BY bp.id DESC LIMIT 1) AS latest_payment_status,
                er.id AS rating_id,
                er.rating AS farmer_rating,
                er.review_text AS farmer_review_text,
                b.assisted_by_user_id,
                b.booking_source,
                b.delivery_preference,
                b.assistance_notes,
                COALESCE(aa_assist.public_name, au.full_name) AS assisted_by_name,
                COALESCE(aa_assist.official_phone, au.phone) AS assisted_by_phone,
                COALESCE(aa_assist.official_email, au.email) AS assisted_by_email,

                o.id AS owner_id,
                o.upi_id AS owner_upi_id,
                o.account_holder_name AS owner_account_holder_name,
                o.bank_account_number AS owner_bank_account_number,
                o.ifsc_code AS owner_ifsc_code,
                o.bank_name AS owner_bank_name,
                ou.full_name AS owner_name,
                ou.phone AS owner_phone

             FROM bookings b

             JOIN equipment e
                ON b.equipment_id = e.id

             JOIN owners o
                ON e.owner_id = o.id

             JOIN users ou
                ON o.user_id = ou.id

             LEFT JOIN equipment_ratings er
                ON er.booking_id = b.id

             LEFT JOIN users au
                ON b.assisted_by_user_id = au.id

             LEFT JOIN area_admins aa_assist
                ON aa_assist.user_id = au.id

             WHERE b.farmer_id = ?

             ORDER BY b.created_at DESC`,
            [farmerId]
        );

        const scopedBookings = bookings.map((b) => applyBookingPickupPrivacy(applyOwnerPayoutScoping(b, role), role));

        return res.status(200).json({
            success: true,
            count: scopedBookings.length,
            data: scopedBookings
        });

    } catch (error) {
        console.error(
            "Get farmer bookings error:",
            error.message || error
        );

        return res.status(500).json({
            success: false,
            message: "Failed to get farmer bookings"
        });
    }
};

export const getOwnerBookings = async (req, res) => {
    try {
        const { ownerId } = req.params;

        const [ownerRows] = await pool.query(
            `SELECT id, user_id, location_id
             FROM owners
             WHERE id = ?`,
            [ownerId]
        );

        if (ownerRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Owner not found"
            });
        }

        const owner = ownerRows[0];
        const { role, id: userId, location_id: adminLocationId } = req.user;

        // Role-based Access and Ownership Check
        if (role === "OWNER") {
            if (owner.user_id !== userId) {
                return res.status(403).json({
                    success: false,
                    message: "You are not authorized to view another owner's bookings"
                });
            }
        } else if (role === "AREA_ADMIN") {
            if (!adminLocationId || (owner.location_id && owner.location_id !== adminLocationId)) {
                return res.status(403).json({
                    success: false,
                    message: "You are not authorized to view bookings for owners outside your assigned area"
                });
            }
        } else if (role !== "SUPER_ADMIN") {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to perform this action"
            });
        }

        const [bookings] = await pool.query(
            `SELECT
                b.id AS booking_id,
                b.start_date,
                b.end_date,
                b.price_per_day,
                b.total_amount,
                b.advance_amount,
                b.status,
                b.payment_deadline,
                b.cancellation_reason,
                b.pickup_address,
                b.pickup_village,
                b.pickup_mandal,
                b.pickup_district,
                b.pickup_pin_code,
                b.pickup_latitude,
                b.pickup_longitude,
                b.pickup_change_pending,
                b.pending_pickup_address,
                b.pending_pickup_village,
                b.pending_pickup_mandal,
                b.pending_pickup_district,
                b.pending_pickup_pin_code,
                b.pending_pickup_latitude,
                b.pending_pickup_longitude,
                b.pickup_confirmed_at,
                b.cancelled_at,
                b.handover_completed_at,
                b.return_completed_at,
                b.created_at,
                b.updated_at,

                e.id AS equipment_id,
                e.name AS equipment_name,
                e.equipment_type,
                b.assisted_by_user_id,
                b.booking_source,
                b.delivery_preference,
                b.assistance_notes,
                COALESCE(aa_assist.public_name, au.full_name) AS assisted_by_name,
                COALESCE(aa_assist.official_phone, au.phone) AS assisted_by_phone,

                f.id AS farmer_id,
                fu.full_name AS farmer_name,
                fu.phone AS farmer_phone

             FROM bookings b

             JOIN equipment e
                ON b.equipment_id = e.id

             JOIN farmers f
                ON b.farmer_id = f.id

             JOIN users fu
                ON f.user_id = fu.id

             LEFT JOIN users au
                ON b.assisted_by_user_id = au.id

             LEFT JOIN area_admins aa_assist
                ON aa_assist.user_id = au.id

             WHERE e.owner_id = ?

             ORDER BY b.created_at DESC`,
            [ownerId]
        );

        const scopedOwnerBookings = bookings.map((b) => applyBookingPickupPrivacy(b, role));
        return res.status(200).json({
            success: true,
            count: scopedOwnerBookings.length,
            data: scopedOwnerBookings
        });

    } catch (error) {
        console.error(
            "Get owner bookings error:",
            error.message || error
        );

        return res.status(500).json({
            success: false,
            message: "Failed to get owner bookings"
        });
    }
};

export const getAllBookings = async (req, res) => {
    try {
        const { role, location_id: adminLocationId, id: userId } = req.user;

        if (role !== "SUPER_ADMIN" && role !== "AREA_ADMIN") {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to view all bookings"
            });
        }

        const {
            status,
            start_date,
            end_date,
            farmer_id,
            owner_id,
            equipment_id,
            page = 1,
            limit = 20
        } = req.query;

        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
        const offset = (pageNum - 1) * limitNum;

        const conditions = [];
        const params = [];

        // Scoping for AREA_ADMIN:
        if (role === "AREA_ADMIN") {
            if (adminLocationId) {
                conditions.push("(e.location_id = ? OR f.location_id = ? OR o.location_id = ? OR b.assisted_by_user_id = ?)");
                params.push(adminLocationId, adminLocationId, adminLocationId, userId);
            } else {
                conditions.push("b.assisted_by_user_id = ?");
                params.push(userId);
            }
        }

        // Query Filters
        if (status) {
            conditions.push("b.status = ?");
            params.push(status);
        }
        if (farmer_id) {
            conditions.push("b.farmer_id = ?");
            params.push(farmer_id);
        }
        if (owner_id) {
            conditions.push("e.owner_id = ?");
            params.push(owner_id);
        }
        if (equipment_id) {
            conditions.push("b.equipment_id = ?");
            params.push(equipment_id);
        }
        if (start_date) {
            conditions.push("b.start_date >= ?");
            params.push(start_date);
        }
        if (end_date) {
            conditions.push("b.end_date <= ?");
            params.push(end_date);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

        // Count query
        const [countResult] = await pool.query(
            `SELECT COUNT(b.id) AS total
             FROM bookings b
             JOIN equipment e ON b.equipment_id = e.id
             JOIN farmers f ON b.farmer_id = f.id
             JOIN owners o ON e.owner_id = o.id
             ${whereClause}`,
            params
        );
        const total = countResult[0].total;

        // Data query
        const [bookings] = await pool.query(
            `SELECT
                b.id AS booking_id,
                b.start_date,
                b.end_date,
                b.price_per_day,
                b.total_amount,
                b.advance_amount,
                b.status,
                b.payment_deadline,
                b.cancellation_reason,
                b.pickup_address,
                b.pickup_village,
                b.pickup_mandal,
                b.pickup_district,
                b.pickup_pin_code,
                b.pickup_latitude,
                b.pickup_longitude,
                b.pickup_change_pending,
                b.pending_pickup_address,
                b.pending_pickup_village,
                b.pending_pickup_mandal,
                b.pending_pickup_district,
                b.pending_pickup_pin_code,
                b.pending_pickup_latitude,
                b.pending_pickup_longitude,
                b.pickup_confirmed_at,
                b.cancelled_at,
                b.handover_completed_at,
                b.return_completed_at,
                b.assisted_by_user_id,
                b.booking_source,
                b.delivery_preference,
                b.assistance_notes,
                b.created_at,
                b.updated_at,

                e.id AS equipment_id,
                e.name AS equipment_name,
                e.equipment_type,
                e.location_id AS equipment_location_id,

                f.id AS farmer_id,
                fu.full_name AS farmer_name,
                fu.phone AS farmer_phone,
                fu.email AS farmer_email,

                o.id AS owner_id,
                ou.full_name AS owner_name,
                ou.phone AS owner_phone,
                ou.email AS owner_email,

                COALESCE(aa_assist.public_name, au.full_name) AS assisted_by_name,
                COALESCE(aa_assist.official_phone, au.phone) AS assisted_by_phone

             FROM bookings b
             JOIN equipment e ON b.equipment_id = e.id
             JOIN farmers f ON b.farmer_id = f.id
             JOIN users fu ON f.user_id = fu.id
             JOIN owners o ON e.owner_id = o.id
             JOIN users ou ON o.user_id = ou.id
             LEFT JOIN users au ON b.assisted_by_user_id = au.id
             LEFT JOIN area_admins aa_assist ON aa_assist.user_id = au.id
             ${whereClause}
             ORDER BY b.created_at DESC
             LIMIT ? OFFSET ?`,
            [...params, limitNum, offset]
        );

        return res.status(200).json({
            success: true,
            pagination: {
                page: pageNum,
                limit: limitNum,
                total,
                totalPages: Math.ceil(total / limitNum)
            },
            count: bookings.length,
            data: bookings.map((b) => applyBookingPickupPrivacy(b, role))
        });
    } catch (error) {
        console.error("Get all bookings error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to get bookings"
        });
    }
};

/**
 * Farmer confirms the updated pickup location proposed by the owner after booking acceptance.
 * PATCH /api/bookings/:bookingId/confirm-pickup-location
 */
export const confirmBookingPickupLocation = async (req, res) => {
    const connection = await pool.getConnection();
    try {
        const { bookingId } = req.params;
        await connection.beginTransaction();

        const [rows] = await connection.query(
            `SELECT b.id, b.status, b.pickup_change_pending,
                    b.pending_pickup_address, b.pending_pickup_village, b.pending_pickup_mandal,
                    b.pending_pickup_district, b.pending_pickup_pin_code,
                    b.pending_pickup_latitude, b.pending_pickup_longitude,
                    f.user_id AS farmer_user_id,
                    o.user_id AS owner_user_id,
                    e.name AS equipment_name
             FROM bookings b
             JOIN farmers f ON b.farmer_id = f.id
             JOIN equipment e ON b.equipment_id = e.id
             JOIN owners o ON e.owner_id = o.id
             WHERE b.id = ?
             FOR UPDATE`,
            [bookingId]
        );

        if (rows.length === 0) {
            await connection.rollback();
            return res.status(404).json({ success: false, message: "Booking not found" });
        }

        const booking = rows[0];
        if (booking.farmer_user_id !== req.user.id) {
            await connection.rollback();
            return res.status(403).json({
                success: false,
                message: "You are not authorized to confirm pickup location for this booking"
            });
        }

        if (!["ACCEPTED", "CONFIRMED"].includes(booking.status)) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: "Pickup location confirmation is only available for accepted or confirmed bookings"
            });
        }

        if (!booking.pickup_change_pending) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: "There is no pending pickup location change to confirm"
            });
        }

        await connection.query(
            `UPDATE bookings
             SET pickup_address = pending_pickup_address,
                 pickup_village = pending_pickup_village,
                 pickup_mandal = pending_pickup_mandal,
                 pickup_district = pending_pickup_district,
                 pickup_pin_code = pending_pickup_pin_code,
                 pickup_latitude = pending_pickup_latitude,
                 pickup_longitude = pending_pickup_longitude,
                 pickup_change_pending = 0,
                 pending_pickup_address = NULL,
                 pending_pickup_village = NULL,
                 pending_pickup_mandal = NULL,
                 pending_pickup_district = NULL,
                 pending_pickup_pin_code = NULL,
                 pending_pickup_latitude = NULL,
                 pending_pickup_longitude = NULL,
                 pickup_confirmed_at = NOW()
             WHERE id = ?`,
            [bookingId]
        );

        await connection.commit();

        if (booking.owner_user_id) {
            await createNotification({
                userId: booking.owner_user_id,
                title: `Farmer Confirmed New Pickup Location (#${bookingId})`,
                titleTe: `రైతు కొత్త చిరునామాను నిర్ధారించారు (#${bookingId})`,
                message: `Farmer confirmed the updated pickup location for ${booking.equipment_name}.`,
                messageTe: `${booking.equipment_name} కోసం మారిన కొత్త చిరునామాను రైతు నిర్ధారించారు.`,
                notificationType: "PICKUP_LOCATION_CONFIRMED",
                category: "BOOKING",
                priority: "INFO",
                relatedEntityType: "BOOKING",
                relatedEntityId: Number(bookingId),
                actionUrl: "/owner/bookings",
                dedupKey: `bk-pickup-conf-${bookingId}-${Date.now()}`
            });
        }

        await logSecurityEvent({
            userId: req.user.id,
            actorRole: req.user.role,
            eventType: "PICKUP_LOCATION_CONFIRMED",
            severity: "INFO",
            entityType: "BOOKING",
            entityId: Number(bookingId),
            ipAddress: extractClientIp(req),
            details: `Farmer confirmed updated pickup location for booking #${bookingId}`
        });

        return res.status(200).json({
            success: true,
            message: "New pickup location confirmed successfully",
            data: {
                bookingId: Number(bookingId),
                pickup_address: booking.pending_pickup_address,
                pickup_village: booking.pending_pickup_village,
                pickup_mandal: booking.pending_pickup_mandal,
                pickup_district: booking.pending_pickup_district,
                pickup_pin_code: booking.pending_pickup_pin_code,
                pickup_latitude: booking.pending_pickup_latitude,
                pickup_longitude: booking.pending_pickup_longitude,
                pickup_change_pending: false
            }
        });
    } catch (error) {
        await connection.rollback();
        console.error("Confirm pickup location error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to confirm pickup location"
        });
    } finally {
        connection.release();
    }
};