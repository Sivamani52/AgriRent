import pool from "../db.js";
import {
    allocateNearestAreaAdminForUser,
    calculateHaversineDistanceKm,
    getAssignedAreaAdminDetailsForUser,
    getMaxAreaAdminWorkload,
    isValidCoordinatePair,
    setMaxAreaAdminWorkload
} from "../services/areaAdminAllocationService.js";
import { createNotification, notifySuperAdmins } from "../services/inAppNotificationService.js";
import { extractClientIp, logSecurityEvent } from "../services/securityAuditService.js";
import { parsePositiveInt } from "../utils/responseHelper.js";

const VALID_ASSISTANCE_CATEGORIES = [
    "REGISTRATION_HELP",
    "EQUIPMENT_HELP",
    "BOOKING_ASSISTANCE",
    "PAYMENT_ASSISTANCE",
    "LOCATION_HELP",
    "COMPLAINT",
    "OTHER"
];

const VALID_ASSISTANCE_STATUSES = ["PENDING", "IN_PROGRESS", "RESOLVED", "ESCALATED"];

/**
 * GET /api/allocation/my-area-admin
 * Access: FARMER, OWNER
 */
export const getMyAreaAdmin = async (req, res) => {
    try {
        const result = await getAssignedAreaAdminDetailsForUser(req.user.id, req.user.role);
        return res.status(200).json({
            success: true,
            message: result?.areaAdmin
                ? "Assigned Area Admin fetched successfully"
                : "Awaiting Area Admin Assignment",
            data: result
        });
    } catch (error) {
        console.error("getMyAreaAdmin error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch assigned Area Admin details"
        });
    }
};

/**
 * POST /api/assistance-requests
 * Access: FARMER, OWNER
 */
export const createAssistanceRequest = async (req, res) => {
    try {
        const { category, description } = req.body;
        const upperCategory = String(category || "").trim().toUpperCase();

        if (!VALID_ASSISTANCE_CATEGORIES.includes(upperCategory)) {
            return res.status(400).json({
                success: false,
                message: `Invalid category. Allowed: ${VALID_ASSISTANCE_CATEGORIES.join(", ")}`
            });
        }

        const trimmedDescription = String(description || "").trim();
        if (trimmedDescription.length < 5 || trimmedDescription.length > 2000) {
            return res.status(400).json({
                success: false,
                message: "Description must be between 5 and 2000 characters"
            });
        }

        // Ensure assignment check runs if user had no assignment yet
        const allocation = await getAssignedAreaAdminDetailsForUser(req.user.id, req.user.role);
        const assignedAreaAdminId = allocation?.areaAdmin?.areaAdminId || null;
        const assignedAdminUserId = allocation?.areaAdmin?.userId || null;

        const [insertResult] = await pool.query(
            `INSERT INTO assistance_requests (
                requester_user_id, requester_role, assigned_area_admin_id, category, description, status
             )
             VALUES (?, ?, ?, ?, ?, 'PENDING')`,
            [req.user.id, req.user.role, assignedAreaAdminId, upperCategory, trimmedDescription]
        );
        const requestId = insertResult.insertId;

        if (assignedAdminUserId) {
            await createNotification({
                userId: assignedAdminUserId,
                title: `New Assistance Request (#${requestId})`,
                titleTe: `కొత్త సహాయ అభ్యర్థన (#${requestId})`,
                message: `${req.user.full_name} (${req.user.role}) requested ${upperCategory.replace(/_/g, " ").toLowerCase()}: "${trimmedDescription.slice(0, 100)}"`,
                messageTe: `${req.user.full_name} (${req.user.role === "OWNER" ? "యజమాని" : "రైతు"}) సహాయం కోరారు (#${requestId}).`,
                notificationType: "ASSISTANCE_REQUEST_CREATED",
                category: "USER",
                priority: "ACTION",
                relatedEntityType: "ASSISTANCE_REQUEST",
                relatedEntityId: requestId,
                actionUrl: "/area-admin/assistance",
                dedupKey: `assist-req-${requestId}-admin-${assignedAdminUserId}`
            });
        } else {
            await notifySuperAdmins({
                title: `Unassigned Assistance Request (#${requestId})`,
                titleTe: `ఏరియా అడ్మిన్ లేని సహాయ అభ్యర్థన (#${requestId})`,
                message: `${req.user.full_name} (${req.user.role}) submitted a support request while awaiting Area Admin assignment.`,
                messageTe: `ఏరియా అడ్మిన్ కేటాయింపు కోసం వేచి ఉన్న ${req.user.full_name} సహాయ అభ్యర్థన పంపారు.`,
                notificationType: "ASSISTANCE_REQUEST_UNASSIGNED",
                category: "USER",
                priority: "ACTION",
                relatedEntityType: "ASSISTANCE_REQUEST",
                relatedEntityId: requestId,
                actionUrl: "/super-admin/allocations",
                dedupKey: `assist-req-sa-${requestId}`
            });
        }

        return res.status(201).json({
            success: true,
            message: "Assistance request submitted successfully",
            data: {
                id: requestId,
                requesterUserId: req.user.id,
                requesterRole: req.user.role,
                assignedAreaAdminId,
                category: upperCategory,
                description: trimmedDescription,
                status: "PENDING",
                createdAt: new Date().toISOString()
            }
        });
    } catch (error) {
        console.error("createAssistanceRequest error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to submit assistance request"
        });
    }
};

/**
 * GET /api/assistance-requests/my
 * Access: FARMER, OWNER
 */
export const getMyAssistanceRequests = async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT ar.id,
                    ar.requester_user_id,
                    ar.requester_role,
                    ar.assigned_area_admin_id,
                    ar.category,
                    ar.description,
                    ar.status,
                    ar.admin_response,
                    ar.responded_by_user_id,
                    ar.created_at,
                    ar.updated_at,
                    ar.resolved_at,
                    aa_u.full_name AS assigned_admin_name,
                    aa_u.phone AS assigned_admin_phone,
                    l.village AS admin_village,
                    l.mandal AS admin_mandal,
                    l.district AS admin_district
             FROM assistance_requests ar
             LEFT JOIN area_admins aa ON aa.id = ar.assigned_area_admin_id
             LEFT JOIN users aa_u ON aa_u.id = aa.user_id
             LEFT JOIN locations l ON l.id = aa.location_id
             WHERE ar.requester_user_id = ?
             ORDER BY ar.created_at DESC, ar.id DESC
             LIMIT 100`,
            [req.user.id]
        );

        return res.status(200).json({
            success: true,
            count: rows.length,
            data: rows
        });
    } catch (error) {
        console.error("getMyAssistanceRequests error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch your assistance requests"
        });
    }
};

/**
 * GET /api/assistance-requests/assigned
 * Access: AREA_ADMIN (strictly their assigned requests), SUPER_ADMIN
 */
export const getAssignedAssistanceRequests = async (req, res) => {
    try {
        const { status, category, search } = req.query;

        const conditions = [];
        const params = [];

        if (req.user.role === "AREA_ADMIN") {
            if (!req.user.area_admin_id) {
                return res.status(403).json({
                    success: false,
                    message: "Area Admin profile not linked"
                });
            }
            conditions.push("ar.assigned_area_admin_id = ?");
            params.push(req.user.area_admin_id);
        }

        if (status && VALID_ASSISTANCE_STATUSES.includes(String(status).toUpperCase())) {
            conditions.push("ar.status = ?");
            params.push(String(status).toUpperCase());
        }

        if (category && VALID_ASSISTANCE_CATEGORIES.includes(String(category).toUpperCase())) {
            conditions.push("ar.category = ?");
            params.push(String(category).toUpperCase());
        }

        if (search && String(search).trim()) {
            const like = `%${String(search).trim()}%`;
            conditions.push("(u.full_name LIKE ? OR u.phone LIKE ? OR ar.description LIKE ?)");
            params.push(like, like, like);
        }

        const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

        const [rows] = await pool.query(
            `SELECT ar.id,
                    ar.requester_user_id,
                    ar.requester_role,
                    ar.assigned_area_admin_id,
                    ar.category,
                    ar.description,
                    ar.status,
                    ar.admin_response,
                    ar.responded_by_user_id,
                    ar.created_at,
                    ar.updated_at,
                    ar.resolved_at,
                    u.full_name AS requester_name,
                    u.phone AS requester_phone,
                    u.email AS requester_email,
                    u.status AS requester_account_status,
                    l.village AS requester_village,
                    l.mandal AS requester_mandal,
                    l.district AS requester_district,
                    l.pin_code AS requester_pin_code,
                    aaa.assigned_distance_km,
                    aaa.assignment_method,
                    aa_u.full_name AS assigned_admin_name
             FROM assistance_requests ar
             JOIN users u ON u.id = ar.requester_user_id
             LEFT JOIN farmers f ON f.user_id = u.id
             LEFT JOIN owners o ON o.user_id = u.id
             LEFT JOIN locations l ON l.id = COALESCE(f.location_id, o.location_id)
             LEFT JOIN area_admin_assignments aaa ON aaa.user_id = u.id
             LEFT JOIN area_admins aa ON aa.id = ar.assigned_area_admin_id
             LEFT JOIN users aa_u ON aa_u.id = aa.user_id
             ${whereSql}
             ORDER BY FIELD(ar.status, 'PENDING', 'IN_PROGRESS', 'ESCALATED', 'RESOLVED'), ar.created_at DESC
             LIMIT 200`,
            params
        );

        return res.status(200).json({
            success: true,
            count: rows.length,
            data: rows
        });
    } catch (error) {
        console.error("getAssignedAssistanceRequests error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch assigned assistance requests"
        });
    }
};

/**
 * GET /api/assistance-requests/:requestId
 * Access: Requester (own), Assigned Area Admin (own assigned), Super Admin
 */
export const getAssistanceRequestById = async (req, res) => {
    try {
        const requestId = parsePositiveInt(req.params.requestId);
        if (!requestId) {
            return res.status(400).json({ success: false, message: "Invalid requestId" });
        }

        const [rows] = await pool.query(
            `SELECT ar.*,
                    u.full_name AS requester_name,
                    u.phone AS requester_phone,
                    u.email AS requester_email,
                    l.village AS requester_village,
                    l.mandal AS requester_mandal,
                    l.district AS requester_district
             FROM assistance_requests ar
             JOIN users u ON u.id = ar.requester_user_id
             LEFT JOIN farmers f ON f.user_id = u.id
             LEFT JOIN owners o ON o.user_id = u.id
             LEFT JOIN locations l ON l.id = COALESCE(f.location_id, o.location_id)
             WHERE ar.id = ?
             LIMIT 1`,
            [requestId]
        );

        if (rows.length === 0) {
            return res.status(404).json({ success: false, message: "Assistance request not found" });
        }

        const item = rows[0];
        if (["FARMER", "OWNER"].includes(req.user.role) && Number(item.requester_user_id) !== Number(req.user.id)) {
            return res.status(403).json({ success: false, message: "Access denied to another user's assistance request" });
        }
        if (req.user.role === "AREA_ADMIN" && Number(item.assigned_area_admin_id) !== Number(req.user.area_admin_id)) {
            return res.status(403).json({ success: false, message: "Access denied: Request is not assigned to your area" });
        }

        return res.status(200).json({ success: true, data: item });
    } catch (error) {
        console.error("getAssistanceRequestById error:", error.message || error);
        return res.status(500).json({ success: false, message: "Failed to fetch assistance request" });
    }
};

/**
 * PATCH /api/assistance-requests/:requestId
 * Access: Assigned AREA_ADMIN or SUPER_ADMIN
 */
export const updateAssistanceRequestStatus = async (req, res) => {
    try {
        const requestId = parsePositiveInt(req.params.requestId);
        if (!requestId) {
            return res.status(400).json({ success: false, message: "Invalid requestId" });
        }

        const { status, admin_response } = req.body;
        const upperStatus = status ? String(status).trim().toUpperCase() : null;

        if (upperStatus && !VALID_ASSISTANCE_STATUSES.includes(upperStatus)) {
            return res.status(400).json({
                success: false,
                message: `Invalid status. Allowed: ${VALID_ASSISTANCE_STATUSES.join(", ")}`
            });
        }

        const [rows] = await pool.query(
            `SELECT ar.*, u.full_name AS requester_name
             FROM assistance_requests ar
             JOIN users u ON u.id = ar.requester_user_id
             WHERE ar.id = ? LIMIT 1`,
            [requestId]
        );
        if (rows.length === 0) {
            return res.status(404).json({ success: false, message: "Assistance request not found" });
        }

        const existing = rows[0];
        if (req.user.role === "AREA_ADMIN" && Number(existing.assigned_area_admin_id) !== Number(req.user.area_admin_id)) {
            return res.status(403).json({
                success: false,
                message: "Access denied: You can only update assistance requests assigned to you"
            });
        }

        const nextStatus = upperStatus || existing.status;
        const nextResponse =
            admin_response !== undefined ? String(admin_response).trim() || null : existing.admin_response;

        if (nextStatus === "RESOLVED" && !nextResponse) {
            return res.status(400).json({
                success: false,
                message: "Please include an explanation or response note when marking a request as resolved"
            });
        }

        const resolvedAtSql = nextStatus === "RESOLVED" ? "NOW()" : "NULL";

        await pool.query(
            `UPDATE assistance_requests
             SET status = ?,
                 admin_response = ?,
                 responded_by_user_id = ?,
                 resolved_at = ${resolvedAtSql}
             WHERE id = ?`,
            [nextStatus, nextResponse, req.user.id, requestId]
        );

        const requesterDash = existing.requester_role === "OWNER" ? "/owner/dashboard" : "/farmer/dashboard";
        const statusMsgMap = {
            PENDING: "is pending review",
            IN_PROGRESS: "is now being handled by your Area Admin",
            RESOLVED: "has been resolved",
            ESCALATED: "has been escalated to Super Admin for review"
        };

        const notifPromises = [
            createNotification({
                userId: existing.requester_user_id,
                title: `Assistance Request #${requestId}: ${nextStatus.replace(/_/g, " ")}`,
                titleTe: `సహాయ అభ్యర్థన #${requestId} నవీకరణ`,
                message: `Your assistance request ${statusMsgMap[nextStatus] || nextStatus}${nextResponse ? ` — Note: "${nextResponse.slice(0, 140)}"` : ""}`,
                messageTe: `మీ సహాయ అభ్యర్థన స్థితి: ${nextStatus}${nextResponse ? ` — గమనిక: "${nextResponse.slice(0, 140)}"` : ""}`,
                notificationType: "ASSISTANCE_REQUEST_UPDATED",
                category: "USER",
                priority: nextStatus === "RESOLVED" ? "SUCCESS" : "INFO",
                relatedEntityType: "ASSISTANCE_REQUEST",
                relatedEntityId: requestId,
                actionUrl: requesterDash,
                dedupKey: `assist-upd-${requestId}-${nextStatus}-${Date.now()}`
            })
        ];

        if (nextStatus === "ESCALATED") {
            notifPromises.push(
                notifySuperAdmins({
                    title: `Escalated Assistance Request (#${requestId})`,
                    titleTe: `ఎస్కలేట్ చేయబడిన సహాయ అభ్యర్థన (#${requestId})`,
                    message: `${existing.requester_name} (${existing.requester_role}) request #${requestId} was escalated by Area Admin. Note: ${nextResponse || "No note"}`,
                    messageTe: `సహాయ అభ్యర్థన #${requestId} సూపర్ అడ్మిన్‌కు ఎస్కలేట్ చేయబడింది.`,
                    notificationType: "ASSISTANCE_REQUEST_ESCALATED",
                    category: "USER",
                    priority: "ACTION",
                    relatedEntityType: "ASSISTANCE_REQUEST",
                    relatedEntityId: requestId,
                    actionUrl: "/super-admin/allocations",
                    dedupKey: `assist-esc-${requestId}-${Date.now()}`
                })
            );
        }

        await Promise.allSettled(notifPromises);

        return res.status(200).json({
            success: true,
            message: `Assistance request #${requestId} updated to ${nextStatus}`,
            data: {
                id: requestId,
                status: nextStatus,
                adminResponse: nextResponse,
                respondedByUserId: req.user.id
            }
        });
    } catch (error) {
        console.error("updateAssistanceRequestStatus error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to update assistance request"
        });
    }
};

/**
 * GET /api/admin/super/allocations
 * Access: SUPER_ADMIN only
 */
export const getSuperAdminAllocationsOverview = async (req, res) => {
    try {
        const maxWorkload = await getMaxAreaAdminWorkload();

        const [areaAdmins] = await pool.query(
            `SELECT aa.id AS area_admin_id,
                    aa.user_id,
                    aa.location_id,
                    u.full_name,
                    u.phone,
                    u.email,
                    u.status,
                    l.state,
                    l.district,
                    l.mandal,
                    l.village,
                    l.pin_code,
                    l.latitude,
                    l.longitude,
                    (
                        SELECT COUNT(*)
                        FROM area_admin_assignments aaa
                        WHERE aaa.area_admin_id = aa.id AND aaa.status = 'ACTIVE'
                    ) AS assigned_users_count,
                    (
                        SELECT COUNT(*)
                        FROM area_admin_assignments aaa
                        WHERE aaa.area_admin_id = aa.id AND aaa.status = 'ACTIVE' AND aaa.user_role = 'FARMER'
                    ) AS assigned_farmers_count,
                    (
                        SELECT COUNT(*)
                        FROM area_admin_assignments aaa
                        WHERE aaa.area_admin_id = aa.id AND aaa.status = 'ACTIVE' AND aaa.user_role = 'OWNER'
                    ) AS assigned_owners_count,
                    (
                        SELECT COUNT(*)
                        FROM assistance_requests ar
                        WHERE ar.assigned_area_admin_id = aa.id AND ar.status IN ('PENDING', 'IN_PROGRESS')
                    ) AS open_assistance_count
             FROM area_admins aa
             JOIN users u ON u.id = aa.user_id
             JOIN locations l ON l.id = aa.location_id
             ORDER BY u.status = 'ACTIVE' DESC, assigned_users_count DESC, u.full_name ASC`
        );

        const [assignments] = await pool.query(
            `SELECT u.id AS user_id,
                    u.full_name,
                    u.phone,
                    u.email,
                    u.role AS user_role,
                    u.status AS user_account_status,
                    COALESCE(f.location_id, o.location_id) AS user_location_id,
                    ul.village AS user_village,
                    ul.mandal AS user_mandal,
                    ul.district AS user_district,
                    ul.pin_code AS user_pin_code,
                    aaa.id AS assignment_id,
                    aaa.area_admin_id,
                    aaa.assignment_method,
                    aaa.assigned_distance_km,
                    aaa.status AS assignment_status,
                    aaa.notes,
                    aaa.assigned_at,
                    aa_u.full_name AS assigned_admin_name,
                    aa_u.status AS assigned_admin_status,
                    al.village AS admin_village,
                    al.district AS admin_district
             FROM users u
             LEFT JOIN farmers f ON f.user_id = u.id
             LEFT JOIN owners o ON o.user_id = u.id
             LEFT JOIN locations ul ON ul.id = COALESCE(f.location_id, o.location_id)
             LEFT JOIN area_admin_assignments aaa ON aaa.user_id = u.id
             LEFT JOIN area_admins aa ON aa.id = aaa.area_admin_id
             LEFT JOIN users aa_u ON aa_u.id = aa.user_id
             LEFT JOIN locations al ON al.id = aa.location_id
             WHERE u.role IN ('FARMER', 'OWNER')
             ORDER BY
                CASE
                    WHEN aaa.id IS NULL OR aaa.status = 'AWAITING_ASSIGNMENT' THEN 0
                    WHEN aa_u.status IS NOT NULL AND aa_u.status != 'ACTIVE' THEN 1
                    ELSE 2
                END,
                u.id DESC`
        );

        const awaitingUsers = assignments.filter(
            (row) => !row.assignment_id || row.assignment_status === "AWAITING_ASSIGNMENT" || !row.area_admin_id
        );
        const inactiveAdminAssignments = assignments.filter(
            (row) => row.area_admin_id && row.assigned_admin_status && row.assigned_admin_status !== "ACTIVE"
        );

        const [history] = await pool.query(
            `SELECT h.id,
                    h.user_id,
                    u.full_name AS user_name,
                    u.role AS user_role,
                    h.previous_area_admin_id,
                    prev_u.full_name AS previous_admin_name,
                    h.new_area_admin_id,
                    new_u.full_name AS new_admin_name,
                    h.action_type,
                    h.reason,
                    h.distance_km,
                    h.changed_by_user_id,
                    actor.full_name AS changed_by_name,
                    h.created_at
             FROM area_admin_assignment_history h
             JOIN users u ON u.id = h.user_id
             LEFT JOIN area_admins prev_aa ON prev_aa.id = h.previous_area_admin_id
             LEFT JOIN users prev_u ON prev_u.id = prev_aa.user_id
             LEFT JOIN area_admins new_aa ON new_aa.id = h.new_area_admin_id
             LEFT JOIN users new_u ON new_u.id = new_aa.user_id
             LEFT JOIN users actor ON actor.id = h.changed_by_user_id
             ORDER BY h.created_at DESC, h.id DESC
             LIMIT 60`
        );

        return res.status(200).json({
            success: true,
            data: {
                maxWorkload,
                areaAdmins,
                assignments,
                awaitingUsers,
                inactiveAdminAssignments,
                history
            }
        });
    } catch (error) {
        console.error("getSuperAdminAllocationsOverview error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to load Area Admin allocations overview"
        });
    }
};

/**
 * PATCH /api/admin/super/allocations/workload
 * Access: SUPER_ADMIN only
 */
export const updateAreaAdminMaxWorkload = async (req, res) => {
    try {
        const { max_workload } = req.body;
        const parsed = parsePositiveInt(max_workload);
        if (!parsed || parsed < 1 || parsed > 1000) {
            return res.status(400).json({
                success: false,
                message: "max_workload must be an integer between 1 and 1000"
            });
        }

        const updated = await setMaxAreaAdminWorkload(parsed, req.user.id);

        await logSecurityEvent({
            userId: req.user.id,
            actorRole: req.user.role,
            eventType: "AREA_ADMIN_WORKLOAD_LIMIT_UPDATED",
            severity: "LOW",
            entityType: "PLATFORM_SETTING",
            ipAddress: extractClientIp(req),
            details: { max_workload: updated }
        });

        return res.status(200).json({
            success: true,
            message: `Area Admin max workload capacity updated to ${updated}`,
            data: { maxWorkload: updated }
        });
    } catch (error) {
        console.error("updateAreaAdminMaxWorkload error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to update max workload capacity"
        });
    }
};

/**
 * PATCH /api/admin/super/allocations/:userId/reassign
 * Access: SUPER_ADMIN only
 */
export const manualReassignUserAreaAdmin = async (req, res) => {
    try {
        const targetUserId = parsePositiveInt(req.params.userId);
        const areaAdminId = parsePositiveInt(req.body?.area_admin_id);
        const reason = String(req.body?.reason || "Manual reassignment by Super Admin").trim();

        if (!targetUserId || !areaAdminId) {
            return res.status(400).json({
                success: false,
                message: "Valid userId and area_admin_id are required"
            });
        }

        const [targetUsers] = await pool.query(
            `SELECT u.id, u.full_name, u.role, u.status,
                    COALESCE(f.location_id, o.location_id) AS location_id,
                    COALESCE(f.latitude, o.latitude) AS user_lat,
                    COALESCE(f.longitude, o.longitude) AS user_lng,
                    ul.latitude AS loc_lat,
                    ul.longitude AS loc_lng
             FROM users u
             LEFT JOIN farmers f ON f.user_id = u.id
             LEFT JOIN owners o ON o.user_id = u.id
             LEFT JOIN locations ul ON ul.id = COALESCE(f.location_id, o.location_id)
             WHERE u.id = ? LIMIT 1`,
            [targetUserId]
        );
        if (targetUsers.length === 0) {
            return res.status(404).json({ success: false, message: "Target user not found" });
        }

        const targetUser = targetUsers[0];
        if (!["FARMER", "OWNER"].includes(targetUser.role)) {
            return res.status(400).json({
                success: false,
                message: "Only FARMER and OWNER accounts can be assigned to an Area Admin"
            });
        }

        const [aaRows] = await pool.query(
            `SELECT aa.id AS area_admin_id, aa.user_id, u.full_name, u.status,
                    l.village, l.mandal, l.district, l.latitude, l.longitude
             FROM area_admins aa
             JOIN users u ON u.id = aa.user_id
             JOIN locations l ON l.id = aa.location_id
             WHERE aa.id = ? LIMIT 1`,
            [areaAdminId]
        );
        if (aaRows.length === 0) {
            return res.status(404).json({ success: false, message: "Target Area Admin not found" });
        }
        const targetAdmin = aaRows[0];

        if (targetAdmin.status !== "ACTIVE") {
            return res.status(400).json({
                success: false,
                message: `Cannot assign user to inactive/suspended Area Admin (${targetAdmin.status})`
            });
        }

        const [existingRows] = await pool.query(
            "SELECT area_admin_id FROM area_admin_assignments WHERE user_id = ? LIMIT 1",
            [targetUserId]
        );
        const prevAdminId = existingRows[0]?.area_admin_id || null;

        const uLat = isValidCoordinatePair(targetUser.user_lat, targetUser.user_lng)
            ? targetUser.user_lat
            : targetUser.loc_lat;
        const uLng = isValidCoordinatePair(targetUser.user_lat, targetUser.user_lng)
            ? targetUser.user_lng
            : targetUser.loc_lng;
        const distanceKm = calculateHaversineDistanceKm(uLat, uLng, targetAdmin.latitude, targetAdmin.longitude);

        await pool.query(
            `INSERT INTO area_admin_assignments (
                user_id, user_role, area_admin_id, assignment_method,
                assigned_distance_km, status, assigned_by_user_id, notes
             )
             VALUES (?, ?, ?, 'MANUAL_SUPER_ADMIN', ?, 'ACTIVE', ?, ?)
             ON DUPLICATE KEY UPDATE
                area_admin_id = VALUES(area_admin_id),
                assignment_method = 'MANUAL_SUPER_ADMIN',
                assigned_distance_km = VALUES(assigned_distance_km),
                status = 'ACTIVE',
                assigned_by_user_id = VALUES(assigned_by_user_id),
                notes = VALUES(notes),
                assigned_at = CURRENT_TIMESTAMP`,
            [targetUserId, targetUser.role, areaAdminId, distanceKm, req.user.id, reason.slice(0, 300)]
        );

        await pool.query(
            `INSERT INTO area_admin_assignment_history (
                user_id, previous_area_admin_id, new_area_admin_id,
                action_type, reason, distance_km, changed_by_user_id
             )
             VALUES (?, ?, ?, 'MANUAL_REASSIGNED', ?, ?, ?)`,
            [targetUserId, prevAdminId, areaAdminId, reason.slice(0, 300), distanceKm, req.user.id]
        );

        // Route open/pending assistance requests of this user to newly assigned Area Admin
        await pool.query(
            `UPDATE assistance_requests
             SET assigned_area_admin_id = ?
             WHERE requester_user_id = ? AND status IN ('PENDING', 'IN_PROGRESS')`,
            [areaAdminId, targetUserId]
        );

        const userDash = targetUser.role === "OWNER" ? "/owner/dashboard" : "/farmer/dashboard";
        const distNote = distanceKm !== null ? ` (~${distanceKm} km approx.)` : "";

        await Promise.allSettled([
            createNotification({
                userId: targetUserId,
                title: "Local Area Admin Assigned",
                titleTe: "స్థానిక ఏరియా అడ్మిన్ నియమించబడ్డారు",
                message: `Super Admin assigned ${targetAdmin.full_name} (${targetAdmin.village || targetAdmin.mandal}, ${targetAdmin.district}) to assist you${distNote}.`,
                messageTe: `సూపర్ అడ్మిన్ మీకు సహాయంగా ${targetAdmin.full_name} ను నియమించారు${distNote}.`,
                notificationType: "AREA_ADMIN_MANUALLY_ASSIGNED",
                category: "USER",
                priority: "INFO",
                relatedEntityType: "USER",
                relatedEntityId: targetUserId,
                actionUrl: userDash,
                dedupKey: `aa-man-${targetUserId}-${areaAdminId}-${Date.now()}`
            }),
            createNotification({
                userId: targetAdmin.user_id,
                title: "User Assigned by Super Admin",
                titleTe: "సూపర్ అడ్మిన్ కొత్త వినియోగదారుని కేటాయించారు",
                message: `${targetUser.full_name} (${targetUser.role}) was assigned to your area support queue.`,
                messageTe: `${targetUser.full_name} (${targetUser.role}) మీ సహాయ బృందానికి కేటాయించబడ్డారు.`,
                notificationType: "AREA_ADMIN_USERS_ASSIGNED",
                category: "USER",
                priority: "INFO",
                relatedEntityType: "USER",
                relatedEntityId: targetUserId,
                actionUrl: "/area-admin/assistance",
                dedupKey: `aa-recv-man-${targetAdmin.user_id}-${targetUserId}-${Date.now()}`
            })
        ]);

        return res.status(200).json({
            success: true,
            message: `${targetUser.full_name} assigned to ${targetAdmin.full_name}`,
            data: {
                userId: targetUserId,
                areaAdminId,
                assignedAdminName: targetAdmin.full_name,
                distanceKm
            }
        });
    } catch (error) {
        console.error("manualReassignUserAreaAdmin error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to reassign Area Admin"
        });
    }
};

/**
 * POST /api/admin/super/allocations/:userId/auto-assign
 * Access: SUPER_ADMIN only
 */
export const triggerAutoAssignForUser = async (req, res) => {
    try {
        const targetUserId = parsePositiveInt(req.params.userId);
        if (!targetUserId) {
            return res.status(400).json({ success: false, message: "Invalid userId" });
        }

        const [users] = await pool.query(
            `SELECT u.id, u.role,
                    COALESCE(f.location_id, o.location_id) AS location_id,
                    COALESCE(f.latitude, o.latitude) AS latitude,
                    COALESCE(f.longitude, o.longitude) AS longitude
             FROM users u
             LEFT JOIN farmers f ON f.user_id = u.id
             LEFT JOIN owners o ON o.user_id = u.id
             WHERE u.id = ? LIMIT 1`,
            [targetUserId]
        );
        if (users.length === 0) {
            return res.status(404).json({ success: false, message: "User not found" });
        }
        const u = users[0];
        if (!["FARMER", "OWNER"].includes(u.role)) {
            return res.status(400).json({
                success: false,
                message: "Only FARMER and OWNER accounts participate in Area Admin allocation"
            });
        }

        const result = await allocateNearestAreaAdminForUser({
            userId: u.id,
            role: u.role,
            locationId: u.location_id,
            latitude: u.latitude,
            longitude: u.longitude,
            forceReassign: true,
            assignedByUserId: req.user.id,
            reason: "Auto-assignment triggered by Super Admin"
        });

        // Re-route open assistance requests if assigned
        if (result.areaAdminId) {
            await pool.query(
                `UPDATE assistance_requests
                 SET assigned_area_admin_id = ?
                 WHERE requester_user_id = ? AND status IN ('PENDING', 'IN_PROGRESS')`,
                [result.areaAdminId, u.id]
            );
        }

        return res.status(200).json({
            success: true,
            message: result.assigned
                ? `Auto-assigned to ${result.areaAdmin?.fullName}`
                : "No eligible Area Admin available; remains awaiting assignment",
            data: result
        });
    } catch (error) {
        console.error("triggerAutoAssignForUser error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to run automatic allocation"
        });
    }
};
