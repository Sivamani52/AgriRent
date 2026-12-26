import pool from "../db.js";
import { parsePositiveInt } from "../utils/responseHelper.js";

/**
 * GET /api/notifications
 * Returns persisted MySQL notifications belonging strictly to the authenticated user.
 */
export const getMyNotifications = async (req, res) => {
    try {
        const userId = req.user.id;
        const { category, unread_only, page, limit } = req.query;

        const pageNum = Math.max(Number(page) || 1, 1);
        const limitNum = Math.min(Math.max(Number(limit) || 40, 1), 100);
        const offset = (pageNum - 1) * limitNum;

        let whereSql = "WHERE user_id = ?";
        const params = [userId];

        if (category && category !== "ALL") {
            whereSql += " AND category = ?";
            params.push(String(category).toUpperCase());
        }

        if (unread_only === "true" || unread_only === "1") {
            whereSql += " AND is_read = FALSE";
        }

        const [countRows] = await pool.query(
            `SELECT
                COUNT(*) AS total,
                SUM(CASE WHEN is_read = FALSE THEN 1 ELSE 0 END) AS filtered_unread
             FROM notifications
             ${whereSql}`,
            params
        );

        const [globalUnreadRows] = await pool.query(
            `SELECT COUNT(*) AS unread_count
             FROM notifications
             WHERE user_id = ? AND is_read = FALSE`,
            [userId]
        );

        const [rows] = await pool.query(
            `SELECT
                id,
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
                is_read,
                read_at,
                created_at
             FROM notifications
             ${whereSql}
             ORDER BY is_read ASC, created_at DESC, id DESC
             LIMIT ? OFFSET ?`,
            [...params, limitNum, offset]
        );

        const total = Number(countRows[0]?.total || 0);
        const unreadCount = Number(globalUnreadRows[0]?.unread_count || 0);

        return res.status(200).json({
            success: true,
            unreadCount,
            pagination: {
                total,
                page: pageNum,
                limit: limitNum,
                totalPages: Math.max(1, Math.ceil(total / limitNum))
            },
            data: rows.map((r) => ({
                ...r,
                is_read: Boolean(r.is_read)
            }))
        });
    } catch (error) {
        console.error("Get notifications error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to load notifications right now. Please try again."
        });
    }
};

/**
 * GET /api/notifications/unread-count
 * Fast polling endpoint for the navbar notification badge.
 */
export const getUnreadNotificationCount = async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT COUNT(*) AS unread_count
             FROM notifications
             WHERE user_id = ? AND is_read = FALSE`,
            [req.user.id]
        );
        return res.status(200).json({
            success: true,
            data: {
                unreadCount: Number(rows[0]?.unread_count || 0)
            }
        });
    } catch (error) {
        console.error("Get unread notification count error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to check unread notifications"
        });
    }
};

/**
 * PATCH /api/notifications/:notificationId/read
 * Marks a single notification as read if owned by req.user.id.
 */
export const markNotificationRead = async (req, res) => {
    try {
        const notificationId = parsePositiveInt(req.params.notificationId);
        if (!notificationId) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID"
            });
        }

        const [rows] = await pool.query(
            "SELECT id, user_id, is_read FROM notifications WHERE id = ? LIMIT 1",
            [notificationId]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Notification not found"
            });
        }

        if (rows[0].user_id !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission to access this notification"
            });
        }

        if (!rows[0].is_read) {
            await pool.query(
                `UPDATE notifications
                 SET is_read = TRUE, read_at = NOW()
                 WHERE id = ? AND user_id = ?`,
                [notificationId, req.user.id]
            );
        }

        return res.status(200).json({
            success: true,
            message: "Notification marked as read",
            data: {
                id: notificationId,
                is_read: true
            }
        });
    } catch (error) {
        console.error("Mark notification read error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to update notification status"
        });
    }
};

/**
 * PATCH /api/notifications/read-all
 * Marks all unread notifications belonging to req.user.id as read.
 */
export const markAllNotificationsRead = async (req, res) => {
    try {
        const [result] = await pool.query(
            `UPDATE notifications
             SET is_read = TRUE, read_at = NOW()
             WHERE user_id = ? AND is_read = FALSE`,
            [req.user.id]
        );

        return res.status(200).json({
            success: true,
            message: "All notifications marked as read",
            data: {
                updatedCount: Number(result.affectedRows || 0)
            }
        });
    } catch (error) {
        console.error("Mark all notifications read error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to mark notifications as read"
        });
    }
};
