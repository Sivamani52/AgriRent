import pool from "../db.js";
import { verifyJwt } from "../config/jwt.js";

/**
 * Authenticates user via Bearer JWT token in Authorization header.
 * Attaches authenticated user data (id, full_name, email, role, status) to req.user.
 */
export const authenticateUser = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Authentication token is missing or invalid"
            });
        }

        const token = authHeader.split(" ")[1];
        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Authentication token is missing or invalid"
            });
        }

        let decoded;
        try {
            decoded = verifyJwt(token);
        } catch (err) {
            if (err?.message === "JWT_SECRET is not configured") {
                console.error("JWT_SECRET is not configured");
                return res.status(500).json({
                    success: false,
                    message: "Authentication service is not configured"
                });
            }
            return res.status(401).json({
                success: false,
                message: "Invalid or expired token"
            });
        }

        // Verify that the user exists and is active in the database
        const userId = decoded.id || decoded.userId;
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "User account not found"
            });
        }
        if (decoded.scope === "APPLICANT_STATUS") {
            return res.status(403).json({
                success: false,
                message: "Access restricted: Your Area Admin application requires Super Admin approval before dashboard or platform access."
            });
        }
        const { rows: users } = await pool.query(
            `SELECT id, full_name, phone, email, role, status, profile_image_url, suspended_until, suspension_reason,
                    password_changed_at, token_invalidated_before,
                    geo_state, geo_district, geo_mandal, geo_village, geo_pin_code,
                    geo_latitude, geo_longitude, geo_location_source
             FROM users WHERE id = $1`,
            [userId]
        );

        if (users.length === 0) {
            return res.status(401).json({
                success: false,
                message: "User account not found"
            });
        }

        const user = users[0];

        const tokenIssuedEpoch =
            typeof decoded.issuedAtMs === "number"
                ? decoded.issuedAtMs
                : decoded.iat
                ? decoded.iat * 1000
                : null;

        // Invalidate sessions issued before recent password reset
        if (tokenIssuedEpoch !== null && user.password_changed_at) {
            const passwordChangedEpoch = new Date(user.password_changed_at).getTime();
            if (tokenIssuedEpoch < passwordChangedEpoch) {
                return res.status(401).json({
                    success: false,
                    message: "Session expired due to a recent password reset. Please log in again."
                });
            }
        }

        // Invalidate sessions issued before explicit logout
        if (tokenIssuedEpoch !== null && user.token_invalidated_before) {
            const invalidatedEpoch = new Date(user.token_invalidated_before).getTime();
            if (tokenIssuedEpoch < invalidatedEpoch) {
                return res.status(401).json({
                    success: false,
                    message: "Session has been logged out. Please log in again."
                });
            }
        }

        delete user.password_changed_at;
        delete user.token_invalidated_before;

        // Check if temporary suspension has expired
        if (user.status === "SUSPENDED") {
            if (user.suspended_until && new Date() > new Date(user.suspended_until)) {
                // Auto-reactivate expired suspension
                await pool.query(
                    "UPDATE users SET status = 'ACTIVE', suspended_until = NULL, suspension_reason = NULL WHERE id = $1",
                    [user.id]
                );
                user.status = "ACTIVE";
            } else {
                const untilStr = user.suspended_until ? new Date(user.suspended_until).toISOString() : "further notice";
                return res.status(403).json({
                    success: false,
                    message: `Account is temporarily suspended until ${untilStr}. Reason: ${user.suspension_reason || "Administrative suspension"}`
                });
            }
        }

        if (user.status === "BLOCKED") {
            return res.status(403).json({
                success: false,
                message: `Account has been permanently blocked. Reason: ${user.suspension_reason || "Policy violation"}`
            });
        }

        if (user.status === "PENDING_APPROVAL") {
            return res.status(403).json({
                success: false,
                message: "Your Area Admin application is awaiting Super Admin verification."
            });
        }

        if (user.status === "REJECTED") {
            return res.status(403).json({
                success: false,
                message: "Your Area Admin application was rejected. Dashboard access is disabled."
            });
        }

        if (user.status !== "ACTIVE") {
            return res.status(403).json({
                success: false,
                message: "User account is not active"
            });
        }

        // Attach role-specific profile details (id and location_id)
        if (user.role === "AREA_ADMIN") {
            const { rows: adminProfiles } = await pool.query(
                "SELECT id, location_id FROM area_admins WHERE user_id = $1",
                [user.id]
            );
            user.area_admin_id = adminProfiles.length > 0 ? adminProfiles[0].id : null;
            user.location_id = adminProfiles.length > 0 ? adminProfiles[0].location_id : null;
        } else if (user.role === "OWNER") {
            const { rows: ownerProfiles } = await pool.query(
                "SELECT id, location_id FROM owners WHERE user_id = $1",
                [user.id]
            );
            user.owner_id = ownerProfiles.length > 0 ? ownerProfiles[0].id : null;
            user.location_id = ownerProfiles.length > 0 ? ownerProfiles[0].location_id : null;
        } else if (user.role === "FARMER") {
            const { rows: farmerProfiles } = await pool.query(
                "SELECT id, location_id FROM farmers WHERE user_id = $1",
                [user.id]
            );
            user.farmer_id = farmerProfiles.length > 0 ? farmerProfiles[0].id : null;
            user.location_id = farmerProfiles.length > 0 ? farmerProfiles[0].location_id : null;
        }

        req.user = user;
        next();
    } catch (error) {
        console.error("Authentication middleware error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error during authentication"
        });
    }
};

/**
 * Authorizes user based on their role.
 * Must be preceded by authenticateUser.
 */
export const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to perform this action"
            });
        }
        next();
    };
};

/**
 * Allows ONLY password-authenticated Area Admin applicants (PENDING_APPROVAL, REJECTED, or ACTIVE)
 * to check their own application status or re-submit if permitted.
 */
export const authenticateApplicantStatus = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Authentication token is missing or invalid"
            });
        }
        const token = authHeader.split(" ")[1];
        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Authentication token is missing or invalid"
            });
        }

        let decoded;
        try {
            decoded = verifyJwt(token);
        } catch (err) {
            if (err?.message === "JWT_SECRET is not configured") {
                console.error("JWT_SECRET is not configured");
                return res.status(500).json({
                    success: false,
                    message: "Authentication service is not configured"
                });
            }
            return res.status(401).json({ success: false, message: "Invalid or expired token" });
        }

        const userId = decoded.id || decoded.userId;
        if (!userId) {
            return res.status(401).json({ success: false, message: "User account not found" });
        }

        const { rows: users } = await pool.query(
            `SELECT id, full_name, phone, email, role, status, profile_image_url,
                    password_changed_at, token_invalidated_before
             FROM users WHERE id = $1 LIMIT 1`,
            [userId]
        );
        if (users.length === 0) {
            return res.status(401).json({ success: false, message: "User account not found" });
        }
        const user = users[0];

        if (user.role !== "AREA_ADMIN") {
            return res.status(403).json({
                success: false,
                message: "This endpoint is restricted to Area Admin applicants"
            });
        }
        if (["BLOCKED", "SUSPENDED", "INACTIVE"].includes(user.status)) {
            return res.status(403).json({ success: false, message: "User account is not permitted to access this resource" });
        }

        const tokenIssuedEpoch =
            typeof decoded.issuedAtMs === "number"
                ? decoded.issuedAtMs
                : decoded.iat
                ? decoded.iat * 1000
                : null;
        if (tokenIssuedEpoch !== null && user.password_changed_at && tokenIssuedEpoch < new Date(user.password_changed_at).getTime()) {
            return res.status(401).json({ success: false, message: "Session expired due to password reset" });
        }
        if (tokenIssuedEpoch !== null && user.token_invalidated_before && tokenIssuedEpoch < new Date(user.token_invalidated_before).getTime()) {
            return res.status(401).json({ success: false, message: "Session logged out" });
        }

        req.user = {
            id: user.id,
            full_name: user.full_name,
            phone: user.phone,
            email: user.email,
            role: user.role,
            status: user.status,
            profile_image_url: user.profile_image_url || null
        };
        next();
    } catch (error) {
        console.error("Applicant status auth error:", error);
        return res.status(500).json({ success: false, message: "Authentication error" });
    }
};
