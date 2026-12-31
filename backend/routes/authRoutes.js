import express from "express";
import {
    register,
    applyAreaAdmin,
    getMyAreaAdminApplicationStatus,
    sendOTP,
    verifyOTP,
    login,
    logout,
    getCurrentUser,
    updateProfile,
    uploadAdminProfilePicture,
    removeAdminProfilePicture,
    changePassword,
    requestPasswordResetOTP,
    verifyPasswordResetOTP,
    resetPassword
} from "../controllers/authController.js";
import {
    authenticateUser,
    authenticateApplicantStatus,
    authorizeRoles
} from "../middleware/authMiddleware.js";
import { uploadProfileImage } from "../middleware/uploadMiddleware.js";

const router = express.Router();

// 1. User Registration & Area Admin Self-Registration Application
router.post("/auth/register", register);
router.post("/auth/area-admin/apply", uploadProfileImage.single("profile_image"), applyAreaAdmin);
router.get("/auth/area-admin/application-status", authenticateApplicantStatus, getMyAreaAdminApplicationStatus);
router.post("/auth/area-admin/logout", authenticateApplicantStatus, logout);

// 2. Email OTP Dispatch
router.post("/auth/otp/send", sendOTP);

// 3. Email OTP Verification & Account Activation
router.post("/auth/otp/verify", verifyOTP);

// 4. User Login & Logout
router.post("/auth/login", login);
router.post("/auth/logout", authenticateUser, logout);

// 5. Authenticated User Profile, Optional Admin Avatar & Password Change
router.get("/auth/me", authenticateUser, getCurrentUser);
router.put("/auth/profile", authenticateUser, updateProfile);
router.post(
    "/auth/profile/avatar",
    authenticateUser,
    authorizeRoles("SUPER_ADMIN", "AREA_ADMIN"),
    uploadProfileImage.single("avatar"),
    uploadAdminProfilePicture
);
router.delete(
    "/auth/profile/avatar",
    authenticateUser,
    authorizeRoles("SUPER_ADMIN", "AREA_ADMIN"),
    removeAdminProfilePicture
);
router.post("/auth/change-password", authenticateUser, changePassword);

// 6. Password Reset Flow
router.post("/auth/password-reset/request", requestPasswordResetOTP);
router.post("/auth/password-reset/verify", verifyPasswordResetOTP);
router.post("/auth/password-reset/reset", resetPassword);

export default router;

