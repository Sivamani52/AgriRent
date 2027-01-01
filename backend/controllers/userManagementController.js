import bcrypt from "bcryptjs";
import pool from "../db.js";
import { isValidEmail, verifyBrevoConnection, sendEmail } from "../services/emailService.js";
import {
    sendRegistrationConfirmationEmail,
    sendAreaAdminApplicationApprovedEmail,
    sendAreaAdminApplicationRejectedEmail
} from "../services/notificationService.js";
import { createNotification, notifySuperAdmins } from "../services/inAppNotificationService.js";
import { parsePositiveInt } from "../utils/responseHelper.js";
import { resolveOrCreateMandatoryLocation } from "../utils/userLocationHelper.js";

const PHONE_REGEX = /^[6-9]\d{9}$/;
const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

/**
 * Super Admin creates a new Area Admin account assigned to a location.
 * POST /api/admin/super/area-admins
 * Access: SUPER_ADMIN only
 */
export const createAreaAdmin = async (req, res) => {
    const connection = await pool.connect();
    try {
        const {
            full_name,
            phone,
            email,
            password,
            location_id,
            state,
            district,
            mandal,
            village,
            pin_code,
            latitude,
            longitude,
            location_source
        } = req.body;

        if (!full_name || !phone || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "full_name, phone, email, and password are required"
            });
        }

        const trimmedName = String(full_name).trim();
        const trimmedPhone = String(phone).trim();
        const trimmedEmail = String(email).trim().toLowerCase();

        if (trimmedName.length < 2 || trimmedName.length > 100) {
            return res.status(400).json({
                success: false,
                message: "Full name must be between 2 and 100 characters"
            });
        }

        if (!PHONE_REGEX.test(trimmedPhone)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid 10-digit Indian mobile number"
            });
        }

        if (!isValidEmail(trimmedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address"
            });
        }

        if (!STRONG_PASSWORD_REGEX.test(password)) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters and include uppercase, lowercase, and a number"
            });
        }

        const { rows: existingUsers } = await connection.query(
            "SELECT id, phone, email FROM users WHERE phone = $1 OR email = $2",
            [trimmedPhone, trimmedEmail]
        );
        if (existingUsers.length > 0) {
            const conflict = existingUsers[0].phone === trimmedPhone ? "phone number" : "email address";
            return res.status(409).json({
                success: false,
                message: `An account with this ${conflict} already exists`
            });
        }

        await connection.query("BEGIN");

        const locResolved = await resolveOrCreateMandatoryLocation(
            {
                location_id,
                state,
                district,
                mandal,
                village,
                pin_code,
                latitude,
                longitude,
                location_source
            },
            connection
        );
        if (locResolved.errorStatus) {
            await connection.query("ROLLBACK");
            return res.status(locResolved.errorStatus).json({
                success: false,
                message: locResolved.errorMessage
            });
        }

        const locationId = locResolved.locationId;
        const resolvedLocRow = locResolved.locationRow;
        const passwordHash = await bcrypt.hash(password, 10);

        const userResult = await connection.query(
            `INSERT INTO users (
                full_name, phone, email, password_hash, role, status,
                geo_state, geo_district, geo_mandal, geo_village, geo_pin_code,
                geo_latitude, geo_longitude, geo_location_source
             )
             VALUES ($1, $2, $3, $4, 'AREA_ADMIN', 'ACTIVE', $5, $6, $7, $8, $9, $10, $11, $12)
             RETURNING id`,
            [
                trimmedName,
                trimmedPhone,
                trimmedEmail,
                passwordHash,
                locResolved.geoState,
                locResolved.geoDistrict,
                locResolved.geoMandal,
                locResolved.geoVillage,
                locResolved.geoPinCode,
                locResolved.latitude,
                locResolved.longitude,
                locResolved.geoSource
            ]
        );
        const userId = userResult.rows[0].id;

        const aaResult = await connection.query(
            `INSERT INTO area_admins (
                user_id, location_id, public_name, official_email, official_phone,
                office_name, office_address, office_village, office_mandal,
                office_district, office_state, office_pin_code,
                office_latitude, office_longitude, office_working_hours
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
             RETURNING id`,
            [
                userId,
                locationId,
                trimmedName,
                trimmedEmail,
                trimmedPhone,
                `${locResolved.geoMandal || locResolved.geoDistrict || "Regional"} AgriRent Facilitation Office`,
                [locResolved.geoVillage, locResolved.geoMandal, locResolved.geoDistrict, locResolved.geoState]
                    .filter(Boolean)
                    .join(", ") || null,
                locResolved.geoVillage || null,
                locResolved.geoMandal || null,
                locResolved.geoDistrict || null,
                locResolved.geoState || null,
                locResolved.geoPinCode || null,
                locResolved.latitude || null,
                locResolved.longitude || null,
                "Mon–Sat, 9:00 AM – 6:00 PM"
            ]
        );

        await connection.query("COMMIT");

        sendRegistrationConfirmationEmail({
            email: trimmedEmail,
            name: trimmedName,
            role: "AREA_ADMIN"
        }).catch((err) => console.error("Area Admin welcome email error:", err));

        createNotification({
            userId,
            title: "Area Admin Account Ready",
            titleTe: "ఏరియా అడ్మిన్ ఖాతా సిద్ధమైంది",
            message: `Welcome ${trimmedName}. Your jurisdiction is assigned to ${resolvedLocRow.village}, ${resolvedLocRow.district}.`,
            messageTe: `స్వాగతం ${trimmedName}. మీకు ${resolvedLocRow.village}, ${resolvedLocRow.district} ప్రాంత బాధ్యత అప్పగించబడింది.`,
            notificationType: "AREA_ADMIN_WELCOME",
            category: "USER",
            priority: "INFO",
            relatedEntityType: "USER",
            relatedEntityId: userId,
            actionUrl: "/area-admin/dashboard",
            dedupKey: `aa-welcome-${userId}`
        });

        notifySuperAdmins({
            title: `New Area Admin Created: ${trimmedName}`,
            titleTe: `కొత్త ఏరియా అడ్మిన్ చేర్చబడ్డారు: ${trimmedName}`,
            message: `${trimmedName} was assigned to ${resolvedLocRow.village}, ${resolvedLocRow.district}.`,
            messageTe: `${resolvedLocRow.village}, ${resolvedLocRow.district} ప్రాంతానికి ${trimmedName} నియమించబడ్డారు.`,
            notificationType: "AREA_ADMIN_CREATED",
            category: "USER",
            priority: "INFO",
            relatedEntityType: "USER",
            relatedEntityId: userId,
            actionUrl: "/super-admin/area-admins",
            dedupKey: `sa-aa-created-${userId}`
        });

        return res.status(201).json({
            success: true,
            message: "Area Admin created successfully",
            data: {
                areaAdminId: aaResult.rows[0].id,
                userId,
                fullName: trimmedName,
                phone: trimmedPhone,
                email: trimmedEmail,
                role: "AREA_ADMIN",
                status: "ACTIVE",
                location: resolvedLocRow
            }
        });
    } catch (error) {
        try {
            await connection.query("ROLLBACK");
        } catch {
            // ignore rollback error when transaction wasn't started
        }
        console.error("Create Area Admin error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to create Area Admin"
        });
    } finally {
        connection.release();
    }
};

/**
 * List all Area Admins with their assigned locations.
 * GET /api/admin/super/area-admins
 * Access: SUPER_ADMIN only
 */
export const getAreaAdmins = async (req, res) => {
    try {
        const { location_id, status } = req.query;

        let query = `
            SELECT
                aa.id AS area_admin_id,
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
                aa.office_working_hours,
                aa.created_at,
                u.full_name,
                u.phone,
                u.email,
                u.status,
                u.profile_image_url,
                u.geo_state,
                u.geo_district,
                u.geo_mandal,
                u.geo_village,
                u.geo_pin_code,
                l.state,
                l.district,
                l.mandal,
                l.panchayat,
                l.village
            FROM area_admins aa
            JOIN users u ON aa.user_id = u.id
            JOIN locations l ON aa.location_id = l.id
            WHERE 1=1
        `;
        const values = [];

        if (location_id) {
            const locId = parsePositiveInt(location_id);
            if (!locId) {
                return res.status(400).json({ success: false, message: "Invalid location_id" });
            }
            values.push(locId);
            query += ` AND aa.location_id = $${values.length}`;
        }

        if (status) {
            values.push(String(status).toUpperCase());
            query += ` AND u.status = $${values.length}`;
        }

        query += " ORDER BY aa.created_at DESC";

        const { rows } = await pool.query(query, values);

        return res.status(200).json({
            success: true,
            message: "Area Admins fetched successfully",
            count: rows.length,
            data: rows
        });
    } catch (error) {
        console.error("Get Area Admins error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch Area Admins"
        });
    }
};

/**
 * Reassign an Area Admin to another location.
 * PATCH /api/admin/super/area-admins/:areaAdminId/location
 * Access: SUPER_ADMIN only
 */
export const updateAreaAdminLocation = async (req, res) => {
    try {
        const areaAdminId = parsePositiveInt(req.params.areaAdminId);
        const locationId = parsePositiveInt(req.body?.location_id);

        if (!areaAdminId || !locationId) {
            return res.status(400).json({
                success: false,
                message: "Valid areaAdminId and location_id are required"
            });
        }

        const { rows: aaRows } = await pool.query("SELECT id, user_id FROM area_admins WHERE id = $1", [areaAdminId]);
        if (aaRows.length === 0) {
            return res.status(404).json({ success: false, message: "Area Admin not found" });
        }

        const { rows: locRows } = await pool.query("SELECT id, state, district, mandal, village FROM locations WHERE id = $1", [locationId]);
        if (locRows.length === 0) {
            return res.status(404).json({ success: false, message: "Location not found" });
        }

        await pool.query("UPDATE area_admins SET location_id = $1 WHERE id = $2", [locationId, areaAdminId]);

        return res.status(200).json({
            success: true,
            message: "Area Admin location updated successfully",
            data: {
                areaAdminId,
                userId: aaRows[0].user_id,
                location: locRows[0]
            }
        });
    } catch (error) {
        console.error("Update Area Admin location error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to update Area Admin location"
        });
    }
};

/**
 * List platform users with role/status/search filters and pagination.
 * GET /api/admin/super/users
 * Access: SUPER_ADMIN only
 */
export const getUsersList = async (req, res) => {
    try {
        const { role, status, search, page, limit } = req.query;

        const allowedRoles = ["SUPER_ADMIN", "AREA_ADMIN", "OWNER", "FARMER"];
        const allowedStatuses = ["ACTIVE", "INACTIVE", "PENDING", "SUSPENDED", "BLOCKED"];

        let whereSql = " WHERE 1=1";
        const values = [];

        if (role) {
            const upperRole = String(role).toUpperCase();
            if (!allowedRoles.includes(upperRole)) {
                return res.status(400).json({ success: false, message: "Invalid role filter" });
            }
            values.push(upperRole);
            whereSql += ` AND u.role = $${values.length}`;
        }

        if (status) {
            const upperStatus = String(status).toUpperCase();
            if (!allowedStatuses.includes(upperStatus)) {
                return res.status(400).json({ success: false, message: "Invalid status filter" });
            }
            values.push(upperStatus);
            whereSql += ` AND u.status = $${values.length}`;
        }

        if (search && search.trim()) {
            const pattern = `%${search.trim()}%`;
            values.push(pattern);
            const p = values.length;
            whereSql += ` AND (u.full_name ILIKE $${p} OR u.email ILIKE $${p} OR u.phone ILIKE $${p})`;
        }

        const pageNum = Math.max(Number(page) || 1, 1);
        const limitNum = Math.min(Math.max(Number(limit) || 25, 1), 100);
        const offset = (pageNum - 1) * limitNum;

        const { rows: countRows } = await pool.query(`SELECT COUNT(*)::int AS total FROM users u${whereSql}`, values);
        const total = countRows[0].total;

        const { rows: users } = await pool.query(
            `SELECT
                u.id,
                u.full_name,
                u.email,
                u.phone,
                u.role,
                u.status,
                u.profile_image_url,
                u.geo_state,
                u.geo_district,
                u.geo_mandal,
                u.geo_village,
                u.geo_pin_code,
                u.warning_count,
                u.suspended_until,
                u.created_at,
                f.id AS farmer_id,
                o.id AS owner_id,
                o.verification_status AS owner_verification_status,
                aa.id AS area_admin_id,
                COALESCE(f.location_id, o.location_id, aa.location_id) AS location_id
             FROM users u
             LEFT JOIN farmers f ON u.id = f.user_id
             LEFT JOIN owners o ON u.id = o.user_id
             LEFT JOIN area_admins aa ON u.id = aa.user_id
             ${whereSql}
             ORDER BY u.created_at DESC
             LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
            [...values, limitNum, offset]
        );

        return res.status(200).json({
            success: true,
            message: "Users fetched successfully",
            count: users.length,
            pagination: {
                page: pageNum,
                limit: limitNum,
                total,
                totalPages: Math.ceil(total / limitNum) || 1
            },
            data: users
        });
    } catch (error) {
        console.error("Get users list error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch users"
        });
    }
};

/**
 * Search farmers for Area Admin assisted booking or Super Admin lookup.
 * GET /api/admin/farmers/search?q=...
 * Access: AREA_ADMIN (scoped to assigned area or null-location farmers), SUPER_ADMIN
 */
export const searchFarmers = async (req, res) => {
    try {
        const { q, phone, page, limit } = req.query;
        const { role, location_id, area_admin_id } = req.user;

        let whereSql = " WHERE u.status = 'ACTIVE' AND u.role = 'FARMER'";
        const values = [];

        if (role === "AREA_ADMIN") {
            if (!location_id && !area_admin_id) {
                return res.status(403).json({
                    success: false,
                    message: "Area Admin has no assigned location"
                });
            }
            if (area_admin_id && location_id) {
                values.push(location_id);
                const pLoc = values.length;
                values.push(area_admin_id);
                const pAa = values.length;
                whereSql += ` AND (
                    f.location_id = $${pLoc}
                    OR f.location_id IS NULL
                    OR EXISTS (
                        SELECT 1 FROM area_admin_assignments aaa
                        WHERE aaa.user_id = u.id AND aaa.area_admin_id = $${pAa} AND aaa.status = 'ACTIVE'
                    )
                )`;
            } else if (location_id) {
                values.push(location_id);
                whereSql += ` AND (f.location_id = $${values.length} OR f.location_id IS NULL)`;
            } else {
                values.push(area_admin_id);
                whereSql += ` AND EXISTS (
                    SELECT 1 FROM area_admin_assignments aaa
                    WHERE aaa.user_id = u.id AND aaa.area_admin_id = $${values.length} AND aaa.status = 'ACTIVE'
                )`;
            }
        }

        if (phone && phone.trim()) {
            values.push(phone.trim());
            whereSql += ` AND u.phone = $${values.length}`;
        }

        if (q && q.trim()) {
            const pattern = `%${q.trim()}%`;
            values.push(pattern);
            const p = values.length;
            whereSql += ` AND (u.full_name ILIKE $${p} OR u.phone ILIKE $${p} OR u.email ILIKE $${p} OR f.farmer_id ILIKE $${p} OR CAST(f.id AS TEXT) ILIKE $${p})`;
        }

        const pageNum = Math.max(Number(page) || 1, 1);
        const limitNum = Math.min(Math.max(Number(limit) || 20, 1), 100);
        const offset = (pageNum - 1) * limitNum;

        const { rows: farmers } = await pool.query(
            `SELECT
                f.id AS farmer_id,
                f.user_id,
                f.farmer_id AS external_farmer_code,
                f.location_id,
                f.address,
                u.full_name,
                u.phone,
                u.email,
                COALESCE(l.state, u.geo_state) AS state,
                COALESCE(l.district, u.geo_district) AS district,
                COALESCE(l.mandal, u.geo_mandal) AS mandal,
                COALESCE(l.village, u.geo_village) AS village,
                COALESCE(l.pin_code, u.geo_pin_code) AS pin_code,
                COALESCE(f.latitude, u.geo_latitude, l.latitude) AS latitude,
                COALESCE(f.longitude, u.geo_longitude, l.longitude) AS longitude
             FROM farmers f
             JOIN users u ON f.user_id = u.id
             LEFT JOIN locations l ON f.location_id = l.id
             ${whereSql}
             ORDER BY u.full_name ASC
             LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
            [...values, limitNum, offset]
        );

        return res.status(200).json({
            success: true,
            message: "Farmers fetched successfully",
            count: farmers.length,
            data: farmers
        });
    } catch (error) {
        console.error("Search farmers error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to search farmers"
        });
    }
};

/**
 * Super Admin: List Area Admin self-registration applications with counts & filters.
 * GET /api/admin/super/area-admin-applications?status=&search=
 * Access: SUPER_ADMIN only
 */
export const getAreaAdminApplications = async (req, res) => {
    try {
        const { status, search } = req.query;
        const allowedStatuses = ["PENDING_APPROVAL", "APPROVED", "REJECTED"];

        let whereSql = " WHERE 1=1";
        const params = [];

        if (status && status !== "ALL") {
            const upper = String(status).trim().toUpperCase();
            if (!allowedStatuses.includes(upper)) {
                return res.status(400).json({ success: false, message: "Invalid application status filter" });
            }
            params.push(upper);
            whereSql += ` AND aaa.status = $${params.length}`;
        }

        if (search && String(search).trim()) {
            const pattern = `%${String(search).trim()}%`;
            params.push(pattern);
            const p = params.length;
            whereSql += ` AND (
                u.full_name ILIKE $${p} OR u.email ILIKE $${p} OR u.phone ILIKE $${p}
                OR aaa.proposed_district ILIKE $${p} OR aaa.proposed_mandal ILIKE $${p} OR aaa.proposed_village ILIKE $${p}
                OR CAST(aaa.id AS TEXT) ILIKE $${p}
            )`;
        }

        const { rows: countRows } = await pool.query(
            `SELECT
                COUNT(*)::int AS total,
                COALESCE(SUM(CASE WHEN status = 'PENDING_APPROVAL' THEN 1 ELSE 0 END), 0)::int AS pending,
                COALESCE(SUM(CASE WHEN status = 'APPROVED' THEN 1 ELSE 0 END), 0)::int AS approved,
                COALESCE(SUM(CASE WHEN status = 'REJECTED' THEN 1 ELSE 0 END), 0)::int AS rejected
             FROM area_admin_applications`
        );

        const { rows } = await pool.query(
            `SELECT aaa.*,
                    u.full_name,
                    u.email,
                    u.phone,
                    u.status AS user_account_status,
                    u.profile_image_url,
                    al.state AS approved_state,
                    al.district AS approved_district,
                    al.mandal AS approved_mandal,
                    al.village AS approved_village,
                    al.pin_code AS approved_pin_code,
                    rev.full_name AS reviewed_by_super_admin_name
             FROM area_admin_applications aaa
             JOIN users u ON u.id = aaa.user_id
             LEFT JOIN locations al ON al.id = aaa.approved_location_id
             LEFT JOIN users rev ON rev.id = aaa.reviewed_by_super_admin_id
             ${whereSql}
             ORDER BY CASE aaa.status WHEN 'PENDING_APPROVAL' THEN 1 WHEN 'APPROVED' THEN 2 ELSE 3 END, aaa.submitted_at DESC, aaa.id DESC
             LIMIT 200`,
            params
        );

        return res.status(200).json({
            success: true,
            stats: {
                total: Number(countRows[0]?.total || 0),
                pending: Number(countRows[0]?.pending || 0),
                approved: Number(countRows[0]?.approved || 0),
                rejected: Number(countRows[0]?.rejected || 0)
            },
            count: rows.length,
            data: rows
        });
    } catch (error) {
        console.error("getAreaAdminApplications error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to load Area Admin applications"
        });
    }
};

/**
 * Super Admin: View single Area Admin application details + existing active admin jurisdiction conflict check.
 * GET /api/admin/super/area-admin-applications/:applicationId
 * Access: SUPER_ADMIN only
 */
export const getAreaAdminApplicationDetails = async (req, res) => {
    try {
        const applicationId = parsePositiveInt(req.params.applicationId);
        if (!applicationId) {
            return res.status(400).json({ success: false, message: "Invalid applicationId" });
        }

        const { rows } = await pool.query(
            `SELECT aaa.*,
                    u.full_name,
                    u.email,
                    u.phone,
                    u.status AS user_account_status,
                    u.profile_image_url,
                    al.state AS approved_state,
                    al.district AS approved_district,
                    al.mandal AS approved_mandal,
                    al.village AS approved_village,
                    al.pin_code AS approved_pin_code,
                    rev.full_name AS reviewed_by_super_admin_name
             FROM area_admin_applications aaa
             JOIN users u ON u.id = aaa.user_id
             LEFT JOIN locations al ON al.id = aaa.approved_location_id
             LEFT JOIN users rev ON rev.id = aaa.reviewed_by_super_admin_id
             WHERE aaa.id = $1
             LIMIT 1`,
            [applicationId]
        );
        if (rows.length === 0) {
            return res.status(404).json({ success: false, message: "Application not found" });
        }
        const app = rows[0];

        // Conflict verification: check if any ACTIVE Area Admin already serves the proposed jurisdiction
        const { rows: existingAdmins } = await pool.query(
            `SELECT aa.id AS area_admin_id,
                    aa.location_id,
                    u.full_name,
                    u.email,
                    u.phone,
                    l.village,
                    l.mandal,
                    l.district,
                    l.state
             FROM area_admins aa
             JOIN users u ON u.id = aa.user_id
             JOIN locations l ON l.id = aa.location_id
             WHERE u.role = 'AREA_ADMIN'
               AND u.status = 'ACTIVE'
               AND (
                   ($1::int IS NOT NULL AND aa.location_id = $1::int)
                   OR (LOWER(l.district) = LOWER($2) AND LOWER(l.mandal) = LOWER($3))
               )`,
            [app.proposed_location_id, app.proposed_district, app.proposed_mandal]
        );

        return res.status(200).json({
            success: true,
            data: {
                ...app,
                existingActiveAdminsInJurisdiction: existingAdmins
            }
        });
    } catch (error) {
        console.error("getAreaAdminApplicationDetails error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to load application details"
        });
    }
};

/**
 * Super Admin: Approve an Area Admin application, activate account, assign jurisdiction, & enroll in allocation pool.
 * POST /api/admin/super/area-admin-applications/:applicationId/approve
 * Access: SUPER_ADMIN only
 */
export const approveAreaAdminApplication = async (req, res) => {
    const connection = await pool.connect();
    try {
        const applicationId = parsePositiveInt(req.params.applicationId);
        if (!applicationId) {
            return res.status(400).json({ success: false, message: "Invalid applicationId" });
        }

        await connection.query("BEGIN");

        const { rows: appRows } = await connection.query(
            `SELECT aaa.*, u.full_name, u.email, u.phone, u.role, u.status AS user_status
             FROM area_admin_applications aaa
             JOIN users u ON u.id = aaa.user_id
             WHERE aaa.id = $1
             FOR UPDATE`,
            [applicationId]
        );
        if (appRows.length === 0) {
            await connection.query("ROLLBACK");
            return res.status(404).json({ success: false, message: "Application not found" });
        }

        const app = appRows[0];
        if (app.status === "APPROVED") {
            await connection.query("ROLLBACK");
            return res.status(400).json({ success: false, message: "Application is already approved" });
        }
        if (app.status === "REJECTED") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Rejected applications cannot be approved directly. Applicant must resubmit if permitted."
            });
        }

        const {
            location_id,
            state,
            district,
            mandal,
            village,
            pin_code,
            latitude,
            longitude,
            review_notes
        } = req.body || {};

        const locResolved = await resolveOrCreateMandatoryLocation(
            {
                location_id: location_id || (!state && !district ? app.proposed_location_id : undefined),
                state: state || app.proposed_state,
                district: district || app.proposed_district,
                mandal: mandal || app.proposed_mandal,
                village: village || app.proposed_village,
                pin_code: pin_code || app.proposed_pin_code,
                latitude: latitude !== undefined ? latitude : app.proposed_latitude,
                longitude: longitude !== undefined ? longitude : app.proposed_longitude,
                location_source: app.proposed_latitude && app.proposed_longitude ? "GPS" : "MANUAL"
            },
            connection
        );

        if (locResolved.errorStatus) {
            await connection.query("ROLLBACK");
            return res.status(locResolved.errorStatus).json({
                success: false,
                message: locResolved.errorMessage
            });
        }

        const approvedLocationId = locResolved.locationId;

        await connection.query(
            `UPDATE users
             SET status = 'ACTIVE',
                 role = 'AREA_ADMIN',
                 geo_state = $1, geo_district = $2, geo_mandal = $3, geo_village = $4,
                 geo_pin_code = $5, geo_latitude = $6, geo_longitude = $7
             WHERE id = $8`,
            [
                locResolved.geoState,
                locResolved.geoDistrict,
                locResolved.geoMandal,
                locResolved.geoVillage,
                locResolved.geoPinCode,
                locResolved.latitude,
                locResolved.longitude,
                app.user_id
            ]
        );

        const { rows: existingAa } = await connection.query(
            "SELECT id FROM area_admins WHERE user_id = $1 LIMIT 1",
            [app.user_id]
        );

        let areaAdminId;
        const defaultOfficeName = `${locResolved.geoMandal || locResolved.geoDistrict || "Regional"} AgriRent Facilitation Office`;
        if (existingAa.length > 0) {
            areaAdminId = existingAa[0].id;
            await connection.query(
                `UPDATE area_admins
                 SET location_id = $1,
                     office_village = COALESCE(office_village, $2),
                     office_mandal = COALESCE(office_mandal, $3),
                     office_district = COALESCE(office_district, $4),
                     office_state = COALESCE(office_state, $5),
                     office_pin_code = COALESCE(office_pin_code, $6)
                 WHERE id = $7`,
                [
                    approvedLocationId,
                    locResolved.geoVillage || null,
                    locResolved.geoMandal || null,
                    locResolved.geoDistrict || null,
                    locResolved.geoState || null,
                    locResolved.geoPinCode || null,
                    areaAdminId
                ]
            );
        } else {
            const insAa = await connection.query(
                `INSERT INTO area_admins (
                    user_id, location_id, public_name, official_email, official_phone,
                    office_name, office_address, office_village, office_mandal,
                    office_district, office_state, office_pin_code,
                    office_latitude, office_longitude, office_working_hours
                 )
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
                 RETURNING id`,
                [
                    app.user_id,
                    approvedLocationId,
                    app.full_name,
                    app.email,
                    app.phone,
                    defaultOfficeName,
                    app.proposed_office_address,
                    locResolved.geoVillage || null,
                    locResolved.geoMandal || null,
                    locResolved.geoDistrict || null,
                    locResolved.geoState || null,
                    locResolved.geoPinCode || null,
                    locResolved.latitude || null,
                    locResolved.longitude || null,
                    "Mon–Sat, 9:00 AM – 6:00 PM"
                ]
            );
            areaAdminId = insAa.rows[0].id;
        }

        const cleanNotes = review_notes ? String(review_notes).trim().slice(0, 1000) : null;
        await connection.query(
            `UPDATE area_admin_applications
             SET status = 'APPROVED',
                 approved_area_admin_id = $1,
                 approved_location_id = $2,
                 reviewed_by_super_admin_id = $3,
                 review_notes = $4,
                 reviewed_at = NOW()
             WHERE id = $5`,
            [areaAdminId, approvedLocationId, req.user.id, cleanNotes, applicationId]
        );

        await connection.query(
            `INSERT INTO dispute_audit_logs (
                target_user_id, action_type, performed_by_user_id, performed_by_role, details
             ) VALUES ($1, 'USER_REACTIVATED', $2, 'SUPER_ADMIN', $3)`,
            [
                app.user_id,
                req.user.id,
                `Area Admin application #${applicationId} approved for Location #${approvedLocationId}`
            ]
        );

        await connection.query("COMMIT");

        const areaLabel = [locResolved.geoVillage, locResolved.geoMandal, locResolved.geoDistrict]
            .filter(Boolean)
            .join(", ");

        sendAreaAdminApplicationApprovedEmail({
            applicantEmail: app.email,
            applicantName: app.full_name,
            approvedArea: areaLabel,
            officeAddress: app.proposed_office_address
        }).catch((err) => console.warn("Approval email warning:", err?.message || err));

        await createNotification({
            userId: app.user_id,
            title: "Area Admin Application Approved!",
            titleTe: "మీ ఏరియా అడ్మిన్ దరఖాస్తు ఆమోదించబడింది!",
            message: `Congratulations! Your Area Admin account is now active for ${areaLabel}. Set up your Public Profile and start assisting local farmers.`,
            messageTe: `శుభాకాంక్షలు! ${areaLabel} ప్రాంతానికి మీ ఏరియా అడ్మిన్ ఖాతా ప్రారంభించబడింది.`,
            notificationType: "AREA_ADMIN_APPLICATION_APPROVED",
            category: "USER",
            priority: "SUCCESS",
            relatedEntityType: "USER",
            relatedEntityId: app.user_id,
            actionUrl: "/area-admin/dashboard",
            dedupKey: `aa-app-appr-${applicationId}`
        });

        return res.status(200).json({
            success: true,
            message: `${app.full_name} approved as active Area Admin for ${areaLabel}`,
            data: {
                applicationId,
                userId: app.user_id,
                areaAdminId,
                approvedLocationId,
                approvedArea: areaLabel,
                status: "APPROVED"
            }
        });
    } catch (error) {
        try {
            await connection.query("ROLLBACK");
        } catch {
            // ignore
        }
        console.error("approveAreaAdminApplication error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to approve Area Admin application"
        });
    } finally {
        connection.release();
    }
};

/**
 * Super Admin: Reject an Area Admin application, store reason & can_reapply flag, & notify applicant.
 * POST /api/admin/super/area-admin-applications/:applicationId/reject
 * Access: SUPER_ADMIN only
 */
export const rejectAreaAdminApplication = async (req, res) => {
    const connection = await pool.connect();
    try {
        const applicationId = parsePositiveInt(req.params.applicationId);
        if (!applicationId) {
            return res.status(400).json({ success: false, message: "Invalid applicationId" });
        }

        const { rejection_reason, reason, can_reapply = true, review_notes } = req.body || {};
        const finalReason = String(rejection_reason || reason || "").trim();
        if (finalReason.length < 5 || finalReason.length > 1000) {
            return res.status(400).json({
                success: false,
                message: "Rejection reason must be between 5 and 1000 characters"
            });
        }

        const allowReapply = !(can_reapply === false || can_reapply === "false" || can_reapply === 0);
        const cleanNotes = review_notes ? String(review_notes).trim().slice(0, 1000) : null;

        await connection.query("BEGIN");

        const { rows: appRows } = await connection.query(
            `SELECT aaa.*, u.full_name, u.email, u.status AS user_status
             FROM area_admin_applications aaa
             JOIN users u ON u.id = aaa.user_id
             WHERE aaa.id = $1
             FOR UPDATE`,
            [applicationId]
        );
        if (appRows.length === 0) {
            await connection.query("ROLLBACK");
            return res.status(404).json({ success: false, message: "Application not found" });
        }

        const app = appRows[0];
        if (app.status !== "PENDING_APPROVAL") {
            await connection.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: `Cannot reject an application with current status ${app.status}`
            });
        }

        await connection.query(
            `UPDATE area_admin_applications
             SET status = 'REJECTED',
                 rejection_reason = $1,
                 can_reapply = $2,
                 reviewed_by_super_admin_id = $3,
                 review_notes = $4,
                 reviewed_at = NOW()
             WHERE id = $5`,
            [finalReason, allowReapply, req.user.id, cleanNotes, applicationId]
        );

        await connection.query(
            `UPDATE users
             SET status = 'REJECTED',
                 suspension_reason = $1
             WHERE id = $2`,
            [finalReason, app.user_id]
        );

        await connection.query(
            `INSERT INTO dispute_audit_logs (
                target_user_id, action_type, performed_by_user_id, performed_by_role, details
             ) VALUES ($1, 'USER_WARNING_ISSUED', $2, 'SUPER_ADMIN', $3)`,
            [app.user_id, req.user.id, `Area Admin application #${applicationId} rejected: ${finalReason}`]
        );

        await connection.query("COMMIT");

        sendAreaAdminApplicationRejectedEmail({
            applicantEmail: app.email,
            applicantName: app.full_name,
            reason: finalReason,
            canReapply: Boolean(allowReapply)
        }).catch((err) => console.warn("Rejection email warning:", err?.message || err));

        await createNotification({
            userId: app.user_id,
            title: "Area Admin Application Rejected",
            titleTe: "మీ ఏరియా అడ్మిన్ దరఖాస్తు తిరస్కరించబడింది",
            message: `Your Area Admin application #${applicationId} was rejected. Reason: ${finalReason}.${allowReapply ? " You may submit a corrected application." : ""}`,
            messageTe: `మీ ఏరియా అడ్మిన్ దరఖాస్తు #${applicationId} తిరస్కరించబడింది. కారణం: ${finalReason}`,
            notificationType: "AREA_ADMIN_APPLICATION_REJECTED",
            category: "USER",
            priority: "WARNING",
            relatedEntityType: "USER",
            relatedEntityId: app.user_id,
            actionUrl: "/area-admin/application-status",
            dedupKey: `aa-app-rej-${applicationId}`
        });

        return res.status(200).json({
            success: true,
            message: `Application #${applicationId} rejected.`,
            data: {
                applicationId,
                userId: app.user_id,
                status: "REJECTED",
                rejectionReason: finalReason,
                canReapply: Boolean(allowReapply)
            }
        });
    } catch (error) {
        try {
            await connection.query("ROLLBACK");
        } catch {
            // ignore
        }
        console.error("rejectAreaAdminApplication error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to reject Area Admin application"
        });
    } finally {
        connection.release();
    }
};

/**
 * Super Admin: Platform-wide Driver Service Overview
 * GET /api/admin/super/driver-overview
 */
export const getDriverServiceOverview = async (req, res) => {
    try {
        const { rows: eqStats } = await pool.query(
            `SELECT COUNT(*)::int AS equipment_with_driver,
                    COALESCE(SUM(driver_count), 0)::int AS configured_driver_slots
             FROM equipment
             WHERE driver_service_available = TRUE`
        );
        const { rows: bkStats } = await pool.query(
            `SELECT COUNT(*)::int AS total_driver_bookings,
                    COALESCE(SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END), 0)::int AS pending_driver_bookings,
                    COALESCE(SUM(CASE WHEN status IN ('ACCEPTED', 'CONFIRMED', 'IN_PROGRESS') THEN 1 ELSE 0 END), 0)::int AS active_driver_bookings,
                    COALESCE(SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END), 0)::int AS completed_driver_bookings,
                    COALESCE(SUM(CASE WHEN driver_assignment_status = 'UNAVAILABLE_AFTER_BOOKING' THEN 1 ELSE 0 END), 0)::int AS unavailable_incidents
             FROM bookings
             WHERE booking_type = 'EQUIPMENT_WITH_DRIVER'`
        );
        const { rows: poolCount } = await pool.query(
            `SELECT COUNT(*)::int AS active_pool_drivers FROM owner_drivers WHERE is_active = TRUE`
        );

        return res.status(200).json({
            success: true,
            data: {
                equipmentWithDriver: Number(eqStats[0]?.equipment_with_driver || 0),
                configuredDriverSlots: Number(eqStats[0]?.configured_driver_slots || 0),
                activePoolDrivers: Number(poolCount[0]?.active_pool_drivers || 0),
                totalDriverBookings: Number(bkStats[0]?.total_driver_bookings || 0),
                pendingDriverBookings: Number(bkStats[0]?.pending_driver_bookings || 0),
                activeDriverBookings: Number(bkStats[0]?.active_driver_bookings || 0),
                completedDriverBookings: Number(bkStats[0]?.completed_driver_bookings || 0),
                unavailableIncidents: Number(bkStats[0]?.unavailable_incidents || 0)
            }
        });
    } catch (error) {
        console.error("getDriverServiceOverview error:", error.message || error);
        return res.status(500).json({ success: false, message: "Failed to load driver overview" });
    }
};

/**
 * Super Admin: Brevo API, Sender & Email Delivery Diagnostics
 * GET /api/admin/super/brevo-diagnostics
 */
export const getBrevoDiagnostics = async (req, res) => {
    try {
        const diag = await verifyBrevoConnection();
        return res.status(200).json({
            success: true,
            data: diag
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to run Brevo diagnostics" });
    }
};

/**
 * Super Admin: Send an explicit test email to an authorized test Gmail / email address
 * POST /api/admin/super/brevo-test-email
 */
export const sendBrevoTestEmail = async (req, res) => {
    try {
        const recipient = String(req.body?.email || "").trim().toLowerCase();
        if (!isValidEmail(recipient)) {
            return res.status(400).json({ success: false, message: "Valid email address is required" });
        }
        const dispatch = await sendEmail({
            to: recipient,
            toName: req.user.full_name || "AgriRent Tester",
            subject: "AgriRent Brevo Test Delivery Verification",
            template: "accountActionNotification.html",
            templateData: {
                title: "Brevo Email Verification",
                badgeClass: "badge-success",
                actionTitle: "AgriRent Email Connectivity Test",
                actionMessage: "This test email verifies Brevo transactional email configuration for OTP and system notifications.",
                accountStatus: "DIAGNOSTIC_TEST",
                effectiveDate: new Date().toLocaleString(),
                reason: "Super Admin Email Delivery Check",
                alertBoxClass: "info-box",
                actionGuidance: "If received in your inbox, Brevo API authentication, sender verification, and IP allowlist are active."
            }
        });

        return res.status(dispatch.success ? 200 : 502).json({
            success: dispatch.success,
            message: dispatch.success
                ? `Test email accepted by Brevo for ${recipient} (messageId: ${dispatch.messageId})`
                : `Brevo rejected dispatch (HTTP ${dispatch.statusCode || "ERR"}): ${dispatch.error}`,
            data: dispatch
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to dispatch test email" });
    }
};

