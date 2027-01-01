import pool from "../db.js";
import cloudinary from "../config/cloudinary.js";
import { isValidEmail } from "../services/emailService.js";
import {
    allocateNearestAreaAdminForUser,
    calculateHaversineDistanceKm,
    getAssignedAreaAdminDetailsForUser,
    getMaxAreaAdminWorkload,
    isValidCoordinatePair,
    setMaxAreaAdminWorkload
} from "../services/areaAdminAllocationService.js";
import { createNotification, notifySuperAdmins } from "../services/inAppNotificationService.js";
import { sendAssistanceRequestEmail, sendAssistanceResolvedEmail } from "../services/notificationService.js";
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

const PHONE_REGEX = /^[6-9]\d{9}$/;

function normalizeAssistanceCategory(rawCat) {
    const upper = String(rawCat || "").trim().toUpperCase();
    if (upper === "EQUIPMENT_PROBLEM") return "COMPLAINT";
    if (upper === "GENERAL_ENQUIRY") return "OTHER";
    return upper;
}

function uploadAssistanceAttachment(fileBuffer) {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            { folder: "agrirent/assistance", resource_type: "auto" },
            (err, result) => {
                if (err) return reject(err);
                resolve(result);
            }
        );
        stream.end(fileBuffer);
    });
}

/**
 * POST /api/assistance-requests
 * Access: FARMER, OWNER (supports JSON or multipart FormData with optional attachment)
 */
export const createAssistanceRequest = async (req, res) => {
    let uploadedAttachment = null;
    try {
        const { category, description } = req.body;
        const upperCategory = normalizeAssistanceCategory(category);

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

        if (req.file && req.file.buffer) {
            uploadedAttachment = await uploadAssistanceAttachment(req.file.buffer);
        }

        // Ensure assignment check runs if user had no assignment yet
        const allocation = await getAssignedAreaAdminDetailsForUser(req.user.id, req.user.role);
        const assignedAreaAdminId = allocation?.areaAdmin?.areaAdminId || null;
        const assignedAdminUserId = allocation?.areaAdmin?.userId || null;

        const insertResult = await pool.query(
            `INSERT INTO assistance_requests (
                requester_user_id, requester_role, assigned_area_admin_id, category, description,
                attachment_url, attachment_public_id, status
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, 'PENDING')
             RETURNING id`,
            [
                req.user.id,
                req.user.role,
                assignedAreaAdminId,
                upperCategory,
                trimmedDescription,
                uploadedAttachment?.secure_url || null,
                uploadedAttachment?.public_id || null
            ]
        );
        const requestId = insertResult.rows[0].id;

        if (assignedAdminUserId) {
            if (allocation?.areaAdmin?.email) {
                sendAssistanceRequestEmail({
                    adminEmail: allocation.areaAdmin.email,
                    adminName: allocation.areaAdmin.fullName,
                    requesterName: req.user.full_name,
                    requesterRole: req.user.role,
                    requestId,
                    category: upperCategory,
                    description: trimmedDescription
                }).catch((err) => console.error("Assistance request email error:", err));
            }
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
                attachmentUrl: uploadedAttachment?.secure_url || null,
                status: "PENDING",
                createdAt: new Date().toISOString()
            }
        });
    } catch (error) {
        if (uploadedAttachment?.public_id) {
            cloudinary.uploader.destroy(uploadedAttachment.public_id, { resource_type: "auto" }).catch(() => {});
        }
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
        const { rows } = await pool.query(
            `SELECT ar.id,
                    ar.requester_user_id,
                    ar.requester_role,
                    ar.assigned_area_admin_id,
                    ar.category,
                    ar.description,
                    ar.attachment_url,
                    ar.status,
                    ar.admin_response,
                    ar.responded_by_user_id,
                    ar.created_at,
                    ar.updated_at,
                    ar.resolved_at,
                    COALESCE(aa.public_name, aa_u.full_name) AS assigned_admin_name,
                    COALESCE(aa.official_phone, aa_u.phone) AS assigned_admin_phone,
                    l.village AS admin_village,
                    l.mandal AS admin_mandal,
                    l.district AS admin_district
             FROM assistance_requests ar
             LEFT JOIN area_admins aa ON aa.id = ar.assigned_area_admin_id
             LEFT JOIN users aa_u ON aa_u.id = aa.user_id
             LEFT JOIN locations l ON l.id = aa.location_id
             WHERE ar.requester_user_id = $1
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
            params.push(req.user.area_admin_id);
            conditions.push(`ar.assigned_area_admin_id = $${params.length}`);
        }

        if (status && VALID_ASSISTANCE_STATUSES.includes(String(status).toUpperCase())) {
            params.push(String(status).toUpperCase());
            conditions.push(`ar.status = $${params.length}`);
        }

        if (category && VALID_ASSISTANCE_CATEGORIES.includes(String(category).toUpperCase())) {
            params.push(String(category).toUpperCase());
            conditions.push(`ar.category = $${params.length}`);
        }

        if (search && String(search).trim()) {
            const like = `%${String(search).trim()}%`;
            params.push(like);
            const p = params.length;
            conditions.push(`(u.full_name ILIKE $${p} OR u.phone ILIKE $${p} OR ar.description ILIKE $${p})`);
        }

        const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

        const { rows } = await pool.query(
            `SELECT ar.id,
                    ar.requester_user_id,
                    ar.requester_role,
                    ar.assigned_area_admin_id,
                    ar.category,
                    ar.description,
                    ar.attachment_url,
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
             ORDER BY CASE ar.status
                WHEN 'PENDING' THEN 1
                WHEN 'IN_PROGRESS' THEN 2
                WHEN 'ESCALATED' THEN 3
                ELSE 4
             END, ar.created_at DESC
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

        const { rows } = await pool.query(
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
             WHERE ar.id = $1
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

        const { rows } = await pool.query(
            `SELECT ar.*, u.full_name AS requester_name, u.email AS requester_email
             FROM assistance_requests ar
             JOIN users u ON u.id = ar.requester_user_id
             WHERE ar.id = $1 LIMIT 1`,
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
             SET status = $1,
                 admin_response = $2,
                 responded_by_user_id = $3,
                 resolved_at = ${resolvedAtSql}
             WHERE id = $4`,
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

        if (existing.requester_email) {
            sendAssistanceResolvedEmail({
                recipientEmail: existing.requester_email,
                recipientName: existing.requester_name,
                requestId,
                status: nextStatus,
                responseText: nextResponse
            }).catch((err) => console.error("Assistance update email error:", err));
        }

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

        const { rows: areaAdmins } = await pool.query(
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
                        SELECT COUNT(*)::int
                        FROM area_admin_assignments aaa
                        WHERE aaa.area_admin_id = aa.id AND aaa.status = 'ACTIVE'
                    ) AS assigned_users_count,
                    (
                        SELECT COUNT(*)::int
                        FROM area_admin_assignments aaa
                        WHERE aaa.area_admin_id = aa.id AND aaa.status = 'ACTIVE' AND aaa.user_role = 'FARMER'
                    ) AS assigned_farmers_count,
                    (
                        SELECT COUNT(*)::int
                        FROM area_admin_assignments aaa
                        WHERE aaa.area_admin_id = aa.id AND aaa.status = 'ACTIVE' AND aaa.user_role = 'OWNER'
                    ) AS assigned_owners_count,
                    (
                        SELECT COUNT(*)::int
                        FROM assistance_requests ar
                        WHERE ar.assigned_area_admin_id = aa.id AND ar.status IN ('PENDING', 'IN_PROGRESS')
                    ) AS open_assistance_count
             FROM area_admins aa
             JOIN users u ON u.id = aa.user_id
             JOIN locations l ON l.id = aa.location_id
             ORDER BY (u.status = 'ACTIVE') DESC, assigned_users_count DESC, u.full_name ASC`
        );

        const { rows: assignments } = await pool.query(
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

        const { rows: history } = await pool.query(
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

        const { rows: targetUsers } = await pool.query(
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
             WHERE u.id = $1 LIMIT 1`,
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

        const { rows: aaRows } = await pool.query(
            `SELECT aa.id AS area_admin_id, aa.user_id, u.full_name, u.status,
                    l.village, l.mandal, l.district, l.latitude, l.longitude
             FROM area_admins aa
             JOIN users u ON u.id = aa.user_id
             JOIN locations l ON l.id = aa.location_id
             WHERE aa.id = $1 LIMIT 1`,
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

        const { rows: existingRows } = await pool.query(
            "SELECT area_admin_id FROM area_admin_assignments WHERE user_id = $1 LIMIT 1",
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
             VALUES ($1, $2, $3, 'MANUAL_SUPER_ADMIN', $4, 'ACTIVE', $5, $6)
             ON CONFLICT (user_id) DO UPDATE SET
                area_admin_id = EXCLUDED.area_admin_id,
                assignment_method = 'MANUAL_SUPER_ADMIN',
                assigned_distance_km = EXCLUDED.assigned_distance_km,
                status = 'ACTIVE',
                assigned_by_user_id = EXCLUDED.assigned_by_user_id,
                notes = EXCLUDED.notes,
                assigned_at = CURRENT_TIMESTAMP`,
            [targetUserId, targetUser.role, areaAdminId, distanceKm, req.user.id, reason.slice(0, 300)]
        );

        await pool.query(
            `INSERT INTO area_admin_assignment_history (
                user_id, previous_area_admin_id, new_area_admin_id,
                action_type, reason, distance_km, changed_by_user_id
             )
             VALUES ($1, $2, $3, 'MANUAL_REASSIGNED', $4, $5, $6)`,
            [targetUserId, prevAdminId, areaAdminId, reason.slice(0, 300), distanceKm, req.user.id]
        );

        // Route open/pending assistance requests of this user to newly assigned Area Admin
        await pool.query(
            `UPDATE assistance_requests
             SET assigned_area_admin_id = $1
             WHERE requester_user_id = $2 AND status IN ('PENDING', 'IN_PROGRESS')`,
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

        const { rows: users } = await pool.query(
            `SELECT u.id, u.role,
                    COALESCE(f.location_id, o.location_id) AS location_id,
                    COALESCE(f.latitude, o.latitude) AS latitude,
                    COALESCE(f.longitude, o.longitude) AS longitude
             FROM users u
             LEFT JOIN farmers f ON f.user_id = u.id
             LEFT JOIN owners o ON o.user_id = u.id
             WHERE u.id = $1 LIMIT 1`,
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
                 SET assigned_area_admin_id = $1
                 WHERE requester_user_id = $2 AND status IN ('PENDING', 'IN_PROGRESS')`,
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

async function fetchAreaAdminPublicProfileById(areaAdminId) {
    const { rows } = await pool.query(
        `SELECT aa.id AS area_admin_id,
                aa.user_id,
                aa.location_id,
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
                u.full_name,
                u.email,
                u.phone,
                u.profile_image_url,
                u.status AS account_status,
                l.state AS hub_state,
                l.district AS hub_district,
                l.mandal AS hub_mandal,
                l.village AS hub_village,
                l.pin_code AS hub_pin_code,
                l.latitude AS hub_latitude,
                l.longitude AS hub_longitude
         FROM area_admins aa
         JOIN users u ON u.id = aa.user_id
         LEFT JOIN locations l ON l.id = aa.location_id
         WHERE aa.id = $1
         LIMIT 1`,
        [areaAdminId]
    );
    if (rows.length === 0) return null;
    const row = rows[0];
    return {
        areaAdminId: row.area_admin_id,
        userId: row.user_id,
        locationId: row.location_id,
        designation: "Area Admin",
        accountStatus: row.account_status,
        profileImageUrl: row.profile_image_url || null,
        publicName: row.public_name || row.full_name,
        officialEmail: row.official_email || row.email,
        officialPhone: row.official_phone || row.phone,
        assignedArea: [row.hub_village, row.hub_mandal, row.hub_district].filter(Boolean).join(", "),
        officeName:
            row.office_name ||
            `${row.hub_mandal || row.hub_district || "Regional"} AgriRent Facilitation Office`,
        officeAddress:
            row.office_address ||
            [row.hub_village, row.hub_mandal, row.hub_district, row.hub_state].filter(Boolean).join(", ") ||
            "",
        officeVillage: row.office_village ?? row.hub_village ?? "",
        officeMandal: row.office_mandal ?? row.hub_mandal ?? "",
        officeDistrict: row.office_district ?? row.hub_district ?? "",
        officeState: row.office_state ?? row.hub_state ?? "",
        officePinCode: row.office_pin_code ?? row.hub_pin_code ?? "",
        officeLatitude:
            row.office_latitude !== null && row.office_latitude !== undefined
                ? Number(row.office_latitude)
                : row.hub_latitude !== null && row.hub_latitude !== undefined
                    ? Number(row.hub_latitude)
                    : null,
        officeLongitude:
            row.office_longitude !== null && row.office_longitude !== undefined
                ? Number(row.office_longitude)
                : row.hub_longitude !== null && row.hub_longitude !== undefined
                    ? Number(row.hub_longitude)
                    : null,
        workingHours: row.office_working_hours || "Mon–Sat, 9:00 AM – 6:00 PM"
    };
}

async function validateAndSaveAreaAdminPublicProfile(areaAdminId, body = {}) {
    const {
        public_name,
        official_email,
        official_phone,
        office_name,
        office_address,
        office_village,
        office_mandal,
        office_district,
        office_state,
        office_pin_code,
        office_latitude,
        office_longitude,
        office_working_hours
    } = body;

    if (public_name !== undefined) {
        const cleanName = String(public_name || "").trim();
        if (cleanName.length < 2 || cleanName.length > 120) {
            return { errorStatus: 400, errorMessage: "Public name must be between 2 and 120 characters" };
        }
    }

    if (official_email !== undefined && String(official_email || "").trim() !== "") {
        if (!isValidEmail(String(official_email).trim().toLowerCase())) {
            return { errorStatus: 400, errorMessage: "Please enter a valid official email address" };
        }
    }

    if (official_phone !== undefined && String(official_phone || "").trim() !== "") {
        if (!PHONE_REGEX.test(String(official_phone).trim())) {
            return { errorStatus: 400, errorMessage: "Official phone must be a valid 10-digit Indian mobile number" };
        }
    }

    if (office_pin_code !== undefined && String(office_pin_code || "").trim() !== "") {
        if (!/^\d{6}$/.test(String(office_pin_code).trim())) {
            return { errorStatus: 400, errorMessage: "Office PIN code must be a valid 6-digit number" };
        }
    }

    const hasLat = office_latitude !== undefined && office_latitude !== null && office_latitude !== "";
    const hasLon = office_longitude !== undefined && office_longitude !== null && office_longitude !== "";
    if (hasLat !== hasLon) {
        return { errorStatus: 400, errorMessage: "Both office latitude and office longitude must be provided together" };
    }
    if (hasLat && !isValidCoordinatePair(office_latitude, office_longitude)) {
        return { errorStatus: 400, errorMessage: "Invalid office GPS coordinates" };
    }

    if (office_address !== undefined && String(office_address || "").trim().length > 300) {
        return { errorStatus: 400, errorMessage: "Office address must not exceed 300 characters" };
    }

    const updates = [];
    const params = [];
    const strFields = [
        ["public_name", public_name, 120],
        ["official_email", official_email ? String(official_email).trim().toLowerCase() : official_email, 150],
        ["official_phone", official_phone, 15],
        ["office_name", office_name, 150],
        ["office_address", office_address, 300],
        ["office_village", office_village, 100],
        ["office_mandal", office_mandal, 100],
        ["office_district", office_district, 100],
        ["office_state", office_state, 100],
        ["office_pin_code", office_pin_code, 10],
        ["office_working_hours", office_working_hours, 120]
    ];

    for (const [col, val, maxLen] of strFields) {
        if (val !== undefined) {
            const clean = val === null ? "" : String(val).trim().slice(0, maxLen);
            params.push(clean || null);
            updates.push(`${col} = $${params.length}`);
        }
    }

    if (hasLat) {
        params.push(Number(Number(office_latitude).toFixed(7)));
        const pLat = params.length;
        params.push(Number(Number(office_longitude).toFixed(7)));
        const pLng = params.length;
        updates.push(`office_latitude = $${pLat}`, `office_longitude = $${pLng}`);
    } else if (office_latitude === null || office_longitude === null) {
        updates.push("office_latitude = NULL", "office_longitude = NULL");
    }

    if (updates.length === 0) {
        return { errorStatus: 400, errorMessage: "At least one public profile or office field is required" };
    }

    params.push(areaAdminId);
    await pool.query(`UPDATE area_admins SET ${updates.join(", ")} WHERE id = $${params.length}`, params);
    const updated = await fetchAreaAdminPublicProfileById(areaAdminId);
    return { data: updated };
}

/**
 * GET /api/area-admin/public-profile
 * Access: AREA_ADMIN (own public profile only)
 */
export const getMyAreaAdminPublicProfile = async (req, res) => {
    try {
        if (!req.user?.area_admin_id) {
            return res.status(404).json({ success: false, message: "Area Admin profile not found" });
        }
        const profile = await fetchAreaAdminPublicProfileById(req.user.area_admin_id);
        if (!profile) {
            return res.status(404).json({ success: false, message: "Area Admin public profile not found" });
        }
        return res.status(200).json({ success: true, data: profile });
    } catch (error) {
        console.error("getMyAreaAdminPublicProfile error:", error.message || error);
        return res.status(500).json({ success: false, message: "Failed to load public profile" });
    }
};

/**
 * PUT /api/area-admin/public-profile
 * Access: AREA_ADMIN (strictly updates own public profile & office address)
 */
export const updateMyAreaAdminPublicProfile = async (req, res) => {
    try {
        if (!req.user?.area_admin_id) {
            return res.status(404).json({ success: false, message: "Area Admin profile not found" });
        }
        const targetBodyId = req.body?.areaAdminId || req.body?.area_admin_id;
        if (targetBodyId && Number(targetBodyId) !== Number(req.user.area_admin_id)) {
            return res.status(403).json({
                success: false,
                message: "Access denied: You can only update your own Area Admin public profile"
            });
        }
        const result = await validateAndSaveAreaAdminPublicProfile(req.user.area_admin_id, req.body);
        if (result.errorStatus) {
            return res.status(result.errorStatus).json({ success: false, message: result.errorMessage });
        }
        return res.status(200).json({
            success: true,
            message: "Public profile and office address updated successfully",
            data: result.data
        });
    } catch (error) {
        console.error("updateMyAreaAdminPublicProfile error:", error.message || error);
        return res.status(500).json({ success: false, message: "Failed to update public profile" });
    }
};

/**
 * GET /api/admin/super/area-admins/:areaAdminId/public-profile
 * Access: SUPER_ADMIN only
 */
export const getSuperAdminAreaAdminPublicProfile = async (req, res) => {
    try {
        const areaAdminId = parsePositiveInt(req.params.areaAdminId);
        if (!areaAdminId) {
            return res.status(400).json({ success: false, message: "Invalid areaAdminId" });
        }
        const profile = await fetchAreaAdminPublicProfileById(areaAdminId);
        if (!profile) {
            return res.status(404).json({ success: false, message: "Area Admin not found" });
        }
        return res.status(200).json({ success: true, data: profile });
    } catch (error) {
        console.error("getSuperAdminAreaAdminPublicProfile error:", error.message || error);
        return res.status(500).json({ success: false, message: "Failed to load Area Admin public profile" });
    }
};

/**
 * PUT /api/admin/super/area-admins/:areaAdminId/public-profile
 * Access: SUPER_ADMIN only
 */
export const updateSuperAdminAreaAdminPublicProfile = async (req, res) => {
    try {
        const areaAdminId = parsePositiveInt(req.params.areaAdminId);
        if (!areaAdminId) {
            return res.status(400).json({ success: false, message: "Invalid areaAdminId" });
        }
        const existing = await fetchAreaAdminPublicProfileById(areaAdminId);
        if (!existing) {
            return res.status(404).json({ success: false, message: "Area Admin not found" });
        }
        const result = await validateAndSaveAreaAdminPublicProfile(areaAdminId, req.body);
        if (result.errorStatus) {
            return res.status(result.errorStatus).json({ success: false, message: result.errorMessage });
        }
        return res.status(200).json({
            success: true,
            message: "Area Admin public profile updated by Super Admin",
            data: result.data
        });
    } catch (error) {
        console.error("updateSuperAdminAreaAdminPublicProfile error:", error.message || error);
        return res.status(500).json({ success: false, message: "Failed to update Area Admin public profile" });
    }
};
