import express from "express";
import { authenticateUser } from "../middleware/authMiddleware.js";
import {
    getMyNotifications,
    getUnreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead
} from "../controllers/notificationController.js";

const router = express.Router();

router.get("/notifications/unread-count", authenticateUser, getUnreadNotificationCount);
router.patch("/notifications/read-all", authenticateUser, markAllNotificationsRead);
router.get("/notifications", authenticateUser, getMyNotifications);
router.patch("/notifications/:notificationId/read", authenticateUser, markNotificationRead);

export default router;
