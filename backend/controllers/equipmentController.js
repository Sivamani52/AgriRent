import jwt from "jsonwebtoken";
import pool from "../db.js";
import cloudinary from "../config/cloudinary.js";
import { sendEquipmentStatusEmail, sendEquipmentLocationChangedEmail } from "../services/notificationService.js";
import { createNotification, notifyLocationAreaAdmins } from "../services/inAppNotificationService.js";
import { validateAndNormalizePickupInput, hasPickupLocationChanged } from "../utils/pickupLocationHelper.js";
import { parsePositiveInt } from "../utils/responseHelper.js";
import {
    normalizeUnavailableDates,
    checkDriverAvailabilityForDates,
    calculateBookingPriceBreakdown
} from "../utils/driverAvailabilityHelper.js";

function parseDriverBoolean(val) {
    if (val === true || val === 1 || val === "1" || String(val).toLowerCase() === "true" || String(val).toLowerCase() === "yes") {
        return true;
    }
    return false;
}

function validateAndNormalizeDriverInput(body = {}, existingEq = null) {
    const hasAnyDriverField = [
        "driver_service_available",
        "driver_charge",
        "driver_charge_type",
        "driver_details",
        "driver_count",
        "driver_available_schedule",
        "driver_unavailable_dates"
    ].some((k) => body[k] !== undefined);

    if (!hasAnyDriverField) {
        return { provided: false, data: null };
    }

    const enabled = body.driver_service_available !== undefined
        ? parseDriverBoolean(body.driver_service_available)
        : Boolean(existingEq?.driver_service_available);

    if (!enabled) {
        return {
            provided: true,
            data: {
                driver_service_available: false,
                driver_charge: 0,
                driver_charge_type: "PER_DAY",
                driver_details: null,
                driver_count: 1,
                driver_available_schedule: null,
                driver_unavailable_dates: JSON.stringify([])
            }
        };
    }

    const rawCharge = body.driver_charge !== undefined ? body.driver_charge : existingEq?.driver_charge;
    const charge = Number(rawCharge);
    if (!Number.isFinite(charge) || charge <= 0) {
        return { error: "Please enter a valid positive driver charge greater than 0 when driver service is enabled" };
    }

    const rawType = String(
        body.driver_charge_type !== undefined ? body.driver_charge_type : (existingEq?.driver_charge_type || "PER_DAY")
    ).trim().toUpperCase();
    if (!["PER_DAY", "PER_BOOKING"].includes(rawType)) {
        return { error: "Driver charge type must be PER_DAY or PER_BOOKING" };
    }

    const rawCount = body.driver_count !== undefined ? body.driver_count : (existingEq?.driver_count ?? 1);
    const driverCount = Math.max(1, Math.min(20, parseInt(rawCount, 10) || 1));

    const details = body.driver_details !== undefined
        ? (body.driver_details ? String(body.driver_details).trim().slice(0, 500) : null)
        : (existingEq?.driver_details || null);

    const schedule = body.driver_available_schedule !== undefined
        ? (body.driver_available_schedule ? String(body.driver_available_schedule).trim().slice(0, 300) : null)
        : (existingEq?.driver_available_schedule || null);

    const unavailableDates = body.driver_unavailable_dates !== undefined
        ? normalizeUnavailableDates(body.driver_unavailable_dates)
        : normalizeUnavailableDates(existingEq?.driver_unavailable_dates);

    return {
        provided: true,
        data: {
            driver_service_available: true,
            driver_charge: Number(charge.toFixed(2)),
            driver_charge_type: rawType,
            driver_details: details,
            driver_count: driverCount,
            driver_available_schedule: schedule,
            driver_unavailable_dates: JSON.stringify(unavailableDates)
        }
    };
}

const uploadBufferToCloudinary = (fileBuffer, resourceType) => {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: "agrirent/equipment",
                resource_type: resourceType
            },
            (error, result) => {
                if (error) return reject(error);
                resolve(result);
            }
        );
        stream.end(fileBuffer);
    });
};

/**
 * Resolves the authenticated caller's registered location coordinates (without modifying public accessibility).
 */
async function resolveCallerLocationCoordinates(req) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ") || !process.env.JWT_SECRET) {
        return { hasCoordinates: false, latitude: null, longitude: null, locationLabel: null, reason: "Unauthenticated public request" };
    }

    let decoded;
    try {
        decoded = jwt.verify(authHeader.split(" ")[1], process.env.JWT_SECRET);
    } catch {
        return { hasCoordinates: false, latitude: null, longitude: null, locationLabel: null, reason: "Invalid or expired session token" };
    }

    const userId = decoded?.id || decoded?.userId;
    const role = String(decoded?.role || "").toUpperCase();
    if (!userId) {
        return { hasCoordinates: false, latitude: null, longitude: null, locationLabel: null, reason: "User identifier missing" };
    }

    let locationId = null;
    let directLat = null;
    let directLng = null;

    // Allow Area Admin / Super Admin to compute distance from the selected farmer during Assisted Booking
    if (["AREA_ADMIN", "SUPER_ADMIN"].includes(role) && req.query?.farmer_id) {
        const assistedFarmerId = parsePositiveInt(req.query.farmer_id);
        if (assistedFarmerId) {
            const { rows: fRows } = await pool.query(
                `SELECT f.location_id, COALESCE(f.latitude, u.geo_latitude) AS lat, COALESCE(f.longitude, u.geo_longitude) AS lng,
                        COALESCE(u.geo_village, l.village) AS village, COALESCE(u.geo_mandal, l.mandal) AS mandal,
                        COALESCE(u.geo_district, l.district) AS district, COALESCE(u.geo_pin_code, l.pin_code) AS pin_code,
                        l.latitude AS loc_lat, l.longitude AS loc_lng
                 FROM farmers f
                 JOIN users u ON u.id = f.user_id
                 LEFT JOIN locations l ON l.id = f.location_id
                 WHERE f.id = $1 LIMIT 1`,
                [assistedFarmerId]
            );
            if (fRows.length > 0) {
                const fr = fRows[0];
                locationId = fr.location_id || null;
                const dLat = fr.lat !== null && fr.lat !== undefined ? Number(fr.lat) : Number(fr.loc_lat);
                const dLng = fr.lng !== null && fr.lng !== undefined ? Number(fr.lng) : Number(fr.loc_lng);
                const label = [fr.village, fr.mandal, fr.district].filter(Boolean).join(", ");
                if (Number.isFinite(dLat) && Number.isFinite(dLng) && dLat >= -90 && dLat <= 90 && dLng >= -180 && dLng <= 180) {
                    return {
                        hasCoordinates: true,
                        latitude: dLat,
                        longitude: dLng,
                        locationId,
                        locationLabel: label || (locationId ? `Location #${locationId}` : "Farmer Location"),
                        pinCode: fr.pin_code || null,
                        reason: null
                    };
                }
            }
        }
    }

    if (role === "FARMER") {
        const { rows } = await pool.query(
            `SELECT f.location_id, COALESCE(f.latitude, u.geo_latitude) AS lat, COALESCE(f.longitude, u.geo_longitude) AS lng
             FROM farmers f JOIN users u ON u.id = f.user_id WHERE f.user_id = $1 LIMIT 1`,
            [userId]
        );
        locationId = rows[0]?.location_id || null;
        directLat = rows[0]?.lat ?? null;
        directLng = rows[0]?.lng ?? null;
    } else if (role === "OWNER") {
        const { rows } = await pool.query(
            `SELECT o.location_id, COALESCE(o.latitude, u.geo_latitude) AS lat, COALESCE(o.longitude, u.geo_longitude) AS lng
             FROM owners o JOIN users u ON u.id = o.user_id WHERE o.user_id = $1 LIMIT 1`,
            [userId]
        );
        locationId = rows[0]?.location_id || null;
        directLat = rows[0]?.lat ?? null;
        directLng = rows[0]?.lng ?? null;
    } else if (role === "AREA_ADMIN") {
        const { rows } = await pool.query("SELECT location_id FROM area_admins WHERE user_id = $1 LIMIT 1", [userId]);
        locationId = rows[0]?.location_id || null;
    }

    if (!locationId && (directLat === null || directLng === null)) {
        return { hasCoordinates: false, latitude: null, longitude: null, locationLabel: null, reason: "No registered location assigned to your profile" };
    }

    const locRows = locationId
        ? (await pool.query(
            "SELECT id, district, mandal, village, pin_code, latitude, longitude FROM locations WHERE id = $1 LIMIT 1",
            [locationId]
        )).rows
        : [];

    const loc = locRows[0] || {};
    const lat = directLat !== null && directLat !== undefined
        ? Number(directLat)
        : loc.latitude !== null && loc.latitude !== undefined ? Number(loc.latitude) : NaN;
    const lng = directLng !== null && directLng !== undefined
        ? Number(directLng)
        : loc.longitude !== null && loc.longitude !== undefined ? Number(loc.longitude) : NaN;
    const label = [loc.village, loc.mandal, loc.district].filter(Boolean).join(", ");

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        return { hasCoordinates: false, latitude: null, longitude: null, locationLabel: label || null, reason: "Valid coordinates are not set for your registered location" };
    }

    return {
        hasCoordinates: true,
        latitude: lat,
        longitude: lng,
        locationId: loc.id || locationId || null,
        locationLabel: label || `Location #${loc.id || locationId}`,
        pinCode: loc.pin_code || null,
        reason: null
    };
}

/**
 * Builds SQL Haversine distance expression (in km) and sort order.
 */
function buildDistanceQueryParts(coords, sortBy) {
    const requestedSort = String(sortBy || "").toLowerCase();
    const sortMode = requestedSort || (coords.hasCoordinates ? "nearest" : "newest");

    let selectDistanceSql = "NULL AS distance_km";
    const selectParams = [];

    if (coords.hasCoordinates) {
        selectDistanceSql = `CASE
            WHEN COALESCE(e.pickup_latitude, l.latitude) IS NOT NULL AND COALESCE(e.pickup_longitude, l.longitude) IS NOT NULL THEN
                ROUND((6371 * ACOS(LEAST(1.0, GREATEST(-1.0,
                    COS(RADIANS($1::double precision)) * COS(RADIANS(COALESCE(e.pickup_latitude, l.latitude)::double precision)) * COS(RADIANS(COALESCE(e.pickup_longitude, l.longitude)::double precision) - RADIANS($2::double precision)) +
                    SIN(RADIANS($3::double precision)) * SIN(RADIANS(COALESCE(e.pickup_latitude, l.latitude)::double precision))
                ))))::numeric, 1)
            ELSE NULL
        END AS distance_km`;
        selectParams.push(coords.latitude, coords.longitude, coords.latitude);
    }

    let orderBySql = "e.created_at DESC, e.id DESC";
    if (sortMode === "price_asc") {
        orderBySql = "e.price_per_day ASC, e.id DESC";
    } else if (sortMode === "price_desc") {
        orderBySql = "e.price_per_day DESC, e.id DESC";
    } else if (sortMode === "name_asc") {
        orderBySql = "e.name ASC, e.id DESC";
    } else if (sortMode === "nearest" || sortMode === "distance") {
        if (coords.hasCoordinates) {
            orderBySql = "(CASE WHEN COALESCE(e.pickup_latitude, l.latitude) IS NULL OR COALESCE(e.pickup_longitude, l.longitude) IS NULL THEN 1 ELSE 0 END) ASC, distance_km ASC, e.created_at DESC, e.id DESC";
        }
    }

    return { selectDistanceSql, selectParams, orderBySql, sortMode };
}

/**
 * Updates equipment status (e.g., AVAILABLE, BOOKED, MAINTENANCE, UNDER_INSPECTION, DAMAGED).
 * Access: OWNER (for their own equipment), AREA_ADMIN (in assigned area), SUPER_ADMIN.
 * Enforces business rule state machine validations.
 */
export const updateEquipmentStatus = async (req, res) => {
    try {
        const { equipmentId } = req.params;
        const { status } = req.body;

        const allowedStatuses = [
            "AVAILABLE",
            "BOOKED",
            "IN_USE",
            "MAINTENANCE",
            "DAMAGED",
            "UNDER_INSPECTION"
        ];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: `Invalid equipment status. Allowed: ${allowedStatuses.join(", ")}`
            });
        }

        const eqIdNum = parsePositiveInt(equipmentId);
        if (!eqIdNum) {
            return res.status(400).json({ success: false, message: "Invalid equipment ID" });
        }

        const { rows: equipment } = await pool.query(
            `SELECT id, owner_id, location_id, status, verification_status
             FROM equipment
             WHERE id = $1`,
            [eqIdNum]
        );

        if (equipment.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Equipment not found"
            });
        }

        const eq = equipment[0];
        const user = req.user;

        // Role-based authorization & IDOR protection
        if (user.role === "OWNER") {
            const ownerId = user.owner_id;
            if (!ownerId || eq.owner_id !== ownerId) {
                return res.status(403).json({
                    success: false,
                    message: "You are not authorized to update status of equipment you do not own"
                });
            }
        } else if (user.role === "AREA_ADMIN") {
            if (!user.location_id || eq.location_id !== user.location_id) {
                return res.status(403).json({
                    success: false,
                    message: "Area Admin can only manage equipment within their assigned area"
                });
            }
        } else if (user.role !== "SUPER_ADMIN") {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to perform this action"
            });
        }

        // State Machine Validations:
        // 1. Prevent moving to AVAILABLE if unverified
        if (status === "AVAILABLE" && eq.verification_status !== "VERIFIED") {
            return res.status(400).json({
                success: false,
                message: "Equipment cannot be set to AVAILABLE until it has been VERIFIED by an admin"
            });
        }

        // 2. Prevent moving directly from DAMAGED to AVAILABLE without maintenance/inspection
        if (eq.status === "DAMAGED" && status === "AVAILABLE") {
            return res.status(400).json({
                success: false,
                message: "Damaged equipment cannot be directly marked AVAILABLE. Please schedule MAINTENANCE or UNDER_INSPECTION first."
            });
        }

        // 3. Prevent manually changing status to BOOKED or IN_USE outside booking/inspection workflows
        if (status === "BOOKED" || status === "IN_USE") {
            const { rows: activeBookings } = await pool.query(
                `SELECT id FROM bookings
                 WHERE equipment_id = $1 AND status IN ('ACCEPTED', 'CONFIRMED', 'IN_PROGRESS')`,
                [eqIdNum]
            );
            if (activeBookings.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: `Equipment status can only be set to '${status}' through an active booking`
                });
            }
        }

        // 4. Prevent changing status to AVAILABLE if there is an active rental in progress
        if (status === "AVAILABLE") {
            const { rows: inProgressBookings } = await pool.query(
                `SELECT id FROM bookings
                 WHERE equipment_id = $1 AND status = 'IN_PROGRESS'`,
                [eqIdNum]
            );
            if (inProgressBookings.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: "Cannot mark equipment as AVAILABLE while an active rental is IN_PROGRESS"
                });
            }
        }

        await pool.query(
            `UPDATE equipment
             SET status = $1
             WHERE id = $2`,
            [status, eqIdNum]
        );

        return res.status(200).json({
            success: true,
            message: "Equipment status updated successfully",
            data: {
                equipmentId: Number(equipmentId),
                previousStatus: eq.status,
                status
            }
        });

    } catch (error) {
        console.error("Update equipment status error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to update equipment status"
        });
    }
};

/**
 * Public route to get equipment details by ID with location and category info.
 */
export const getEquipmentById = async (req, res) => {
    try {
        const { equipmentId } = req.params;
        const eqId = parsePositiveInt(equipmentId);
        if (!eqId) {
            return res.status(400).json({ success: false, message: "Invalid equipment ID" });
        }

        const { rows: equipment } = await pool.query(
            `SELECT
                e.id,
                e.name,
                e.equipment_type,
                e.category_id,
                c.name AS category_name,
                e.description,
                e.price_per_hour,
                e.price_per_day,
                e.status,
                e.verification_status,
                e.driver_service_available,
                e.driver_charge,
                e.driver_charge_type,
                e.driver_details,
                e.driver_count,
                e.driver_available_schedule,
                e.driver_unavailable_dates,
                e.owner_id,
                ou.full_name AS owner_name,
                ou.phone AS owner_phone,
                ou.email AS owner_email,
                e.location_id,
                l.state,
                l.district,
                l.mandal,
                l.panchayat,
                l.village,
                l.pin_code,
                e.pickup_village,
                e.pickup_mandal,
                e.pickup_district,
                e.pickup_pin_code,
                e.pickup_address,
                e.pickup_latitude,
                e.pickup_longitude,
                e.pickup_location_source,
                o.user_id AS owner_user_id,
                e.verified_by,
                e.verified_at,
                e.verification_remarks,
                e.created_at,
                e.updated_at,
                COALESCE((SELECT ROUND(AVG(er.rating)::numeric, 1) FROM equipment_ratings er WHERE er.equipment_id = e.id), 0) AS average_rating,
                (SELECT COUNT(*)::int FROM equipment_ratings er WHERE er.equipment_id = e.id) AS total_reviews
             FROM equipment e
             LEFT JOIN equipment_categories c ON e.category_id = c.id
             LEFT JOIN locations l ON e.location_id = l.id
             LEFT JOIN owners o ON e.owner_id = o.id
             LEFT JOIN users ou ON o.user_id = ou.id
             WHERE e.id = $1`,
            [eqId]
        );

        if (equipment.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Equipment not found"
            });
        }

        // Fetch associated media
        const { rows: media } = await pool.query(
            `SELECT id, media_type, file_url, public_id, created_at
             FROM equipment_media
             WHERE equipment_id = $1
             ORDER BY created_at DESC`,
            [eqId]
        );

        // Optionally resolve caller role from Bearer JWT without blocking public access
        let callerRole = null;
        let callerUserId = null;
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith("Bearer ") && process.env.JWT_SECRET) {
            try {
                const decoded = jwt.verify(authHeader.split(" ")[1], process.env.JWT_SECRET);
                callerRole = decoded?.role || null;
                callerUserId = decoded?.id || decoded?.userId || null;
            } catch {
                callerRole = null;
            }
        }

        const record = { ...equipment[0] };
        const isOwnerCaller = callerRole === "OWNER" && Number(record.owner_user_id) === Number(callerUserId);
        const isAdminCaller = callerRole === "SUPER_ADMIN" || callerRole === "AREA_ADMIN";
        const canSeeExactPickup = isOwnerCaller || isAdminCaller;
        delete record.owner_user_id;

        if (!canSeeExactPickup) {
            delete record.pickup_address;
            delete record.pickup_latitude;
            delete record.pickup_longitude;
            delete record.pickup_location_source;
        }
        if (!callerUserId) {
            delete record.owner_phone;
            delete record.owner_email;
            delete record.verification_remarks;
        } else if (!isOwnerCaller && !isAdminCaller) {
            delete record.owner_email;
            delete record.verification_remarks;
        }

        return res.status(200).json({
            success: true,
            message: "Equipment details fetched successfully",
            data: {
                ...record,
                media
            }
        });

    } catch (error) {
        console.error("Get equipment details error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch equipment details"
        });
    }
};

/**
 * Public route to list all verified available equipment.
 */
export const getAvailableEquipment = async (req, res) => {
    try {
        const coords = await resolveCallerCoordinatesWrapper(req);
        const { sort_by } = req.query || {};
        const { selectDistanceSql, selectParams, orderBySql, sortMode } = buildDistanceQueryParts(coords, sort_by);

        const { rows: equipment } = await pool.query(
            `SELECT
                e.id,
                e.name,
                e.equipment_type,
                e.category_id,
                c.name AS category_name,
                e.description,
                e.price_per_hour,
                e.price_per_day,
                e.status,
                e.verification_status,
                e.driver_service_available,
                e.driver_charge,
                e.driver_charge_type,
                e.driver_details,
                e.driver_count,
                e.driver_available_schedule,
                e.driver_unavailable_dates,
                e.owner_id,
                e.location_id,
                l.district,
                l.state,
                l.mandal,
                l.village,
                l.pin_code,
                l.latitude,
                l.longitude,
                ${selectDistanceSql},
                COALESCE((SELECT ROUND(AVG(er.rating)::numeric, 1) FROM equipment_ratings er WHERE er.equipment_id = e.id), 0) AS average_rating,
                (SELECT COUNT(*)::int FROM equipment_ratings er WHERE er.equipment_id = e.id) AS total_reviews,
                (SELECT file_url FROM equipment_media em WHERE em.equipment_id = e.id AND em.media_type = 'IMAGE' ORDER BY em.id ASC LIMIT 1) AS thumbnail_url
             FROM equipment e
             LEFT JOIN equipment_categories c ON e.category_id = c.id
             LEFT JOIN locations l ON e.location_id = l.id
             LEFT JOIN owners o ON e.owner_id = o.id
             LEFT JOIN users ou ON o.user_id = ou.id
             WHERE e.status = 'AVAILABLE'
               AND e.verification_status = 'VERIFIED'
             ORDER BY ${orderBySql}`,
            selectParams
        );

        const normalized = equipment.map((row) => ({
            ...row,
            distance_km: row.distance_km !== null && row.distance_km !== undefined ? Number(row.distance_km) : null
        }));

        return res.status(200).json({
            success: true,
            message: "Available equipment fetched successfully",
            count: normalized.length,
            searchMeta: {
                sortedBy: coords.hasCoordinates && sortMode === "nearest" ? "nearest" : sortMode,
                hasReferenceCoordinates: coords.hasCoordinates,
                referenceLocation: coords.locationLabel,
                distanceFallbackReason: coords.hasCoordinates ? null : coords.reason
            },
            data: normalized
        });

    } catch (error) {
        console.error("Get available equipment error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch available equipment"
        });
    }
};

async function resolveCallerCoordinatesWrapper(req) {
    return resolveCallerLocationCoordinates(req);
}

/**
 * Updates equipment verification status (VERIFIED or REJECTED).
 * Access: AREA_ADMIN (in assigned area only), SUPER_ADMIN.
 * verified_by is taken strictly from authenticated user (req.user.id).
 */
export const updateEquipmentVerification = async (req, res) => {
    try {
        const { equipmentId } = req.params;
        const { verification_status, remarks, verification_remarks } = req.body || {};

        const allowedStatuses = ["VERIFIED", "REJECTED"];

        if (!allowedStatuses.includes(verification_status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid verification status. Must be VERIFIED or REJECTED"
            });
        }

        const rawRemarks = remarks !== undefined ? remarks : verification_remarks;
        const trimmedRemarks = typeof rawRemarks === "string" ? rawRemarks.trim() : "";

        if (verification_status === "REJECTED" && trimmedRemarks.length < 3) {
            return res.status(400).json({
                success: false,
                message: "A rejection reason (at least 3 characters) is required when rejecting equipment"
            });
        }

        if (trimmedRemarks.length > 500) {
            return res.status(400).json({
                success: false,
                message: "Verification remarks must not exceed 500 characters"
            });
        }

        const persistedRemarks = verification_status === "REJECTED"
            ? trimmedRemarks
            : (trimmedRemarks || null);

        const { rows: equipment } = await pool.query(
            `SELECT e.id, e.name, e.status, e.location_id, ou.id AS owner_user_id, ou.email AS owner_email, ou.full_name AS owner_name
             FROM equipment e
             JOIN owners o ON e.owner_id = o.id
             JOIN users ou ON o.user_id = ou.id
             WHERE e.id = $1`,
            [Number(equipmentId)]
        );

        if (equipment.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Equipment not found"
            });
        }

        const eq = equipment[0];
        const user = req.user;

        // Area Admin scope validation
        if (user.role === "AREA_ADMIN") {
            if (!user.location_id || eq.location_id !== user.location_id) {
                return res.status(403).json({
                    success: false,
                    message: "Area Admin can only manage equipment within their assigned area"
                });
            }
        } else if (user.role !== "SUPER_ADMIN") {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to perform this action"
            });
        }

        const verifiedBy = user.id;

        if (verification_status === "VERIFIED") {
            const { rows: mediaCountRows } = await pool.query(
                "SELECT COUNT(*)::int AS cnt FROM equipment_media WHERE equipment_id = $1",
                [Number(equipmentId)]
            );
            if (Number(mediaCountRows[0]?.cnt || 0) === 0) {
                return res.status(400).json({
                    success: false,
                    message: "Equipment cannot be approved until at least one photo or video is uploaded"
                });
            }
        }

        // If verified, set status to AVAILABLE (unless currently booked/in-use/damaged);
        // if rejected, set UNDER_INSPECTION unless currently booked/in-use/damaged
        const protectedOperationalStatuses = ["BOOKED", "IN_USE", "DAMAGED"];
        const newStatus = protectedOperationalStatuses.includes(eq.status)
            ? eq.status
            : verification_status === "VERIFIED"
            ? "AVAILABLE"
            : "UNDER_INSPECTION";

        await pool.query(
            `UPDATE equipment
             SET
                verification_status = $1,
                status = $2,
                verified_by = $3,
                verified_at = CURRENT_TIMESTAMP,
                verification_remarks = $4
             WHERE id = $5`,
            [
                verification_status,
                newStatus,
                verifiedBy,
                persistedRemarks,
                Number(equipmentId)
            ]
        );

        // Notify equipment owner via Brevo Email (non-blocking)
        if (eq.owner_email) {
            sendEquipmentStatusEmail({
                ownerEmail: eq.owner_email,
                ownerName: eq.owner_name,
                equipmentName: eq.name,
                status: newStatus,
                verificationStatus: verification_status,
                remarks: persistedRemarks
            }).catch(err => console.error("Equipment status email error:", err));
        }

        // Persistent In-App Notification for Equipment Owner
        if (eq.owner_user_id) {
            const isApproved = verification_status === "VERIFIED";
            await createNotification({
                userId: eq.owner_user_id,
                title: isApproved ? `Equipment Approved: ${eq.name}` : `Equipment Rejected: ${eq.name}`,
                titleTe: isApproved ? `యంత్రం ఆమోదించబడింది: ${eq.name}` : `యంత్రం తిరస్కరించబడింది: ${eq.name}`,
                message: isApproved
                    ? `Good news! Your equipment "${eq.name}" is approved and now visible to farmers for booking.`
                    : `Your equipment "${eq.name}" was not approved. Reason: ${persistedRemarks || "Please review and update details."}`,
                messageTe: isApproved
                    ? `శుభవార్త! మీ యంత్రం "${eq.name}" ఆమోదించబడింది. రైతులు ఇప్పుడు బుక్ చేసుకోవచ్చు.`
                    : `మీ యంత్రం "${eq.name}" ఆమోదించబడలేదు. కారణం: ${persistedRemarks || "వివరాలు సరిచూసి మళ్లీ పంపండి."}`,
                notificationType: isApproved ? "EQUIPMENT_APPROVED" : "EQUIPMENT_REJECTED",
                category: "EQUIPMENT",
                priority: isApproved ? "SUCCESS" : "WARNING",
                relatedEntityType: "EQUIPMENT",
                relatedEntityId: Number(equipmentId),
                actionUrl: "/owner/equipment",
                dedupKey: `eq-ver-${equipmentId}-${verification_status}-${new Date().toISOString().slice(0, 13)}`
            });
        }

        return res.status(200).json({
            success: true,
            message: `Equipment ${verification_status.toLowerCase()} successfully`,
            data: {
                equipmentId: Number(equipmentId),
                verificationStatus: verification_status,
                status: newStatus,
                verifiedBy: Number(verifiedBy),
                verificationRemarks: persistedRemarks
            }
        });

    } catch (error) {
        console.error("Update equipment verification error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to update equipment verification"
        });
    }
};

/**
 * Creates new equipment.
 * Access: Authenticated OWNER only.
 * owner_id is taken strictly from authenticated owner profile (req.user.owner_id).
 * Enforces positive rental pricing and auto-populates equipment_type from category if omitted.
 */
export const createEquipment = async (req, res) => {
    const uploadedCloudinaryAssets = [];
    const connection = await pool.connect();
    try {
        const {
            location_id,
            name,
            category_id,
            equipment_type,
            description,
            price_per_hour,
            price_per_day
        } = req.body;

        // Strictly resolve owner_id from authenticated session
        let effectiveOwnerId = req.user.owner_id;
        if (!effectiveOwnerId) {
            const { rows: ownerRows } = await connection.query(
                "SELECT id, location_id FROM owners WHERE user_id = $1",
                [req.user.id]
            );
            if (ownerRows.length === 0) {
                return res.status(403).json({
                    success: false,
                    message: "Owner profile not found for authenticated user"
                });
            }
            effectiveOwnerId = ownerRows[0].id;
        }

        const effectiveLocationId = location_id || req.user.location_id;

        if (!effectiveLocationId || !name || !category_id || price_per_day === undefined || price_per_day === null) {
            return res.status(400).json({
                success: false,
                message: "location_id, name, category_id, and price_per_day are required"
            });
        }

        const trimmedName = String(name).trim();
        if (trimmedName.length < 2 || trimmedName.length > 150) {
            return res.status(400).json({
                success: false,
                message: "Equipment name must be between 2 and 150 characters"
            });
        }

        const numPricePerDay = Number(price_per_day);
        if (isNaN(numPricePerDay) || numPricePerDay <= 0) {
            return res.status(400).json({
                success: false,
                message: "price_per_day must be a positive number greater than 0"
            });
        }

        let numPricePerHour = null;
        if (price_per_hour !== undefined && price_per_hour !== null && price_per_hour !== "") {
            numPricePerHour = Number(price_per_hour);
            if (isNaN(numPricePerHour) || numPricePerHour <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "price_per_hour must be a positive number greater than 0"
                });
            }
        }

        // Part 6: Mandatory Photo or Video validation on equipment creation
        const uploadedFiles = Array.isArray(req.files) ? req.files : [];
        if (uploadedFiles.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Please upload at least one photo or video of your equipment before submitting."
            });
        }

        const { rows: location } = await connection.query(
            "SELECT id, village, mandal, district, pin_code, latitude, longitude FROM locations WHERE id = $1",
            [effectiveLocationId]
        );

        if (location.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Location not found"
            });
        }

        const pickupCheck = validateAndNormalizePickupInput(req.body, location[0]);
        if (pickupCheck.error) {
            return res.status(400).json({
                success: false,
                message: pickupCheck.error
            });
        }
        const pickupData = pickupCheck.data;

        const driverCheck = validateAndNormalizeDriverInput(req.body, null);
        if (driverCheck.error) {
            return res.status(400).json({
                success: false,
                message: driverCheck.error
            });
        }
        const driverData = driverCheck.data || {
            driver_service_available: false,
            driver_charge: 0,
            driver_charge_type: "PER_DAY",
            driver_details: null,
            driver_count: 1,
            driver_available_schedule: null,
            driver_unavailable_dates: JSON.stringify([])
        };

        const { rows: category } = await connection.query(
            "SELECT id, name FROM equipment_categories WHERE id = $1 AND status = 'ACTIVE'",
            [category_id]
        );

        if (category.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Equipment category not found or inactive"
            });
        }

        const resolvedEquipmentType = (equipment_type && String(equipment_type).trim()) || category[0].name;

        // Upload validated images/videos to Cloudinary first before committing DB record
        for (const file of uploadedFiles) {
            const isVideo = file.mimetype?.startsWith("video/");
            const isImage = file.mimetype?.startsWith("image/");
            if (!isVideo && !isImage) {
                throw Object.assign(new Error("Only image or video files are allowed"), { statusCode: 400 });
            }
            const resourceType = isVideo ? "video" : "image";
            const cloudResult = await uploadBufferToCloudinary(file.buffer, resourceType);
            uploadedCloudinaryAssets.push({
                mediaType: isVideo ? "VIDEO" : "IMAGE",
                resourceType,
                secureUrl: cloudResult.secure_url,
                publicId: cloudResult.public_id
            });
        }

        await connection.query("BEGIN");

        const result = await connection.query(
            `INSERT INTO equipment (
                    owner_id,
                    location_id,
                    pickup_address,
                    pickup_village,
                    pickup_mandal,
                    pickup_district,
                    pickup_pin_code,
                    pickup_latitude,
                    pickup_longitude,
                    pickup_location_source,
                    name,
                    category_id,
                    equipment_type,
                    description,
                    price_per_hour,
                    price_per_day,
                    driver_service_available,
                    driver_charge,
                    driver_charge_type,
                    driver_details,
                    driver_count,
                    driver_available_schedule,
                    driver_unavailable_dates,
                    status,
                    verification_status
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, 'UNDER_INSPECTION', 'PENDING')
                RETURNING id`,
            [
                effectiveOwnerId,
                effectiveLocationId,
                pickupData.pickup_address,
                pickupData.pickup_village,
                pickupData.pickup_mandal,
                pickupData.pickup_district,
                pickupData.pickup_pin_code,
                pickupData.pickup_latitude,
                pickupData.pickup_longitude,
                pickupData.pickup_location_source,
                trimmedName,
                category_id,
                resolvedEquipmentType,
                description ? String(description).trim() : null,
                numPricePerHour,
                numPricePerDay,
                Boolean(driverData.driver_service_available),
                driverData.driver_charge,
                driverData.driver_charge_type,
                driverData.driver_details,
                driverData.driver_count,
                driverData.driver_available_schedule,
                driverData.driver_unavailable_dates
            ]
        );
        const createdEqId = result.rows[0].id;

        const createdMediaRows = [];
        for (const asset of uploadedCloudinaryAssets) {
            const mediaIns = await connection.query(
                `INSERT INTO equipment_media (equipment_id, media_type, file_url, public_id, uploaded_by)
                 VALUES ($1, $2, $3, $4, $5)
                 RETURNING id`,
                [createdEqId, asset.mediaType, asset.secureUrl, asset.publicId, req.user.id]
            );
            createdMediaRows.push({
                id: mediaIns.rows[0].id,
                mediaType: asset.mediaType,
                fileUrl: asset.secureUrl
            });
        }

        await connection.query("COMMIT");

        await Promise.allSettled([
            createNotification({
                userId: req.user.id,
                title: `Equipment Submitted: ${trimmedName}`,
                titleTe: `యంత్రం పంపబడింది: ${trimmedName}`,
                message: `Your equipment "${trimmedName}" with ${createdMediaRows.length} photo/video file(s) has been sent for Area Admin approval.`,
                messageTe: `మీ యంత్రం "${trimmedName}" ఫోటో/వీడియోతో పాటు ఏరియా అడ్మిన్ ఆమోదానికి పంపబడింది.`,
                notificationType: "EQUIPMENT_SUBMITTED",
                category: "EQUIPMENT",
                priority: "INFO",
                relatedEntityType: "EQUIPMENT",
                relatedEntityId: createdEqId,
                actionUrl: "/owner/equipment",
                dedupKey: `eq-sub-${createdEqId}`
            }),
            notifyLocationAreaAdmins(effectiveLocationId, {
                title: `New Equipment Waiting for Approval: ${trimmedName}`,
                titleTe: `ఆమోదం కోసం కొత్త యంత్రం: ${trimmedName}`,
                message: `An owner submitted "${trimmedName}" (${resolvedEquipmentType}) with uploaded photos/videos for verification.`,
                messageTe: `మీ ప్రాంతంలో ఒక యజమాని "${trimmedName}" ఫోటోలతో ఆమోదం కోసం పంపారు.`,
                notificationType: "EQUIPMENT_PENDING_APPROVAL",
                category: "EQUIPMENT",
                priority: "ACTION",
                relatedEntityType: "EQUIPMENT",
                relatedEntityId: createdEqId,
                actionUrl: "/area-admin/equipment-verification",
                dedupKey: `eq-aa-pending-${createdEqId}`
            })
        ]);

        return res.status(201).json({
            success: true,
            message: "Equipment submitted successfully for Area Admin approval",
            data: {
                equipmentId: createdEqId,
                ownerId: Number(effectiveOwnerId),
                locationId: Number(effectiveLocationId),
                name: trimmedName,
                categoryId: Number(category_id),
                equipmentType: resolvedEquipmentType,
                pricePerDay: numPricePerDay,
                pricePerHour: numPricePerHour,
                driverServiceAvailable: Boolean(driverData.driver_service_available),
                driverCharge: driverData.driver_charge,
                driverChargeType: driverData.driver_charge_type,
                status: "UNDER_INSPECTION",
                verificationStatus: "PENDING",
                mediaCount: createdMediaRows.length,
                media: createdMediaRows
            }
        });

    } catch (error) {
        try {
            await connection.query("ROLLBACK");
        } catch {
            // ignore
        }
        // Cleanup any orphaned Cloudinary uploads if DB failed
        for (const asset of uploadedCloudinaryAssets) {
            cloudinary.uploader.destroy(asset.publicId, { resource_type: asset.resourceType }).catch(() => {});
        }
        console.error("Create equipment error:", error.message || error);
        return res.status(error?.statusCode || 500).json({
            success: false,
            message: error?.statusCode === 400 ? error.message : "Failed to create equipment"
        });
    } finally {
        connection.release();
    }
};

/**
 * Updates equipment details.
 * Access: Authenticated equipment owner only.
 * Supports updating category_id, location_id, pricing, and descriptions with strict positive pricing.
 */
export const updateEquipment = async (req, res) => {
    try {
        const { equipmentId } = req.params;

        const {
            location_id,
            category_id,
            name,
            equipment_type,
            description,
            price_per_hour,
            price_per_day,
            pickup_address,
            pickup_village,
            pickup_mandal,
            pickup_district,
            pickup_pin_code,
            pickup_latitude,
            pickup_longitude,
            pickup_location_source
        } = req.body;

        const hasPickupFields = [
            pickup_address,
            pickup_village,
            pickup_mandal,
            pickup_district,
            pickup_pin_code,
            pickup_latitude,
            pickup_longitude,
            pickup_location_source
        ].some((v) => v !== undefined);

        const eqIdNum = parsePositiveInt(equipmentId);
        if (!eqIdNum) {
            return res.status(400).json({ success: false, message: "Invalid equipment ID" });
        }

        const { rows: equipment } = await pool.query(
            `SELECT id, owner_id, location_id, name, category_id, equipment_type,
                    pickup_address, pickup_village, pickup_mandal, pickup_district,
                    pickup_pin_code, pickup_latitude, pickup_longitude, pickup_location_source,
                    driver_service_available, driver_charge, driver_charge_type,
                    driver_details, driver_count, driver_available_schedule, driver_unavailable_dates
             FROM equipment WHERE id = $1`,
            [eqIdNum]
        );

        if (equipment.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Equipment not found"
            });
        }

        const eq = equipment[0];

        // Owner verification
        const ownerId = req.user.owner_id;
        if (!ownerId || eq.owner_id !== ownerId) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to update equipment you do not own"
            });
        }

        const driverCheck = validateAndNormalizeDriverInput(req.body, eq);
        if (driverCheck.error) {
            return res.status(400).json({
                success: false,
                message: driverCheck.error
            });
        }

        if (
            location_id === undefined &&
            category_id === undefined &&
            name === undefined &&
            equipment_type === undefined &&
            description === undefined &&
            price_per_hour === undefined &&
            price_per_day === undefined &&
            !hasPickupFields &&
            !driverCheck.provided
        ) {
            return res.status(400).json({
                success: false,
                message: "At least one equipment field is required"
            });
        }

        const fields = [];
        const values = [];
        const setField = (col, val) => {
            values.push(val);
            fields.push(`${col} = $${values.length}`);
        };
        let effectiveLocRow = null;

        if (location_id !== undefined) {
            const locId = parsePositiveInt(location_id);
            if (!locId) {
                return res.status(400).json({ success: false, message: "Invalid location_id" });
            }
            const { rows: location } = await pool.query(
                "SELECT id, village, mandal, district, pin_code, latitude, longitude FROM locations WHERE id = $1",
                [locId]
            );
            if (location.length === 0) {
                return res.status(404).json({ success: false, message: "Location not found" });
            }
            effectiveLocRow = location[0];
            setField("location_id", locId);
        }

        let pickupDataForPropagation = null;
        if (hasPickupFields) {
            const mergedInput = {
                pickup_address: pickup_address !== undefined ? pickup_address : eq.pickup_address,
                pickup_village: pickup_village !== undefined ? pickup_village : eq.pickup_village,
                pickup_mandal: pickup_mandal !== undefined ? pickup_mandal : eq.pickup_mandal,
                pickup_district: pickup_district !== undefined ? pickup_district : eq.pickup_district,
                pickup_pin_code: pickup_pin_code !== undefined ? pickup_pin_code : eq.pickup_pin_code,
                pickup_latitude: pickup_latitude !== undefined ? pickup_latitude : eq.pickup_latitude,
                pickup_longitude: pickup_longitude !== undefined ? pickup_longitude : eq.pickup_longitude,
                pickup_location_source: pickup_location_source !== undefined ? pickup_location_source : eq.pickup_location_source
            };
            const pickupCheck = validateAndNormalizePickupInput(mergedInput, effectiveLocRow);
            if (pickupCheck.error) {
                return res.status(400).json({ success: false, message: pickupCheck.error });
            }
            const pd = pickupCheck.data;
            pickupDataForPropagation = pd;
            setField("pickup_address", pd.pickup_address);
            setField("pickup_village", pd.pickup_village);
            setField("pickup_mandal", pd.pickup_mandal);
            setField("pickup_district", pd.pickup_district);
            setField("pickup_pin_code", pd.pickup_pin_code);
            setField("pickup_latitude", pd.pickup_latitude);
            setField("pickup_longitude", pd.pickup_longitude);
            setField("pickup_location_source", pd.pickup_location_source);
        }

        if (category_id !== undefined) {
            const catId = parsePositiveInt(category_id);
            if (!catId) {
                return res.status(400).json({ success: false, message: "Invalid category_id" });
            }
            const { rows: catRows } = await pool.query("SELECT id, name FROM equipment_categories WHERE id = $1 AND status = 'ACTIVE'", [catId]);
            if (catRows.length === 0) {
                return res.status(404).json({ success: false, message: "Equipment category not found or inactive" });
            }
            setField("category_id", catId);
            if (equipment_type === undefined) {
                setField("equipment_type", catRows[0].name);
            }
        }

        if (name !== undefined) {
            const trimmedName = String(name).trim();
            if (trimmedName.length < 2 || trimmedName.length > 150) {
                return res.status(400).json({ success: false, message: "Equipment name must be between 2 and 150 characters" });
            }
            setField("name", trimmedName);
        }

        if (equipment_type !== undefined) {
            const trimmedType = String(equipment_type).trim();
            if (!trimmedType || trimmedType.length > 100) {
                return res.status(400).json({ success: false, message: "equipment_type must be between 1 and 100 characters" });
            }
            setField("equipment_type", trimmedType);
        }

        if (description !== undefined) {
            setField("description", description ? String(description).trim() : null);
        }

        if (price_per_day !== undefined) {
            const numDay = Number(price_per_day);
            if (isNaN(numDay) || numDay <= 0) {
                return res.status(400).json({ success: false, message: "price_per_day must be a positive number greater than 0" });
            }
            setField("price_per_day", numDay);
        }

        if (price_per_hour !== undefined) {
            if (price_per_hour === null || price_per_hour === "") {
                setField("price_per_hour", null);
            } else {
                const numHour = Number(price_per_hour);
                if (isNaN(numHour) || numHour <= 0) {
                    return res.status(400).json({ success: false, message: "price_per_hour must be a positive number greater than 0" });
                }
                setField("price_per_hour", numHour);
            }
        }

        if (driverCheck.provided && driverCheck.data) {
            const dd = driverCheck.data;
            setField("driver_service_available", Boolean(dd.driver_service_available));
            setField("driver_charge", dd.driver_charge);
            setField("driver_charge_type", dd.driver_charge_type);
            setField("driver_details", dd.driver_details);
            setField("driver_count", dd.driver_count);
            setField("driver_available_schedule", dd.driver_available_schedule);
            setField("driver_unavailable_dates", dd.driver_unavailable_dates);
        }

        values.push(eqIdNum);

        await pool.query(
            `UPDATE equipment
             SET ${fields.join(", ")}
             WHERE id = $${values.length}`,
            values
        );

        let affectedBookingsCount = 0;
        if (pickupDataForPropagation && hasPickupLocationChanged(eq, pickupDataForPropagation)) {
            const { rows: activeBookings } = await pool.query(
                `SELECT b.id, f.user_id AS farmer_user_id, fu.email AS farmer_email, fu.full_name AS farmer_name
                 FROM bookings b
                 JOIN farmers f ON b.farmer_id = f.id
                 JOIN users fu ON f.user_id = fu.id
                 WHERE b.equipment_id = $1 AND b.status IN ('ACCEPTED', 'CONFIRMED')`,
                [eqIdNum]
            );
            affectedBookingsCount = activeBookings.length;

            // Record equipment location history cleanly
            await pool.query(
                `INSERT INTO equipment_location_history (
                    equipment_id, changed_by_user_id,
                    previous_address, previous_village, previous_mandal, previous_district, previous_pin_code,
                    previous_latitude, previous_longitude,
                    new_address, new_village, new_mandal, new_district, new_pin_code,
                    new_latitude, new_longitude,
                    location_source, affected_bookings_count
                 )
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)`,
                [
                    eqIdNum,
                    req.user.id,
                    eq.pickup_address || null,
                    eq.pickup_village || null,
                    eq.pickup_mandal || null,
                    eq.pickup_district || null,
                    eq.pickup_pin_code || null,
                    eq.pickup_latitude ?? null,
                    eq.pickup_longitude ?? null,
                    pickupDataForPropagation.pickup_address || null,
                    pickupDataForPropagation.pickup_village || null,
                    pickupDataForPropagation.pickup_mandal || null,
                    pickupDataForPropagation.pickup_district || null,
                    pickupDataForPropagation.pickup_pin_code || null,
                    pickupDataForPropagation.pickup_latitude ?? null,
                    pickupDataForPropagation.pickup_longitude ?? null,
                    pickupDataForPropagation.pickup_location_source || "MANUAL",
                    affectedBookingsCount
                ]
            );
            if (activeBookings.length > 0) {
                await pool.query(
                    `UPDATE bookings
                     SET pickup_change_pending = TRUE,
                         pending_pickup_address = $1,
                         pending_pickup_village = $2,
                         pending_pickup_mandal = $3,
                         pending_pickup_district = $4,
                         pending_pickup_pin_code = $5,
                         pending_pickup_latitude = $6,
                         pending_pickup_longitude = $7
                     WHERE equipment_id = $8 AND status IN ('ACCEPTED', 'CONFIRMED')`,
                    [
                        pickupDataForPropagation.pickup_address,
                        pickupDataForPropagation.pickup_village,
                        pickupDataForPropagation.pickup_mandal,
                        pickupDataForPropagation.pickup_district,
                        pickupDataForPropagation.pickup_pin_code,
                        pickupDataForPropagation.pickup_latitude,
                        pickupDataForPropagation.pickup_longitude,
                        eqIdNum
                    ]
                );

                const eqDisplayName = name ? String(name).trim() : eq.name;
                activeBookings
                    .filter((b) => b.farmer_email)
                    .forEach((b) => {
                        sendEquipmentLocationChangedEmail({
                            farmerEmail: b.farmer_email,
                            farmerName: b.farmer_name,
                            bookingId: b.id,
                            equipmentName: eqDisplayName,
                            newAddress: pickupDataForPropagation.pickup_address || pickupDataForPropagation.pickup_village
                        }).catch((err) => console.error("Location change email error:", err));
                    });
                await Promise.allSettled(
                    activeBookings
                        .filter((b) => b.farmer_user_id)
                        .map((b) =>
                            createNotification({
                                userId: b.farmer_user_id,
                                title: `Pickup Location Updated (#${b.id}) — Please Confirm`,
                                titleTe: `యంత్రం తీసుకునే చిరునామా మారింది (#${b.id}) — నిర్ధారించండి`,
                                message: `Owner updated the pickup location for ${eqDisplayName}. Your original address stays locked until you review and confirm the new location.`,
                                messageTe: `${eqDisplayName} యంత్రం తీసుకునే చిరునామాను యజమాని మార్చారు. మీరు కొత్త చిరునామాను చూసి నిర్ధారించండి.`,
                                notificationType: "PICKUP_LOCATION_CHANGED",
                                category: "BOOKING",
                                priority: "ACTION",
                                relatedEntityType: "BOOKING",
                                relatedEntityId: b.id,
                                actionUrl: `/farmer/bookings?booking_id=${b.id}`,
                                dedupKey: `bk-pickup-chg-${b.id}-${Date.now()}`
                            })
                        )
                );
            }
        }

        const { rows: updatedEquipment } = await pool.query(
            `SELECT
                id,
                owner_id,
                location_id,
                pickup_address,
                pickup_village,
                pickup_mandal,
                pickup_district,
                pickup_pin_code,
                pickup_latitude,
                pickup_longitude,
                pickup_location_source,
                name,
                category_id,
                equipment_type,
                description,
                price_per_hour,
                price_per_day,
                status,
                verification_status,
                verified_by,
                verified_at,
                created_at,
                updated_at
             FROM equipment
             WHERE id = $1`,
            [eqIdNum]
        );

        return res.status(200).json({
            success: true,
            message: affectedBookingsCount > 0
                ? "Equipment updated. Affected farmers were notified to confirm the new pickup location."
                : "Equipment updated successfully",
            data: updatedEquipment[0]
        });

    } catch (error) {
        console.error("Update equipment error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to update equipment"
        });
    }
};

/**
 * Deletes equipment with full Cloudinary media cleanup and dispute guards.
 * Access: Authenticated equipment owner only.
 */
export const deleteEquipment = async (req, res) => {
    try {
        const { equipmentId } = req.params;

        const eqId = parsePositiveInt(equipmentId);
        if (!eqId) {
            return res.status(400).json({
                success: false,
                message: "Invalid equipment ID"
            });
        }

        const { rows: equipment } = await pool.query(
            `SELECT id, owner_id
             FROM equipment
             WHERE id = $1`,
            [eqId]
        );

        if (equipment.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Equipment not found"
            });
        }

        const eq = equipment[0];

        // Owner verification
        const ownerId = req.user.owner_id;
        if (!ownerId || eq.owner_id !== ownerId) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to delete equipment you do not own"
            });
        }

        // Prevent deletion if there are active bookings
        const { rows: activeBookings } = await pool.query(
            `SELECT id FROM bookings
             WHERE equipment_id = $1
             AND status IN ('PENDING', 'ACCEPTED', 'CONFIRMED', 'IN_PROGRESS')`,
            [eqId]
        );

        if (activeBookings.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Cannot delete equipment with active or pending bookings"
            });
        }

        // Prevent deletion if there are active disputes
        const { rows: activeDisputes } = await pool.query(
            `SELECT rd.id FROM refund_disputes rd
             JOIN bookings b ON rd.booking_id = b.id
             WHERE b.equipment_id = $1
               AND rd.status IN ('OPEN', 'UNDER_ADMIN_REVIEW', 'EVIDENCE_REQUESTED', 'ESCALATED_TO_SUPER_ADMIN')`,
            [eqId]
        );

        if (activeDisputes.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Cannot delete equipment associated with an active unresolved dispute"
            });
        }

        // Prevent deletion if historical bookings exist (FK integrity)
        const { rows: historicalBookings } = await pool.query(
            `SELECT id FROM bookings WHERE equipment_id = $1 LIMIT 1`,
            [eqId]
        );

        if (historicalBookings.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Cannot delete equipment with existing booking history. Please mark it as MAINTENANCE instead."
            });
        }

        // 1. Fetch and destroy all associated media in Cloudinary
        const { rows: mediaItems } = await pool.query(
            `SELECT id, public_id, media_type
             FROM equipment_media
             WHERE equipment_id = $1`,
            [eqId]
        );

        for (const item of mediaItems) {
            if (item.public_id) {
                const resourceType = item.media_type === "VIDEO" ? "video" : "image";
                await cloudinary.uploader.destroy(item.public_id, {
                    resource_type: resourceType
                }).catch(err => console.warn(`Cloudinary cleanup warning for ${item.public_id}:`, err.message));
            }
        }

        // 2. Delete equipment media rows
        await pool.query("DELETE FROM equipment_media WHERE equipment_id = $1", [eqId]);

        // 3. Delete equipment row
        await pool.query("DELETE FROM equipment WHERE id = $1", [eqId]);

        return res.status(200).json({
            success: true,
            message: "Equipment and associated media deleted successfully",
            data: {
                equipmentId: Number(equipmentId),
                deletedMediaCount: mediaItems.length
            }
        });

    } catch (error) {
        console.error("Delete equipment error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete equipment"
        });
    }
};

/**
 * Public search for verified available equipment with pagination, location joins, and thumbnails.
 * GET /api/equipment/search
 */
export const searchEquipment = async (req, res) => {
    try {
        const {
            category_id,
            equipment_type,
            location_id,
            state,
            district,
            mandal,
            village,
            min_price_per_day,
            max_price_per_day,
            name,
            sort_by,
            page,
            limit
        } = req.query;

        const coords = await resolveCallerLocationCoordinates(req);
        const { selectDistanceSql, selectParams, orderBySql, sortMode } = buildDistanceQueryParts(coords, sort_by);

        const buildWhere = (startIdx = 1) => {
            let idx = startIdx;
            let sql = `
            WHERE e.status = 'AVAILABLE'
              AND e.verification_status = 'VERIFIED'
        `;
            const vals = [];
            const pushCond = (condBuilder, val) => {
                vals.push(val);
                sql += condBuilder(`$${idx++}`);
            };

            if (category_id) {
                const catId = parsePositiveInt(category_id);
                if (catId) pushCond((p) => ` AND e.category_id = ${p}`, catId);
            }
            if (equipment_type && equipment_type.trim()) {
                pushCond((p) => ` AND LOWER(e.equipment_type) = LOWER(${p})`, equipment_type.trim());
            }
            if (location_id) {
                const locId = parsePositiveInt(location_id);
                if (locId) pushCond((p) => ` AND e.location_id = ${p}`, locId);
            }
            if (state && state.trim()) {
                pushCond((p) => ` AND LOWER(l.state) = LOWER(${p})`, state.trim());
            }
            if (district && district.trim()) {
                pushCond((p) => ` AND LOWER(l.district) = LOWER(${p})`, district.trim());
            }
            if (mandal && mandal.trim()) {
                pushCond((p) => ` AND LOWER(l.mandal) = LOWER(${p})`, mandal.trim());
            }
            if (village && village.trim()) {
                pushCond((p) => ` AND LOWER(l.village) = LOWER(${p})`, village.trim());
            }
            if (min_price_per_day !== undefined && min_price_per_day !== "") {
                const minP = Number(min_price_per_day);
                if (!isNaN(minP)) pushCond((p) => ` AND e.price_per_day >= ${p}`, minP);
            }
            if (max_price_per_day !== undefined && max_price_per_day !== "") {
                const maxP = Number(max_price_per_day);
                if (!isNaN(maxP)) pushCond((p) => ` AND e.price_per_day <= ${p}`, maxP);
            }
            if (name && name.trim()) {
                pushCond((p) => ` AND e.name ILIKE ${p}`, `%${name.trim()}%`);
            }
            return { sql, vals, nextIdx: idx };
        };

        const countWhere = buildWhere(1);
        const dataWhere = buildWhere(1 + selectParams.length);

        const pageNum = Math.max(Number(page) || 1, 1);
        const limitNum = Math.min(Math.max(Number(limit) || 20, 1), 100);
        const offset = (pageNum - 1) * limitNum;

        // Total count query
        const { rows: countRows } = await pool.query(
            `SELECT COUNT(*)::int AS total
             FROM equipment e
             LEFT JOIN locations l ON e.location_id = l.id
             ${countWhere.sql}`,
            countWhere.vals
        );
        const total = countRows[0].total;

        // Data query with distance calculation, thumbnail subquery, and location coordinates
        const { rows: equipment } = await pool.query(
            `SELECT
                e.id,
                e.owner_id,
                ou.full_name AS owner_name,
                e.location_id,
                e.pickup_address,
                e.pickup_village,
                e.pickup_mandal,
                e.pickup_district,
                e.pickup_pin_code,
                e.pickup_latitude,
                e.pickup_longitude,
                e.pickup_location_source,
                e.name,
                e.category_id,
                c.name AS category_name,
                e.equipment_type,
                e.description,
                e.price_per_hour,
                e.price_per_day,
                e.status,
                e.verification_status,
                e.driver_service_available,
                e.driver_charge,
                e.driver_charge_type,
                e.driver_details,
                e.driver_count,
                e.driver_available_schedule,
                e.driver_unavailable_dates,
                l.district,
                l.state,
                l.mandal,
                l.village,
                l.pin_code,
                l.latitude,
                l.longitude,
                ${selectDistanceSql},
                COALESCE((SELECT ROUND(AVG(er.rating)::numeric, 1) FROM equipment_ratings er WHERE er.equipment_id = e.id), 0) AS average_rating,
                (SELECT COUNT(*)::int FROM equipment_ratings er WHERE er.equipment_id = e.id) AS total_reviews,
                (SELECT file_url FROM equipment_media em WHERE em.equipment_id = e.id AND em.media_type = 'IMAGE' ORDER BY em.id ASC LIMIT 1) AS thumbnail_url
             FROM equipment e
             LEFT JOIN equipment_categories c ON e.category_id = c.id
             LEFT JOIN locations l ON e.location_id = l.id
             LEFT JOIN owners o ON e.owner_id = o.id
             LEFT JOIN users ou ON o.user_id = ou.id
             ${dataWhere.sql}
             ORDER BY ${orderBySql}
             LIMIT $${dataWhere.nextIdx} OFFSET $${dataWhere.nextIdx + 1}`,
            [...selectParams, ...dataWhere.vals, limitNum, offset]
        );

        const normalized = equipment.map((row) => ({
            ...row,
            distance_km: row.distance_km !== null && row.distance_km !== undefined ? Number(row.distance_km) : null
        }));

        return res.status(200).json({
            success: true,
            message: "Equipment search completed successfully",
            count: normalized.length,
            pagination: {
                page: pageNum,
                limit: limitNum,
                total,
                totalPages: Math.ceil(total / limitNum) || 1
            },
            searchMeta: {
                sortedBy: coords.hasCoordinates && sortMode === "nearest" ? "nearest" : sortMode,
                hasReferenceCoordinates: coords.hasCoordinates,
                referenceLocation: coords.locationLabel,
                distanceFallbackReason: coords.hasCoordinates ? null : coords.reason
            },
            data: normalized
        });

    } catch (error) {
        console.error("Search equipment error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to search equipment"
        });
    }
};

/**
 * Gets equipment belonging to a specific owner.
 * Access: Owner (for their own equipment), Area Admin (within assigned area), Super Admin.
 */
export const getEquipmentByOwner = async (req, res) => {
    try {
        const { ownerId } = req.params;

        const ownerIdNum = parsePositiveInt(ownerId);
        if (!ownerIdNum) {
            return res.status(400).json({ success: false, message: "Invalid owner ID" });
        }

        const { rows: ownerRows } = await pool.query(
            `SELECT id, user_id, location_id
             FROM owners
             WHERE id = $1`,
            [ownerIdNum]
        );

        if (ownerRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Owner not found"
            });
        }

        const owner = ownerRows[0];
        const user = req.user;

        // Role-based Access and Ownership Check
        if (user.role === "OWNER") {
            if (owner.user_id !== user.id) {
                return res.status(403).json({
                    success: false,
                    message: "You are not authorized to view another owner's equipment"
                });
            }
        } else if (user.role === "AREA_ADMIN") {
            if (!user.location_id || (owner.location_id && owner.location_id !== user.location_id)) {
                return res.status(403).json({
                    success: false,
                    message: "Area Admin cannot view equipment for owners outside their assigned area"
                });
            }
        } else if (user.role !== "SUPER_ADMIN") {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to perform this action"
            });
        }

        const { rows: equipment } = await pool.query(
            `SELECT
                e.id,
                e.owner_id,
                ou.full_name AS owner_name,
                e.location_id,
                e.pickup_address,
                e.pickup_village,
                e.pickup_mandal,
                e.pickup_district,
                e.pickup_pin_code,
                e.pickup_latitude,
                e.pickup_longitude,
                e.pickup_location_source,
                e.name,
                e.category_id,
                c.name AS category_name,
                e.equipment_type,
                e.description,
                e.price_per_hour,
                e.price_per_day,
                e.status,
                e.verification_status,
                e.driver_service_available,
                e.driver_charge,
                e.driver_charge_type,
                e.driver_details,
                e.driver_count,
                e.driver_available_schedule,
                e.driver_unavailable_dates,
                e.verified_by,
                e.verified_at,
                e.verification_remarks,
                e.created_at,
                e.updated_at,
                COALESCE((SELECT ROUND(AVG(er.rating)::numeric, 1) FROM equipment_ratings er WHERE er.equipment_id = e.id), 0) AS average_rating,
                (SELECT COUNT(*)::int FROM equipment_ratings er WHERE er.equipment_id = e.id) AS total_reviews,
                (SELECT file_url FROM equipment_media em WHERE em.equipment_id = e.id AND em.media_type = 'IMAGE' ORDER BY em.id ASC LIMIT 1) AS thumbnail_url
             FROM equipment e
             LEFT JOIN equipment_categories c ON e.category_id = c.id
             LEFT JOIN owners o ON e.owner_id = o.id
             LEFT JOIN users ou ON o.user_id = ou.id
             WHERE e.owner_id = $1
             ORDER BY e.created_at DESC`,
            [ownerIdNum]
        );

        return res.status(200).json({
            success: true,
            message: "Owner equipment fetched successfully",
            count: equipment.length,
            data: equipment
        });

    } catch (error) {
        console.error("Get owner equipment error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch owner equipment"
        });
    }
};

/**
 * Lists unverified equipment pending administrative review.
 * GET /api/equipment/admin/pending
 * Access: AREA_ADMIN (location-scoped), SUPER_ADMIN (platform-wide).
 */
export const getPendingVerificationEquipment = async (req, res) => {
    try {
        const { role, location_id } = req.user;

        let query = `
            SELECT
                e.id,
                e.name,
                e.category_id,
                c.name AS category_name,
                e.equipment_type,
                e.description,
                e.price_per_day,
                e.price_per_hour,
                e.status,
                e.verification_status,
                e.verification_remarks,
                e.created_at,
                e.owner_id,
                ou.full_name AS owner_name,
                ou.phone AS owner_phone,
                ou.email AS owner_email,
                e.location_id,
                l.state,
                l.district,
                l.mandal,
                l.village
            FROM equipment e
            LEFT JOIN equipment_categories c ON e.category_id = c.id
            LEFT JOIN locations l ON e.location_id = l.id
            JOIN owners o ON e.owner_id = o.id
            JOIN users ou ON o.user_id = ou.id
            WHERE e.verification_status = 'PENDING'
        `;

        const values = [];

        if (role === "AREA_ADMIN") {
            if (!location_id) {
                return res.status(403).json({
                    success: false,
                    message: "Area Admin has no assigned location"
                });
            }
            query += " AND e.location_id = $1";
            values.push(location_id);
        }

        query += " ORDER BY e.created_at ASC";

        const { rows } = await pool.query(query, values);

        return res.status(200).json({
            success: true,
            message: "Pending verification equipment fetched successfully",
            count: rows.length,
            data: rows
        });

    } catch (error) {
        console.error("Get pending equipment error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch pending equipment"
        });
    }
};

export const updateEquipmentPickupLocation = async (req, res) => {
    req.body = {
        pickup_address: req.body?.pickup_address,
        pickup_village: req.body?.pickup_village,
        pickup_mandal: req.body?.pickup_mandal,
        pickup_district: req.body?.pickup_district,
        pickup_pin_code: req.body?.pickup_pin_code,
        pickup_latitude: req.body?.pickup_latitude,
        pickup_longitude: req.body?.pickup_longitude,
        pickup_location_source: req.body?.pickup_location_source
    };
    return updateEquipment(req, res);
};

export const getEquipmentLocationHistory = async (req, res) => {
    try {
        const equipmentId = parsePositiveInt(req.params.equipmentId);
        if (!equipmentId) {
            return res.status(400).json({ success: false, message: "Invalid equipmentId" });
        }

        const { rows: eqRows } = await pool.query(
            "SELECT id, owner_id, location_id FROM equipment WHERE id = $1 LIMIT 1",
            [equipmentId]
        );
        if (eqRows.length === 0) {
            return res.status(404).json({ success: false, message: "Equipment not found" });
        }
        const eq = eqRows[0];

        if (req.user.role === "OWNER" && Number(eq.owner_id) !== Number(req.user.owner_id)) {
            return res.status(403).json({ success: false, message: "Access denied" });
        }
        if (req.user.role === "AREA_ADMIN" && Number(eq.location_id) !== Number(req.user.location_id)) {
            return res.status(403).json({ success: false, message: "Access denied outside jurisdiction" });
        }

        const { rows: history } = await pool.query(
            `SELECT h.*, u.full_name AS changed_by_name
             FROM equipment_location_history h
             JOIN users u ON u.id = h.changed_by_user_id
             WHERE h.equipment_id = $1
             ORDER BY h.created_at DESC, h.id DESC
             LIMIT 30`,
            [equipmentId]
        );

        return res.status(200).json({
            success: true,
            count: history.length,
            data: history
        });
    } catch (error) {
        console.error("getEquipmentLocationHistory error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to load equipment location history"
        });
    }
};

export const checkEquipmentAvailability = async (req, res) => {
    try {
        const eqId = parsePositiveInt(req.params.equipmentId);
        if (!eqId) {
            return res.status(400).json({ success: false, message: "Invalid equipmentId" });
        }

        const { start_date, end_date, exclude_booking_id } = req.query;
        if (!start_date || !end_date) {
            return res.status(400).json({
                success: false,
                message: "start_date and end_date are required"
            });
        }

        const startDate = new Date(start_date);
        const endDate = new Date(end_date);
        if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) {
            return res.status(400).json({
                success: false,
                message: "End date must be after start date"
            });
        }

        const { rows: eqRows } = await pool.query(
            `SELECT id, owner_id, name, price_per_day, status, verification_status,
                    driver_service_available, driver_charge, driver_charge_type,
                    driver_details, driver_count, driver_available_schedule, driver_unavailable_dates
             FROM equipment
             WHERE id = $1 LIMIT 1`,
            [eqId]
        );
        if (eqRows.length === 0) {
            return res.status(404).json({ success: false, message: "Equipment not found" });
        }
        const eq = eqRows[0];

        const excludeId = exclude_booking_id ? parsePositiveInt(exclude_booking_id) : null;
        const overlapParams = [eqId, end_date, start_date];
        let excludeSql = "";
        if (excludeId) {
            excludeSql = " AND id != $4";
            overlapParams.push(excludeId);
        }

        const { rows: eqOverlaps } = await pool.query(
            `SELECT id FROM bookings
             WHERE equipment_id = $1
               AND status IN ('PENDING', 'ACCEPTED', 'CONFIRMED', 'IN_PROGRESS')
               AND start_date < $2
               AND end_date > $3${excludeSql}`,
            overlapParams
        );

        const equipmentAvailable =
            eq.verification_status === "VERIFIED" &&
            eq.status === "AVAILABLE" &&
            eqOverlaps.length === 0;

        let equipmentConflictReason = null;
        if (eq.verification_status !== "VERIFIED") {
            equipmentConflictReason = "Equipment is not verified yet.";
        } else if (eq.status !== "AVAILABLE") {
            equipmentConflictReason = `Equipment is currently ${eq.status.toLowerCase()}.`;
        } else if (eqOverlaps.length > 0) {
            equipmentConflictReason = "Equipment is already booked for the selected dates.";
        }

        const driverCheck = await checkDriverAvailabilityForDates({
            equipmentRow: eq,
            startDate: start_date,
            endDate: end_date,
            excludeBookingId: excludeId
        });

        const eqOnlyPricing = calculateBookingPriceBreakdown({
            pricePerDay: eq.price_per_day,
            startDate: start_date,
            endDate: end_date,
            includeDriver: false
        });

        const withDriverPricing = calculateBookingPriceBreakdown({
            pricePerDay: eq.price_per_day,
            startDate: start_date,
            endDate: end_date,
            includeDriver: driverCheck.available,
            driverCharge: eq.driver_charge,
            driverChargeType: eq.driver_charge_type
        });

        return res.status(200).json({
            success: true,
            data: {
                equipmentId: eqId,
                equipmentAvailable,
                equipmentConflictReason,
                driverProvided: driverCheck.provided,
                driverAvailable: driverCheck.available,
                driverReasonCode: driverCheck.reasonCode,
                driverMessage: driverCheck.message,
                availableDriversCount: driverCheck.availableDriversCount,
                driverDetails: eq.driver_details || null,
                driverSchedule: eq.driver_available_schedule || null,
                driverChargeRate: driverCheck.driverChargeRate,
                driverChargeType: driverCheck.driverChargeType,
                driverChargeAmount: driverCheck.available ? withDriverPricing.driverChargeAmount : 0,
                rentalDays: eqOnlyPricing.rentalDays,
                pricePerDay: eqOnlyPricing.pricePerDay,
                equipmentRentalAmount: eqOnlyPricing.equipmentRentalAmount,
                totalWithEquipmentOnly: eqOnlyPricing.totalAmount,
                advanceWithEquipmentOnly: eqOnlyPricing.advanceAmount,
                remainingWithEquipmentOnly: eqOnlyPricing.remainingAmount,
                totalWithDriver: withDriverPricing.totalAmount,
                advanceWithDriver: withDriverPricing.advanceAmount,
                remainingWithDriver: withDriverPricing.remainingAmount
            }
        });
    } catch (error) {
        console.error("checkEquipmentAvailability error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to check equipment and driver availability"
        });
    }
};

/**
 * Owner: List own non-sensitive drivers & availability schedule
 * GET /api/owner/drivers
 */
export const getOwnerDrivers = async (req, res) => {
    try {
        const ownerId = req.user.owner_id;
        if (!ownerId) {
            return res.status(403).json({ success: false, message: "Owner profile required" });
        }
        const { rows } = await pool.query(
            `SELECT id, owner_id, driver_label, experience_summary, driver_phone_masked,
                    is_active, unavailable_dates, created_at, updated_at
             FROM owner_drivers
             WHERE owner_id = $1
             ORDER BY is_active DESC, id ASC`,
            [ownerId]
        );
        return res.status(200).json({
            success: true,
            count: rows.length,
            data: rows.map((r) => ({
                ...r,
                unavailable_dates: normalizeUnavailableDates(r.unavailable_dates)
            }))
        });
    } catch (error) {
        console.error("getOwnerDrivers error:", error.message || error);
        return res.status(500).json({ success: false, message: "Failed to load owner drivers" });
    }
};

/**
 * Owner: Add a driver/operator slot (no sensitive ID numbers required)
 * POST /api/owner/drivers
 */
export const createOwnerDriver = async (req, res) => {
    try {
        const ownerId = req.user.owner_id;
        if (!ownerId) {
            return res.status(403).json({ success: false, message: "Owner profile required" });
        }
        const { driver_label, experience_summary, driver_phone_masked, unavailable_dates } = req.body || {};
        const cleanLabel = String(driver_label || "").trim();
        if (cleanLabel.length < 2 || cleanLabel.length > 100) {
            return res.status(400).json({
                success: false,
                message: "Driver label must be between 2 and 100 characters"
            });
        }
        const cleanExp = experience_summary ? String(experience_summary).trim().slice(0, 200) : null;
        const cleanPhone = driver_phone_masked ? String(driver_phone_masked).trim().slice(0, 20) : null;
        const cleanDates = JSON.stringify(normalizeUnavailableDates(unavailable_dates));

        const ins = await pool.query(
            `INSERT INTO owner_drivers (owner_id, driver_label, experience_summary, driver_phone_masked, is_active, unavailable_dates)
             VALUES ($1, $2, $3, $4, TRUE, $5)
             RETURNING id`,
            [ownerId, cleanLabel, cleanExp, cleanPhone, cleanDates]
        );

        return res.status(201).json({
            success: true,
            message: "Driver added to your equipment service pool",
            data: {
                id: ins.rows[0].id,
                owner_id: ownerId,
                driver_label: cleanLabel,
                experience_summary: cleanExp,
                driver_phone_masked: cleanPhone,
                is_active: true,
                unavailable_dates: normalizeUnavailableDates(cleanDates)
            }
        });
    } catch (error) {
        console.error("createOwnerDriver error:", error.message || error);
        return res.status(500).json({ success: false, message: "Failed to add driver" });
    }
};

/**
 * Owner: Update driver label, availability toggle, or unavailable dates
 * PUT /api/owner/drivers/:driverId
 */
export const updateOwnerDriver = async (req, res) => {
    try {
        const ownerId = req.user.owner_id;
        const driverId = parsePositiveInt(req.params.driverId);
        if (!ownerId || !driverId) {
            return res.status(400).json({ success: false, message: "Invalid driver request" });
        }
        const { rows } = await pool.query("SELECT * FROM owner_drivers WHERE id = $1 LIMIT 1", [driverId]);
        if (rows.length === 0) {
            return res.status(404).json({ success: false, message: "Driver not found" });
        }
        if (Number(rows[0].owner_id) !== Number(ownerId)) {
            return res.status(403).json({ success: false, message: "Access denied" });
        }

        const { driver_label, experience_summary, driver_phone_masked, is_active, unavailable_dates } = req.body || {};
        const fields = [];
        const vals = [];

        if (driver_label !== undefined) {
            const lbl = String(driver_label).trim();
            if (lbl.length < 2 || lbl.length > 100) {
                return res.status(400).json({ success: false, message: "Driver label must be 2–100 characters" });
            }
            vals.push(lbl);
            fields.push(`driver_label = $${vals.length}`);
        }
        if (experience_summary !== undefined) {
            vals.push(experience_summary ? String(experience_summary).trim().slice(0, 200) : null);
            fields.push(`experience_summary = $${vals.length}`);
        }
        if (driver_phone_masked !== undefined) {
            vals.push(driver_phone_masked ? String(driver_phone_masked).trim().slice(0, 20) : null);
            fields.push(`driver_phone_masked = $${vals.length}`);
        }
        if (is_active !== undefined) {
            vals.push(parseDriverBoolean(is_active));
            fields.push(`is_active = $${vals.length}`);
        }
        if (unavailable_dates !== undefined) {
            vals.push(JSON.stringify(normalizeUnavailableDates(unavailable_dates)));
            fields.push(`unavailable_dates = $${vals.length}`);
        }

        if (fields.length === 0) {
            return res.status(400).json({ success: false, message: "No fields provided to update" });
        }

        vals.push(driverId);
        await pool.query(`UPDATE owner_drivers SET ${fields.join(", ")} WHERE id = $${vals.length}`, vals);
        const { rows: updated } = await pool.query("SELECT * FROM owner_drivers WHERE id = $1 LIMIT 1", [driverId]);

        return res.status(200).json({
            success: true,
            message: "Driver updated successfully",
            data: {
                ...updated[0],
                unavailable_dates: normalizeUnavailableDates(updated[0].unavailable_dates)
            }
        });
    } catch (error) {
        console.error("updateOwnerDriver error:", error.message || error);
        return res.status(500).json({ success: false, message: "Failed to update driver" });
    }
};

/**
 * Owner: Remove an unused driver slot
 * DELETE /api/owner/drivers/:driverId
 */
export const deleteOwnerDriver = async (req, res) => {
    try {
        const ownerId = req.user.owner_id;
        const driverId = parsePositiveInt(req.params.driverId);
        if (!ownerId || !driverId) {
            return res.status(400).json({ success: false, message: "Invalid driverId" });
        }
        const { rows } = await pool.query("SELECT owner_id FROM owner_drivers WHERE id = $1 LIMIT 1", [driverId]);
        if (rows.length === 0) {
            return res.status(404).json({ success: false, message: "Driver not found" });
        }
        if (Number(rows[0].owner_id) !== Number(ownerId)) {
            return res.status(403).json({ success: false, message: "Access denied" });
        }
        await pool.query("DELETE FROM owner_drivers WHERE id = $1", [driverId]);
        return res.status(200).json({ success: true, message: "Driver removed" });
    } catch (error) {
        console.error("deleteOwnerDriver error:", error.message || error);
        return res.status(500).json({ success: false, message: "Failed to delete driver" });
    }
};

export default {
    updateEquipmentStatus,
    getEquipmentById,
    getAvailableEquipment,
    updateEquipmentVerification,
    createEquipment,
    updateEquipment,
    updateEquipmentPickupLocation,
    deleteEquipment,
    searchEquipment,
    getEquipmentByOwner,
    getPendingVerificationEquipment,
    getEquipmentLocationHistory,
    checkEquipmentAvailability,
    getOwnerDrivers,
    createOwnerDriver,
    updateOwnerDriver,
    deleteOwnerDriver
};
