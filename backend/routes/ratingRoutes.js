import express from "express";
import {
    submitBookingRating,
    updateBookingRating,
    getEquipmentRatings,
    getOwnerRatings
} from "../controllers/ratingController.js";
import { authenticateUser, authorizeRoles } from "../middleware/authMiddleware.js";

const router = express.Router();

// Public: equipment rating summary + reviews list
router.get("/equipment/:equipmentId/ratings", getEquipmentRatings);

// Farmer: submit / edit 5-star review on completed booking
router.post(
    "/bookings/:bookingId/rating",
    authenticateUser,
    authorizeRoles("FARMER"),
    submitBookingRating
);

router.put(
    "/bookings/:bookingId/rating",
    authenticateUser,
    authorizeRoles("FARMER"),
    updateBookingRating
);

// Owner: reviews across their equipment
router.get(
    "/ratings/owner",
    authenticateUser,
    authorizeRoles("OWNER"),
    getOwnerRatings
);

export default router;
