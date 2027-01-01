import express from "express";
import {
    createAreaAdmin,
    getAreaAdmins,
    updateAreaAdminLocation,
    getAreaAdminApplications,
    getAreaAdminApplicationDetails,
    approveAreaAdminApplication,
    rejectAreaAdminApplication,
    getDriverServiceOverview,
    getBrevoDiagnostics,
    sendBrevoTestEmail,
    getUsersList,
    searchFarmers
} from "../controllers/userManagementController.js";
import { authenticateUser, authorizeRoles } from "../middleware/authMiddleware.js";

const router = express.Router();

// Super Admin: Area Admin management
router.post(
    "/admin/super/area-admins",
    authenticateUser,
    authorizeRoles("SUPER_ADMIN"),
    createAreaAdmin
);

router.get(
    "/admin/super/area-admins",
    authenticateUser,
    authorizeRoles("SUPER_ADMIN"),
    getAreaAdmins
);

router.patch(
    "/admin/super/area-admins/:areaAdminId/location",
    authenticateUser,
    authorizeRoles("SUPER_ADMIN"),
    updateAreaAdminLocation
);

// Super Admin: Area Admin self-registration applications management
router.get(
    "/admin/super/area-admin-applications",
    authenticateUser,
    authorizeRoles("SUPER_ADMIN"),
    getAreaAdminApplications
);

router.get(
    "/admin/super/area-admin-applications/:applicationId",
    authenticateUser,
    authorizeRoles("SUPER_ADMIN"),
    getAreaAdminApplicationDetails
);

router.post(
    "/admin/super/area-admin-applications/:applicationId/approve",
    authenticateUser,
    authorizeRoles("SUPER_ADMIN"),
    approveAreaAdminApplication
);

router.post(
    "/admin/super/area-admin-applications/:applicationId/reject",
    authenticateUser,
    authorizeRoles("SUPER_ADMIN"),
    rejectAreaAdminApplication
);

router.get(
    "/admin/super/driver-overview",
    authenticateUser,
    authorizeRoles("SUPER_ADMIN"),
    getDriverServiceOverview
);

router.get(
    "/admin/super/brevo-diagnostics",
    authenticateUser,
    authorizeRoles("SUPER_ADMIN"),
    getBrevoDiagnostics
);

router.post(
    "/admin/super/brevo-test-email",
    authenticateUser,
    authorizeRoles("SUPER_ADMIN"),
    sendBrevoTestEmail
);

// Super Admin: Platform user monitoring
router.get(
    "/admin/super/users",
    authenticateUser,
    authorizeRoles("SUPER_ADMIN"),
    getUsersList
);

// Area Admin & Super Admin: Farmer lookup for assisted booking
router.get(
    "/admin/farmers/search",
    authenticateUser,
    authorizeRoles("AREA_ADMIN", "SUPER_ADMIN"),
    searchFarmers
);

export default router;

