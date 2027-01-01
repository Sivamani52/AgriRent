import pool from "../db.js";
import { createNotification, notifySuperAdmins } from "./inAppNotificationService.js";

const DEFAULT_MAX_WORKLOAD = 25;

/**
 * Validate numerical latitude/longitude pair.
 */
export function isValidCoordinatePair(lat, lon) {
    if (lat === null || lat === undefined || lon === null || lon === undefined || lat === "" || lon === "") {
        return false;
    }
    const nLat = Number(lat);
    const nLon = Number(lon);
    if (!Number.isFinite(nLat) || !Number.isFinite(nLon)) return false;
    if (nLat < -90 || nLat > 90 || nLon < -180 || nLon > 180) return false;
    if (nLat === 0 && nLon === 0) return false;
    return true;
}

/**
 * Calculate approximate geographical (straight-line) distance using the Haversine formula.
 * Returns kilometers rounded to 2 decimal places, or null if invalid coordinates.
 */
export function calculateHaversineDistanceKm(lat1, lon1, lat2, lon2) {
    if (!isValidCoordinatePair(lat1, lon1) || !isValidCoordinatePair(lat2, lon2)) {
        return null;
    }
    const toRad = (deg) => (Number(deg) * Math.PI) / 180;
    const R = 6371; // Earth mean radius in km
    const dLat = toRad(Number(lat2) - Number(lat1));
    const dLon = toRad(Number(lon2) - Number(lon1));
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(Number(lat1))) *
            Math.cos(toRad(Number(lat2))) *
            Math.sin(dLon / 2) *
            Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c * 100) / 100;
}

/**
 * Read configurable Area Admin max workload capacity from platform_settings.
 */
export async function getMaxAreaAdminWorkload(connection = pool) {
    try {
        const { rows } = await connection.query(
            `SELECT setting_value FROM platform_settings WHERE setting_key = 'area_admin_max_workload' LIMIT 1`
        );
        if (rows.length > 0) {
            const parsed = parseInt(rows[0].setting_value, 10);
            if (Number.isFinite(parsed) && parsed >= 1) {
                return parsed;
            }
        }
    } catch {
        // Table may not exist during earliest bootstrap before migration
    }
    return DEFAULT_MAX_WORKLOAD;
}

/**
 * Update configurable Area Admin max workload capacity (Super Admin only).
 */
export async function setMaxAreaAdminWorkload(maxWorkload, updatedByUserId) {
    const val = parseInt(maxWorkload, 10);
    if (!Number.isFinite(val) || val < 1 || val > 1000) {
        throw new Error("Max workload must be an integer between 1 and 1000");
    }
    await pool.query(
        `INSERT INTO platform_settings (setting_key, setting_value, updated_by_user_id)
         VALUES ('area_admin_max_workload', $1, $2)
         ON CONFLICT (setting_key) DO UPDATE SET
            setting_value = EXCLUDED.setting_value,
            updated_by_user_id = EXCLUDED.updated_by_user_id`,
        [String(val), updatedByUserId || null]
    );
    return val;
}

/**
 * Resolve verified coordinates & location row without inventing fake coordinates.
 */
export async function resolveUserCoordinatesAndLocation(
    { locationId = null, latitude = null, longitude = null, district = null, mandal = null, village = null, pinCode = null },
    connection = pool
) {
    let resolvedLocation = null;

    if (locationId) {
        const { rows } = await connection.query(
            `SELECT id, state, district, mandal, panchayat, village, pin_code, latitude, longitude
             FROM locations WHERE id = $1 LIMIT 1`,
            [locationId]
        );
        if (rows.length > 0) {
            resolvedLocation = rows[0];
        }
    }

    if (!resolvedLocation && (pinCode || village || mandal || district)) {
        const conditions = [];
        const params = [];
        if (pinCode && String(pinCode).trim()) {
            params.push(String(pinCode).trim());
            conditions.push(`pin_code = $${params.length}`);
        }
        if (village && String(village).trim()) {
            params.push(String(village).trim());
            conditions.push(`LOWER(village) = LOWER($${params.length})`);
        }
        if (mandal && String(mandal).trim()) {
            params.push(String(mandal).trim());
            conditions.push(`LOWER(mandal) = LOWER($${params.length})`);
        }
        if (district && String(district).trim()) {
            params.push(String(district).trim());
            conditions.push(`LOWER(district) = LOWER($${params.length})`);
        }

        if (conditions.length > 0) {
            // Try progressively broader matching: full criteria first, then pin_code, then district
            const { rows: exact } = await connection.query(
                `SELECT id, state, district, mandal, panchayat, village, pin_code, latitude, longitude
                 FROM locations
                 WHERE ${conditions.join(" AND ")}
                 ORDER BY CASE WHEN latitude IS NOT NULL AND longitude IS NOT NULL THEN 0 ELSE 1 END, id ASC
                 LIMIT 1`,
                params
            );
            if (exact.length > 0) {
                resolvedLocation = exact[0];
            } else if (pinCode && String(pinCode).trim()) {
                const { rows: byPin } = await connection.query(
                    `SELECT id, state, district, mandal, panchayat, village, pin_code, latitude, longitude
                     FROM locations
                     WHERE pin_code = $1
                     ORDER BY CASE WHEN latitude IS NOT NULL AND longitude IS NOT NULL THEN 0 ELSE 1 END, id ASC
                     LIMIT 1`,
                    [String(pinCode).trim()]
                );
                if (byPin.length > 0) resolvedLocation = byPin[0];
            }
            if (!resolvedLocation && district && String(district).trim()) {
                const { rows: byDist } = await connection.query(
                    `SELECT id, state, district, mandal, panchayat, village, pin_code, latitude, longitude
                     FROM locations
                     WHERE LOWER(district) = LOWER($1)
                     ORDER BY CASE WHEN latitude IS NOT NULL AND longitude IS NOT NULL THEN 0 ELSE 1 END, id ASC
                     LIMIT 1`,
                    [String(district).trim()]
                );
                if (byDist.length > 0) resolvedLocation = byDist[0];
            }
        }
    }

    if (isValidCoordinatePair(latitude, longitude)) {
        return {
            latitude: Number(Number(latitude).toFixed(7)),
            longitude: Number(Number(longitude).toFixed(7)),
            location: resolvedLocation,
            coordinateSource: "GPS_HAVERSINE"
        };
    }

    if (resolvedLocation && isValidCoordinatePair(resolvedLocation.latitude, resolvedLocation.longitude)) {
        return {
            latitude: Number(resolvedLocation.latitude),
            longitude: Number(resolvedLocation.longitude),
            location: resolvedLocation,
            coordinateSource: "LOCATION_FALLBACK"
        };
    }

    return {
        latitude: null,
        longitude: null,
        location: resolvedLocation,
        coordinateSource: resolvedLocation ? "JURISDICTION_FALLBACK" : "UNASSIGNED"
    };
}

/**
 * Fetch all active eligible Area Admins with active assigned user count.
 */
async function getEligibleActiveAreaAdmins({ excludeAreaAdminIds = [] } = {}, connection = pool) {
    let excludeClause = "";
    const params = [];
    if (Array.isArray(excludeAreaAdminIds) && excludeAreaAdminIds.length > 0) {
        const cleanIds = excludeAreaAdminIds.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0);
        if (cleanIds.length > 0) {
            excludeClause = ` AND aa.id NOT IN (${cleanIds.map((_, i) => `$${i + 1}`).join(", ")})`;
            params.push(...cleanIds);
        }
    }

    const { rows } = await connection.query(
        `SELECT aa.id AS area_admin_id,
                aa.user_id,
                aa.location_id,
                COALESCE(aa.public_name, u.full_name) AS full_name,
                COALESCE(aa.official_phone, u.phone) AS phone,
                COALESCE(aa.official_email, u.email) AS email,
                u.profile_image_url,
                u.status AS account_status,
                l.state,
                l.district,
                l.mandal,
                l.panchayat,
                l.village,
                l.pin_code,
                COALESCE(aa.office_latitude, l.latitude) AS latitude,
                COALESCE(aa.office_longitude, l.longitude) AS longitude,
                (
                    SELECT COUNT(*)
                    FROM area_admin_assignments aaa
                    JOIN users au ON au.id = aaa.user_id
                    WHERE aaa.area_admin_id = aa.id
                      AND aaa.status = 'ACTIVE'
                      AND au.role IN ('FARMER', 'OWNER')
                ) AS active_workload
         FROM area_admins aa
         JOIN users u ON u.id = aa.user_id
         JOIN locations l ON l.id = aa.location_id
         WHERE u.role = 'AREA_ADMIN'
           AND u.status = 'ACTIVE'
           ${excludeClause}`,
        params
    );
    return rows;
}

/**
 * Core: Allocate the nearest eligible active Area Admin for a Farmer or Owner.
 * Preserves existing valid active assignment unless forceReassign = true.
 */
export async function allocateNearestAreaAdminForUser({
    userId,
    role,
    locationId = null,
    latitude = null,
    longitude = null,
    district = null,
    mandal = null,
    village = null,
    pinCode = null,
    forceReassign = false,
    excludeAreaAdminIds = [],
    assignedByUserId = null,
    reason = "Automatic nearest Area Admin allocation",
    actionTypeOverride = null,
    methodOverride = null,
    silentNotification = false
}) {
    const upperRole = String(role || "").toUpperCase();
    if (!userId || !["FARMER", "OWNER"].includes(upperRole)) {
        return { assigned: false, status: "NOT_APPLICABLE" };
    }

    // Check existing assignment
    const { rows: existingRows } = await pool.query(
        `SELECT aaa.*, u.status AS admin_account_status
         FROM area_admin_assignments aaa
         LEFT JOIN area_admins aa ON aa.id = aaa.area_admin_id
         LEFT JOIN users u ON u.id = aa.user_id
         WHERE aaa.user_id = $1
         LIMIT 1`,
        [userId]
    );
    const existing = existingRows[0] || null;

    if (
        !forceReassign &&
        existing &&
        existing.status === "ACTIVE" &&
        existing.area_admin_id &&
        existing.admin_account_status === "ACTIVE"
    ) {
        return {
            assigned: true,
            preserved: true,
            status: "ACTIVE",
            areaAdminId: existing.area_admin_id,
            distanceKm: existing.assigned_distance_km !== null ? Number(existing.assigned_distance_km) : null,
            method: existing.assignment_method
        };
    }

    // Fetch user's stored profile location/coords if not explicitly passed
    let effectiveLocId = locationId;
    let effectiveLat = latitude;
    let effectiveLon = longitude;

    if (!effectiveLocId || !isValidCoordinatePair(effectiveLat, effectiveLon)) {
        const table = upperRole === "OWNER" ? "owners" : "farmers";
        const { rows: profileRows } = await pool.query(
            `SELECT location_id, latitude, longitude FROM ${table} WHERE user_id = $1 LIMIT 1`,
            [userId]
        );
        if (profileRows.length > 0) {
            if (!effectiveLocId) effectiveLocId = profileRows[0].location_id;
            if (!isValidCoordinatePair(effectiveLat, effectiveLon)) {
                effectiveLat = profileRows[0].latitude;
                effectiveLon = profileRows[0].longitude;
            }
        }
    }

    const resolved = await resolveUserCoordinatesAndLocation({
        locationId: effectiveLocId,
        latitude: effectiveLat,
        longitude: effectiveLon,
        district,
        mandal,
        village,
        pinCode
    });

    const maxWorkload = await getMaxAreaAdminWorkload();
    const candidates = await getEligibleActiveAreaAdmins({ excludeAreaAdminIds });

    let chosenAdmin = null;
    let chosenDistanceKm = null;
    let assignmentMethod = methodOverride || resolved.coordinateSource;
    let historyActionType = actionTypeOverride || "AUTO_ALLOCATED";
    let awaitingReason = null;

    if (resolved.latitude !== null && resolved.longitude !== null) {
        const withDistances = candidates
            .map((c) => {
                const dist = calculateHaversineDistanceKm(resolved.latitude, resolved.longitude, c.latitude, c.longitude);
                return { ...c, distanceKm: dist };
            })
            .filter((c) => c.distanceKm !== null)
            .sort((a, b) => {
                if (a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm;
                if (Number(a.active_workload) !== Number(b.active_workload)) {
                    return Number(a.active_workload) - Number(b.active_workload);
                }
                return Number(a.area_admin_id) - Number(b.area_admin_id);
            });

        if (withDistances.length > 0) {
            const underCapacity = withDistances.filter((c) => Number(c.active_workload) < maxWorkload);
            if (underCapacity.length > 0) {
                chosenAdmin = underCapacity[0];
                chosenDistanceKm = chosenAdmin.distanceKm;
                // Check if nearest admin was skipped due to capacity
                const skippedDueToCapacity = withDistances[0].area_admin_id !== chosenAdmin.area_admin_id;
                if (!actionTypeOverride) {
                    if (skippedDueToCapacity) {
                        historyActionType = "CAPACITY_FALLBACK";
                    } else if (resolved.coordinateSource === "LOCATION_FALLBACK") {
                        historyActionType = "LOCATION_FALLBACK_ALLOCATED";
                    } else {
                        historyActionType = "AUTO_ALLOCATED";
                    }
                }
            } else {
                awaitingReason = `All eligible active Area Admins (${withDistances.length}) are currently at max workload capacity (${maxWorkload}). Escalated to Super Admin.`;
            }
        } else {
            awaitingReason = "No active Area Admins with verified coordinates found for distance calculation.";
        }
    } else if (resolved.location) {
        // Jurisdiction-only fallback without inventing coordinates
        const loc = resolved.location;
        const rankedJurisdiction = candidates
            .map((c) => {
                let tier = 99;
                if (Number(c.location_id) === Number(loc.id)) tier = 1;
                else if (loc.pin_code && c.pin_code && String(c.pin_code) === String(loc.pin_code)) tier = 2;
                else if (
                    loc.mandal &&
                    c.mandal &&
                    loc.district &&
                    c.district &&
                    String(c.mandal).toLowerCase() === String(loc.mandal).toLowerCase() &&
                    String(c.district).toLowerCase() === String(loc.district).toLowerCase()
                ) {
                    tier = 3;
                } else if (
                    loc.district &&
                    c.district &&
                    String(c.district).toLowerCase() === String(loc.district).toLowerCase()
                ) {
                    tier = 4;
                }
                return { ...c, jurisdictionTier: tier };
            })
            .filter((c) => c.jurisdictionTier < 99)
            .sort((a, b) => {
                if (a.jurisdictionTier !== b.jurisdictionTier) return a.jurisdictionTier - b.jurisdictionTier;
                if (Number(a.active_workload) !== Number(b.active_workload)) {
                    return Number(a.active_workload) - Number(b.active_workload);
                }
                return Number(a.area_admin_id) - Number(b.area_admin_id);
            });

        if (rankedJurisdiction.length > 0) {
            const underCapacity = rankedJurisdiction.filter((c) => Number(c.active_workload) < maxWorkload);
            if (underCapacity.length > 0) {
                chosenAdmin = underCapacity[0];
                chosenDistanceKm = null;
                assignmentMethod = methodOverride || "JURISDICTION_FALLBACK";
                if (!actionTypeOverride) historyActionType = "JURISDICTION_ALLOCATED";
            } else {
                awaitingReason = `All Area Admins matching jurisdiction ${loc.district} are at max workload capacity (${maxWorkload}). Escalated to Super Admin.`;
            }
        } else {
            awaitingReason = `No verified Area Admin covers jurisdiction (${loc.village}, ${loc.mandal}, ${loc.district}) and coordinates are unavailable.`;
        }
    } else {
        awaitingReason = "User has no registered location or coordinates for automatic Area Admin matching.";
    }

    const previousAreaAdminId = existing ? existing.area_admin_id : null;
    const newAreaAdminId = chosenAdmin ? chosenAdmin.area_admin_id : null;
    const finalStatus = chosenAdmin ? "ACTIVE" : "AWAITING_ASSIGNMENT";
    const finalMethod = chosenAdmin ? assignmentMethod : "UNASSIGNED";
    const finalReason = chosenAdmin ? reason : awaitingReason || reason;
    const finalHistoryAction = chosenAdmin ? historyActionType : "MARKED_AWAITING";

    await pool.query(
        `INSERT INTO area_admin_assignments (
            user_id, user_role, area_admin_id, assignment_method,
            assigned_distance_km, status, assigned_by_user_id, notes
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (user_id) DO UPDATE SET
            user_role = EXCLUDED.user_role,
            area_admin_id = EXCLUDED.area_admin_id,
            assignment_method = EXCLUDED.assignment_method,
            assigned_distance_km = EXCLUDED.assigned_distance_km,
            status = EXCLUDED.status,
            assigned_by_user_id = EXCLUDED.assigned_by_user_id,
            notes = EXCLUDED.notes,
            assigned_at = CURRENT_TIMESTAMP`,
        [
            userId,
            upperRole,
            newAreaAdminId,
            finalMethod,
            chosenDistanceKm,
            finalStatus,
            assignedByUserId,
            finalReason.slice(0, 300)
        ]
    );

    await pool.query(
        `INSERT INTO area_admin_assignment_history (
            user_id, previous_area_admin_id, new_area_admin_id,
            action_type, reason, distance_km, changed_by_user_id
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
            userId,
            previousAreaAdminId,
            newAreaAdminId,
            finalHistoryAction,
            finalReason.slice(0, 300),
            chosenDistanceKm,
            assignedByUserId
        ]
    );

    if (!silentNotification) {
        if (chosenAdmin) {
            const distText = chosenDistanceKm !== null ? ` (~${chosenDistanceKm} km approx.)` : "";
            const dashUrl = upperRole === "OWNER" ? "/owner/dashboard" : "/farmer/dashboard";
            await Promise.allSettled([
                createNotification({
                    userId,
                    title: "Your Local Area Admin Assigned",
                    titleTe: "మీ స్థానిక ఏరియా అడ్మిన్ కేటాయించబడ్డారు",
                    message: `${chosenAdmin.full_name} (${chosenAdmin.village || chosenAdmin.mandal}, ${chosenAdmin.district}) has been assigned to assist you${distText}.`,
                    messageTe: `మీకు సహాయం చేయడానికి ${chosenAdmin.full_name} (${chosenAdmin.village || chosenAdmin.mandal}, ${chosenAdmin.district}) నియమించబడ్డారు${distText}.`,
                    notificationType: "AREA_ADMIN_ASSIGNED",
                    category: "USER",
                    priority: "INFO",
                    relatedEntityType: "USER",
                    relatedEntityId: userId,
                    actionUrl: dashUrl,
                    dedupKey: `aa-assigned-${userId}-${newAreaAdminId}-${Date.now()}`
                })
            ]);
        } else {
            const { rows: uRows } = await pool.query("SELECT full_name FROM users WHERE id = $1", [userId]);
            const userName = uRows[0]?.full_name || `User #${userId}`;
            await Promise.allSettled([
                notifySuperAdmins({
                    title: "Area Admin Assignment Needed",
                    titleTe: "ఏరియా అడ్మిన్ కేటాయింపు అవసరం",
                    message: `${userName} (${upperRole}) could not be auto-assigned: ${finalReason}`,
                    messageTe: `${userName} (${upperRole}) కు ఆటోమేటిక్ కేటాయింపు సాధ్యం కాలేదు: ${finalReason}`,
                    notificationType: "AREA_ADMIN_AWAITING_ASSIGNMENT",
                    category: "USER",
                    priority: "ACTION",
                    relatedEntityType: "USER",
                    relatedEntityId: userId,
                    actionUrl: "/super-admin/allocations",
                    dedupKey: `sa-awaiting-aa-${userId}-${Date.now()}`
                })
            ]);
        }
    }

    return {
        assigned: Boolean(chosenAdmin),
        status: finalStatus,
        areaAdminId: newAreaAdminId,
        areaAdmin: chosenAdmin
            ? {
                  areaAdminId: chosenAdmin.area_admin_id,
                  userId: chosenAdmin.user_id,
                  fullName: chosenAdmin.full_name,
                  phone: chosenAdmin.phone,
                  email: chosenAdmin.email,
                  village: chosenAdmin.village,
                  mandal: chosenAdmin.mandal,
                  district: chosenAdmin.district,
                  pinCode: chosenAdmin.pin_code
              }
            : null,
        distanceKm: chosenDistanceKm,
        method: finalMethod,
        reason: finalReason
    };
}

/**
 * Automatically reassign all active Farmers & Owners when an Area Admin becomes inactive/suspended/blocked.
 */
export async function handleAreaAdminBecameUnavailable({
    areaAdminUserId,
    reason = "Assigned Area Admin became inactive",
    actorUserId = null
}) {
    const { rows: aaRows } = await pool.query("SELECT id FROM area_admins WHERE user_id = $1 LIMIT 1", [areaAdminUserId]);
    if (aaRows.length === 0) {
        return { affectedCount: 0, reassignedCount: 0, awaitingCount: 0 };
    }
    const inactiveAreaAdminId = aaRows[0].id;

    const { rows: affectedUsers } = await pool.query(
        `SELECT aaa.user_id, aaa.user_role,
                u.full_name,
                COALESCE(f.location_id, o.location_id) AS location_id,
                COALESCE(f.latitude, o.latitude) AS latitude,
                COALESCE(f.longitude, o.longitude) AS longitude
         FROM area_admin_assignments aaa
         JOIN users u ON u.id = aaa.user_id
         LEFT JOIN farmers f ON f.user_id = aaa.user_id
         LEFT JOIN owners o ON o.user_id = aaa.user_id
         WHERE aaa.area_admin_id = $1
           AND aaa.status = 'ACTIVE'`,
        [inactiveAreaAdminId]
    );

    let reassignedCount = 0;
    let awaitingCount = 0;
    const newlyNotifiedAdmins = new Map();

    for (const userRow of affectedUsers) {
        const result = await allocateNearestAreaAdminForUser({
            userId: userRow.user_id,
            role: userRow.user_role,
            locationId: userRow.location_id,
            latitude: userRow.latitude,
            longitude: userRow.longitude,
            forceReassign: true,
            excludeAreaAdminIds: [inactiveAreaAdminId],
            assignedByUserId: actorUserId,
            reason: `Auto-reassigned because previous Area Admin became unavailable (${reason})`,
            actionTypeOverride: "REASSIGNED_ON_ADMIN_INACTIVE",
            methodOverride: "AUTO_REASSIGNED",
            silentNotification: true
        });

        // Re-route any open/pending/in-progress assistance requests belonging to this user to the new admin
        await pool.query(
            `UPDATE assistance_requests
             SET assigned_area_admin_id = $1
             WHERE requester_user_id = $2
               AND status IN ('PENDING', 'IN_PROGRESS')`,
            [result.areaAdminId || null, userRow.user_id]
        );

        if (result.assigned && result.areaAdmin) {
            reassignedCount += 1;
            const dashUrl = userRow.user_role === "OWNER" ? "/owner/dashboard" : "/farmer/dashboard";
            const distNote = result.distanceKm !== null ? ` (~${result.distanceKm} km approx.)` : "";

            await createNotification({
                userId: userRow.user_id,
                title: "Your Local Area Admin Updated",
                titleTe: "మీ స్థానిక ఏరియా అడ్మిన్ నవీకరించబడ్డారు",
                message: `Your previous Area Admin is unavailable. ${result.areaAdmin.fullName} (${result.areaAdmin.village || result.areaAdmin.mandal}, ${result.areaAdmin.district}) has been assigned to you${distNote}.`,
                messageTe: `మీ మునుపటి ఏరియా అడ్మిన్ అందుబాటులో లేరు. కొత్తగా ${result.areaAdmin.fullName} (${result.areaAdmin.village || result.areaAdmin.mandal}, ${result.areaAdmin.district}) నియమించబడ్డారు${distNote}.`,
                notificationType: "AREA_ADMIN_REASSIGNED",
                category: "USER",
                priority: "INFO",
                relatedEntityType: "USER",
                relatedEntityId: userRow.user_id,
                actionUrl: dashUrl,
                dedupKey: `aa-reassigned-${userRow.user_id}-${result.areaAdminId}-${Date.now()}`
            });

            const existingBucket = newlyNotifiedAdmins.get(result.areaAdmin.userId) || [];
            existingBucket.push(userRow.full_name);
            newlyNotifiedAdmins.set(result.areaAdmin.userId, existingBucket);
        } else {
            awaitingCount += 1;
            const dashUrl = userRow.user_role === "OWNER" ? "/owner/dashboard" : "/farmer/dashboard";
            await Promise.allSettled([
                createNotification({
                    userId: userRow.user_id,
                    title: "Area Admin Reassignment Pending",
                    titleTe: "కొత్త ఏరియా అడ్మిన్ కేటాయింపు పెండింగ్‌లో ఉంది",
                    message: "Your previous Area Admin became unavailable. Super Admin has been notified to assign a new Area Admin to you.",
                    messageTe: "మీ మునుపటి ఏరియా అడ్మిన్ అందుబాటులో లేరు. కొత్త ఏరియా అడ్మిన్‌ను కేటాయించడానికి సూపర్ అడ్మిన్‌కు తెలియజేయబడింది.",
                    notificationType: "AREA_ADMIN_AWAITING_ASSIGNMENT",
                    category: "USER",
                    priority: "ACTION",
                    relatedEntityType: "USER",
                    relatedEntityId: userRow.user_id,
                    actionUrl: dashUrl,
                    dedupKey: `aa-await-${userRow.user_id}-${Date.now()}`
                }),
                notifySuperAdmins({
                    title: "Area Admin Reassignment Required",
                    titleTe: "ఏరియా అడ్మిన్ పునఃకేటాయింపు అవసరం",
                    message: `${userRow.full_name} (${userRow.user_role}) needs manual Area Admin assignment after admin deactivation.`,
                    messageTe: `ఏరియా అడ్మిన్ నిలిపివేత తర్వాత ${userRow.full_name} కు మాన్యువల్ కేటాయింపు అవసరం.`,
                    notificationType: "SA_REASSIGN_NEEDED",
                    category: "USER",
                    priority: "ACTION",
                    relatedEntityType: "USER",
                    relatedEntityId: userRow.user_id,
                    actionUrl: "/super-admin/allocations",
                    dedupKey: `sa-reassign-${userRow.user_id}-${Date.now()}`
                })
            ]);
        }
    }

    for (const [adminUserId, names] of newlyNotifiedAdmins.entries()) {
        await createNotification({
            userId: adminUserId,
            title: "New Users Assigned to You",
            titleTe: "మీకు కొత్త వినియోగదారులు కేటాయించబడ్డారు",
            message: `${names.length} user(s) (${names.slice(0, 3).join(", ")}${names.length > 3 ? "..." : ""}) have been automatically assigned to your support area.`,
            messageTe: `మీ సేవా ప్రాంతానికి ${names.length} కొత్త వినియోగదారులు ఆటోమేటిక్‌గా కేటాయించబడ్డారు.`,
            notificationType: "AREA_ADMIN_USERS_ASSIGNED",
            category: "USER",
            priority: "ACTION",
            relatedEntityType: "USER",
            relatedEntityId: adminUserId,
            actionUrl: "/area-admin/assistance",
            dedupKey: `aa-new-users-${adminUserId}-${Date.now()}`
        });
    }

    return {
        affectedCount: affectedUsers.length,
        reassignedCount,
        awaitingCount
    };
}

/**
 * Fetch enriched assigned Area Admin card payload for a Farmer or Owner.
 * Triggers automatic allocation seamlessly if the user has no assignment yet.
 */
export async function getAssignedAreaAdminDetailsForUser(userId, role) {
    const upperRole = String(role || "").toUpperCase();
    if (!["FARMER", "OWNER"].includes(upperRole)) {
        return null;
    }

    const fetchQuery = async () => {
        const { rows } = await pool.query(
            `SELECT aaa.id AS assignment_id,
                    aaa.user_id,
                    aaa.user_role,
                    aaa.area_admin_id,
                    aaa.assignment_method,
                    aaa.assigned_distance_km,
                    aaa.status AS assignment_status,
                    aaa.notes,
                    aaa.assigned_at,
                    aa.location_id AS admin_location_id,
                    aa.public_name,
                    aa.official_email,
                    aa.official_phone,
                    aa.office_name,
                    aa.office_address,
                    aa.office_village,
                    aa.office_mandal,
                    aa.office_district,
                    aa.office_state,
                    aa.office_pin_code,
                    aa.office_latitude,
                    aa.office_longitude,
                    aa.office_working_hours,
                    u.id AS admin_user_id,
                    u.full_name AS admin_name,
                    u.phone AS admin_phone,
                    u.email AS admin_email,
                    u.profile_image_url AS admin_profile_image_url,
                    u.status AS admin_account_status,
                    l.state,
                    l.district,
                    l.mandal,
                    l.panchayat,
                    l.village,
                    l.pin_code,
                    l.latitude AS hub_latitude,
                    l.longitude AS hub_longitude,
                    COALESCE(uf.latitude, u_caller.geo_latitude, ul.latitude) AS caller_latitude,
                    COALESCE(uf.longitude, u_caller.geo_longitude, ul.longitude) AS caller_longitude
             FROM area_admin_assignments aaa
             LEFT JOIN area_admins aa ON aa.id = aaa.area_admin_id
             LEFT JOIN users u ON u.id = aa.user_id
             LEFT JOIN locations l ON l.id = aa.location_id
             JOIN users u_caller ON u_caller.id = aaa.user_id
             LEFT JOIN (
                 SELECT user_id, location_id, latitude, longitude FROM farmers
                 UNION ALL
                 SELECT user_id, location_id, latitude, longitude FROM owners
             ) uf ON uf.user_id = aaa.user_id
             LEFT JOIN locations ul ON ul.id = uf.location_id
             WHERE aaa.user_id = $1
             LIMIT 1`,
            [userId]
        );
        return rows[0] || null;
    };

    let row = await fetchQuery();

    if (!row || (row.assignment_status === "ACTIVE" && (!row.area_admin_id || row.admin_account_status !== "ACTIVE"))) {
        await allocateNearestAreaAdminForUser({
            userId,
            role: upperRole,
            forceReassign: Boolean(row && (!row.area_admin_id || row.admin_account_status !== "ACTIVE")),
            reason: "Auto-allocated on dashboard access"
        });
        row = await fetchQuery();
    }

    if (!row || row.assignment_status === "AWAITING_ASSIGNMENT" || !row.area_admin_id) {
        return {
            status: "AWAITING_ASSIGNMENT",
            assignmentMethod: row?.assignment_method || "UNASSIGNED",
            notes: row?.notes || "Your local Area Admin has not been assigned yet.",
            assignedDistanceKm: null,
            areaAdmin: null
        };
    }

    const effectiveOfficeLat =
        row.office_latitude !== null && row.office_latitude !== undefined
            ? Number(row.office_latitude)
            : row.hub_latitude !== null && row.hub_latitude !== undefined
                ? Number(row.hub_latitude)
                : null;
    const effectiveOfficeLon =
        row.office_longitude !== null && row.office_longitude !== undefined
            ? Number(row.office_longitude)
            : row.hub_longitude !== null && row.hub_longitude !== undefined
                ? Number(row.hub_longitude)
                : null;

    const liveOfficeDistanceKm =
        isValidCoordinatePair(row.caller_latitude, row.caller_longitude) &&
        isValidCoordinatePair(effectiveOfficeLat, effectiveOfficeLon)
            ? calculateHaversineDistanceKm(
                row.caller_latitude,
                row.caller_longitude,
                effectiveOfficeLat,
                effectiveOfficeLon
            )
            : row.assigned_distance_km !== null
                ? Number(row.assigned_distance_km)
                : null;

    const displayName = row.public_name || row.admin_name;
    const displayPhone = row.official_phone || row.admin_phone;
    const displayEmail = row.official_email || row.admin_email;
    const officeVillage = row.office_village || row.village || null;
    const officeMandal = row.office_mandal || row.mandal || null;
    const officeDistrict = row.office_district || row.district || null;
    const officeState = row.office_state || row.state || null;
    const officePinCode = row.office_pin_code || row.pin_code || null;
    const officeAddress =
        row.office_address ||
        [officeVillage, officeMandal, officeDistrict, officeState].filter(Boolean).join(", ") ||
        null;

    // Strictly expose ONLY public office & contact information (never personal home address/geo)
    return {
        status: row.assignment_status,
        assignmentMethod: row.assignment_method,
        assignedDistanceKm: liveOfficeDistanceKm,
        distanceLabel:
            liveOfficeDistanceKm !== null
                ? `Approx. ${liveOfficeDistanceKm} km geographical distance`
                : "Matched by verified area jurisdiction",
        assignedAt: row.assigned_at,
        areaAdmin: {
            areaAdminId: row.area_admin_id,
            userId: row.admin_user_id,
            designation: "Area Admin",
            fullName: displayName,
            publicName: displayName,
            phone: displayPhone,
            officialPhone: displayPhone,
            email: displayEmail,
            officialEmail: displayEmail,
            profileImageUrl: row.admin_profile_image_url || null,
            accountStatus: row.admin_account_status,
            isAvailable: row.admin_account_status === "ACTIVE",
            assignedArea: [row.village, row.mandal, row.district].filter(Boolean).join(", "),
            village: row.village,
            mandal: row.mandal,
            district: row.district,
            state: row.state,
            pinCode: row.pin_code,
            officeName:
                row.office_name ||
                `${row.mandal || row.district || "Regional"} AgriRent Facilitation Office`,
            officeAddress,
            officeVillage,
            officeMandal,
            officeDistrict,
            officeState,
            officePinCode,
            officeLatitude: effectiveOfficeLat,
            officeLongitude: effectiveOfficeLon,
            workingHours: row.office_working_hours || "Mon–Sat, 9:00 AM – 6:00 PM"
        }
    };
}
