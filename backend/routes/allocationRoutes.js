import express from "express";
import { authenticateUser, authorizeRoles } from "../middleware/authMiddleware.js";
import {
    createAssistanceRequest,
    getAssignedAssistanceRequests,
    getAssistanceRequestById,
    getMyAreaAdmin,
    getMyAssistanceRequests,
    getSuperAdminAllocationsOverview,
    manualReassignUserAreaAdmin,
    triggerAutoAssignForUser,
    updateAreaAdminMaxWorkload,
    updateAssistanceRequestStatus
} from "../controllers/allocationController.js";

const router = express.Router();

// Farmer & Owner: view automatically assigned local Area Admin
router.get(
    "/allocation/my-area-admin",
    authenticateUser,
    authorizeRoles("FARMER", "OWNER"),
    getMyAreaAdmin
);

// Farmer & Owner: create & track assistance requests
router.post(
    "/assistance-requests",
    authenticateUser,
    authorizeRoles("FARMER", "OWNER"),
    createAssistanceRequest
);

router.get(
    "/assistance-requests/my",
    authenticateUser,
    authorizeRoles("FARMER", "OWNER"),
    getMyAssistanceRequests
);

// Area Admin & Super Admin: assistance request queue & status updates
router.get(
    "/assistance-requests/assigned",
    authenticateUser,
    authorizeRoles("AREA_ADMIN", "SUPER_ADMIN"),
    getAssignedAssistanceRequests
);

router.get(
    "/assistance-requests/:requestId",
    authenticateUser,
    authorizeRoles("FARMER", "OWNER", "AREA_ADMIN", "SUPER_ADMIN"),
    getAssistanceRequestById
);

router.patch(
    "/assistance-requests/:requestId",
    authenticateUser,
    authorizeRoles("AREA_ADMIN", "SUPER_ADMIN"),
    updateAssistanceRequestStatus
);

// Super Admin: allocation overview, configurable max workload, manual reassign & auto-assign
router.get(
    "/admin/super/allocations",
    authenticateUser,
    authorizeRoles("SUPER_ADMIN"),
    getSuperAdminAllocationsOverview
);

router.patch(
    "/admin/super/allocations/workload",
    authenticateUser,
    authorizeRoles("SUPER_ADMIN"),
    updateAreaAdminMaxWorkload
);

router.patch(
    "/admin/super/allocations/:userId/reassign",
    authenticateUser,
    authorizeRoles("SUPER_ADMIN"),
    manualReassignUserAreaAdmin
);

router.post(
    "/admin/super/allocations/:userId/auto-assign",
    authenticateUser,
    authorizeRoles("SUPER_ADMIN"),
    triggerAutoAssignForUser
);

export default router;
