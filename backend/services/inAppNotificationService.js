import pool from "../db.js";

const VALID_CATEGORIES = new Set([
    "BOOKING",
    "PAYMENT",
    "REFUND",
    "INSPECTION",
    "DISPUTE",
    "EQUIPMENT",
    "USER",
    "SYSTEM"
]);

const VALID_PRIORITIES = new Set(["INFO", "ACTION", "WARNING", "SUCCESS"]);

/**
 * Inserts a persistent in-app notification for a single user.
 * Uses INSERT IGNORE with (user_id, dedup_key) to prevent duplicates when dedupKey is provided.
 * Safe and non-blocking: logs warnings without breaking parent API requests.
 */
export async function createNotification({
    userId,
    title,
    message,
    titleTe = null,
    messageTe = null,
    notificationType = "GENERAL",
    category = "SYSTEM",
    priority = "INFO",
    relatedEntityType = null,
    relatedEntityId = null,
    actionUrl = null,
    dedupKey = null
}) {
    if (!userId || !title || !message) return null;

    const safeCategory = VALID_CATEGORIES.has(String(category).toUpperCase())
        ? String(category).toUpperCase()
        : "SYSTEM";
    const safePriority = VALID_PRIORITIES.has(String(priority).toUpperCase())
        ? String(priority).toUpperCase()
        : "INFO";

    try {
        const result = await pool.query(
            `INSERT INTO notifications (
                user_id,
                title,
                message,
                title_te,
                message_te,
                notification_type,
                category,
                priority,
                related_entity_type,
                related_entity_id,
                action_url,
                dedup_key
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
            ON CONFLICT (user_id, dedup_key) DO NOTHING
            RETURNING id`,
            [
                Number(userId),
                String(title).slice(0, 200),
                String(message),
                titleTe ? String(titleTe).slice(0, 255) : null,
                messageTe ? String(messageTe) : null,
                String(notificationType || "GENERAL").slice(0, 60),
                safeCategory,
                safePriority,
                relatedEntityType ? String(relatedEntityType).slice(0, 50) : null,
                relatedEntityId ? Number(relatedEntityId) : null,
                actionUrl ? String(actionUrl).slice(0, 255) : null,
                dedupKey ? String(dedupKey).slice(0, 150) : null
            ]
        );
        return result.rows[0]?.id || null;
    } catch (err) {
        console.warn("[InAppNotification] Non-blocking insert warning:", err.message || err);
        return null;
    }
}

/**
 * Notify all active Area Admins assigned strictly to a specific location_id.
 */
export async function notifyLocationAreaAdmins(locationId, payloadBuilder) {
    if (!locationId) return [];
    try {
        const { rows } = await pool.query(
            `SELECT u.id AS user_id, aa.id AS area_admin_id
             FROM area_admins aa
             JOIN users u ON aa.user_id = u.id
             WHERE aa.location_id = $1 AND u.status = 'ACTIVE'`,
            [locationId]
        );
        const ids = [];
        for (const row of rows) {
            const payload = typeof payloadBuilder === "function" ? payloadBuilder(row) : payloadBuilder;
            const id = await createNotification({ ...payload, userId: row.user_id });
            if (id) ids.push(id);
        }
        return ids;
    } catch (err) {
        console.warn("[InAppNotification] notifyLocationAreaAdmins warning:", err.message || err);
        return [];
    }
}

/**
 * Notify all active Super Admins on platform-level administrative events.
 */
export async function notifySuperAdmins(payloadBuilder) {
    try {
        const { rows } = await pool.query(
            `SELECT id AS user_id FROM users WHERE role = 'SUPER_ADMIN' AND status = 'ACTIVE'`
        );
        const ids = [];
        for (const row of rows) {
            const payload = typeof payloadBuilder === "function" ? payloadBuilder(row) : payloadBuilder;
            const id = await createNotification({ ...payload, userId: row.user_id });
            if (id) ids.push(id);
        }
        return ids;
    } catch (err) {
        console.warn("[InAppNotification] notifySuperAdmins warning:", err.message || err);
        return [];
    }
}

export default {
    createNotification,
    notifyLocationAreaAdmins,
    notifySuperAdmins
};
