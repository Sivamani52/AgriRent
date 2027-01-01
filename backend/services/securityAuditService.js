import pool from "../db.js";
import { notifySuperAdmins } from "./inAppNotificationService.js";

export function extractClientIp(req) {
    if (!req) return null;
    const forwarded = req.headers?.["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.trim()) {
        return forwarded.split(",")[0].trim().slice(0, 64);
    }
    return String(req.ip || req.socket?.remoteAddress || "").slice(0, 64) || null;
}

/**
 * Records an immutable security or fraud-monitoring audit entry.
 * Non-blocking: never crashes primary business operations.
 */
export async function logSecurityEvent({
    userId = null,
    actorRole = null,
    eventType,
    severity = "INFO",
    entityType = null,
    entityId = null,
    ipAddress = null,
    details = null
}) {
    if (!eventType) return null;
    const safeSeverity = ["INFO", "WARNING", "ALERT"].includes(String(severity).toUpperCase())
        ? String(severity).toUpperCase()
        : "INFO";

    try {
        const result = await pool.query(
            `INSERT INTO security_audit_logs (
                user_id, actor_role, event_type, severity, entity_type, entity_id, ip_address, details
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING id`,
            [
                userId ? Number(userId) : null,
                actorRole ? String(actorRole).slice(0, 30) : null,
                String(eventType).slice(0, 80),
                safeSeverity,
                entityType ? String(entityType).slice(0, 50) : null,
                entityId ? Number(entityId) : null,
                ipAddress ? String(ipAddress).slice(0, 64) : null,
                details ? String(details).slice(0, 500) : null
            ]
        );
        return result.rows[0]?.id || null;
    } catch (err) {
        console.warn("[SecurityAudit] Non-blocking log warning:", err.message || err);
        return null;
    }
}

/**
 * Checks recent failed logins and logs / notifies Super Admin on brute-force patterns without locking out verified users prematurely.
 */
export async function monitorFailedLogin({ userId = null, identifier = "", ipAddress = null }) {
    await logSecurityEvent({
        userId,
        eventType: "LOGIN_FAILED",
        severity: "WARNING",
        entityType: "USER",
        entityId: userId,
        ipAddress,
        details: `Failed login attempt for identifier: ${String(identifier).slice(0, 120)}`
    });

    try {
        const { rows } = await pool.query(
            `SELECT COUNT(*)::int AS cnt
             FROM security_audit_logs
             WHERE event_type = 'LOGIN_FAILED'
               AND created_at > NOW() - INTERVAL '15 minutes'
               AND (user_id = $1 OR ip_address = $2)`,
            [userId || -1, ipAddress || ""]
        );
        const count = Number(rows[0]?.cnt || 0);
        if (count >= 5) {
            await logSecurityEvent({
                userId,
                eventType: "REPEATED_LOGIN_FAILURES",
                severity: "ALERT",
                entityType: "USER",
                entityId: userId,
                ipAddress,
                details: `${count} failed login attempts detected in the last 15 minutes`
            });
            await notifySuperAdmins({
                title: "Security Alert: Repeated Failed Logins",
                titleTe: "భద్రతా హెచ్చరిక: పదేపదే విఫలమైన లాగిన్ ప్రయత్నాలు",
                message: `${count} consecutive failed login attempts noticed in 15 minutes (${ipAddress || "unknown IP"}). Review system activity if unexpected.`,
                messageTe: `గత 15 నిమిషాల్లో ${count} విఫలమైన లాగిన్ ప్రయత్నాలు గుర్తించబడ్డాయి.`,
                notificationType: "SECURITY_LOGIN_ALERT",
                category: "SYSTEM",
                priority: "WARNING",
                relatedEntityType: "USER",
                relatedEntityId: userId || null,
                actionUrl: "/super-admin/activity",
                dedupKey: `sec-login-${userId || ipAddress}-${new Date().toISOString().slice(0, 13)}`
            });
        }
    } catch {
        // non-blocking
    }
}

/**
 * Monitors rapid repeated booking bursts for a farmer without blocking legitimate farmers.
 */
export async function monitorBookingBurst({ farmerId, farmerUserId, equipmentId, bookingId, ipAddress }) {
    await logSecurityEvent({
        userId: farmerUserId,
        actorRole: "FARMER",
        eventType: "BOOKING_CREATED",
        severity: "INFO",
        entityType: "BOOKING",
        entityId: bookingId,
        ipAddress,
        details: `Created booking #${bookingId} for equipment #${equipmentId}`
    });

    try {
        const { rows } = await pool.query(
            `SELECT COUNT(*)::int AS cnt
             FROM bookings
             WHERE farmer_id = $1 AND created_at > NOW() - INTERVAL '10 minutes'`,
            [farmerId]
        );
        const burstCount = Number(rows[0]?.cnt || 0);
        if (burstCount >= 4) {
            await logSecurityEvent({
                userId: farmerUserId,
                actorRole: "FARMER",
                eventType: "REPEATED_BOOKING_ATTEMPTS",
                severity: "WARNING",
                entityType: "BOOKING",
                entityId: bookingId,
                ipAddress,
                details: `Farmer #${farmerId} submitted ${burstCount} booking requests within 10 minutes`
            });
            await notifySuperAdmins({
                title: `Monitoring Notice: Rapid Booking Requests`,
                titleTe: `పరిశీలన సూచన: వేగంగా ఎక్కువ బుకింగ్ అభ్యర్థనలు`,
                message: `Farmer account #${farmerId} created ${burstCount} bookings in 10 minutes (latest #${bookingId}). Logged for routine review.`,
                messageTe: `రైతు ఖాతా #${farmerId} 10 నిమిషాల్లో ${burstCount} బుకింగ్ అభ్యర్థనలు పంపారు.`,
                notificationType: "FRAUD_MONITOR_BOOKING_BURST",
                category: "BOOKING",
                priority: "INFO",
                relatedEntityType: "BOOKING",
                relatedEntityId: bookingId,
                actionUrl: "/super-admin/bookings",
                dedupKey: `sec-bk-burst-${farmerId}-${new Date().toISOString().slice(0, 13)}`
            });
        }
    } catch {
        // non-blocking
    }
}

export default {
    extractClientIp,
    logSecurityEvent,
    monitorFailedLogin,
    monitorBookingBurst
};
