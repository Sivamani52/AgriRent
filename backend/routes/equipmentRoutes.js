import express from "express";
import {
    updateEquipmentStatus,
    getEquipmentById,
    getAvailableEquipment,
    updateEquipmentVerification,
    createEquipment,
    updateEquipment,
    updateEquipmentPickupLocation,
    deleteEquipment,
    searchEquipment,
    getEquipmentByOwner,
    getPendingVerificationEquipment,
    getEquipmentLocationHistory,
    checkEquipmentAvailability,
    getOwnerDrivers,
    createOwnerDriver,
    updateOwnerDriver,
    deleteOwnerDriver
} from "../controllers/equipmentController.js";
import { authenticateUser, authorizeRoles } from "../middleware/authMiddleware.js";
import { uploadMedia } from "../middleware/uploadMiddleware.js";

const router = express.Router();

// Public routes for searching and browsing verified available equipment
router.get(
    "/equipment/search",
    searchEquipment
);

router.get(
    "/equipment",
    getAvailableEquipment
);

// Administrative route: Pending equipment verification queue
router.get(
    "/equipment/admin/pending",
    authenticateUser,
    authorizeRoles("AREA_ADMIN", "SUPER_ADMIN"),
    getPendingVerificationEquipment
);

// Protected route: Equipment belonging to an owner
router.get(
    "/equipment/owner/:ownerId",
    authenticateUser,
    authorizeRoles("OWNER", "AREA_ADMIN", "SUPER_ADMIN"),
    getEquipmentByOwner
);

// Public route: Date-based equipment + optional driver availability check
router.get(
    "/equipment/:equipmentId/availability",
    checkEquipmentAvailability
);

// Public route: Single equipment details by ID
router.get(
    "/equipment/:equipmentId",
    getEquipmentById
);

// Owner Driver Pool Management Routes
router.get(
    "/owner/drivers",
    authenticateUser,
    authorizeRoles("OWNER"),
    getOwnerDrivers
);
router.post(
    "/owner/drivers",
    authenticateUser,
    authorizeRoles("OWNER"),
    createOwnerDriver
);
router.put(
    "/owner/drivers/:driverId",
    authenticateUser,
    authorizeRoles("OWNER"),
    updateOwnerDriver
);
router.delete(
    "/owner/drivers/:driverId",
    authenticateUser,
    authorizeRoles("OWNER"),
    deleteOwnerDriver
);

// Protected routes: Equipment registration, modification, deletion
router.post(
    "/equipment",
    authenticateUser,
    authorizeRoles("OWNER"),
    uploadMedia.array("media", 8),
    createEquipment
);

router.get(
    "/equipment/:equipmentId/location-history",
    authenticateUser,
    authorizeRoles("OWNER", "AREA_ADMIN", "SUPER_ADMIN"),
    getEquipmentLocationHistory
);

router.put(
    "/equipment/:equipmentId",
    authenticateUser,
    authorizeRoles("OWNER"),
    updateEquipment
);

router.patch(
    "/equipment/:equipmentId/pickup-location",
    authenticateUser,
    authorizeRoles("OWNER"),
    updateEquipmentPickupLocation
);

router.delete(
    "/equipment/:equipmentId",
    authenticateUser,
    authorizeRoles("OWNER"),
    deleteEquipment
);

router.patch(
    "/equipment/:equipmentId/status",
    authenticateUser,
    authorizeRoles("OWNER", "AREA_ADMIN", "SUPER_ADMIN"),
    updateEquipmentStatus
);

router.patch(
    "/equipment/:equipmentId/verification",
    authenticateUser,
    authorizeRoles("AREA_ADMIN", "SUPER_ADMIN"),
    updateEquipmentVerification
);

router.patch(
    "/equipment/:equipmentId/verify",
    authenticateUser,
    authorizeRoles("AREA_ADMIN", "SUPER_ADMIN"),
    updateEquipmentVerification
);

export default router;
