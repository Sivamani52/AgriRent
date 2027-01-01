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
import { checkDriverAvailabilityForDates, calculateBookingPriceBreakdown } from "../utils/driverAvailabilityHelper.js";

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
            booking_type,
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
            const { rows: farmerRows } = await pool.query(
                `SELECT id, location_id
                 FROM farmers
                 WHERE user_id = $1`,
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
            const { rows: farmerRows } = await pool.query(
                `SELECT f.id, f.user_id, f.location_id,
                        (SELECT area_admin_id FROM area_admin_assignments aaa WHERE aaa.user_id = f.user_id AND aaa.status = 'ACTIVE' LIMIT 1) AS assigned_area_admin_id
                 FROM farmers f
                 WHERE f.id = $1`,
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

        const connection = await pool.connect();
        try {
            await connection.query("BEGIN");

            const { rows: equipment } = await connection.query(
                `SELECT
                    e.id,
                    e.name,
                    e.price_per_day,
                    e.status,
                    e.verification_status,
                    e.location_id,
                    e.owner_id,
                    e.driver_service_available,
                    e.driver_charge,
                    e.driver_charge_type,
                    e.driver_count,
                    e.driver_unavailable_dates,
                    ou.id AS owner_user_id,
                    ou.email AS owner_email,
                    ou.phone AS owner_phone,
                    ou.full_name AS owner_name
                 FROM equipment e
                 JOIN owners o ON e.owner_id = o.id
                 JOIN users ou ON o.user_id = ou.id
                 WHERE e.id = $1
                 FOR UPDATE OF e`,
                [equipment_id]
            );

            if (equipment.length === 0) {
                await connection.query("ROLLBACK");
                return res.status(404).json({
                    success: false,
                    message: "Equipment not found"
                });
            }

            const selectedEquipment = equipment[0];

            // Restrict Area Admin from booking equipment outside their assigned area
            if (req.user.role === "AREA_ADMIN" && req.user.location_id) {
                if (selectedEquipment.location_id && selectedEquipment.location_id !== req.user.location_id) {
                    await connection.query("ROLLBACK");
                    return res.status(403).json({
                        success: false,
                        message: "Area Admin cannot book equipment outside their assigned area"
                    });
                }
            }

            if (selectedEquipment.verification_status !== "VERIFIED") {
                await connection.query("ROLLBACK");
                return res.status(400).json({
                    success: false,
                    message: "Equipment is not verified"
                });
            }

            if (selectedEquipment.status !== "AVAILABLE") {
                await connection.query("ROLLBACK");
                return res.status(400).json({
                    success: false,
                    message: "Equipment is not currently available"
                });
            }

            // Lock and check overlapping bookings inside the transaction
            const { rows: overlappingBookings } = await connection.query(
                `SELECT id
                 FROM bookings
                 WHERE equipment_id = $1
                 AND status IN (
                    'PENDING',
                    'ACCEPTED',
                    'CONFIRMED',
                    'IN_PROGRESS'
                 )
                 AND start_date < $2
                 AND end_date > $3
                 FOR UPDATE`,
                [
                    equipment_id,
                    end_date,
                    start_date
                ]
            );

            if (overlappingBookings.length > 0) {
                await connection.query("ROLLBACK");
                return res.status(409).json({
                    success: false,
                    message: "Equipment is already booked for the selected dates"
                });
            }

            const rawBookingType = String(booking_type || "EQUIPMENT_ONLY").trim().toUpperCase();
            if (!["EQUIPMENT_ONLY", "EQUIPMENT_WITH_DRIVER"].includes(rawBookingType)) {
                await connection.query("ROLLBACK");
                return res.status(400).json({
                    success: false,
                    message: "booking_type must be EQUIPMENT_ONLY or EQUIPMENT_WITH_DRIVER"
                });
            }
            const includeDriver = rawBookingType === "EQUIPMENT_WITH_DRIVER";

            const pricePerDay = Number(selectedEquipment.price_per_day);
            if (!pricePerDay || pricePerDay <= 0) {
                await connection.query("ROLLBACK");
                return res.status(400).json({
                    success: false,
                    message: "Equipment does not have a valid daily rental price"
                });
            }

            if (includeDriver) {
                const driverCheck = await checkDriverAvailabilityForDates({
                    equipmentRow: selectedEquipment,
                    startDate: start_date,
                    endDate: end_date,
                    connection,
                    forUpdate: true
                });
                if (!driverCheck.provided) {
                    await connection.query("ROLLBACK");
                    return res.status(400).json({
                        success: false,
                        message: "Driver service is not provided by this Owner."
                    });
                }
                if (!driverCheck.available) {
                    await connection.query("ROLLBACK");
                    return res.status(409).json({
                        success: false,
                        message: driverCheck.message || "No driver available for these dates."
                    });
                }
            }

            const pricing = calculateBookingPriceBreakdown({
                pricePerDay,
                startDate: start_date,
                endDate: end_date,
                includeDriver,
                driverCharge: selectedEquipment.driver_charge,
                driverChargeType: selectedEquipment.driver_charge_type
            });

            const rentalDays = pricing.rentalDays;
            const equipmentRentalAmount = pricing.equipmentRentalAmount;
            const driverChargeAmount = pricing.driverChargeAmount;
            const totalAmount = pricing.totalAmount;
            const advanceAmount = pricing.advanceAmount;
            const driverAssignmentStatus = includeDriver ? "PENDING_ASSIGNMENT" : "NOT_REQUIRED";

            const bookingSource = assistedByUserId ? "AREA_ADMIN_ASSISTED" : "SELF";
            const ALLOWED_DELIVERY_PREFS = ["SELF_PICKUP", "OWNER_DELIVERY", "AREA_HUB_PICKUP"];
            const rawPref = String(delivery_preference || "SELF_PICKUP").trim().toUpperCase();
            const normalizedDeliveryPref = ALLOWED_DELIVERY_PREFS.includes(rawPref) ? rawPref : "SELF_PICKUP";
            const rawNotes = assistance_notes !== undefined ? assistance_notes : notes;
            const normalizedNotes = rawNotes ? String(rawNotes).trim().slice(0, 1000) : null;

            const result = await connection.query(
                `INSERT INTO bookings (
                    equipment_id,
                    farmer_id,
                    assisted_by_user_id,
                    booking_source,
                    booking_type,
                    equipment_rental_amount,
                    driver_charge_amount,
                    driver_charge_type,
                    driver_assignment_status,
                    delivery_preference,
                    assistance_notes,
                    start_date,
                    end_date,
                    price_per_day,
                    total_amount,
                    advance_amount,
                    status
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, 'PENDING')
                RETURNING id`,
                [
                    equipment_id,
                    effectiveFarmerId,
                    assistedByUserId,
                    bookingSource,
                    rawBookingType,
                    equipmentRentalAmount,
                    driverChargeAmount,
                    includeDriver ? pricing.driverChargeType : null,
                    driverAssignmentStatus,
                    normalizedDeliveryPref,
                    normalizedNotes,
                    start_date,
                    end_date,
                    pricePerDay,
                    totalAmount,
                    advanceAmount
                ]
            );
            const newBookingId = result.rows[0].id;

            if (includeDriver) {
                await connection.query(
                    `INSERT INTO booking_driver_history (booking_id, action_type, actor_user_id, details)
                     VALUES ($1, 'DRIVER_REQUESTED', $2, $3)`,
                    [
                        newBookingId,
                        req.user.id,
                        `Driver service requested (${pricing.driverChargeType}, ₹${driverChargeAmount})`
                    ]
                );
            }

            await connection.query("COMMIT");

            sendBookingRequestEmail({
                ownerEmail: selectedEquipment.owner_email,
                ownerName: selectedEquipment.owner_name,
                equipmentName: selectedEquipment.name,
                bookingId: newBookingId,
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
                        ? `Your Booking Request Has Been Submitted (#${newBookingId})`
                        : `Booking Request Sent (#${newBookingId})`,
                    titleTe: isAssisted
                        ? `మీ సహాయ బుకింగ్ అభ్యర్థన పంపబడింది (#${newBookingId})`
                        : `బుకింగ్ అభ్యర్థన పంపబడింది (#${newBookingId})`,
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
                    relatedEntityId: newBookingId,
                    actionUrl: "/farmer/bookings",
                    dedupKey: `bk-sub-frm-${newBookingId}`
                }));
            }

            if (selectedEquipment.owner_user_id) {
                const driverReqText = includeDriver ? ` + Driver Service (₹${driverChargeAmount})` : "";
                notifTasks.push(createNotification({
                    userId: selectedEquipment.owner_user_id,
                    title: includeDriver
                        ? `New Driver + Equipment Request (#${newBookingId})`
                        : isAssisted
                            ? `New Assisted Booking Request (#${newBookingId})`
                            : `New Booking Request (#${newBookingId})`,
                    titleTe: `కొత్త బుకింగ్ అభ్యర్థన (#${newBookingId})`,
                    message: isAssisted
                        ? `Booking created with Area Admin assistance for ${selectedEquipment.name}${driverReqText} (${start_date} to ${end_date}). Please accept or reject.`
                        : `A farmer requested ${selectedEquipment.name}${driverReqText} (${start_date} to ${end_date}). Please accept or reject.`,
                    messageTe: isAssisted
                        ? `ఏరియా అడ్మిన్ సహాయంతో ${selectedEquipment.name} బుకింగ్ అభ్యర్థన పంపబడింది. దయచేసి ఆమోదించండి లేదా తిరస్కరించండి.`
                        : `ఒక రైతు ${selectedEquipment.name} (${start_date} నుండి ${end_date} వరకు) బుకింగ్ అడిగారు. దయచేసి ఆమోదించండి లేదా తిరస్కరించండి.`,
                    notificationType: includeDriver ? "DRIVER_BOOKING_REQUEST" : "BOOKING_REQUEST_RECEIVED",
                    category: "BOOKING",
                    priority: "ACTION",
                    relatedEntityType: "BOOKING",
                    relatedEntityId: newBookingId,
                    actionUrl: "/owner/bookings?tab=requests",
                    dedupKey: `bk-sub-own-${newBookingId}`
                }));
            }

            if (assistedByUserId && selectedEquipment.location_id) {
                notifTasks.push(notifyLocationAreaAdmins(selectedEquipment.location_id, {
                    title: `Assisted Booking Created (#${newBookingId})`,
                    titleTe: `సహాయ బుకింగ్ నమోదు చేయబడింది (#${newBookingId})`,
                    message: `Assisted booking for ${selectedEquipment.name} was submitted and is awaiting owner reply.`,
                    messageTe: `${selectedEquipment.name} కోసం సహాయ బుకింగ్ పంపబడింది. యజమాని సమాధానం కోసం వేచి ఉంది.`,
                    notificationType: "ASSISTED_BOOKING_CREATED",
                    category: "BOOKING",
                    priority: "INFO",
                    relatedEntityType: "BOOKING",
                    relatedEntityId: newBookingId,
                    actionUrl: "/area-admin/bookings",
                    dedupKey: `bk-sub-aa-${newBookingId}`
                }));
            }
            if (notifTasks.length > 0) await Promise.allSettled(notifTasks);

            await monitorBookingBurst({
                farmerId: effectiveFarmerId,
                farmerUserId: effectiveFarmerUserId,
                equipmentId: equipment_id,
                bookingId: newBookingId,
                ipAddress: extractClientIp(req)
            });

            return res.status(201).json({
                success: true,
                message: "Booking request created successfully",
                data: {
                    bookingId: newBookingId,
                    equipmentId: Number(equipment_id),
                    farmerId: Number(effectiveFarmerId),
                    assistedByUserId: assistedByUserId ? Number(assistedByUserId) : null,
                    bookingSource,
                    bookingType: rawBookingType,
                    equipmentRentalAmount,
                    driverChargeAmount,
                    driverChargeType: includeDriver ? pricing.driverChargeType : null,
                    driverAssignmentStatus,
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
            try {
                await connection.query("ROLLBACK");
            } catch {
                // ignore
            }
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
    const connection = await pool.connect();
    try {
        await connection.query("BEGIN");

        const { bookingId } = req.params;

        // Retrieve authenticated owner profile
        const { rows: ownerRows } = await connection.query(
            `SELECT id
             FROM owners
             WHERE user_id = $1`,
            [req.user.id]
        );

        if (ownerRows.length === 0) {
            await connection.query("ROLLBACK");
            return res.status(403).json({
                success: false,
                message: "Owner profile not found"
            });
        }

        const authenticatedOwnerId = ownerRows[0].id;

        const { rows: bookings } = await connection.query(
            `SELECT
                b.id,
                b.equipment_id,
                b.status,
                b.booking_type,
                b.start_date,
                b.end_date,
                b.driver_charge_amount,
                b.advance_amount,
                b.created_at,
                (b.created_at <= NOW() - INTERVAL '4 hours') AS is_expired,
                e.status AS equipment_status,
                e.name AS equipment_name,
                e.owner_id,
                e.driver_service_available,
                e.driver_charge,
                e.driver_charge_type,
                e.driver_count,
                e.driver_unavailable_dates,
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
             WHERE b.id = $1
             FOR UPDATE OF b`,
            [bookingId]
        );

        if (bookings.length === 0) {
            await connection.query("ROLLBACK");
            return res.status(404).json({
                success: false,
                message: "Booking not found"
            });
        }

        const booking = bookings[0];

        // Equipment ownership validation: Owner can only accept bookings for their own equipment
        if (booking.owner_id !== authenticatedOwnerId) {
            await connection.query("ROLLBACK");
            return res.status(403).json({
                success: false,
                message: "You are not authorized to accept bookings for equipment you do not own"
            });
        }

        if (booking.status !== "PENDING") {
            await connection.query("ROLLBACK");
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
                 WHERE id = $1 AND status = 'PENDING'`,
                [bookingId]
            );
            await connection.query("COMMIT");

            return res.status(400).json({
                success: false,
                message: "Booking acceptance deadline has expired. This booking has been cancelled."
            });
        }

        if (booking.equipment_status !== "AVAILABLE") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Equipment is no longer available"
            });
        }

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

        let assignedDriverId = null;
        let assignedDriverLabel = null;
        let nextDriverStatus = "NOT_REQUIRED";

        if (booking.booking_type === "EQUIPMENT_WITH_DRIVER") {
            const driverCheck = await checkDriverAvailabilityForDates({
                equipmentRow: booking,
                startDate: booking.start_date,
                endDate: booking.end_date,
                excludeBookingId: booking.id,
                connection,
                forUpdate: true
            });
            if (!driverCheck.available) {
                await connection.query("ROLLBACK");
                return res.status(409).json({
                    success: false,
                    message: "Cannot accept driver booking: No driver available for these dates."
                });
            }

            if (driverCheck.candidateDriver) {
                assignedDriverId = driverCheck.candidateDriver.id;
                assignedDriverLabel = driverCheck.candidateDriver.driver_label;
            } else {
                const insVirtual = await connection.query(
                    `INSERT INTO owner_drivers (owner_id, driver_label, experience_summary, is_active)
                     VALUES ($1, 'Assigned Operator #1', 'Owner-provided equipment operator', TRUE)
                     RETURNING id`,
                    [booking.owner_id]
                );
                assignedDriverId = insVirtual.rows[0].id;
                assignedDriverLabel = "Assigned Operator #1";
            }
            nextDriverStatus = "ASSIGNED";
        }

        await connection.query(
            `UPDATE bookings
            SET status = 'ACCEPTED',
                payment_deadline = NOW() + INTERVAL '6 hours',
                pickup_address = $1,
                pickup_village = $2,
                pickup_mandal = $3,
                pickup_district = $4,
                pickup_pin_code = $5,
                pickup_latitude = $6,
                pickup_longitude = $7,
                pickup_change_pending = FALSE,
                assigned_driver_id = $8,
                driver_assigned_label = $9,
                driver_assignment_status = $10,
                driver_updated_at = NOW()
            WHERE id = $11`,
            [
                snapAddress,
                snapVillage,
                snapMandal,
                snapDistrict,
                snapPin,
                snapLat,
                snapLng,
                assignedDriverId,
                assignedDriverLabel,
                nextDriverStatus,
                bookingId
            ]
        );

        if (nextDriverStatus === "ASSIGNED") {
            await connection.query(
                `INSERT INTO booking_driver_history (booking_id, action_type, actor_user_id, details)
                 VALUES ($1, 'DRIVER_ASSIGNED', $2, $3)`,
                [bookingId, req.user.id, `Driver "${assignedDriverLabel}" assigned on booking acceptance`]
            );
        }

        await connection.query("COMMIT");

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
                title: nextDriverStatus === "ASSIGNED"
                    ? `Booking & Driver Confirmed — Pickup Ready (#${bookingId})`
                    : `Booking Accepted — Pickup Location Ready (#${bookingId})`,
                titleTe: `బుకింగ్ ఆమోదించబడింది — యంత్రం తీసుకునే చిరునామా (#${bookingId})`,
                message: nextDriverStatus === "ASSIGNED"
                    ? `Your booking with driver (${assignedDriverLabel}) has been accepted! Pay the 20% advance and view pickup location.`
                    : `Your booking has been accepted. You can now view the equipment pickup location.`,
                messageTe: `మీ బుకింగ్ ఆమోదించబడింది. ఇప్పుడు మీరు యంత్రం తీసుకునే చిరునామాను చూడవచ్చు.`,
                notificationType: nextDriverStatus === "ASSIGNED" ? "DRIVER_BOOKING_CONFIRMED" : "BOOKING_ACCEPTED",
                category: "BOOKING",
                priority: "ACTION",
                relatedEntityType: "BOOKING",
                relatedEntityId: Number(bookingId),
                actionUrl: `/farmer/bookings?booking_id=${bookingId}`,
                dedupKey: `bk-acc-${bookingId}`
            });
        }

        return res.status(200).json({
            success: true,
            message: "Booking accepted successfully",
            data: {
                bookingId: Number(bookingId),
                status: "ACCEPTED",
                bookingType: booking.booking_type,
                assignedDriverId,
                driverAssignedLabel: assignedDriverLabel,
                driverAssignmentStatus: nextDriverStatus
            }
        });

    } catch (error) {
        try {
            await connection.query("ROLLBACK");
        } catch {
            // ignore
        }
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
    const connection = await pool.connect();
    try {
        const { bookingId } = req.params;
        const { reason } = req.body;

        if (!reason || reason.trim() === "") {
            return res.status(400).json({
                success: false,
                message: "Rejection reason is required"
            });
        }

        await connection.query("BEGIN");

        // Retrieve authenticated owner profile
        const { rows: ownerRows } = await connection.query(
            `SELECT id
             FROM owners
             WHERE user_id = $1`,
            [req.user.id]
        );

        if (ownerRows.length === 0) {
            await connection.query("ROLLBACK");
            return res.status(403).json({
                success: false,
                message: "Owner profile not found"
            });
        }

        const authenticatedOwnerId = ownerRows[0].id;

        const { rows: bookings } = await connection.query(
            `SELECT
                b.id,
                b.status,
                (b.created_at <= NOW() - INTERVAL '4 hours') AS is_expired,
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
             WHERE b.id = $1
             FOR UPDATE OF b`,
            [bookingId]
        );

        if (bookings.length === 0) {
            await connection.query("ROLLBACK");
            return res.status(404).json({
                success: false,
                message: "Booking not found"
            });
        }

        const booking = bookings[0];

        // Equipment ownership validation: Owner can only reject bookings for their own equipment
        if (booking.owner_id !== authenticatedOwnerId) {
            await connection.query("ROLLBACK");
            return res.status(403).json({
                success: false,
                message: "You are not authorized to reject bookings for equipment you do not own"
            });
        }

        if (booking.status !== "PENDING") {
            await connection.query("ROLLBACK");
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
                 WHERE id = $1 AND status = 'PENDING'`,
                [bookingId]
            );
            await connection.query("COMMIT");

            return res.status(400).json({
                success: false,
                message: "Booking acceptance deadline has expired. This booking has been cancelled."
            });
        }

        await connection.query(
            `UPDATE bookings
             SET status = 'REJECTED',
                 cancellation_reason = $1
             WHERE id = $2`,
            [reason.trim(), bookingId]
        );

        await connection.query("COMMIT");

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
        try {
            await connection.query("ROLLBACK");
        } catch {
            // ignore
        }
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
    const connection = await pool.connect();
    try {
        const { bookingId } = req.params;
        const { reason } = req.body || {};

        await connection.query("BEGIN");

        const { rows: bookings } = await connection.query(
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
             WHERE b.id = $1
             FOR UPDATE OF b`,
            [bookingId]
        );

        if (bookings.length === 0) {
            await connection.query("ROLLBACK");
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
            await connection.query("ROLLBACK");
            return res.status(403).json({
                success: false,
                message: "You are not authorized to cancel this booking"
            });
        }

        // Validate status: Only PENDING or ACCEPTED bookings can be cancelled
        if (booking.status === "CANCELLED") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "This booking is already cancelled"
            });
        }

        if (booking.status !== "PENDING" && booking.status !== "ACCEPTED") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: `Cannot cancel a booking in '${booking.status}' status`
            });
        }

        const cancellationReason = (reason && reason.trim()) || "Cancelled by user";

        await connection.query(
            `UPDATE bookings
             SET status = 'CANCELLED',
                 cancellation_reason = $1,
                 cancelled_at = CURRENT_TIMESTAMP
             WHERE id = $2`,
            [cancellationReason, bookingId]
        );

        // If there was an active payment, mark refund required
        await connection.query(
            `UPDATE booking_payments
             SET status = 'PAYMENT_REJECTED',
                 refund_status = 'REFUND_REQUIRED',
                 refund_required_at = CURRENT_TIMESTAMP,
                 refund_deadline = CURRENT_TIMESTAMP + INTERVAL '24 hours'
             WHERE booking_id = $1 AND status = 'PAYMENT_PENDING'`,
            [bookingId]
        );

        await connection.query("COMMIT");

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
        try {
            await connection.query("ROLLBACK");
        } catch {
            // ignore
        }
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

        const { rows: bookings } = await pool.query(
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
                b.booking_type,
                b.equipment_rental_amount,
                b.driver_charge_amount,
                b.driver_charge_type,
                b.assigned_driver_id,
                b.driver_assignment_status,
                b.driver_assigned_label,
                b.driver_status_notes,
                b.driver_updated_at,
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

             WHERE b.id = $1`,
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

        const { rows: driverHistory } = await pool.query(
            `SELECT id, action_type, actor_user_id, details, created_at
             FROM booking_driver_history
             WHERE booking_id = $1
             ORDER BY created_at DESC, id DESC`,
            [bookingId]
        );

        const scoped = applyBookingPickupPrivacy(applyOwnerPayoutScoping(bookingData, role), role);
        return res.status(200).json({
            success: true,
            data: {
                ...scoped,
                driver_history: driverHistory
            }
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

        const { rows: farmerRows } = await pool.query(
            `SELECT id, user_id, location_id
             FROM farmers
             WHERE id = $1`,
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

        const { rows: bookings } = await pool.query(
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
                b.booking_type,
                b.equipment_rental_amount,
                b.driver_charge_amount,
                b.driver_charge_type,
                b.assigned_driver_id,
                b.driver_assignment_status,
                b.driver_assigned_label,
                b.driver_status_notes,
                b.driver_updated_at,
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

             WHERE b.farmer_id = $1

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

        const { rows: ownerRows } = await pool.query(
            `SELECT id, user_id, location_id
             FROM owners
             WHERE id = $1`,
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

        const { rows: bookings } = await pool.query(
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
                b.booking_type,
                b.equipment_rental_amount,
                b.driver_charge_amount,
                b.driver_charge_type,
                b.assigned_driver_id,
                b.driver_assignment_status,
                b.driver_assigned_label,
                b.driver_status_notes,
                b.driver_updated_at,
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

             WHERE e.owner_id = $1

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
                params.push(adminLocationId, adminLocationId, adminLocationId, userId);
                conditions.push(`(e.location_id = $${params.length - 3} OR f.location_id = $${params.length - 2} OR o.location_id = $${params.length - 1} OR b.assisted_by_user_id = $${params.length})`);
            } else {
                params.push(userId);
                conditions.push(`b.assisted_by_user_id = $${params.length}`);
            }
        }

        // Query Filters
        if (status) {
            params.push(status);
            conditions.push(`b.status = $${params.length}`);
        }
        if (farmer_id) {
            params.push(farmer_id);
            conditions.push(`b.farmer_id = $${params.length}`);
        }
        if (owner_id) {
            params.push(owner_id);
            conditions.push(`e.owner_id = $${params.length}`);
        }
        if (equipment_id) {
            params.push(equipment_id);
            conditions.push(`b.equipment_id = $${params.length}`);
        }
        if (start_date) {
            params.push(start_date);
            conditions.push(`b.start_date >= $${params.length}`);
        }
        if (end_date) {
            params.push(end_date);
            conditions.push(`b.end_date <= $${params.length}`);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

        // Count query
        const { rows: countResult } = await pool.query(
            `SELECT COUNT(b.id)::int AS total
             FROM bookings b
             JOIN equipment e ON b.equipment_id = e.id
             JOIN farmers f ON b.farmer_id = f.id
             JOIN owners o ON e.owner_id = o.id
             ${whereClause}`,
            params
        );
        const total = countResult[0].total;

        // Data query
        const { rows: bookings } = await pool.query(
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
                b.booking_type,
                b.equipment_rental_amount,
                b.driver_charge_amount,
                b.driver_charge_type,
                b.assigned_driver_id,
                b.driver_assignment_status,
                b.driver_assigned_label,
                b.driver_status_notes,
                b.driver_updated_at,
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
             LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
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
    const connection = await pool.connect();
    try {
        const { bookingId } = req.params;
        await connection.query("BEGIN");

        const { rows } = await connection.query(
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
             WHERE b.id = $1
             FOR UPDATE OF b`,
            [bookingId]
        );

        if (rows.length === 0) {
            await connection.query("ROLLBACK");
            return res.status(404).json({ success: false, message: "Booking not found" });
        }

        const booking = rows[0];
        if (booking.farmer_user_id !== req.user.id) {
            await connection.query("ROLLBACK");
            return res.status(403).json({
                success: false,
                message: "You are not authorized to confirm pickup location for this booking"
            });
        }

        if (!["ACCEPTED", "CONFIRMED"].includes(booking.status)) {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Pickup location confirmation is only available for accepted or confirmed bookings"
            });
        }

        if (!booking.pickup_change_pending) {
            await connection.query("ROLLBACK");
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
                 pickup_change_pending = FALSE,
                 pending_pickup_address = NULL,
                 pending_pickup_village = NULL,
                 pending_pickup_mandal = NULL,
                 pending_pickup_district = NULL,
                 pending_pickup_pin_code = NULL,
                 pending_pickup_latitude = NULL,
                 pending_pickup_longitude = NULL,
                 pickup_confirmed_at = NOW()
             WHERE id = $1`,
            [bookingId]
        );

        await connection.query("COMMIT");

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
        try {
            await connection.query("ROLLBACK");
        } catch {
            // ignore
        }
        console.error("Confirm pickup location error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to confirm pickup location"
        });
    } finally {
        connection.release();
    }
};

/**
 * Farmer updates booking dates (rechecks equipment + driver availability and recalculates pricing & 20% advance).
 * PATCH /api/bookings/:bookingId/dates
 */
export const updateBookingDates = async (req, res) => {
    const connection = await pool.connect();
    try {
        const { bookingId } = req.params;
        const { start_date, end_date, booking_type } = req.body || {};

        if (!start_date || !end_date) {
            return res.status(400).json({ success: false, message: "start_date and end_date are required" });
        }

        const startDate = new Date(start_date);
        const endDate = new Date(end_date);
        if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) {
            return res.status(400).json({ success: false, message: "End date must be after start date" });
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (startDate < today) {
            return res.status(400).json({ success: false, message: "Start date cannot be in the past" });
        }

        await connection.query("BEGIN");

        const { rows } = await connection.query(
            `SELECT b.*, f.user_id AS farmer_user_id,
                    e.owner_id, e.name AS equipment_name, e.price_per_day AS current_price_per_day,
                    e.driver_service_available, e.driver_charge, e.driver_charge_type,
                    e.driver_count, e.driver_unavailable_dates,
                    ou.id AS owner_user_id
             FROM bookings b
             JOIN farmers f ON b.farmer_id = f.id
             JOIN equipment e ON b.equipment_id = e.id
             JOIN owners o ON e.owner_id = o.id
             JOIN users ou ON o.user_id = ou.id
             WHERE b.id = $1
             FOR UPDATE OF b`,
            [bookingId]
        );
        if (rows.length === 0) {
            await connection.query("ROLLBACK");
            return res.status(404).json({ success: false, message: "Booking not found" });
        }
        const bk = rows[0];

        if (req.user.role === "FARMER" && bk.farmer_user_id !== req.user.id) {
            await connection.query("ROLLBACK");
            return res.status(403).json({ success: false, message: "Not authorized to modify this booking" });
        }
        if (!["PENDING", "ACCEPTED"].includes(bk.status)) {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Booking dates can only be changed while PENDING or ACCEPTED before payment verification"
            });
        }

        const { rows: verifiedPay } = await connection.query(
            `SELECT id FROM booking_payments WHERE booking_id = $1 AND status IN ('PAYMENT_PENDING', 'PAYMENT_VERIFIED')`,
            [bookingId]
        );
        if (verifiedPay.length > 0) {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Cannot change booking dates after payment has been submitted"
            });
        }

        const { rows: eqOverlap } = await connection.query(
            `SELECT id FROM bookings
             WHERE equipment_id = $1
               AND id != $2
               AND status IN ('PENDING', 'ACCEPTED', 'CONFIRMED', 'IN_PROGRESS')
               AND start_date < $3 AND end_date > $4
             FOR UPDATE`,
            [bk.equipment_id, bookingId, end_date, start_date]
        );
        if (eqOverlap.length > 0) {
            await connection.query("ROLLBACK");
            return res.status(409).json({
                success: false,
                message: "Equipment is already booked for those updated dates"
            });
        }

        const requestedType = booking_type ? String(booking_type).trim().toUpperCase() : bk.booking_type;
        if (!["EQUIPMENT_ONLY", "EQUIPMENT_WITH_DRIVER"].includes(requestedType)) {
            await connection.query("ROLLBACK");
            return res.status(400).json({ success: false, message: "Invalid booking_type" });
        }
        const includeDriver = requestedType === "EQUIPMENT_WITH_DRIVER";

        let assignedDriverId = bk.assigned_driver_id;
        let assignedLabel = bk.driver_assigned_label;
        let nextDriverStatus = includeDriver ? "PENDING_ASSIGNMENT" : "NOT_REQUIRED";

        if (includeDriver) {
            const driverCheck = await checkDriverAvailabilityForDates({
                equipmentRow: bk,
                startDate: start_date,
                endDate: end_date,
                excludeBookingId: Number(bookingId),
                connection,
                forUpdate: true
            });
            if (!driverCheck.provided) {
                await connection.query("ROLLBACK");
                return res.status(400).json({ success: false, message: "Driver service is not provided by this Owner." });
            }
            if (!driverCheck.available) {
                await connection.query("ROLLBACK");
                return res.status(409).json({ success: false, message: "No driver available for these dates." });
            }
            if (bk.status === "ACCEPTED" && driverCheck.candidateDriver) {
                assignedDriverId = driverCheck.candidateDriver.id;
                assignedLabel = driverCheck.candidateDriver.driver_label;
                nextDriverStatus = "ASSIGNED";
            } else if (bk.status === "PENDING") {
                assignedDriverId = null;
                assignedLabel = null;
                nextDriverStatus = "PENDING_ASSIGNMENT";
            }
        } else {
            assignedDriverId = null;
            assignedLabel = null;
        }

        const pricing = calculateBookingPriceBreakdown({
            pricePerDay: Number(bk.price_per_day || bk.current_price_per_day),
            startDate: start_date,
            endDate: end_date,
            includeDriver,
            driverCharge: bk.driver_charge,
            driverChargeType: bk.driver_charge_type
        });

        await connection.query(
            `UPDATE bookings
             SET start_date = $1,
                 end_date = $2,
                 booking_type = $3,
                 equipment_rental_amount = $4,
                 driver_charge_amount = $5,
                 driver_charge_type = $6,
                 total_amount = $7,
                 advance_amount = $8,
                 assigned_driver_id = $9,
                 driver_assigned_label = $10,
                 driver_assignment_status = $11,
                 driver_updated_at = NOW()
             WHERE id = $12`,
            [
                start_date,
                end_date,
                requestedType,
                pricing.equipmentRentalAmount,
                pricing.driverChargeAmount,
                includeDriver ? pricing.driverChargeType : null,
                pricing.totalAmount,
                pricing.advanceAmount,
                assignedDriverId,
                assignedLabel,
                nextDriverStatus,
                bookingId
            ]
        );

        await connection.query(
            `INSERT INTO booking_driver_history (booking_id, action_type, actor_user_id, details)
             VALUES ($1, 'DATES_CHANGED_RECHECKED', $2, $3)`,
            [bookingId, req.user.id, `Dates updated to ${start_date} -> ${end_date} (${requestedType}, Total ₹${pricing.totalAmount})`]
        );

        await connection.query("COMMIT");

        if (bk.owner_user_id) {
            await createNotification({
                userId: bk.owner_user_id,
                title: `Booking Dates Updated (#${bookingId})`,
                message: `Farmer updated Booking #${bookingId} (${bk.equipment_name}) dates to ${start_date} – ${end_date} (${requestedType}, Total ₹${pricing.totalAmount}).`,
                notificationType: "BOOKING_DATES_UPDATED",
                category: "BOOKING",
                priority: "ACTION",
                relatedEntityType: "BOOKING",
                relatedEntityId: Number(bookingId),
                actionUrl: "/owner/bookings",
                dedupKey: `bk-dt-${bookingId}-${Date.now()}`
            });
        }

        return res.status(200).json({
            success: true,
            message: "Booking dates and pricing updated successfully",
            data: {
                bookingId: Number(bookingId),
                bookingType: requestedType,
                startDate: start_date,
                endDate: end_date,
                ...pricing,
                driverAssignmentStatus: nextDriverStatus,
                driverAssignedLabel: assignedLabel
            }
        });
    } catch (error) {
        try { await connection.query("ROLLBACK"); } catch { /* ignore */ }
        console.error("updateBookingDates error:", error.message || error);
        return res.status(500).json({ success: false, message: "Failed to update booking dates" });
    } finally {
        connection.release();
    }
};

/**
 * Owner reports that assigned driver became unavailable AFTER accepting a driver booking.
 * Does NOT silently convert to EQUIPMENT_ONLY; prompts Farmer to Accept Equipment Only or Cancel.
 * POST /api/bookings/:bookingId/driver-unavailable
 */
export const reportDriverUnavailable = async (req, res) => {
    const connection = await pool.connect();
    try {
        const { bookingId } = req.params;
        const reason = String(req.body?.reason || "Assigned driver became unexpectedly unavailable").trim().slice(0, 500);

        await connection.query("BEGIN");

        const { rows } = await connection.query(
            `SELECT b.*, e.owner_id, e.name AS equipment_name, o.user_id AS owner_user_id, f.user_id AS farmer_user_id
             FROM bookings b
             JOIN equipment e ON b.equipment_id = e.id
             JOIN owners o ON e.owner_id = o.id
             JOIN farmers f ON b.farmer_id = f.id
             WHERE b.id = $1
             FOR UPDATE OF b`,
            [bookingId]
        );
        if (rows.length === 0) {
            await connection.query("ROLLBACK");
            return res.status(404).json({ success: false, message: "Booking not found" });
        }
        const bk = rows[0];
        if (bk.owner_user_id !== req.user.id) {
            await connection.query("ROLLBACK");
            return res.status(403).json({ success: false, message: "Access denied" });
        }
        if (bk.booking_type !== "EQUIPMENT_WITH_DRIVER") {
            await connection.query("ROLLBACK");
            return res.status(400).json({ success: false, message: "This booking does not include a driver" });
        }
        if (!["ACCEPTED", "CONFIRMED"].includes(bk.status)) {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Driver unavailability can only be flagged for ACCEPTED or CONFIRMED bookings"
            });
        }

        await connection.query(
            `UPDATE bookings
             SET driver_assignment_status = 'UNAVAILABLE_AFTER_BOOKING',
                 driver_status_notes = $1,
                 driver_updated_at = NOW()
             WHERE id = $2`,
            [reason, bookingId]
        );

        await connection.query(
            `INSERT INTO booking_driver_history (booking_id, action_type, actor_user_id, details)
             VALUES ($1, 'DRIVER_UNAVAILABLE', $2, $3)`,
            [bookingId, req.user.id, reason]
        );

        await connection.query("COMMIT");

        if (bk.farmer_user_id) {
            await createNotification({
                userId: bk.farmer_user_id,
                title: `Action Needed: Driver Unavailable for Booking #${bookingId}`,
                titleTe: `చర్య అవసరం: బుకింగ్ #${bookingId} డ్రైవర్ అందుబాటులో లేరు`,
                message: `Owner reported driver is unavailable for ${bk.equipment_name} (${reason}). Choose to proceed with Equipment Only (removing ₹${bk.driver_charge_amount} driver fee) or Cancel Booking.`,
                messageTe: `${bk.equipment_name} కోసం డ్రైవర్ అందుబాటులో లేరని యజమాని తెలిపారు (${reason}). డ్రైవర్ లేకుండా యంత్రం మాత్రమే తీసుకోండి లేదా బుకింగ్ రద్దు చేయండి.`,
                notificationType: "DRIVER_UNAVAILABLE_ACTION",
                category: "BOOKING",
                priority: "WARNING",
                relatedEntityType: "BOOKING",
                relatedEntityId: Number(bookingId),
                actionUrl: `/farmer/bookings?booking_id=${bookingId}`,
                dedupKey: `bk-drv-unavail-${bookingId}-${Date.now()}`
            });
        }

        return res.status(200).json({
            success: true,
            message: "Driver unavailability recorded and farmer notified to choose Equipment Only or Cancel",
            data: {
                bookingId: Number(bookingId),
                driverAssignmentStatus: "UNAVAILABLE_AFTER_BOOKING",
                reason
            }
        });
    } catch (error) {
        try { await connection.query("ROLLBACK"); } catch { /* ignore */ }
        console.error("reportDriverUnavailable error:", error.message || error);
        return res.status(500).json({ success: false, message: "Failed to record driver unavailability" });
    } finally {
        connection.release();
    }
};

/**
 * Farmer resolves post-acceptance driver unavailability by choosing ACCEPT_EQUIPMENT_ONLY or CANCEL_BOOKING.
 * POST /api/bookings/:bookingId/driver-resolution
 */
export const resolveDriverUnavailability = async (req, res) => {
    const connection = await pool.connect();
    try {
        const { bookingId } = req.params;
        const action = String(req.body?.action || "").trim().toUpperCase();
        if (!["ACCEPT_EQUIPMENT_ONLY", "CANCEL_BOOKING"].includes(action)) {
            return res.status(400).json({
                success: false,
                message: "action must be ACCEPT_EQUIPMENT_ONLY or CANCEL_BOOKING"
            });
        }

        await connection.query("BEGIN");

        const { rows } = await connection.query(
            `SELECT b.*, f.user_id AS farmer_user_id, e.owner_id, e.name AS equipment_name, o.user_id AS owner_user_id
             FROM bookings b
             JOIN farmers f ON b.farmer_id = f.id
             JOIN equipment e ON b.equipment_id = e.id
             JOIN owners o ON e.owner_id = o.id
             WHERE b.id = $1
             FOR UPDATE OF b`,
            [bookingId]
        );
        if (rows.length === 0) {
            await connection.query("ROLLBACK");
            return res.status(404).json({ success: false, message: "Booking not found" });
        }
        const bk = rows[0];
        if (bk.farmer_user_id !== req.user.id) {
            await connection.query("ROLLBACK");
            return res.status(403).json({ success: false, message: "Access denied" });
        }
        if (bk.driver_assignment_status !== "UNAVAILABLE_AFTER_BOOKING") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "No pending driver unavailability resolution on this booking"
            });
        }

        if (action === "ACCEPT_EQUIPMENT_ONLY") {
            const eqRental = Number(bk.equipment_rental_amount || (Number(bk.total_amount) - Number(bk.driver_charge_amount || 0)));
            const newAdvance = Number((eqRental * 0.2).toFixed(2));

            await connection.query(
                `UPDATE bookings
                 SET booking_type = 'EQUIPMENT_ONLY',
                     driver_charge_amount = 0.00,
                     driver_charge_type = NULL,
                     total_amount = $1,
                     advance_amount = $2,
                     assigned_driver_id = NULL,
                     driver_assigned_label = NULL,
                     driver_assignment_status = 'CANCELLED',
                     driver_updated_at = NOW()
                 WHERE id = $3`,
                [eqRental, newAdvance, bookingId]
            );
            await connection.query(
                `INSERT INTO booking_driver_history (booking_id, action_type, actor_user_id, details)
                 VALUES ($1, 'FARMER_ACCEPTED_EQUIPMENT_ONLY', $2, $3)`,
                [bookingId, req.user.id, `Farmer agreed to Equipment Only (New total ₹${eqRental})`]
            );
            await connection.query("COMMIT");

            if (bk.owner_user_id) {
                await createNotification({
                    userId: bk.owner_user_id,
                    title: `Farmer Switched Booking #${bookingId} to Equipment Only`,
                    message: `Farmer accepted Equipment Only for ${bk.equipment_name}. Driver charge removed (New Total ₹${eqRental}).`,
                    notificationType: "DRIVER_RESOLUTION_EQ_ONLY",
                    category: "BOOKING",
                    priority: "INFO",
                    relatedEntityType: "BOOKING",
                    relatedEntityId: Number(bookingId),
                    actionUrl: "/owner/bookings",
                    dedupKey: `bk-res-eq-${bookingId}-${Date.now()}`
                });
            }

            return res.status(200).json({
                success: true,
                message: "Booking updated to Equipment Only successfully",
                data: {
                    bookingId: Number(bookingId),
                    action,
                    bookingType: "EQUIPMENT_ONLY",
                    totalAmount: eqRental,
                    advanceAmount: newAdvance
                }
            });
        }

        // CANCEL_BOOKING path
        await connection.query(
            `UPDATE bookings
             SET status = 'CANCELLED',
                 driver_assignment_status = 'CANCELLED',
                 cancellation_reason = 'Cancelled by farmer after driver became unavailable',
                 cancelled_at = NOW(),
                 driver_updated_at = NOW()
             WHERE id = $1`,
            [bookingId]
        );
        await connection.query(
            `UPDATE booking_payments
             SET refund_status = 'REFUND_REQUIRED',
                 refund_required_at = NOW(),
                 refund_deadline = NOW() + INTERVAL '24 hours'
             WHERE booking_id = $1 AND status IN ('PAYMENT_PENDING', 'PAYMENT_VERIFIED')`,
            [bookingId]
        );
        await connection.query(
            `UPDATE equipment SET status = 'AVAILABLE' WHERE id = $1 AND status = 'BOOKED'`,
            [bk.equipment_id]
        );
        await connection.query(
            `INSERT INTO booking_driver_history (booking_id, action_type, actor_user_id, details)
             VALUES ($1, 'FARMER_CANCELLED_NO_DRIVER', $2, 'Farmer cancelled booking because driver became unavailable')`,
            [bookingId, req.user.id]
        );
        await connection.query("COMMIT");

        if (bk.owner_user_id) {
            await createNotification({
                userId: bk.owner_user_id,
                title: `Booking #${bookingId} Cancelled After Driver Unavailability`,
                message: `Farmer chose to cancel ${bk.equipment_name} because driver was unavailable. Process refund if advance was paid.`,
                notificationType: "DRIVER_RESOLUTION_CANCELLED",
                category: "REFUND",
                priority: "WARNING",
                relatedEntityType: "BOOKING",
                relatedEntityId: Number(bookingId),
                actionUrl: "/owner/refunds",
                dedupKey: `bk-res-can-${bookingId}-${Date.now()}`
            });
        }

        return res.status(200).json({
            success: true,
            message: "Booking cancelled cleanly and any paid advance marked for refund",
            data: { bookingId: Number(bookingId), action, status: "CANCELLED" }
        });
    } catch (error) {
        try { await connection.query("ROLLBACK"); } catch { /* ignore */ }
        console.error("resolveDriverUnavailability error:", error.message || error);
        return res.status(500).json({ success: false, message: "Failed to process driver resolution" });
    } finally {
        connection.release();
    }
};

/**
 * Owner assigns or reassigns a specific driver from their pool to a driver booking
 * PATCH /api/bookings/:bookingId/assign-driver
 */
export const assignBookingDriver = async (req, res) => {
    const connection = await pool.connect();
    try {
        const { bookingId } = req.params;
        const { driver_id } = req.body || {};
        if (!driver_id) {
            return res.status(400).json({ success: false, message: "driver_id is required" });
        }

        await connection.query("BEGIN");

        const { rows: bkRows } = await connection.query(
            `SELECT b.*, e.owner_id, e.name AS equipment_name, o.user_id AS owner_user_id, f.user_id AS farmer_user_id
             FROM bookings b
             JOIN equipment e ON b.equipment_id = e.id
             JOIN owners o ON e.owner_id = o.id
             JOIN farmers f ON b.farmer_id = f.id
             WHERE b.id = $1 FOR UPDATE OF b`,
            [bookingId]
        );
        if (bkRows.length === 0) {
            await connection.query("ROLLBACK");
            return res.status(404).json({ success: false, message: "Booking not found" });
        }
        const bk = bkRows[0];
        if (bk.owner_user_id !== req.user.id) {
            await connection.query("ROLLBACK");
            return res.status(403).json({ success: false, message: "Access denied" });
        }
        if (bk.booking_type !== "EQUIPMENT_WITH_DRIVER") {
            await connection.query("ROLLBACK");
            return res.status(400).json({ success: false, message: "Driver assignment applies only to driver bookings" });
        }

        const { rows: drvRows } = await connection.query(
            `SELECT * FROM owner_drivers WHERE id = $1 AND owner_id = $2 AND is_active = TRUE FOR UPDATE`,
            [driver_id, bk.owner_id]
        );
        if (drvRows.length === 0) {
            await connection.query("ROLLBACK");
            return res.status(404).json({ success: false, message: "Active driver not found in your pool" });
        }
        const drv = drvRows[0];

        const { rows: drvOverlap } = await connection.query(
            `SELECT id FROM bookings
             WHERE assigned_driver_id = $1 AND id != $2
               AND status IN ('ACCEPTED', 'CONFIRMED', 'IN_PROGRESS')
               AND start_date < $3 AND end_date > $4
             FOR UPDATE`,
            [drv.id, bookingId, bk.end_date, bk.start_date]
        );
        if (drvOverlap.length > 0) {
            await connection.query("ROLLBACK");
            return res.status(409).json({
                success: false,
                message: `Driver "${drv.driver_label}" is already assigned to an overlapping booking`
            });
        }

        await connection.query(
            `UPDATE bookings
             SET assigned_driver_id = $1,
                 driver_assigned_label = $2,
                 driver_assignment_status = 'ASSIGNED',
                 driver_status_notes = NULL,
                 driver_updated_at = NOW()
             WHERE id = $3`,
            [drv.id, drv.driver_label, bookingId]
        );
        await connection.query(
            `INSERT INTO booking_driver_history (booking_id, action_type, actor_user_id, details)
             VALUES ($1, 'DRIVER_ASSIGNED', $2, $3)`,
            [bookingId, req.user.id, `Driver updated to "${drv.driver_label}"`]
        );
        await connection.query("COMMIT");

        if (bk.farmer_user_id) {
            await createNotification({
                userId: bk.farmer_user_id,
                title: `Driver Updated for Booking #${bookingId}`,
                message: `Operator "${drv.driver_label}" is now assigned to your ${bk.equipment_name} booking.`,
                notificationType: "DRIVER_ASSIGNMENT_UPDATED",
                category: "BOOKING",
                priority: "INFO",
                relatedEntityType: "BOOKING",
                relatedEntityId: Number(bookingId),
                actionUrl: `/farmer/bookings?booking_id=${bookingId}`,
                dedupKey: `bk-drv-upd-${bookingId}-${drv.id}-${Date.now()}`
            });
        }

        return res.status(200).json({
            success: true,
            message: `Driver "${drv.driver_label}" assigned successfully`,
            data: { bookingId: Number(bookingId), assignedDriverId: drv.id, driverAssignedLabel: drv.driver_label }
        });
    } catch (error) {
        try { await connection.query("ROLLBACK"); } catch { /* ignore */ }
        console.error("assignBookingDriver error:", error.message || error);
        return res.status(500).json({ success: false, message: "Failed to assign driver" });
    } finally {
        connection.release();
    }
};