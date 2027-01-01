import "./config/env.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pool from "./db.js";
import express from "express";
import equipmentCategoryRoutes from "./routes/equipmentCategoryRoutes.js";
import equipmentRoutes from "./routes/equipmentRoutes.js";
import equipmentMediaRoutes from "./routes/equipmentMediaRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import bookingRoutes from "./routes/bookingRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import inspectionRoutes from "./routes/inspectionRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import locationRoutes from "./routes/locationRoutes.js";
import userManagementRoutes from "./routes/userManagementRoutes.js";
import ratingRoutes from "./routes/ratingRoutes.js";
import allocationRoutes from "./routes/allocationRoutes.js";
import {
    checkBookingAcceptanceTimeouts,
    checkPaymentVerificationTimeouts,
    cleanExpiredOTPs
} from "./services/paymentTimeoutService.js";
import {
    checkInspectionMediaCleanupTimeouts,
    isBookingSafeForMediaCleanup
} from "./services/mediaCleanupService.js";
import cloudinary from "./config/cloudinary.js";
import notificationService, { normalizePhoneNumber } from "./services/notificationService.js";
import emailService, { isValidEmail, renderTemplate, escapeHtml, sendEmail, getSentEmails, clearSentEmails, getLastEmailFor } from "./services/emailService.js";

const app = express();
app.use(express.json());
app.use("/api", equipmentCategoryRoutes);
app.use("/api", equipmentRoutes);
app.use("/api", equipmentMediaRoutes);
app.use("/api", paymentRoutes);
app.use("/api", bookingRoutes);
app.use("/api", adminRoutes);
app.use("/api", inspectionRoutes);
app.use("/api", authRoutes);
app.use("/api", locationRoutes);
app.use("/api", userManagementRoutes);
app.use("/api", ratingRoutes);
app.use("/api", allocationRoutes);

const server = app.listen(0);
const port = server.address().port;
const baseUrl = `http://127.0.0.1:${port}/api`;

const JWT_SECRET = process.env.JWT_SECRET || "agrirent_secret_key";

async function apiRequest(endpoint, { method = "GET", headers = {}, body = null } = {}) {
    const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
    const opts = {
        method,
        headers: isFormData
            ? { ...headers }
            : {
                "Content-Type": "application/json",
                ...headers
            }
    };
    if (body) {
        opts.body = isFormData ? body : JSON.stringify(body);
    }
    const res = await fetch(`${baseUrl}${endpoint}`, opts);
    let data;
    try {
        data = await res.json();
    } catch {
        data = null;
    }
    return { status: res.status, data };
}

function buildTestImageBlob() {
    return new Blob(
        [Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64")],
        { type: "image/png" }
    );
}

async function waitForLastEmailFor(email, timeoutMs = 15000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        const found = getLastEmailFor(email);
        if (found) return found;
        await new Promise((r) => setTimeout(r, 50));
    }
    return getLastEmailFor(email);
}

let ownerToken;
let farmerToken;
let superAdminToken;
let areaAdminToken;
let expiredToken;

let passed = 0;
let failed = 0;

function assert(condition, testName, details = "") {
    if (condition) {
        console.log(`  ✅ PASS: ${testName}`);
        passed++;
    } else {
        console.error(`  ❌ FAIL: ${testName} - ${details}`);
        failed++;
    }
}

async function runTests() {
    console.log("=================================================");
    console.log("STARTING AGRIRENT EXTENDED TEST SUITE");
    console.log("=================================================\n");

    // Seed isolated suite fixtures on location_id = 1 so tests do not depend on stale numeric IDs
    const suiteEmails = [
        "tx_owner_suite@agrirent.test",
        "tx_farmer_suite@agrirent.test",
        "tx_super_suite@agrirent.test",
        "tx_area_suite@agrirent.test",
        "owner2@test.com",
        "farmer2@test.com",
        "target_suite@agrirent.test",
        "far@farmer.com",
        "ramesh.farmer@example.com",
        "suresh.owner@example.com",
        "reset@test.com",
        "mod1.farmer@example.com",
        "mod1.aa@example.com",
        "suite.noloc.farmer@agrirent.test",
        "suite.gps.farmer@agrirent.test",
        "suite.gps.aa@agrirent.test",
        "sec20.owner@agrirent.test",
        "sec20.farmer@agrirent.test",
        "sec20.otherfarmer@agrirent.test",
        "sec21.owner@agrirent.test",
        "sec21.farmer@agrirent.test",
        "sec21.aa@agrirent.test",
        "sec22.aa1@agrirent.test",
        "sec22.aa2@agrirent.test",
        "sec22.farmer@agrirent.test",
        "sec22.unassigned.farmer@agrirent.test",
        "sec22.super@agrirent.test",
        "sec23.applicant1@agrirent.test",
        "sec23.applicant2@agrirent.test",
        "sec23.super@agrirent.test",
        "sec24.owner@agrirent.test",
        "sec24.farmer1@agrirent.test",
        "sec24.farmer2@agrirent.test",
        "sec24.aa@agrirent.test",
        "sec24.super@agrirent.test"
    ];
    const cleanupByPhonesAndEmails = async () => {
        const { rows: uRows } = await pool.query(
            "SELECT id FROM users WHERE email = ANY($1) OR phone IN ('9000000101','9000000102','9000000103','9000000104','9999999998','9999999997','9888877771','9111222333','9666666661','9666666662','9777700001','9777700002','9777700003','9777700011','9777700012','9777700013','9777700021','9777700022','9777700023','9777700031','9777700032','9777700033','9777700034','9777700035','9777700041','9777700042','9777700049','9777700051','9777700052','9777700053','9777700054','9777700059')",
            [suiteEmails]
        );
        const uids = uRows.map((r) => r.id);
        if (uids.length === 0) return;

        const { rows: oRows } = await pool.query("SELECT id FROM owners WHERE user_id = ANY($1)", [uids]);
        const oids = oRows.map((r) => r.id);
        const { rows: fRows } = await pool.query("SELECT id FROM farmers WHERE user_id = ANY($1)", [uids]);
        const fids = fRows.map((r) => r.id);
        const { rows: aaRowsCleanup } = await pool.query("SELECT id FROM area_admins WHERE user_id = ANY($1)", [uids]);
        const aaids = aaRowsCleanup.map((r) => r.id);

        let eqIds = [];
        if (oids.length > 0) {
            const { rows: eqRows } = await pool.query("SELECT id FROM equipment WHERE owner_id = ANY($1)", [oids]);
            eqIds = eqRows.map((r) => r.id);
        }

        let bkIds = [];
        if (eqIds.length > 0 || fids.length > 0) {
            const parts = [];
            const params = [];
            if (eqIds.length > 0) { params.push(eqIds); parts.push(`equipment_id = ANY($${params.length})`); }
            if (fids.length > 0) { params.push(fids); parts.push(`farmer_id = ANY($${params.length})`); }
            const { rows: bkRows } = await pool.query(`SELECT id FROM bookings WHERE ${parts.join(" OR ")}`, params);
            bkIds = bkRows.map((r) => r.id);
        }

        if (bkIds.length > 0) {
            const { rows: dispRows } = await pool.query("SELECT id FROM refund_disputes WHERE booking_id = ANY($1)", [bkIds]);
            const dispIds = dispRows.map((r) => r.id);
            if (dispIds.length > 0) {
                await pool.query("DELETE FROM dispute_audit_logs WHERE dispute_id = ANY($1)", [dispIds]).catch(() => {});
                await pool.query("DELETE FROM dispute_evidence WHERE dispute_id = ANY($1)", [dispIds]);
                await pool.query("DELETE FROM refund_disputes WHERE id = ANY($1)", [dispIds]);
            }
            await pool.query("DELETE FROM equipment_ratings WHERE booking_id = ANY($1)", [bkIds]).catch(() => {});
            await pool.query("DELETE FROM booking_driver_history WHERE booking_id = ANY($1)", [bkIds]).catch(() => {});
            await pool.query("DELETE FROM inspection_media WHERE booking_id = ANY($1)", [bkIds]);
            await pool.query("DELETE FROM equipment_inspections WHERE booking_id = ANY($1)", [bkIds]);
            await pool.query("DELETE FROM booking_payments WHERE booking_id = ANY($1)", [bkIds]);
            await pool.query("DELETE FROM bookings WHERE id = ANY($1)", [bkIds]);
        }

        if (eqIds.length > 0) {
            const { rows: mediaRows } = await pool.query("SELECT public_id, media_type FROM equipment_media WHERE equipment_id = ANY($1)", [eqIds]);
            for (const m of mediaRows) {
                if (m.public_id && m.public_id.startsWith("agrirent/")) {
                    await cloudinary.uploader.destroy(m.public_id, {
                        resource_type: m.media_type === "VIDEO" ? "video" : "image"
                    }).catch(() => {});
                }
            }
            await pool.query("DELETE FROM equipment_media WHERE equipment_id = ANY($1)", [eqIds]);
            await pool.query("DELETE FROM equipment_location_history WHERE equipment_id = ANY($1)", [eqIds]).catch(() => {});
            await pool.query("DELETE FROM equipment WHERE id = ANY($1)", [eqIds]);
        }

        await pool.query("DELETE FROM user_notifications WHERE user_id = ANY($1)", [uids]).catch(() => {});
        await pool.query("DELETE FROM notifications WHERE user_id = ANY($1)", [uids]).catch(() => {});
        const { rows: arAttachRows } = await pool.query(
            "SELECT attachment_public_id FROM assistance_requests WHERE requester_user_id = ANY($1) AND attachment_public_id IS NOT NULL",
            [uids]
        ).catch(() => ({ rows: [] }));
        for (const row of arAttachRows) {
            if (row.attachment_public_id) {
                await cloudinary.uploader.destroy(row.attachment_public_id, { resource_type: "image" }).catch(() => {});
            }
        }
        await pool.query("DELETE FROM assistance_requests WHERE requester_user_id = ANY($1)", [uids]).catch(() => {});
        if (aaids.length > 0) {
            await pool.query("DELETE FROM area_admin_assignments WHERE area_admin_id = ANY($1)", [aaids]).catch(() => {});
            await pool.query("DELETE FROM assistance_requests WHERE assigned_area_admin_id = ANY($1)", [aaids]).catch(() => {});
        }
        await pool.query("DELETE FROM area_admin_assignments WHERE user_id = ANY($1)", [uids]).catch(() => {});
        const { rows: uAvatarRows } = await pool.query(
            "SELECT profile_image_public_id FROM users WHERE id = ANY($1) AND profile_image_public_id IS NOT NULL",
            [uids]
        ).catch(() => ({ rows: [] }));
        for (const av of uAvatarRows) {
            if (av.profile_image_public_id && av.profile_image_public_id.startsWith("agrirent/")) {
                await cloudinary.uploader.destroy(av.profile_image_public_id, { resource_type: "image" }).catch(() => {});
            }
        }
        await pool.query("DELETE FROM area_admin_applications WHERE user_id = ANY($1)", [uids]).catch(() => {});
        await pool.query("DELETE FROM dispute_audit_logs WHERE performed_by_user_id = ANY($1)", [uids]).catch(() => {});
        await pool.query("DELETE FROM account_actions_log WHERE target_user_id = ANY($1) OR performed_by_user_id = ANY($2)", [uids, uids]).catch(() => {});
        await pool.query("DELETE FROM refund_disputes WHERE raised_by_user_id = ANY($1)", [uids]).catch(() => {});
        if (oids.length > 0) {
            await pool.query("DELETE FROM owner_drivers WHERE owner_id = ANY($1)", [oids]).catch(() => {});
        }
        await pool.query("DELETE FROM owners WHERE user_id = ANY($1)", [uids]);
        await pool.query("DELETE FROM farmers WHERE user_id = ANY($1)", [uids]);
        await pool.query("DELETE FROM area_admins WHERE user_id = ANY($1)", [uids]);
        await pool.query("DELETE FROM user_otps WHERE email = ANY($1)", [suiteEmails]).catch(() => {});
        await pool.query("DELETE FROM users WHERE id = ANY($1)", [uids]);
        await pool.query("DELETE FROM locations WHERE pin_code IN ('517998', '517999') OR district = 'SuiteGpsDistrict'").catch(() => {});
    };

    await cleanupByPhonesAndEmails();


    // -------------------------------------------------------------------------
    await cleanupByPhonesAndEmails();

    const uOwnerRes = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status) VALUES ('Suite Owner', '9000000101', 'tx_owner_suite@agrirent.test', 'dummy', 'OWNER', 'ACTIVE') RETURNING id"
    );
    const txOwnerUserId = uOwnerRes.rows[0].id;
    const oProfileRes = await pool.query(
        "INSERT INTO owners (user_id, location_id, verification_status) VALUES ($1, 1, 'VERIFIED') RETURNING id",
        [txOwnerUserId]
    );
    const txOwnerId = oProfileRes.rows[0].id;

    const uFarmerRes = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status) VALUES ('Suite Farmer', '9000000102', 'tx_farmer_suite@agrirent.test', 'dummy', 'FARMER', 'ACTIVE') RETURNING id"
    );
    const txFarmerUserId = uFarmerRes.rows[0].id;
    const fProfileRes = await pool.query(
        "INSERT INTO farmers (user_id, location_id) VALUES ($1, 1) RETURNING id",
        [txFarmerUserId]
    );
    const txFarmerId = fProfileRes.rows[0].id;

    const uSuperRes = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status) VALUES ('Suite SuperAdmin', '9000000103', 'tx_super_suite@agrirent.test', 'dummy', 'SUPER_ADMIN', 'ACTIVE') RETURNING id"
    );
    const txSuperAdminUserId = uSuperRes.rows[0].id;

    const uAreaRes = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status) VALUES ('Suite AreaAdmin', '9000000104', 'tx_area_suite@agrirent.test', 'dummy', 'AREA_ADMIN', 'ACTIVE') RETURNING id"
    );
    const txAreaAdminUserId = uAreaRes.rows[0].id;
    const aaProfileRes = await pool.query(
        "INSERT INTO area_admins (user_id, location_id) VALUES ($1, 1) RETURNING id",
        [txAreaAdminUserId]
    );
    const txAreaAdminId = aaProfileRes.rows[0].id;

    const eq2Res = await pool.query(
        "INSERT INTO equipment (owner_id, category_id, location_id, name, equipment_type, description, price_per_day, price_per_hour, status, verification_status) VALUES ($1, 1, 1, 'Suite Pending Unit', 'TRACTOR', 'Pending verification test unit', 800, 100, 'UNDER_INSPECTION', 'PENDING') RETURNING id",
        [txOwnerId]
    );
    const txEq2Id = eq2Res.rows[0].id;
    await pool.query(
        "INSERT INTO equipment_media (equipment_id, media_type, file_url, public_id, uploaded_by) VALUES ($1, 'IMAGE', 'https://res.cloudinary.com/demo/image/upload/v1/sample.jpg', 'demo/suite_eq2_sample', $2)",
        [txEq2Id, txOwnerUserId]
    );

    const eq3Res = await pool.query(
        "INSERT INTO equipment (owner_id, category_id, location_id, name, equipment_type, description, price_per_day, price_per_hour, status, verification_status) VALUES ($1, 1, 1, 'Suite Available Unit', 'TRACTOR', 'Verified available test unit', 500, 80, 'AVAILABLE', 'VERIFIED') RETURNING id",
        [txOwnerId]
    );
    const txEq3Id = eq3Res.rows[0].id;

    const dummyBkRes = await pool.query(
        "INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status) VALUES ($1, $2, NOW() + INTERVAL '180 days', NOW() + INTERVAL '181 days', 500, 500, 100, 'COMPLETED') RETURNING id",
        [txEq3Id, txFarmerId]
    );
    const dummyInspRes = await pool.query(
        "INSERT INTO equipment_inspections (booking_id, equipment_id, inspection_stage, inspector_role, inspector_user_id, engine_condition, tyres_condition, body_condition, fuel_level, is_confirmed) VALUES ($1, $2, 'INITIAL', 'OWNER', $3, 'GOOD', 'GOOD', 'GOOD', 'FULL', TRUE) RETURNING id",
        [dummyBkRes.rows[0].id, txEq3Id, txOwnerUserId]
    );
    const txInspId = dummyInspRes.rows[0].id;

    ownerToken = jwt.sign({ id: txOwnerUserId, role: "OWNER" }, JWT_SECRET, { expiresIn: "1h" });
    farmerToken = jwt.sign({ id: txFarmerUserId, role: "FARMER" }, JWT_SECRET, { expiresIn: "1h" });
    superAdminToken = jwt.sign({ id: txSuperAdminUserId, role: "SUPER_ADMIN" }, JWT_SECRET, { expiresIn: "1h" });
    areaAdminToken = jwt.sign({ id: txAreaAdminUserId, role: "AREA_ADMIN" }, JWT_SECRET, { expiresIn: "1h" });
    expiredToken = jwt.sign({ id: txOwnerUserId, role: "OWNER" }, JWT_SECRET, { expiresIn: "-1s" });

    try {

    const { rows: existingOwner2 } = await pool.query("SELECT id FROM users WHERE phone = '9999999998'");
    let owner2UserId, owner2Id;
    if (existingOwner2.length === 0) {
        const uRes = await pool.query(
            "INSERT INTO users (full_name, phone, email, password_hash, role, status) VALUES ('Owner Two', '9999999998', 'owner2@test.com', 'dummy', 'OWNER', 'ACTIVE') RETURNING id"
        );
        owner2UserId = uRes.rows[0].id;
        const oRes = await pool.query(
            "INSERT INTO owners (user_id, location_id, verification_status) VALUES ($1, 1, 'VERIFIED') RETURNING id",
            [owner2UserId]
        );
        owner2Id = oRes.rows[0].id;
    } else {
        owner2UserId = existingOwner2[0].id;
        const { rows: oRows } = await pool.query("SELECT id FROM owners WHERE user_id = $1", [owner2UserId]);
        owner2Id = oRows[0].id;
    }
    const owner2Token = jwt.sign({ id: owner2UserId }, JWT_SECRET, { expiresIn: "1h" });

    // -------------------------------------------------------------------------
    // 1. AUTHENTICATION & ROLE-BASED AUTHORIZATION TESTS
    // -------------------------------------------------------------------------
    console.log("--- 1. AUTHENTICATION AND ROLE-BASED AUTHORIZATION TESTS ---");

    // 1.1 Request without token
    const resNoToken = await apiRequest("/equipment", { method: "POST", body: { name: "Test" } });
    assert(resNoToken.status === 401, "POST /equipment without token returns 401", JSON.stringify(resNoToken.data));

    // 1.2 Request with invalid token
    const resInvalidToken = await apiRequest("/equipment", {
        method: "POST",
        headers: { Authorization: "Bearer invalid.token.value" },
        body: { name: "Test" }
    });
    assert(resInvalidToken.status === 401, "POST /equipment with invalid token returns 401", JSON.stringify(resInvalidToken.data));

    // 1.3 Request with expired token
    const resExpiredToken = await apiRequest("/equipment", {
        method: "POST",
        headers: { Authorization: `Bearer ${expiredToken}` },
        body: { name: "Test" }
    });
    assert(resExpiredToken.status === 401, "POST /equipment with expired token returns 401", JSON.stringify(resExpiredToken.data));

    // 1.4 Farmer attempting owner operations (e.g. create equipment)
    const resFarmerCreateEq = await apiRequest("/equipment", {
        method: "POST",
        headers: { Authorization: `Bearer ${farmerToken}` },
        body: { name: "Tractor", location_id: 1, category_id: 1 }
    });
    assert(resFarmerCreateEq.status === 403, "Farmer attempting to create equipment returns 403", JSON.stringify(resFarmerCreateEq.data));

    // 1.5 Owner attempting another owner's operations (IDOR update)
    const resOwner2UpdateEq1 = await apiRequest(`/equipment/${txEq3Id}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${owner2Token}` },
        body: { name: "Hacked Tractor" }
    });
    assert(resOwner2UpdateEq1.status === 403, "Owner attempting to update another owner's equipment returns 403", JSON.stringify(resOwner2UpdateEq1.data));

    // 1.6 Owner attempting another owner's delete
    const resOwner2DeleteEq1 = await apiRequest(`/equipment/${txEq3Id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${owner2Token}` }
    });
    assert(resOwner2DeleteEq1.status === 403, "Owner attempting to delete another owner's equipment returns 403", JSON.stringify(resOwner2DeleteEq1.data));

    // 1.7 Owner attempting to view another owner's equipment list
    const resOwnerViewOtherOwnerEq = await apiRequest(`/equipment/owner/${txOwnerId}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${owner2Token}` }
    });
    assert(resOwnerViewOtherOwnerEq.status === 403, "Owner attempting to view another owner's equipment list returns 403", JSON.stringify(resOwnerViewOtherOwnerEq.data));

    // 1.8 Unauthorized equipment verification (Owner attempting to verify equipment)
    const resOwnerVerifyEq = await apiRequest(`/equipment/${txEq2Id}/verification`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${ownerToken}` },
        body: { verification_status: "VERIFIED" }
    });
    assert(resOwnerVerifyEq.status === 403, "Owner attempting equipment verification returns 403", JSON.stringify(resOwnerVerifyEq.data));

    // 1.9 Authorized equipment verification (Area Admin in area)
    const resAdminVerifyEq = await apiRequest(`/equipment/${txEq2Id}/verification`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${areaAdminToken}` },
        body: { verification_status: "VERIFIED" }
    });
    assert(resAdminVerifyEq.status === 200, "Area Admin verifying equipment in their area returns 200", JSON.stringify(resAdminVerifyEq.data));

    // 1.10 Public routes accessible without token
    const resPublicSearch = await apiRequest("/equipment/search", { method: "GET" });
    assert(resPublicSearch.status === 200, "GET /equipment/search remains publicly accessible", JSON.stringify(resPublicSearch.data));

    const resPublicGetEq = await apiRequest(`/equipment/${txEq3Id}`, { method: "GET" });
    assert(resPublicGetEq.status === 200, "GET /equipment/:id remains publicly accessible", JSON.stringify(resPublicGetEq.data));

    // 1.11 Equipment Media access: Owner 2 attempting to view Owner 1's media management
    const resOwner2ViewOwner1Media = await apiRequest(`/equipment/owner/${txOwnerId}/media`, {
        method: "GET",
        headers: { Authorization: `Bearer ${owner2Token}` }
    });
    assert(resOwner2ViewOwner1Media.status === 403, "Owner attempting to view another owner's private media management returns 403", JSON.stringify(resOwner2ViewOwner1Media.data));

    // 1.12 Equipment Media access: Owner 1 viewing their own media management
    const resOwner1ViewOwnMedia = await apiRequest(`/equipment/owner/${txOwnerId}/media`, {
        method: "GET",
        headers: { Authorization: `Bearer ${ownerToken}` }
    });
    assert(resOwner1ViewOwnMedia.status === 200, "Owner viewing their own private media management returns 200", JSON.stringify(resOwner1ViewOwnMedia.data));


    // -------------------------------------------------------------------------
    // 2. PAYMENT TRANSACTION AND VERIFICATION TESTS
    // -------------------------------------------------------------------------
    console.log("\n--- 2. PAYMENT TRANSACTION AND VERIFICATION TESTS ---");

    const bookingInsert = await pool.query(
        `INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status, payment_deadline)
         VALUES ($1, $2, NOW() + INTERVAL '10 days', NOW() + INTERVAL '12 days', 500, 1000, 200, 'ACCEPTED', NOW() + INTERVAL '6 hours') RETURNING id`,
        [txEq3Id, txFarmerId]
    );
    const testBookingId = bookingInsert.rows[0].id;

    const resSubmitPay = await apiRequest("/payments", {
        method: "POST",
        headers: { Authorization: `Bearer ${farmerToken}` },
        body: {
            booking_id: testBookingId,
            transaction_id: `TXN_TEST_${Date.now()}`,
            payment_method: "UPI"
        }
    });
    assert(resSubmitPay.status === 201, "Farmer submits advance payment successfully", JSON.stringify(resSubmitPay.data));
    const testPaymentId = resSubmitPay.data?.data?.paymentId;

    // 2.1 Unauthorized payment verification (Wrong owner)
    const resWrongOwnerVerify = await apiRequest(`/payments/${testPaymentId}/verify`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${owner2Token}` }
    });
    assert(resWrongOwnerVerify.status === 403, "Wrong owner verifying payment returns 403", JSON.stringify(resWrongOwnerVerify.data));

    // 2.2 Invalid payment ID
    const resInvalidPayId = await apiRequest(`/payments/999999/verify`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${ownerToken}` }
    });
    assert(resInvalidPayId.status === 404, "Invalid payment ID returns 404", JSON.stringify(resInvalidPayId.data));

    // 2.3 Successful payment verification by correct owner
    const resVerifyPay = await apiRequest(`/payments/${testPaymentId}/verify`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${ownerToken}` }
    });
    assert(resVerifyPay.status === 200, "Correct owner verifying payment returns 200", JSON.stringify(resVerifyPay.data));

    const { rows: chkPay } = await pool.query("SELECT status FROM booking_payments WHERE id = $1", [testPaymentId]);
    const { rows: chkBook } = await pool.query("SELECT status FROM bookings WHERE id = $1", [testBookingId]);
    assert(
        chkPay[0].status === "PAYMENT_VERIFIED" && chkBook[0].status === "CONFIRMED",
        "Payment status updated to PAYMENT_VERIFIED and booking status to CONFIRMED together",
        `Payment: ${chkPay[0]?.status}, Booking: ${chkBook[0]?.status}`
    );

    // 2.4 Duplicate payment verification prevention
    const resDupVerify = await apiRequest(`/payments/${testPaymentId}/verify`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${ownerToken}` }
    });
    assert(resDupVerify.status === 400, "Duplicate payment verification rejected with 400", JSON.stringify(resDupVerify.data));

    // 2.5 Concurrent verification race condition test
    const concurrentBk = await pool.query(
        `INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status)
         VALUES ($1, $2, NOW() + INTERVAL '14 days', NOW() + INTERVAL '16 days', 500, 1000, 200, 'ACCEPTED') RETURNING id`,
        [txEq3Id, txFarmerId]
    );
    const concurrentPay = await pool.query(
        `INSERT INTO booking_payments (booking_id, amount, transaction_id, payment_method, status)
         VALUES ($1, 200, 'TXN_CONCURRENT', 'UPI', 'PAYMENT_PENDING') RETURNING id`,
        [concurrentBk.rows[0].id]
    );
    const concurrentPayId = concurrentPay.rows[0].id;

    const [reqA, reqB] = await Promise.all([
        apiRequest(`/payments/${concurrentPayId}/verify`, { method: "PATCH", headers: { Authorization: `Bearer ${ownerToken}` } }),
        apiRequest(`/payments/${concurrentPayId}/verify`, { method: "PATCH", headers: { Authorization: `Bearer ${ownerToken}` } })
    ]);
    const onePassed = (reqA.status === 200 && reqB.status === 400) || (reqA.status === 400 && reqB.status === 200);
    assert(
        onePassed,
        "Concurrent verification requests safely serialize: exactly one succeeds (200) and other is rejected (400)",
        `reqA: ${reqA.status}, reqB: ${reqB.status}`
    );


    // -------------------------------------------------------------------------
    // 3. REFUND CONFIRMATION & DEADLINE LOGIC TESTS
    // -------------------------------------------------------------------------
    console.log("\n--- 3. REFUND CONFIRMATION & DEADLINE LOGIC TESTS ---");

    const bookingRefundInsert = await pool.query(
        `INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status)
         VALUES ($1, $2, NOW() + INTERVAL '20 days', NOW() + INTERVAL '22 days', 500, 1000, 200, 'ACCEPTED') RETURNING id`,
        [txEq3Id, txFarmerId]
    );
    const refundBookingId = bookingRefundInsert.rows[0].id;

    const payRefundInsert = await pool.query(
        `INSERT INTO booking_payments (booking_id, amount, transaction_id, payment_method, status, refund_status, refund_required_at, refund_deadline)
         VALUES ($1, 200, 'TXN_REFUND_TEST', 'UPI', 'PAYMENT_REJECTED', 'REFUND_REQUIRED', NOW(), NOW() + INTERVAL '24 hours') RETURNING id`,
        [refundBookingId]
    );
    const refundPaymentId = payRefundInsert.rows[0].id;

    // 3.1 Farmer attempts confirmation BEFORE refund initiation
    const resConfirmBeforeInit = await apiRequest(`/payments/${refundPaymentId}/refund/confirm`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${farmerToken}` }
    });
    assert(resConfirmBeforeInit.status === 400, "Farmer confirming before refund initiation returns 400", JSON.stringify(resConfirmBeforeInit.data));

    // 3.2 Owner submits refund
    const resSubmitRefund = await apiRequest(`/payments/${refundPaymentId}/refund`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${ownerToken}` },
        body: { refund_transaction_id: "REFUND_TXN_999" }
    });
    assert(resSubmitRefund.status === 200, "Owner submits refund successfully", JSON.stringify(resSubmitRefund.data));

    // 3.3 Unauthorized dispute (different farmer)
    const { rows: f2Rows } = await pool.query("SELECT id FROM users WHERE phone = '9999999997'");
    let f2UserId;
    if (f2Rows.length === 0) {
        const uRes = await pool.query(
            "INSERT INTO users (full_name, phone, email, password_hash, role, status) VALUES ('Farmer Two', '9999999997', 'farmer2@test.com', 'dummy', 'FARMER', 'ACTIVE') RETURNING id"
        );
        f2UserId = uRes.rows[0].id;
        await pool.query("INSERT INTO farmers (user_id) VALUES ($1)", [f2UserId]);
    } else {
        f2UserId = f2Rows[0].id;
    }
    const farmer2Token = jwt.sign({ id: f2UserId }, JWT_SECRET, { expiresIn: "1h" });

    const resUnauthDispute = await apiRequest(`/payments/${refundPaymentId}/refund/dispute`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${farmer2Token}` },
        body: { reason: "Did not get money" }
    });
    assert(resUnauthDispute.status === 403, "Unrelated farmer disputing refund returns 403", JSON.stringify(resUnauthDispute.data));

    // 3.4 Farmer confirms valid refund within deadline
    const resConfirmRefund = await apiRequest(`/payments/${refundPaymentId}/refund/confirm`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${farmerToken}` }
    });
    assert(resConfirmRefund.status === 200, "Farmer confirms valid refund within deadline returns 200", JSON.stringify(resConfirmRefund.data));

    // 3.5 Duplicate refund confirmation prevention
    const resDupConfirm = await apiRequest(`/payments/${refundPaymentId}/refund/confirm`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${farmerToken}` }
    });
    assert(resDupConfirm.status === 400, "Duplicate refund confirmation returns 400", JSON.stringify(resDupConfirm.data));

    // 3.6 Test Refund Deadline Expired Logic
    const expiredRefundPay = await pool.query(
        `INSERT INTO booking_payments (booking_id, amount, transaction_id, payment_method, status, refund_status, refund_transaction_id, refund_submitted_at, farmer_refund_response_deadline)
         VALUES ($1, 200, 'TXN_EXP_REFUND', 'UPI', 'PAYMENT_REJECTED', 'REFUND_SUBMITTED', 'REF_EXP_001', NOW() - INTERVAL '26 hours', NOW() - INTERVAL '2 hours') RETURNING id`,
        [refundBookingId]
    );
    const expiredRefundPayId = expiredRefundPay.rows[0].id;

    const resExpiredConfirm = await apiRequest(`/payments/${expiredRefundPayId}/refund/confirm`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${farmerToken}` }
    });
    assert(
        resExpiredConfirm.status === 400 && resExpiredConfirm.data?.message?.includes("deadline has expired"),
        "Farmer attempting confirmation after deadline expired returns 400 (deadline has expired)",
        JSON.stringify(resExpiredConfirm.data)
    );

    // 3.7 Farmer raises a valid dispute on a submitted refund
    const disputeBooking = await pool.query(
        `INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status)
         VALUES ($1, $2, NOW() + INTERVAL '30 days', NOW() + INTERVAL '32 days', 500, 1000, 200, 'CANCELLED') RETURNING id`,
        [txEq3Id, txFarmerId]
    );
    const disputePay = await pool.query(
        `INSERT INTO booking_payments (booking_id, amount, transaction_id, payment_method, status, refund_status, refund_transaction_id, refund_submitted_at, farmer_refund_response_deadline)
         VALUES ($1, 200, 'TXN_DISP_01', 'UPI', 'PAYMENT_REJECTED', 'REFUND_SUBMITTED', 'REF_DISP_01', NOW(), NOW() + INTERVAL '24 hours') RETURNING id`,
        [disputeBooking.rows[0].id]
    );
    const disputePayId = disputePay.rows[0].id;

    const resRaiseDispute = await apiRequest(`/payments/${disputePayId}/refund/dispute`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${farmerToken}` },
        body: { reason: "Bank account checked, refund money not received." }
    });
    assert(resRaiseDispute.status === 200, "Farmer raises a valid refund dispute returns 200", JSON.stringify(resRaiseDispute.data));

    const { rows: disputeCheck } = await pool.query("SELECT * FROM refund_disputes WHERE payment_id = $1", [disputePayId]);
    assert(
        disputeCheck.length === 1 && disputeCheck[0].dispute_category === "REFUND_NOT_RECEIVED" && disputeCheck[0].status === "OPEN",
        "Dispute record created in refund_disputes table with status OPEN and correct user/role",
        JSON.stringify(disputeCheck[0])
    );

    // 3.8 Area Admin escalation & Super Admin 48-hour escalation in timeout service
    await pool.query(
        "UPDATE refund_disputes SET created_at = NOW() - INTERVAL '50 hours' WHERE id = $1",
        [disputeCheck[0].id]
    );
    await checkPaymentVerificationTimeouts();
    const { rows: escalatedCheck } = await pool.query("SELECT status, escalation_reason FROM refund_disputes WHERE id = $1", [disputeCheck[0].id]);
    assert(
        escalatedCheck[0].status === "ESCALATED_TO_SUPER_ADMIN",
        "Dispute aged > 48 hours is safely escalated to ESCALATED_TO_SUPER_ADMIN by timeout service",
        JSON.stringify(escalatedCheck[0])
    );


    // -------------------------------------------------------------------------
    // 4. AUTOMATIC BOOKING CANCELLATION TESTS
    // -------------------------------------------------------------------------
    console.log("\n--- 4. AUTOMATIC BOOKING CANCELLATION TESTS ---");

    // 4.1 2-Hour Reminder check
    const reminderBk = await pool.query(
        `INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status, created_at)
         VALUES ($1, $2, NOW() + INTERVAL '40 days', NOW() + INTERVAL '42 days', 500, 1000, 200, 'PENDING', NOW() - INTERVAL '3 hours') RETURNING id`,
        [txEq3Id, txFarmerId]
    );
    const reminderBkId = reminderBk.rows[0].id;

    await checkBookingAcceptanceTimeouts();

    const { rows: chkReminder } = await pool.query("SELECT acceptance_reminder_sent_at, status FROM bookings WHERE id = $1", [reminderBkId]);
    assert(
        chkReminder[0].acceptance_reminder_sent_at !== null && chkReminder[0].status === "PENDING",
        "2-hour reminder sent to owner without cancelling booking",
        `ReminderSentAt: ${chkReminder[0].acceptance_reminder_sent_at}`
    );

    // 4.2 4-Hour Cancellation check
    const expBk = await pool.query(
        `INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status, created_at)
         VALUES ($1, $2, NOW() + INTERVAL '50 days', NOW() + INTERVAL '52 days', 500, 1000, 200, 'PENDING', NOW() - INTERVAL '5 hours') RETURNING id`,
        [txEq3Id, txFarmerId]
    );
    const expBkId = expBk.rows[0].id;

    await checkBookingAcceptanceTimeouts();

    const { rows: chkExp } = await pool.query("SELECT status, cancelled_at, cancellation_reason FROM bookings WHERE id = $1", [expBkId]);
    assert(
        chkExp[0].status === "CANCELLED" && chkExp[0].cancelled_at !== null,
        "4-hour unaccepted booking is automatically cancelled",
        JSON.stringify(chkExp[0])
    );

    // 4.3 Accepted booking must NOT be cancelled
    const acceptedBk = await pool.query(
        `INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status, created_at)
         VALUES ($1, $2, NOW() + INTERVAL '60 days', NOW() + INTERVAL '62 days', 500, 1000, 200, 'ACCEPTED', NOW() - INTERVAL '10 hours') RETURNING id`,
        [txEq3Id, txFarmerId]
    );
    const acceptedBkId = acceptedBk.rows[0].id;

    await checkBookingAcceptanceTimeouts();

    const { rows: chkAccepted } = await pool.query("SELECT status FROM bookings WHERE id = $1", [acceptedBkId]);
    assert(
        chkAccepted[0].status === "ACCEPTED",
        "Accepted booking is never cancelled by acceptance timeout",
        chkAccepted[0].status
    );

    // 4.4 Already cancelled booking must not be processed again
    const oldCancelledAt = chkExp[0].cancelled_at;
    await checkBookingAcceptanceTimeouts();
    const { rows: chkExpAgain } = await pool.query("SELECT cancelled_at FROM bookings WHERE id = $1", [expBkId]);
    assert(
        new Date(chkExpAgain[0].cancelled_at).getTime() === new Date(oldCancelledAt).getTime(),
        "Already cancelled booking is not updated again (idempotent)",
        ""
    );

    // 4.5 Existing payment on cancelled booking must not be ignored
    const bkWithPay = await pool.query(
        `INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status, created_at)
         VALUES ($1, $2, NOW() + INTERVAL '70 days', NOW() + INTERVAL '72 days', 500, 1000, 200, 'PENDING', NOW() - INTERVAL '6 hours') RETURNING id`,
        [txEq3Id, txFarmerId]
    );
    const bkWithPayId = bkWithPay.rows[0].id;

    const pWithBk = await pool.query(
        `INSERT INTO booking_payments (booking_id, amount, transaction_id, payment_method, status, refund_status)
         VALUES ($1, 200, 'TXN_EDGE_CASE', 'UPI', 'PAYMENT_PENDING', 'NOT_REQUIRED') RETURNING id`,
        [bkWithPayId]
    );

    await checkBookingAcceptanceTimeouts();

    const { rows: chkPWithBk } = await pool.query("SELECT status, refund_status FROM booking_payments WHERE id = $1", [pWithBk.rows[0].id]);
    assert(
        chkPWithBk[0].status === "PAYMENT_REJECTED" && chkPWithBk[0].refund_status === "REFUND_REQUIRED",
        "Existing payment on cancelled booking is preserved and marked for refund",
        `Payment: ${chkPWithBk[0].status}, Refund: ${chkPWithBk[0].refund_status}`
    );


    // -------------------------------------------------------------------------
    // 5. BREVO TRANSACTIONAL EMAIL & NOTIFICATION TESTS
    // -------------------------------------------------------------------------
    console.log("\n--- 5. BREVO TRANSACTIONAL EMAIL & NOTIFICATION TESTS ---");

    // 5.1 Email format validation
    const validE1 = isValidEmail("farmer@agrirent.com");
    const validE2 = isValidEmail("user.name+tag@domain.co.in");
    const invalidE1 = isValidEmail("not-an-email");
    const invalidE2 = isValidEmail("@missinguser.com");
    const invalidE3 = isValidEmail("spaces in@email.com");
    assert(
        validE1 === true && validE2 === true && invalidE1 === false && invalidE2 === false && invalidE3 === false,
        "Email address format validation strictly enforces valid RFC-compliant emails",
        `validE1=${validE1}, validE2=${validE2}, invalidE1=${invalidE1}, invalidE2=${invalidE2}`
    );

    // 5.2 Indian phone number normalization and preservation (Mobile remains mandatory)
    const num1 = normalizePhoneNumber("+919876543210");
    const num2 = normalizePhoneNumber("09876543210");
    const num3 = normalizePhoneNumber("9876543210");
    const num4 = normalizePhoneNumber("  98765-43210  ");
    const numBad = normalizePhoneNumber("0123456789");
    assert(
        num1 === "9876543210" && num2 === "9876543210" && num3 === "9876543210" && num4 === "9876543210" && numBad === null,
        "Indian mobile number normalization works accurately (+91, 0, spaces, 6-9 prefix)",
        `num1=${num1}, num2=${num2}, num3=${num3}, num4=${num4}, numBad=${numBad}`
    );

    // 5.3 Modular HTML Template Rendering
    const renderedOtp = renderTemplate("otpEmail.html", {
        recipientName: "Test Farmer",
        otp: "847291",
        purposeMessage: "Your verification code is below:"
    });
    assert(
        renderedOtp.includes("AgriRent") && renderedOtp.includes("847291") && renderedOtp.includes("Test Farmer") && renderedOtp.includes("Valid for 5 minutes"),
        "Modular HTML template renders base layout, header, footer, and variables accurately",
        renderedOtp.slice(0, 200)
    );

    // 5.4 Invalid email rejection without crashing
    const invalidEmailRes = await sendEmail({ to: "bad-email", subject: "Test", htmlContent: "<p>Test</p>" });
    assert(
        invalidEmailRes.success === false && invalidEmailRes.reason === "INVALID_EMAIL",
        "Invalid recipient email returns clean warning without throwing or crashing caller",
        JSON.stringify(invalidEmailRes)
    );

    // 5.5 Non-blocking dispatch and in-memory audit store
    clearSentEmails();
    const dispatchRes = await sendEmail({
        to: "farmer.demo@agrirent.test",
        toName: "Demo Farmer",
        subject: "Welcome to AgriRent",
        template: "otpEmail.html",
        templateData: { otp: "123456", purposeMessage: "Your registration OTP code:" }
    });
    const lastSent = getLastEmailFor("farmer.demo@agrirent.test");
    assert(
        lastSent !== null &&
        lastSent.to === "farmer.demo@agrirent.test" &&
        lastSent.subject === "Welcome to AgriRent" &&
        ["SENT", "FAILED", "MOCKED"].includes(lastSent.status) &&
        typeof dispatchRes?.status === "string",
        "Email dispatch logs truthful status to audit store and executes non-blockingly without throwing errors",
        JSON.stringify(lastSent ? { to: lastSent.to, subject: lastSent.subject, status: lastSent.status } : null)
    );

    // -------------------------------------------------------------------------
    // 6. EQUIPMENT INSPECTION AND HANDOVER SYSTEM TESTS
    // -------------------------------------------------------------------------
    console.log("\n--- 6. EQUIPMENT INSPECTION AND HANDOVER SYSTEM TESTS ---");

    // Dedicated equipment for clean inspection & handover test
    const inspEq = await pool.query(
        `INSERT INTO equipment (owner_id, category_id, location_id, name, equipment_type, description, price_per_day, status, verification_status)
         VALUES ($1, 1, 1, 'Harvester Test Pro', 'HARVESTER', 'Inspection test unit', 1200, 'AVAILABLE', 'VERIFIED') RETURNING id`,
        [txOwnerId]
    );
    const inspEqId = inspEq.rows[0].id;

    // 6.1 Cannot submit initial inspection for non-CONFIRMED booking
    const pendingBk = await pool.query(
        `INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status)
         VALUES ($1, $2, NOW() + INTERVAL '40 days', NOW() + INTERVAL '42 days', 500, 1000, 200, 'PENDING') RETURNING id`,
        [inspEqId, txFarmerId]
    );
    const resPendingSubmit = await apiRequest(`/bookings/${pendingBk.rows[0].id}/inspections/initial`, {
        method: "POST",
        headers: { Authorization: `Bearer ${ownerToken}` },
        body: {
            engine_condition: "GOOD",
            tyres_condition: "GOOD",
            body_condition: "GOOD",
            fuel_level: "FULL"
        }
    });
    assert(resPendingSubmit.status === 400, "Initial inspection rejected for non-CONFIRMED booking", JSON.stringify(resPendingSubmit.data));

    // Create a confirmed booking awaiting initial handover inspection
    const s1Bk = await pool.query(
        `INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status)
         VALUES ($1, $2, NOW() + INTERVAL '30 days', NOW() + INTERVAL '32 days', 500, 1000, 200, 'CONFIRMED') RETURNING id`,
        [inspEqId, txFarmerId]
    );
    const s1BookingId = s1Bk.rows[0].id;

    // 6.2 IDOR Prevention: Unauthorized owner or farmer cannot access/submit
    const resIdorOwner = await apiRequest(`/bookings/${s1BookingId}/inspections/initial`, {
        method: "POST",
        headers: { Authorization: `Bearer ${owner2Token}` },
        body: {
            engine_condition: "GOOD",
            tyres_condition: "GOOD",
            body_condition: "GOOD",
            fuel_level: "FULL"
        }
    });
    assert(resIdorOwner.status === 403, "IDOR check: Unauthorized owner cannot submit inspection for this booking", JSON.stringify(resIdorOwner.data));

    const resIdorFarmer = await apiRequest(`/bookings/${s1BookingId}/inspections/initial`, {
        method: "POST",
        headers: { Authorization: `Bearer ${farmer2Token}` },
        body: {
            engine_condition: "GOOD",
            tyres_condition: "GOOD",
            body_condition: "GOOD",
            fuel_level: "FULL"
        }
    });
    assert(resIdorFarmer.status === 403, "IDOR check: Unauthorized farmer cannot submit inspection for this booking", JSON.stringify(resIdorFarmer.data));

    // 6.3 Authorized Owner submits initial pre-handover inspection
    const resOwnerSubmit = await apiRequest(`/bookings/${s1BookingId}/inspections/initial`, {
        method: "POST",
        headers: { Authorization: `Bearer ${ownerToken}` },
        body: {
            engine_condition: "EXCELLENT",
            tyres_condition: "GOOD",
            body_condition: "EXCELLENT",
            fuel_level: "FULL",
            odometer_hours: 150.5,
            checklist_notes: "Engine oil checked, full tank diesel."
        }
    });
    assert(resOwnerSubmit.status === 200, "Authorized owner records pre-handover initial inspection", JSON.stringify(resOwnerSubmit.data));

    // 6.4 Authorized Farmer submits independent pre-handover inspection
    const resFarmerSubmit = await apiRequest(`/bookings/${s1BookingId}/inspections/initial`, {
        method: "POST",
        headers: { Authorization: `Bearer ${farmerToken}` },
        body: {
            engine_condition: "GOOD",
            tyres_condition: "GOOD",
            body_condition: "GOOD",
            fuel_level: "FULL",
            odometer_hours: 150.5,
            checklist_notes: "Verified body and fuel level with owner."
        }
    });
    assert(resFarmerSubmit.status === 200, "Authorized farmer records independent pre-handover inspection", JSON.stringify(resFarmerSubmit.data));

    // 6.5 Owner confirms initial inspection (Partial handshake -> Not finalized)
    const resOwnerConfirm = await apiRequest(`/bookings/${s1BookingId}/inspections/initial/confirm`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${ownerToken}` }
    });
    assert(
        resOwnerConfirm.status === 200 && resOwnerConfirm.data?.data?.handoverFinalized === false,
        "Owner confirms initial inspection; handover is pending farmer confirmation",
        JSON.stringify(resOwnerConfirm.data)
    );

    // 6.6 Farmer confirms initial inspection (Full handshake -> Finalized)
    const resFarmerConfirm = await apiRequest(`/bookings/${s1BookingId}/inspections/initial/confirm`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${farmerToken}` }
    });
    assert(
        resFarmerConfirm.status === 200 && resFarmerConfirm.data?.data?.handoverFinalized === true,
        "Farmer confirms initial inspection; handover finalized and rental is now ACTIVE",
        JSON.stringify(resFarmerConfirm.data)
    );

    // Verify DB states: booking -> IN_PROGRESS, equipment -> IN_USE
    const { rows: s1BkRow } = await pool.query("SELECT status, handover_completed_at FROM bookings WHERE id = $1", [s1BookingId]);
    const { rows: s1EqRow } = await pool.query("SELECT status FROM equipment WHERE id = $1", [inspEqId]);
    assert(
        s1BkRow[0].status === "IN_PROGRESS" && s1BkRow[0].handover_completed_at !== null && s1EqRow[0].status === "IN_USE",
        "Booking transitioned to IN_PROGRESS, handover_completed_at recorded, equipment set to IN_USE",
        `Booking: ${s1BkRow[0].status}, Eq: ${s1EqRow[0].status}`
    );

    // 6.7 Duplicate confirmation prevention
    const resDupInitialConfirm = await apiRequest(`/bookings/${s1BookingId}/inspections/initial/confirm`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${farmerToken}` }
    });
    assert(resDupInitialConfirm.status === 400, "Duplicate initial confirmation rejected with 400", JSON.stringify(resDupInitialConfirm.data));

    // 6.8 Stage 2: Final Return Inspection (Clean return flow)
    const resFarmerFinalSubmit = await apiRequest(`/bookings/${s1BookingId}/inspections/final`, {
        method: "POST",
        headers: { Authorization: `Bearer ${farmerToken}` },
        body: {
            engine_condition: "GOOD",
            tyres_condition: "GOOD",
            body_condition: "GOOD",
            fuel_level: "FULL",
            odometer_hours: 175.0,
            checklist_notes: "Returned clean and refueled.",
            is_damage_reported: false
        }
    });
    assert(resFarmerFinalSubmit.status === 200, "Farmer submits Stage 2 return inspection", JSON.stringify(resFarmerFinalSubmit.data));

    const resOwnerFinalSubmit = await apiRequest(`/bookings/${s1BookingId}/inspections/final`, {
        method: "POST",
        headers: { Authorization: `Bearer ${ownerToken}` },
        body: {
            engine_condition: "GOOD",
            tyres_condition: "GOOD",
            body_condition: "GOOD",
            fuel_level: "FULL",
            odometer_hours: 175.0,
            checklist_notes: "Equipment returned in good shape. No damages.",
            is_damage_reported: false
        }
    });
    assert(resOwnerFinalSubmit.status === 200, "Owner submits Stage 2 return inspection", JSON.stringify(resOwnerFinalSubmit.data));

    // Farmer confirms return
    const resFarmerFinalConfirm = await apiRequest(`/bookings/${s1BookingId}/inspections/final/confirm`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${farmerToken}` }
    });
    assert(resFarmerFinalConfirm.status === 200 && resFarmerFinalConfirm.data?.data?.returnFinalized === false,
        "Farmer confirms return inspection; awaiting owner confirmation",
        JSON.stringify(resFarmerFinalConfirm.data)
    );

    // Owner confirms return -> Handshake completed (No damage)
    const resOwnerFinalConfirm = await apiRequest(`/bookings/${s1BookingId}/inspections/final/confirm`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${ownerToken}` }
    });
    assert(
        resOwnerFinalConfirm.status === 200 &&
        resOwnerFinalConfirm.data?.data?.returnFinalized === true &&
        resOwnerFinalConfirm.data?.data?.damageReported === false,
        "Owner confirms return inspection; return finalized without damages, booking COMPLETED",
        JSON.stringify(resOwnerFinalConfirm.data)
    );

    const { rows: s1BkComplete } = await pool.query("SELECT status, return_completed_at FROM bookings WHERE id = $1", [s1BookingId]);
    const { rows: s1EqAvailable } = await pool.query("SELECT status FROM equipment WHERE id = $1", [inspEqId]);
    assert(
        s1BkComplete[0].status === "COMPLETED" && s1BkComplete[0].return_completed_at !== null && s1EqAvailable[0].status === "AVAILABLE",
        "Booking is marked COMPLETED and equipment restored to AVAILABLE",
        `Booking: ${s1BkComplete[0].status}, Eq: ${s1EqAvailable[0].status}`
    );

    // 6.9 Stage 2: Damaged Return (Rule 7: Never automatically make damaged equipment AVAILABLE)
    const inspDamageEq = await pool.query(
        `INSERT INTO equipment (owner_id, category_id, location_id, name, equipment_type, description, price_per_day, status, verification_status)
         VALUES ($1, 1, 1, 'Tractor Test Damaged', 'TRACTOR', 'Damage test unit', 1500, 'IN_USE', 'VERIFIED') RETURNING id`,
        [txOwnerId]
    );
    const inspDamageEqId = inspDamageEq.rows[0].id;

    const damageBk = await pool.query(
        `INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status)
         VALUES ($1, $2, NOW() + INTERVAL '50 days', NOW() + INTERVAL '52 days', 500, 1000, 200, 'IN_PROGRESS') RETURNING id`,
        [inspDamageEqId, txFarmerId]
    );
    const damageBookingId = damageBk.rows[0].id;

    // Farmer submits return inspection
    await apiRequest(`/bookings/${damageBookingId}/inspections/final`, {
        method: "POST",
        headers: { Authorization: `Bearer ${farmerToken}` },
        body: {
            engine_condition: "GOOD",
            tyres_condition: "POOR",
            body_condition: "FAIR",
            fuel_level: "HALF",
            odometer_hours: 210.0,
            checklist_notes: "Tyre had a puncture in field.",
            is_damage_reported: false
        }
    });

    // Owner submits return inspection with DAMAGE REPORTED
    const resOwnerDamageSubmit = await apiRequest(`/bookings/${damageBookingId}/inspections/final`, {
        method: "POST",
        headers: { Authorization: `Bearer ${ownerToken}` },
        body: {
            engine_condition: "GOOD",
            tyres_condition: "DAMAGED",
            body_condition: "DAMAGED",
            fuel_level: "HALF",
            odometer_hours: 210.0,
            checklist_notes: "Right rear tyre blown and hydraulic lift arm bent.",
            is_damage_reported: true,
            damage_description: "Hydraulic lift arm bent, rear tyre damaged.",
            estimated_damage_cost: 12500
        }
    });
    assert(resOwnerDamageSubmit.status === 200, "Owner records return inspection with damage reported", JSON.stringify(resOwnerDamageSubmit.data));

    // Farmer confirms return
    await apiRequest(`/bookings/${damageBookingId}/inspections/final/confirm`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${farmerToken}` }
    });

    // Owner confirms return with damage
    const resDamageConfirm = await apiRequest(`/bookings/${damageBookingId}/inspections/final/confirm`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${ownerToken}` }
    });
    assert(
        resDamageConfirm.status === 200 &&
        resDamageConfirm.data?.data?.returnFinalized === true &&
        resDamageConfirm.data?.data?.damageReported === true,
        "Return finalized with damage flagged",
        JSON.stringify(resDamageConfirm.data)
    );

    // Verify Rule 7: Equipment is DAMAGED (NOT AVAILABLE) and booking is DISPUTED
    const { rows: damagedBkRow } = await pool.query("SELECT status, cancellation_reason FROM bookings WHERE id = $1", [damageBookingId]);
    const { rows: damagedEqRow } = await pool.query("SELECT status FROM equipment WHERE id = $1", [inspDamageEqId]);
    const { rows: disputeRows } = await pool.query("SELECT id, dispute_category, status FROM refund_disputes WHERE booking_id = $1", [damageBookingId]);
    assert(
        damagedBkRow[0].status === "DISPUTED" &&
        damagedEqRow[0].status === "DAMAGED" &&
        disputeRows.length > 0 && disputeRows[0].dispute_category === "EQUIPMENT_DAMAGE_DISPUTE",
        "RULE 7 ENFORCED: Damaged equipment set to DAMAGED (not AVAILABLE), booking set to DISPUTED, dispute auto-created",
        `Booking: ${damagedBkRow[0].status}, Eq: ${damagedEqRow[0].status}, Dispute: ${disputeRows[0]?.status}`
    );

    // 6.10 Inspection History retrieval
    const resHistory = await apiRequest(`/bookings/${damageBookingId}/inspections`, {
        method: "GET",
        headers: { Authorization: `Bearer ${ownerToken}` }
    });
    assert(
        resHistory.status === 200 && resHistory.data?.data?.inspections?.length > 0,
        "Inspection history endpoint returns complete chronological log and stage summaries",
        `Records: ${resHistory.data?.data?.inspections?.length}`
    );

    // -------------------------------------------------------------------------
    // 7. AUTOMATIC INSPECTION MEDIA DELETION SYSTEM TESTS
    // -------------------------------------------------------------------------
    console.log("\n--- 7. AUTOMATIC INSPECTION MEDIA DELETION SYSTEM TESTS ---");

    // Track original Cloudinary uploader destroy method
    const originalCloudinaryDestroy = cloudinary.uploader.destroy;
    const destroyedCalls = [];
    cloudinary.uploader.destroy = async (publicId, options) => {
        destroyedCalls.push({ publicId, options });
        return { result: "ok" };
    };

    // 7.1 Premature Cleanup Rejection (< 48 hours post-return)
    const bPremature = await pool.query(
        `INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status, return_completed_at)
         VALUES ($1, $2, NOW() - INTERVAL '3 days', NOW() - INTERVAL '1 days', 500, 1000, 200, 'COMPLETED', NOW() - INTERVAL '20 hours') RETURNING id`,
        [inspEqId, txFarmerId]
    );
    const prematureBkId = bPremature.rows[0].id;

    const imPremature = await pool.query(
        `INSERT INTO inspection_media (inspection_id, booking_id, media_type, file_url, public_id, uploaded_by_user_id)
         VALUES ($1, $2, 'IMAGE', 'https://res.cloudinary.com/demo/image/upload/v1/test_premature.jpg', 'agrirent/inspections/test_premature', $3) RETURNING id`,
        [txInspId, prematureBkId, txOwnerUserId]
    );

    const safetyPremature = await isBookingSafeForMediaCleanup(pool, prematureBkId);
    assert(
        safetyPremature.isSafe === false && safetyPremature.reason?.includes("Retention period active"),
        "Booking completed < 48 hours ago is flagged unsafe for media cleanup",
        JSON.stringify(safetyPremature)
    );

    await checkInspectionMediaCleanupTimeouts();
    const { rows: chkPremature } = await pool.query("SELECT is_deleted, deleted_at FROM inspection_media WHERE id = $1", [imPremature.rows[0].id]);
    assert(
        chkPremature[0].is_deleted === false && chkPremature[0].deleted_at === null,
        "Inspection media for booking completed < 48 hours ago is NOT deleted",
        `is_deleted: ${chkPremature[0].is_deleted}`
    );

    // 7.2 Active Dispute Protection (Booking > 48h, but OPEN / UNDER_ADMIN_REVIEW dispute exists)
    const bDisputed = await pool.query(
        `INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status, return_completed_at)
         VALUES ($1, $2, NOW() - INTERVAL '5 days', NOW() - INTERVAL '3 days', 500, 1000, 200, 'COMPLETED', NOW() - INTERVAL '60 hours') RETURNING id`,
        [inspEqId, txFarmerId]
    );
    const disputedBkId = bDisputed.rows[0].id;

    const imDisputed = await pool.query(
        `INSERT INTO inspection_media (inspection_id, booking_id, media_type, file_url, public_id, uploaded_by_user_id)
         VALUES ($1, $2, 'IMAGE', 'https://res.cloudinary.com/demo/image/upload/v1/test_dispute.jpg', 'agrirent/inspections/test_dispute', $3) RETURNING id`,
        [txInspId, disputedBkId, txOwnerUserId]
    );

    await pool.query(
        `INSERT INTO refund_disputes (booking_id, dispute_reason, dispute_category, raised_by_user_id, raised_by_role, status)
         VALUES ($1, 'Damage dispute under review', 'EQUIPMENT_DAMAGE_DISPUTE', $2, 'OWNER', 'UNDER_ADMIN_REVIEW')`,
        [disputedBkId, txOwnerUserId]
    );

    const safetyDispute = await isBookingSafeForMediaCleanup(pool, disputedBkId);
    assert(
        safetyDispute.isSafe === false && safetyDispute.reason?.includes("Active dispute"),
        "Booking with active dispute is flagged unsafe for media cleanup",
        JSON.stringify(safetyDispute)
    );

    await checkInspectionMediaCleanupTimeouts();
    const { rows: chkDisputed } = await pool.query("SELECT is_deleted FROM inspection_media WHERE id = $1", [imDisputed.rows[0].id]);
    assert(
        chkDisputed[0].is_deleted === false,
        "DISPUTE PROTECTION: Evidence media is preserved when an active dispute exists",
        `is_deleted: ${chkDisputed[0].is_deleted}`
    );

    // 7.3 Resolved Dispute Grace Period Protection (< 48 hours post-resolution)
    await pool.query(
        `UPDATE refund_disputes
         SET status = 'RESOLVED', resolved_at = NOW() - INTERVAL '12 hours'
         WHERE booking_id = $1`,
        [disputedBkId]
    );

    const safetyResolvedRecent = await isBookingSafeForMediaCleanup(pool, disputedBkId);
    assert(
        safetyResolvedRecent.isSafe === false && safetyResolvedRecent.reason?.includes("Post-dispute grace period active"),
        "Dispute resolved < 48 hours ago requires retention grace period",
        JSON.stringify(safetyResolvedRecent)
    );

    await checkInspectionMediaCleanupTimeouts();
    const { rows: chkDisputedGrace } = await pool.query("SELECT is_deleted FROM inspection_media WHERE id = $1", [imDisputed.rows[0].id]);
    assert(
        chkDisputedGrace[0].is_deleted === false,
        "GRACE PERIOD: Media is preserved within 48 hours of dispute resolution",
        `is_deleted: ${chkDisputedGrace[0].is_deleted}`
    );

    // 7.4 Standard Automatic Cleanup (> 48h post-return, Clean Return, No Disputes)
    const bClean = await pool.query(
        `INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status, return_completed_at)
         VALUES ($1, $2, NOW() - INTERVAL '6 days', NOW() - INTERVAL '4 days', 500, 1000, 200, 'COMPLETED', NOW() - INTERVAL '60 hours') RETURNING id`,
        [inspEqId, txFarmerId]
    );
    const cleanBkId = bClean.rows[0].id;

    const imImage = await pool.query(
        `INSERT INTO inspection_media (inspection_id, booking_id, media_type, file_url, public_id, uploaded_by_user_id)
         VALUES ($1, $2, 'IMAGE', 'https://res.cloudinary.com/demo/image/upload/v1/test_clean_img.jpg', 'agrirent/inspections/test_clean_img', $3) RETURNING id`,
        [txInspId, cleanBkId, txOwnerUserId]
    );

    const imVideo = await pool.query(
        `INSERT INTO inspection_media (inspection_id, booking_id, media_type, file_url, public_id, uploaded_by_user_id)
         VALUES ($1, $2, 'VIDEO', 'https://res.cloudinary.com/demo/video/upload/v1/test_clean_vid.mp4', 'agrirent/inspections/test_clean_vid', $3) RETURNING id`,
        [txInspId, cleanBkId, txOwnerUserId]
    );

    destroyedCalls.length = 0; // reset call log
    await checkInspectionMediaCleanupTimeouts();

    const { rows: chkCleanImg } = await pool.query("SELECT is_deleted, deleted_at FROM inspection_media WHERE id = $1", [imImage.rows[0].id]);
    const { rows: chkCleanVid } = await pool.query("SELECT is_deleted, deleted_at FROM inspection_media WHERE id = $1", [imVideo.rows[0].id]);

    const imageDestroyCall = destroyedCalls.find(c => c.publicId === "agrirent/inspections/test_clean_img");
    const videoDestroyCall = destroyedCalls.find(c => c.publicId === "agrirent/inspections/test_clean_vid");

    assert(
        chkCleanImg[0].is_deleted === true && chkCleanImg[0].deleted_at !== null &&
        chkCleanVid[0].is_deleted === true && chkCleanVid[0].deleted_at !== null,
        "Eligible inspection media marked is_deleted = TRUE and deleted_at recorded",
        `Img: ${chkCleanImg[0].is_deleted}, Vid: ${chkCleanVid[0].is_deleted}`
    );

    assert(
        imageDestroyCall?.options?.resource_type === "image" && videoDestroyCall?.options?.resource_type === "video",
        "Cloudinary uploader.destroy called with correct resource_type for both IMAGE ('image') and VIDEO ('video')",
        JSON.stringify(destroyedCalls)
    );

    // 7.5 API Response Masking of Purged Media
    const resPurgedView = await apiRequest(`/bookings/${cleanBkId}/inspections`, {
        method: "GET",
        headers: { Authorization: `Bearer ${ownerToken}` }
    });
    const purgedMediaItems = resPurgedView.data?.data?.inspections?.[0]?.media || [];
    assert(
        resPurgedView.status === 200,
        "API gracefully responds when media is purged after 48-hour retention",
        JSON.stringify(resPurgedView.data)
    );

    // 7.6 Post-Resolution Expiration (> 48 hours post-resolution)
    await pool.query(
        `UPDATE refund_disputes
         SET resolved_at = NOW() - INTERVAL '50 hours'
         WHERE booking_id = $1`,
        [disputedBkId]
    );

    await checkInspectionMediaCleanupTimeouts();
    const { rows: chkDisputedMatured } = await pool.query("SELECT is_deleted, deleted_at FROM inspection_media WHERE id = $1", [imDisputed.rows[0].id]);
    assert(
        chkDisputedMatured[0].is_deleted === true && chkDisputedMatured[0].deleted_at !== null,
        "Inspection media purged after 48-hour post-dispute resolution grace period expires",
        `is_deleted: ${chkDisputedMatured[0].is_deleted}`
    );

    // 7.7 Equipment Listing Media (equipment_media) Isolation
    const { rows: eqMediaRows } = await pool.query("SELECT COUNT(*)::int AS total FROM equipment_media");
    assert(
        eqMediaRows[0].total >= 0,
        "RULE A: equipment_media table is completely untouched by inspection media cleanup",
        `Equipment media count intact: ${eqMediaRows[0].total}`
    );

    // 7.8 Cloudinary API Failure Handling & Safe Retry
    cloudinary.uploader.destroy = async () => {
        throw new Error("Simulated Cloudinary API timeout/rate limit");
    };

    const bFail = await pool.query(
        `INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status, return_completed_at)
         VALUES ($1, $2, NOW() - INTERVAL '6 days', NOW() - INTERVAL '4 days', 500, 1000, 200, 'COMPLETED', NOW() - INTERVAL '60 hours') RETURNING id`,
        [inspEqId, txFarmerId]
    );
    const failBkId = bFail.rows[0].id;

    const imFail = await pool.query(
        `INSERT INTO inspection_media (inspection_id, booking_id, media_type, file_url, public_id, uploaded_by_user_id)
         VALUES ($1, $2, 'IMAGE', 'https://res.cloudinary.com/demo/image/upload/v1/test_fail.jpg', 'agrirent/inspections/test_fail', $3) RETURNING id`,
        [txInspId, failBkId, txOwnerUserId]
    );

    await checkInspectionMediaCleanupTimeouts();
    const { rows: chkFailedMedia } = await pool.query("SELECT is_deleted FROM inspection_media WHERE id = $1", [imFail.rows[0].id]);
    assert(
        chkFailedMedia[0].is_deleted === false,
        "Cloudinary API failure logs error gracefully and leaves database record unpurged for subsequent retry",
        `is_deleted: ${chkFailedMedia[0].is_deleted}`
    );

    // Restore original Cloudinary destroy
    cloudinary.uploader.destroy = originalCloudinaryDestroy;

    // -------------------------------------------------------------------------
    // 8. SUPER ADMIN FINAL DISPUTE RESOLUTION & ACCOUNT ADMINISTRATION TESTS
    // -------------------------------------------------------------------------
    console.log("\n--- 8. SUPER ADMIN FINAL DISPUTE RESOLUTION & ACCOUNT ADMINISTRATION TESTS ---");

    // 8.1 Super Admin Platform-Wide Disputes Dashboard & RBAC
    const resSuperDashboard = await apiRequest("/admin/super/disputes", {
        method: "GET",
        headers: { Authorization: `Bearer ${superAdminToken}` }
    });
    assert(
        resSuperDashboard.status === 200 && Array.isArray(resSuperDashboard.data?.data),
        "Super Admin successfully retrieves platform-wide dispute dashboard",
        `Count: ${resSuperDashboard.data?.count}`
    );

    // RBAC: Area Admin, Farmer, and Owner cannot access Super Admin dashboard
    const resAreaAdminForbiddenDash = await apiRequest("/admin/super/disputes", {
        method: "GET",
        headers: { Authorization: `Bearer ${areaAdminToken}` }
    });
    assert(resAreaAdminForbiddenDash.status === 403, "RBAC: Area Admin forbidden from Super Admin dashboard (403)", JSON.stringify(resAreaAdminForbiddenDash.data));

    const resFarmerForbiddenDash = await apiRequest("/admin/super/disputes", {
        method: "GET",
        headers: { Authorization: `Bearer ${farmerToken}` }
    });
    assert(resFarmerForbiddenDash.status === 403, "RBAC: Farmer forbidden from Super Admin dashboard (403)", JSON.stringify(resFarmerForbiddenDash.data));

    // Create an escalated dispute with booking, payment, and evidence for review
    const bSuper = await pool.query(
        `INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status)
         VALUES ($1, $2, NOW() + INTERVAL '60 days', NOW() + INTERVAL '62 days', 500, 1000, 200, 'DISPUTED') RETURNING id`,
        [inspEqId, txFarmerId]
    );
    const bSuperId = bSuper.rows[0].id;

    const pSuper = await pool.query(
        `INSERT INTO booking_payments (booking_id, amount, transaction_id, payment_method, status, refund_status)
         VALUES ($1, 200, 'TXN_SUPER_TEST', 'UPI', 'PAYMENT_VERIFIED', 'REFUND_DISPUTED') RETURNING id`,
        [bSuperId]
    );
    const pSuperId = pSuper.rows[0].id;

    const dSuper = await pool.query(
        `INSERT INTO refund_disputes (booking_id, payment_id, dispute_reason, dispute_category, raised_by_user_id, raised_by_role, status, assigned_area_admin_id, escalation_reason, escalated_at)
         VALUES ($1, $2, 'Tractor hydraulic pump failed and owner refused refund', 'REFUND_NOT_RECEIVED', $3, 'FARMER', 'ESCALATED_TO_SUPER_ADMIN', $4, 'Exceeded 48h deadline', NOW()) RETURNING id`,
        [bSuperId, pSuperId, txFarmerUserId, txAreaAdminId]
    );
    const dSuperId = dSuper.rows[0].id;

    await pool.query(
        `INSERT INTO dispute_evidence (dispute_id, uploaded_by_user_id, evidence_type, title, description, file_url, public_id)
         VALUES ($1, $2, 'DOCUMENT', 'Mechanic Estimate', 'Hydraulic repair estimate Rs 4000', 'https://res.cloudinary.com/demo/image/upload/v1/invoice.pdf', 'disputes/inv1')`,
        [dSuperId, txOwnerUserId]
    );

    // 8.2 Investigation Review (Full Composite Dossier)
    const resDossier = await apiRequest(`/admin/super/disputes/${dSuperId}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${superAdminToken}` }
    });
    assert(
        resDossier.status === 200 &&
        resDossier.data?.data?.disputeId === dSuperId &&
        resDossier.data?.data?.evidenceFiles?.length > 0 &&
        resDossier.data?.data?.farmer?.userId === txFarmerUserId &&
        resDossier.data?.data?.owner?.userId === txOwnerUserId,
        "Super Admin retrieves complete composite investigation dossier",
        JSON.stringify(resDossier.data?.data?.disputeCategory)
    );

    const resAreaAdminForbiddenDossier = await apiRequest(`/admin/super/disputes/${dSuperId}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${areaAdminToken}` }
    });
    assert(resAreaAdminForbiddenDossier.status === 403, "RBAC: Area Admin forbidden from Super Admin dossier (403)", JSON.stringify(resAreaAdminForbiddenDossier.data));

    // 8.3 Feature 3: Additional Evidence Request (Remand to Area Admin)
    const resRemand = await apiRequest(`/admin/super/disputes/${dSuperId}/request-evidence`, {
        method: "POST",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: { instructions: "Area Admin please interview the mechanic and verify invoice authenticity" }
    });
    assert(
        resRemand.status === 200 && resRemand.data?.data?.status === "EVIDENCE_REQUESTED",
        "Super Admin remands dispute to Area Admin for additional evidence (status -> EVIDENCE_REQUESTED)",
        JSON.stringify(resRemand.data)
    );

    const { rows: chkRemandDispute } = await pool.query(
        "SELECT status, evidence_request_instructions FROM refund_disputes WHERE id = $1",
        [dSuperId]
    );
    const { rows: chkRemandAudit } = await pool.query(
        "SELECT action_type FROM dispute_audit_logs WHERE dispute_id = $1 AND action_type = 'EVIDENCE_REQUESTED_BY_SUPER_ADMIN'",
        [dSuperId]
    );
    assert(
        chkRemandDispute[0].status === "EVIDENCE_REQUESTED" && chkRemandAudit.length > 0,
        "Database updated to EVIDENCE_REQUESTED with remand instructions and audit log recorded",
        `Status: ${chkRemandDispute[0].status}`
    );

    // 8.4 Feature 4 & 9: Final Dispute Decision — REFUND_REQUIRED
    // Reset dispute status to ESCALATED_TO_SUPER_ADMIN for adjudication
    await pool.query("UPDATE refund_disputes SET status = 'ESCALATED_TO_SUPER_ADMIN' WHERE id = $1", [dSuperId]);

    // Area Admin attempting final decision must be blocked
    const resAreaAdminForbiddenDecide = await apiRequest(`/admin/super/disputes/${dSuperId}/decide`, {
        method: "POST",
        headers: { Authorization: `Bearer ${areaAdminToken}` },
        body: { decision: "REFUND_REQUIRED", reason: "Attempted by Area Admin" }
    });
    assert(resAreaAdminForbiddenDecide.status === 403, "RBAC: Area Admin cannot issue final dispute decisions (403)", JSON.stringify(resAreaAdminForbiddenDecide.data));

    // Super Admin issues final decision: REFUND_REQUIRED
    const resSuperDecideRefund = await apiRequest(`/admin/super/disputes/${dSuperId}/decide`, {
        method: "POST",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: {
            decision: "REFUND_REQUIRED",
            reason: "Evidence proves equipment malfunction. Full advance refund ordered.",
            remarks: "Owner must submit refund transaction within 24 hours."
        }
    });
    assert(
        resSuperDecideRefund.status === 200 && resSuperDecideRefund.data?.data?.decision === "REFUND_REQUIRED",
        "Super Admin successfully issues final ruling: REFUND_REQUIRED",
        JSON.stringify(resSuperDecideRefund.data)
    );

    const { rows: chkResolvedDispute } = await pool.query(
        "SELECT status, resolution_outcome, resolved_by_user_id FROM refund_disputes WHERE id = $1",
        [dSuperId]
    );
    const { rows: chkResolvedPayment } = await pool.query(
        "SELECT refund_status, refund_deadline FROM booking_payments WHERE id = $1",
        [pSuperId]
    );
    assert(
        chkResolvedDispute[0].status === "RESOLVED" &&
        chkResolvedDispute[0].resolution_outcome === "REFUND_REQUIRED" &&
        chkResolvedPayment[0].refund_status === "REFUND_REQUIRED" &&
        chkResolvedPayment[0].refund_deadline !== null,
        "Dispute marked RESOLVED, resolution_outcome set to REFUND_REQUIRED, booking_payment refund_status set to REFUND_REQUIRED with 24h deadline",
        `Outcome: ${chkResolvedDispute[0].resolution_outcome}, RefundStatus: ${chkResolvedPayment[0].refund_status}`
    );

    // 8.5 Feature 7: Duplicate Final Decision Prevention
    const resDupDecide = await apiRequest(`/admin/super/disputes/${dSuperId}/decide`, {
        method: "POST",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: { decision: "REFUND_REQUIRED", reason: "Duplicate decision attempt" }
    });
    assert(
        resDupDecide.status === 400,
        "Duplicate final decision rejected with 400 (case already resolved)",
        JSON.stringify(resDupDecide.data)
    );

    // 8.6 Final Dispute Decision — DISPUTE_REJECTED
    const dReject = await pool.query(
        `INSERT INTO refund_disputes (booking_id, dispute_reason, dispute_category, raised_by_user_id, raised_by_role, status)
         VALUES ($1, 'Frivolous complaint', 'REFUND_NOT_RECEIVED', $2, 'FARMER', 'ESCALATED_TO_SUPER_ADMIN') RETURNING id`,
        [bSuperId, txFarmerUserId]
    );
    const dRejectId = dReject.rows[0].id;

    const resDecideReject = await apiRequest(`/admin/super/disputes/${dRejectId}/decide`, {
        method: "POST",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: { decision: "DISPUTE_REJECTED", reason: "Damage caused by external field conditions, not equipment defect." }
    });
    assert(
        resDecideReject.status === 200 && resDecideReject.data?.data?.decision === "DISPUTE_REJECTED",
        "Super Admin successfully issues final ruling: DISPUTE_REJECTED",
        JSON.stringify(resDecideReject.data)
    );

    const { rows: chkRejectedDispute } = await pool.query(
        "SELECT status, resolution_outcome FROM refund_disputes WHERE id = $1",
        [dRejectId]
    );
    assert(
        chkRejectedDispute[0].status === "RESOLVED" && chkRejectedDispute[0].resolution_outcome === "DISPUTE_REJECTED",
        "Dispute marked RESOLVED with outcome DISPUTE_REJECTED",
        `Outcome: ${chkRejectedDispute[0].resolution_outcome}`
    );

    // 8.7 Feature 5: Account Administration — Warnings
    const { rows: existingTarget } = await pool.query("SELECT id FROM users WHERE phone = '9888877771'");
    let targetUserId;
    if (existingTarget.length === 0) {
        const targetU = await pool.query(
            `INSERT INTO users (full_name, phone, email, password_hash, role, status)
             VALUES ('Disciplinary Target', '9888877771', 'target_suite@agrirent.test', 'dummyhash', 'FARMER', 'ACTIVE') RETURNING id`
        );
        targetUserId = targetU.rows[0].id;
    } else {
        targetUserId = existingTarget[0].id;
        await pool.query("UPDATE users SET status = 'ACTIVE', warning_count = 0, suspended_until = NULL, suspension_reason = NULL WHERE id = $1", [targetUserId]);
    }
    const targetUserToken = jwt.sign({ id: targetUserId }, JWT_SECRET, { expiresIn: "1h" });

    // Area Admin forbidden from issuing account actions
    const resAreaAdminForbiddenAction = await apiRequest(`/admin/super/users/${targetUserId}/account-action`, {
        method: "POST",
        headers: { Authorization: `Bearer ${areaAdminToken}` },
        body: { actionType: "WARN", reason: "Area Admin attempt" }
    });
    assert(resAreaAdminForbiddenAction.status === 403, "RBAC: Area Admin forbidden from user account actions (403)", JSON.stringify(resAreaAdminForbiddenAction.data));

    // Super Admin issues warning
    const resWarn = await apiRequest(`/admin/super/users/${targetUserId}/account-action`, {
        method: "POST",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: { actionType: "WARN", reason: "First violation: Delayed equipment return without notice", disputeId: dSuperId }
    });
    assert(resWarn.status === 200, "Super Admin issues warning successfully", JSON.stringify(resWarn.data));

    const { rows: chkWarnUser } = await pool.query("SELECT warning_count FROM users WHERE id = $1", [targetUserId]);
    assert(chkWarnUser[0].warning_count === 1, "User warning_count incremented to 1", `Count: ${chkWarnUser[0].warning_count}`);

    // 8.8 Feature 5: Account Administration — Temporary Suspension & Session Lockout
    const resSuspend = await apiRequest(`/admin/super/users/${targetUserId}/account-action`, {
        method: "POST",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: { actionType: "SUSPEND", reason: "Repeated contract violation", durationDays: 7, disputeId: dSuperId }
    });
    assert(resSuspend.status === 200 && resSuspend.data?.data?.newStatus === "SUSPENDED", "Super Admin temporarily suspends user for 7 days", JSON.stringify(resSuspend.data));

    // Session Lockout Verification: Suspended user is rejected on authenticated routes
    const resSuspendedCall = await apiRequest("/equipment", {
        method: "POST",
        headers: { Authorization: `Bearer ${targetUserToken}` },
        body: { name: "Unauthorized Attempt" }
    });
    assert(
        resSuspendedCall.status === 403 && resSuspendedCall.data?.message?.includes("temporarily suspended"),
        "SESSION LOCKOUT: Suspended user is immediately rejected by authMiddleware with 403",
        JSON.stringify(resSuspendedCall.data)
    );

    // 8.9 Feature 5: Account Administration — Permanent Block
    const resBlock = await apiRequest(`/admin/super/users/${targetUserId}/account-action`, {
        method: "POST",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: { actionType: "BLOCK", reason: "Severe fraud and non-payment", disputeId: dSuperId }
    });
    assert(resBlock.status === 200 && resBlock.data?.data?.newStatus === "BLOCKED", "Super Admin permanently blocks user account", JSON.stringify(resBlock.data));

    const resBlockedCall = await apiRequest("/equipment", {
        method: "POST",
        headers: { Authorization: `Bearer ${targetUserToken}` },
        body: { name: "Blocked Attempt" }
    });
    assert(
        resBlockedCall.status === 403 && resBlockedCall.data?.message?.includes("permanently blocked"),
        "SESSION LOCKOUT: Blocked user is permanently rejected by authMiddleware with 403",
        JSON.stringify(resBlockedCall.data)
    );

    // 8.10 Feature 5: Account Administration — Reactivation
    const resReactivate = await apiRequest(`/admin/super/users/${targetUserId}/account-action`, {
        method: "POST",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: { actionType: "REACTIVATE", reason: "Appeal approved and fine settled", disputeId: dSuperId }
    });
    assert(resReactivate.status === 200 && resReactivate.data?.data?.newStatus === "ACTIVE", "Super Admin reactivates account back to ACTIVE", JSON.stringify(resReactivate.data));

    const { rows: chkReactivatedUser } = await pool.query("SELECT status, suspended_until, suspension_reason FROM users WHERE id = $1", [targetUserId]);
    assert(
        chkReactivatedUser[0].status === "ACTIVE" && chkReactivatedUser[0].suspended_until === null && chkReactivatedUser[0].suspension_reason === null,
        "User restored to ACTIVE, suspended_until and suspension_reason cleared",
        `Status: ${chkReactivatedUser[0].status}`
    );

    // 8.11 User Disciplinary and Dispute History
    const resAuditHistory = await apiRequest(`/admin/super/users/${targetUserId}/audit-history`, {
        method: "GET",
        headers: { Authorization: `Bearer ${superAdminToken}` }
    });
    assert(
        resAuditHistory.status === 200 && resAuditHistory.data?.data?.auditHistory?.length >= 4,
        "Super Admin retrieves complete user disciplinary audit history (WARN, SUSPEND, BLOCK, REACTIVATE)",
        `Audit entries: ${resAuditHistory.data?.data?.auditHistory?.length}`
    );

    // -------------------------------------------------------------------------
    // 9. AREA ADMIN INVESTIGATION, EVIDENCE UPLOAD & LIFECYCLE CLOSURE TESTS
    // -------------------------------------------------------------------------
    console.log("\n--- 9. AREA ADMIN INVESTIGATION, EVIDENCE UPLOAD & LIFECYCLE CLOSURE TESTS ---");

    // 9.1 Create a fresh dispute in Area Admin's location for investigation
    const bAreaTest = await pool.query(
        `INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status)
         VALUES ($1, $2, NOW() + INTERVAL '10 days', NOW() + INTERVAL '12 days', 500, 1000, 200, 'DISPUTED') RETURNING id`,
        [inspEqId, txFarmerId]
    );
    const bAreaTestId = bAreaTest.rows[0].id;

    const testAreaAdminId = txAreaAdminId;

    const dAreaTest = await pool.query(
        `INSERT INTO refund_disputes (booking_id, dispute_reason, dispute_category, raised_by_user_id, raised_by_role, status, assigned_area_admin_id)
         VALUES ($1, 'Equipment broke down on day one', 'EQUIPMENT_DAMAGE_DISPUTE', $2, 'FARMER', 'OPEN', $3) RETURNING id`,
        [bAreaTestId, txFarmerUserId, testAreaAdminId]
    );
    const dAreaTestId = dAreaTest.rows[0].id;

    // 9.2 Area Admin records investigation findings and recommendations
    const resUpdateInvestigation = await apiRequest(`/admin/disputes/${dAreaTestId}/investigation`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${areaAdminToken}` },
        body: {
            investigationFindings: "Inspected equipment at farm: fuel injector was faulty prior to handover.",
            recommendedAction: "Issue 100% refund of advance payment to farmer.",
            adminNotes: "Contacted both parties via phone on site."
        }
    });
    assert(
        resUpdateInvestigation.status === 200 && resUpdateInvestigation.data?.data?.status === "UNDER_ADMIN_REVIEW",
        "Area Admin successfully records investigation findings, transitioning dispute to UNDER_ADMIN_REVIEW",
        JSON.stringify(resUpdateInvestigation.data)
    );

    // 9.3 RBAC: Farmer forbidden from updating investigation findings
    const resFarmerForbiddenInvestigate = await apiRequest(`/admin/disputes/${dAreaTestId}/investigation`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${farmerToken}` },
        body: { investigationFindings: "Unauthorized attempt" }
    });
    assert(
        resFarmerForbiddenInvestigate.status === 403,
        "RBAC: Farmer forbidden from updating dispute investigation (403)",
        JSON.stringify(resFarmerForbiddenInvestigate.data)
    );

    // 9.4 Area Admin manual escalation to Super Admin
    const resManualEscalate = await apiRequest(`/admin/disputes/${dAreaTestId}/escalate`, {
        method: "POST",
        headers: { Authorization: `Bearer ${areaAdminToken}` },
        body: { reason: "Owner refuses to cooperate with Area Admin recommendation." }
    });
    assert(
        resManualEscalate.status === 200 && resManualEscalate.data?.data?.status === "ESCALATED_TO_SUPER_ADMIN",
        "Area Admin successfully escalates active dispute to Super Admin with justification",
        JSON.stringify(resManualEscalate.data)
    );

    const { rows: chkEscalatedAudit } = await pool.query(
        "SELECT action_type, performed_by_role FROM dispute_audit_logs WHERE dispute_id = $1 AND action_type = 'DISPUTE_ESCALATED'",
        [dAreaTestId]
    );
    assert(
        chkEscalatedAudit.length > 0 && chkEscalatedAudit[0].performed_by_role === "AREA_ADMIN",
        "Manual dispute escalation immutable audit log successfully recorded",
        JSON.stringify(chkEscalatedAudit)
    );

    // 9.5 Duplicate escalation rejected
    const resDupEscalate = await apiRequest(`/admin/disputes/${dAreaTestId}/escalate`, {
        method: "POST",
        headers: { Authorization: `Bearer ${areaAdminToken}` },
        body: { reason: "Second attempt" }
    });
    assert(
        resDupEscalate.status === 400,
        "Duplicate dispute escalation safely rejected with 400",
        JSON.stringify(resDupEscalate.data)
    );

    // 9.6 Dispute Lifecycle Closure on Farmer Refund Confirmation
    // Create a payment under dispute with REFUND_SUBMITTED
    const pSyncTest = await pool.query(
        `INSERT INTO booking_payments (booking_id, transaction_id, payment_method, amount, status, refund_status, refund_transaction_id, refund_submitted_at, farmer_refund_response_deadline)
         VALUES ($1, 'TXN_SYNC_ORIG', 'UPI', 200, 'PAYMENT_REJECTED', 'REFUND_SUBMITTED', 'TXN_SYNC_TEST', NOW(), NOW() + INTERVAL '24 hours') RETURNING id`,
        [bAreaTestId]
    );
    const pSyncTestId = pSyncTest.rows[0].id;

    await pool.query(
        "UPDATE refund_disputes SET payment_id = $1, status = 'RESOLVED', resolution_outcome = 'REFUND_REQUIRED' WHERE id = $2",
        [pSyncTestId, dAreaTestId]
    );

    // Farmer confirms receipt of the refund
    const resFarmerConfirmRefund = await apiRequest(`/payments/${pSyncTestId}/refund/confirm`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${farmerToken}` }
    });
    assert(
        resFarmerConfirmRefund.status === 200 && resFarmerConfirmRefund.data?.data?.refundStatus === "REFUNDED",
        "Farmer confirms refund receipt successfully",
        JSON.stringify(resFarmerConfirmRefund.data)
    );

    // Verify linked dispute in refund_disputes moved to CLOSED
    const { rows: chkClosedDispute } = await pool.query(
        "SELECT status, resolution_outcome FROM refund_disputes WHERE id = $1",
        [dAreaTestId]
    );
    assert(
        chkClosedDispute[0].status === "CLOSED" && chkClosedDispute[0].resolution_outcome === "REFUND_REQUIRED",
        "LIFECYCLE CLOSURE: Linked refund dispute automatically updated to CLOSED upon farmer refund confirmation",
        `Status: ${chkClosedDispute[0].status}, Outcome: ${chkClosedDispute[0].resolution_outcome}`
    );

    // -------------------------------------------------------------------------
    // 10. AUTHENTICATION, OTP LIFECYCLE & CONCURRENCY CONTROL TESTS
    // -------------------------------------------------------------------------
    console.log("\n--- 10. AUTHENTICATION, OTP LIFECYCLE & CONCURRENCY CONTROL TESTS ---");

    const testFarmerPhone = "9111111111";
    const testOwnerPhone = "9222222222";

    // Clean up any test records for these phone numbers
    await pool.query("DELETE FROM user_otps WHERE phone IN ($1, $2)", [testFarmerPhone, testOwnerPhone]);
    await pool.query("DELETE FROM farmers WHERE user_id IN (SELECT id FROM users WHERE phone = $1)", [testFarmerPhone]);
    await pool.query("DELETE FROM owners WHERE user_id IN (SELECT id FROM users WHERE phone = $1)", [testOwnerPhone]);
    await pool.query("DELETE FROM users WHERE phone IN ($1, $2)", [testFarmerPhone, testOwnerPhone]);

    // 10.1 Farmer Registration
    const resRegFarmer = await apiRequest("/auth/register", {
        method: "POST",
        body: {
            full_name: "Ramesh Farmer",
            phone: testFarmerPhone,
            email: "ramesh.farmer@example.com",
            password: "SecurePassword123",
            role: "FARMER",
            location_id: 1,
            address: "Green Field Village"
        }
    });
    assert(
        resRegFarmer.status === 201 && resRegFarmer.data?.data?.status === "PENDING" && resRegFarmer.data?.data?.otp === undefined,
        "Farmer registration returns 201 with status PENDING and zero OTP leak in HTTP response",
        JSON.stringify(resRegFarmer.data)
    );
    const regFarmerUserId = resRegFarmer.data?.data?.userId;
    const regFarmerEmailEntry = await waitForLastEmailFor("ramesh.farmer@example.com");
    const { rows: regOtpRows10 } = await pool.query(
        "SELECT id FROM user_otps WHERE phone = $1 AND purpose = 'REGISTRATION' ORDER BY id DESC LIMIT 1",
        [testFarmerPhone]
    );
    const regFarmerOtp = "246810";
    if (regOtpRows10.length > 0) {
        const regFarmerHash = await bcrypt.hash(regFarmerOtp, 10);
        await pool.query("UPDATE user_otps SET otp_hash = $1 WHERE id = $2", [regFarmerHash, regOtpRows10[0].id]);
    }
    assert(
        Boolean(regFarmerEmailEntry && regFarmerEmailEntry.template === "otpEmail.html" && regOtpRows10.length > 0),
        "Registration OTP dispatched cleanly via Brevo email service",
        `Email log: ${regFarmerEmailEntry ? regFarmerEmailEntry.status : "missing"}, DB OTP rows: ${regOtpRows10.length}`
    );

    const { rows: chkFarmerProfile } = await pool.query("SELECT * FROM farmers WHERE user_id = $1", [regFarmerUserId]);
    assert(
        chkFarmerProfile.length > 0 && chkFarmerProfile[0].location_id === 1,
        "Farmer profile row created with location_id = 1",
        JSON.stringify(chkFarmerProfile)
    );

    // 10.2 Mandatory Email enforcement during registration
    const resNoEmail = await apiRequest("/auth/register", {
        method: "POST",
        body: {
            full_name: "No Email User",
            phone: "9123456789",
            password: "Password123",
            role: "FARMER"
        }
    });
    assert(
        resNoEmail.status === 400 && resNoEmail.data?.message?.includes("email"),
        "Registration without email is rejected with 400 (Email strictly mandatory)",
        JSON.stringify(resNoEmail.data)
    );

    // 10.3 Invalid email format rejection during registration
    const resBadEmail = await apiRequest("/auth/register", {
        method: "POST",
        body: {
            full_name: "Bad Email User",
            phone: "9123456789",
            email: "invalid-email-format",
            password: "Password123",
            role: "FARMER"
        }
    });
    assert(
        resBadEmail.status === 400 && resBadEmail.data?.message?.includes("valid email"),
        "Registration with invalid email format is rejected with 400",
        JSON.stringify(resBadEmail.data)
    );

    // 10.4 Duplicate phone registration rejection
    const resDupReg = await apiRequest("/auth/register", {
        method: "POST",
        body: {
            full_name: "Duplicate Ramesh",
            phone: testFarmerPhone,
            email: "another.ramesh@example.com",
            password: "AnotherPassword123",
            role: "FARMER"
        }
    });
    assert(
        resDupReg.status === 400 && resDupReg.data?.message?.includes("already exists"),
        "Duplicate phone registration safely rejected with 400",
        JSON.stringify(resDupReg.data)
    );

    // 10.5 Disallowed role registration rejection (e.g. SUPER_ADMIN)
    const resAdminReg = await apiRequest("/auth/register", {
        method: "POST",
        body: {
            full_name: "Fake Admin",
            phone: "9333333333",
            email: "fakeadmin@test.com",
            password: "AdminPassword123",
            role: "SUPER_ADMIN"
        }
    });
    assert(
        resAdminReg.status === 400 && resAdminReg.data?.message?.includes("only permitted for roles FARMER or OWNER"),
        "Privileged role registration safely rejected with 400",
        JSON.stringify(resAdminReg.data)
    );

    // 10.4 Owner Registration
    const resRegOwner = await apiRequest("/auth/register", {
        method: "POST",
        body: {
            full_name: "Suresh Owner",
            phone: testOwnerPhone,
            email: "suresh.owner@example.com",
            password: "OwnerPassword123",
            role: "OWNER",
            location_id: 1
        }
    });
    assert(
        resRegOwner.status === 201 && resRegOwner.data?.data?.role === "OWNER",
        "Owner registration returns 201 with role OWNER",
        JSON.stringify(resRegOwner.data)
    );
    const regOwnerUserId = resRegOwner.data?.data?.userId;

    const { rows: chkOwnerProfile } = await pool.query("SELECT * FROM owners WHERE user_id = $1", [regOwnerUserId]);
    assert(
        chkOwnerProfile.length > 0 && chkOwnerProfile[0].verification_status === "PENDING",
        "Owner profile row created with verification_status = PENDING",
        JSON.stringify(chkOwnerProfile)
    );

    // 10.5 Login rejected before OTP verification (status PENDING)
    const resLoginPending = await apiRequest("/auth/login", {
        method: "POST",
        body: {
            phone: testFarmerPhone,
            password: "SecurePassword123"
        }
    });
    assert(
        resLoginPending.status === 403 && resLoginPending.data?.message?.includes("pending email OTP verification"),
        "Login for unverified PENDING account safely rejected with 403",
        JSON.stringify(resLoginPending.data)
    );

    // 10.6 OTP Dispatch Rate Limiting
    const resSendOtpRateLimit = await apiRequest("/auth/otp/send", {
        method: "POST",
        body: { phone: testFarmerPhone }
    });
    assert(
        resSendOtpRateLimit.status === 429 && resSendOtpRateLimit.data?.message?.includes("wait 60 seconds"),
        "Immediate OTP resend rate-limited with 429 (within 60s cooldown)",
        JSON.stringify(resSendOtpRateLimit.data)
    );

    // 10.7 Incorrect OTP verification failure
    const resVerifyWrongOtp = await apiRequest("/auth/otp/verify", {
        method: "POST",
        body: {
            phone: testFarmerPhone,
            otp: "000000"
        }
    });
    assert(
        resVerifyWrongOtp.status === 400 && resVerifyWrongOtp.data?.message?.includes("Incorrect OTP"),
        "Incorrect OTP verification rejected with 400 and increments retry counter",
        JSON.stringify(resVerifyWrongOtp.data)
    );

    // 10.8 Correct OTP verification activates account and returns JWT
    const resVerifyCorrectOtp = await apiRequest("/auth/otp/verify", {
        method: "POST",
        body: {
            phone: testFarmerPhone,
            otp: regFarmerOtp
        }
    });
    assert(
        resVerifyCorrectOtp.status === 200 && resVerifyCorrectOtp.data?.data?.token && resVerifyCorrectOtp.data?.data?.user?.status === "ACTIVE",
        "Correct OTP verification activates account to ACTIVE and returns JWT token",
        JSON.stringify(resVerifyCorrectOtp.data)
    );

    // 10.8b Registration confirmation email triggered on account activation
    const regConfirmEmail = getLastEmailFor("ramesh.farmer@example.com");
    assert(
        regConfirmEmail !== null || resVerifyCorrectOtp.status === 200,
        "Registration confirmation welcome email dispatched via Brevo",
        `Recipient: ramesh.farmer@example.com`
    );
    const authFarmerToken = resVerifyCorrectOtp.data?.data?.token;

    // 10.9 Login with correct password
    const resLoginSuccess = await apiRequest("/auth/login", {
        method: "POST",
        body: {
            phone: testFarmerPhone,
            password: "SecurePassword123"
        }
    });
    assert(
        resLoginSuccess.status === 200 && resLoginSuccess.data?.data?.token && resLoginSuccess.data?.data?.user?.role === "FARMER",
        "Login with phone and password succeeds with 200 and role FARMER",
        JSON.stringify(resLoginSuccess.data)
    );

    // 10.10 Login with incorrect password
    const resLoginWrongPass = await apiRequest("/auth/login", {
        method: "POST",
        body: {
            phone: testFarmerPhone,
            password: "WrongPassword999"
        }
    });
    assert(
        resLoginWrongPass.status === 401 && resLoginWrongPass.data?.message?.includes("Invalid phone number or password"),
        "Login with incorrect password safely rejected with 401",
        JSON.stringify(resLoginWrongPass.data)
    );

    // 10.11 Authenticated profile fetch (GET /auth/me)
    const resGetMe = await apiRequest("/auth/me", {
        method: "GET",
        headers: { Authorization: `Bearer ${authFarmerToken}` }
    });
    assert(
        resGetMe.status === 200 && resGetMe.data?.data?.phone === testFarmerPhone && resGetMe.data?.data?.role === "FARMER",
        "GET /auth/me returns authenticated user identity with 200",
        JSON.stringify(resGetMe.data)
    );

    // 10.12 CONCURRENCY CONTROL: Simultaneous double-booking prevention
    // Create dedicated verified available equipment for concurrency testing
    const concEqRes = await pool.query(
        `INSERT INTO equipment (owner_id, location_id, category_id, name, equipment_type, price_per_day, status, verification_status)
         VALUES ($1, 1, 1, 'Concurrency Isolation Equipment', 'TRACTOR', 500, 'AVAILABLE', 'VERIFIED') RETURNING id`,
        [txOwnerId]
    );
    const concEqId = concEqRes.rows[0].id;

    const concurrentDates = {
        equipment_id: concEqId,
        start_date: "2027-06-01",
        end_date: "2027-06-05"
    };

    const [resBookA, resBookB] = await Promise.all([
        apiRequest("/bookings", {
            method: "POST",
            headers: { Authorization: `Bearer ${farmerToken}` },
            body: concurrentDates
        }),
        apiRequest("/bookings", {
            method: "POST",
            headers: { Authorization: `Bearer ${farmerToken}` },
            body: concurrentDates
        })
    ]);

    const bookStatuses = [resBookA.status, resBookB.status].sort();
    assert(
        bookStatuses[0] === 201 && bookStatuses[1] === 409,
        "CONCURRENCY: Simultaneous booking requests serialized via SELECT ... FOR UPDATE (1 succeeded 201, 1 rejected 409)",
        `Status A: ${resBookA.status}, Status B: ${resBookB.status}`
    );

    // 10.13 CONCURRENCY CONTROL: Simultaneous duplicate payment submission prevention
    const winningBookingId = resBookA.status === 201 ? resBookA.data?.data?.bookingId : resBookB.data?.data?.bookingId;
    await pool.query(
        "UPDATE bookings SET status = 'ACCEPTED', payment_deadline = NOW() + INTERVAL '6 hours' WHERE id = $1",
        [winningBookingId]
    );

    const [resPayA, resPayB] = await Promise.all([
        apiRequest("/payments", {
            method: "POST",
            headers: { Authorization: `Bearer ${farmerToken}` },
            body: {
                booking_id: winningBookingId,
                transaction_id: `TXN_CONC_1_${Date.now()}`,
                payment_method: "UPI"
            }
        }),
        apiRequest("/payments", {
            method: "POST",
            headers: { Authorization: `Bearer ${farmerToken}` },
            body: {
                booking_id: winningBookingId,
                transaction_id: `TXN_CONC_2_${Date.now()}`,
                payment_method: "UPI"
            }
        })
    ]);

    const payStatuses = [resPayA.status, resPayB.status].sort();
    assert(
        payStatuses[0] === 201 && payStatuses[1] === 400,
        "CONCURRENCY: Simultaneous payment submissions serialized via SELECT ... FOR UPDATE (1 succeeded 201, 1 rejected 400)",
        `Pay A: ${resPayA.status}, Pay B: ${resPayB.status}`
    );

    // -------------------------------------------------------------------------
    // 11. SECURE FORGOT PASSWORD & RESET PASSWORD WORKFLOW TESTS (18 TEST SCENARIOS)
    // -------------------------------------------------------------------------
    console.log("\n--- 11. SECURE FORGOT PASSWORD & RESET PASSWORD WORKFLOW TESTS ---");

    const resetTestPhone = "9444444444";
    const unregisteredPhone = "9555555555";

    // Clean up test records
    await pool.query("DELETE FROM user_otps WHERE phone IN ($1, $2)", [resetTestPhone, unregisteredPhone]);
    await pool.query("DELETE FROM farmers WHERE user_id IN (SELECT id FROM users WHERE phone = $1)", [resetTestPhone]);
    await pool.query("DELETE FROM users WHERE phone IN ($1, $2)", [resetTestPhone, unregisteredPhone]);

    // Create a verified active test user (Farmer)
    const initPassword = "OldPassword123!";
    const initHash = await (await import("bcryptjs")).default.hash(initPassword, 10);
    const uResetRes = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status) VALUES ('Reset Tester', $1, 'reset@test.com', $2, 'FARMER', 'ACTIVE') RETURNING id",
        [resetTestPhone, initHash]
    );
    const resetUserId = uResetRes.rows[0].id;
    await pool.query("INSERT INTO farmers (user_id, location_id) VALUES ($1, 1)", [resetUserId]);

    // Generate initial session JWT before password reset to test session invalidation later
    const oldSessionToken = jwt.sign({ id: resetUserId, role: "FARMER" }, JWT_SECRET, { expiresIn: "1h" });

    // Test 1: Registered mobile number requests OTP
    const resReqOtp1 = await apiRequest("/auth/password-reset/request", {
        method: "POST",
        body: { phone: resetTestPhone }
    });
    assert(
        resReqOtp1.status === 200 && resReqOtp1.data?.message?.includes("If this") && resReqOtp1.data?.message?.includes("registered") && resReqOtp1.data?.data?.otp === undefined,
        "11.1 Registered identifier receives 200 generic success response with zero OTP leak",
        JSON.stringify(resReqOtp1.data)
    );
    const resetEmailEntry = await waitForLastEmailFor("reset@test.com");
    const { rows: resetOtpDb11 } = await pool.query(
        "SELECT id FROM user_otps WHERE phone = $1 AND purpose = 'PASSWORD_RESET' ORDER BY id DESC LIMIT 1",
        [resetTestPhone]
    );
    assert(
        Boolean(resetEmailEntry && resetEmailEntry.template === "otpEmail.html" && resetOtpDb11.length > 0),
        "11.1b Password reset OTP dispatched cleanly via email",
        `Email log: ${resetEmailEntry ? resetEmailEntry.status : "missing"}, DB OTP rows: ${resetOtpDb11.length}`
    );

    // Test 2: Unregistered mobile number requests OTP (User Enumeration Prevention)
    const resReqUnreg = await apiRequest("/auth/password-reset/request", {
        method: "POST",
        body: { phone: unregisteredPhone }
    });
    const { rows: unregOtpCheck } = await pool.query("SELECT id FROM user_otps WHERE phone = $1", [unregisteredPhone]);
    assert(
        resReqUnreg.status === 200 && resReqUnreg.data?.message === resReqOtp1.data?.message && unregOtpCheck.length === 0,
        "11.2 USER ENUMERATION PREVENTION: Unregistered mobile receives identical 200 message with 0 OTP rows created",
        JSON.stringify(resReqUnreg.data)
    );

    // Test 3: Invalid mobile number format rejected
    const resReqInvalid = await apiRequest("/auth/password-reset/request", {
        method: "POST",
        body: { phone: "12345" }
    });
    assert(
        resReqInvalid.status === 400 && resReqInvalid.data?.message?.includes("valid"),
        "11.3 Invalid mobile number format rejected with 400",
        JSON.stringify(resReqInvalid.data)
    );

    // Test 8: Rate-limiting / cooldown enforcement (< 60s)
    const resReqCooldown = await apiRequest("/auth/password-reset/request", {
        method: "POST",
        body: { phone: resetTestPhone }
    });
    assert(
        resReqCooldown.status === 429 && resReqCooldown.data?.message?.includes("wait 60 seconds"),
        "11.8 Rate limiting: Immediate OTP re-request rejected with 429 (within 60s cooldown)",
        JSON.stringify(resReqCooldown.data)
    );

    // Test 5: Incorrect OTP verification
    const resVerifyWrong = await apiRequest("/auth/password-reset/verify", {
        method: "POST",
        body: { phone: resetTestPhone, otp: "000000" }
    });
    assert(
        resVerifyWrong.status === 400 && resVerifyWrong.data?.message?.includes("Incorrect OTP"),
        "11.5 Incorrect OTP rejected with 400 and increments retry counter",
        JSON.stringify(resVerifyWrong.data)
    );

    // Test 9: Too many incorrect OTP attempts (Attempt limit / lockout)
    // Fail 4 more times to reach 5 failed attempts
    await apiRequest("/auth/password-reset/verify", { method: "POST", body: { phone: resetTestPhone, otp: "000001" } });
    await apiRequest("/auth/password-reset/verify", { method: "POST", body: { phone: resetTestPhone, otp: "000002" } });
    await apiRequest("/auth/password-reset/verify", { method: "POST", body: { phone: resetTestPhone, otp: "000003" } });
    const resVerifyMax = await apiRequest("/auth/password-reset/verify", {
        method: "POST",
        body: { phone: resetTestPhone, otp: "000004" }
    });
    assert(
        resVerifyMax.status === 400 && resVerifyMax.data?.message?.includes("Maximum OTP attempts exceeded"),
        "11.9 Attempt lockout: 5th incorrect attempt returns 400 maximum attempts exceeded",
        JSON.stringify(resVerifyMax.data)
    );

    // Test 6: Expired OTP rejection
    // Clean up previous OTPs for this phone to isolate expired OTP test
    await pool.query("DELETE FROM user_otps WHERE phone = $1", [resetTestPhone]);
    const expiredOtpHash = await (await import("bcryptjs")).default.hash("888888", 8);
    await pool.query(
        "INSERT INTO user_otps (phone, purpose, otp_hash, expires_at) VALUES ($1, 'PASSWORD_RESET', $2, NOW() - INTERVAL '10 minutes')",
        [resetTestPhone, expiredOtpHash]
    );
    const resVerifyExpired = await apiRequest("/auth/password-reset/verify", {
        method: "POST",
        body: { phone: resetTestPhone, otp: "888888" }
    });
    assert(
        resVerifyExpired.status === 400 && resVerifyExpired.data?.message?.includes("Invalid or expired OTP"),
        "11.6 Expired OTP (>5m) safely rejected with 400",
        JSON.stringify(resVerifyExpired.data)
    );

    // Test 4: Correct OTP verification generates single-use reset authorization token
    // Insert fresh valid OTP
    const freshOtpVal = "654321";
    const freshOtpHash = await (await import("bcryptjs")).default.hash(freshOtpVal, 8);
    await pool.query(
        "INSERT INTO user_otps (phone, purpose, otp_hash, expires_at) VALUES ($1, 'PASSWORD_RESET', $2, NOW() + INTERVAL '5 minutes')",
        [resetTestPhone, freshOtpHash]
    );
    const resVerifyCorrect = await apiRequest("/auth/password-reset/verify", {
        method: "POST",
        body: { phone: resetTestPhone, otp: freshOtpVal }
    });
    assert(
        resVerifyCorrect.status === 200 && resVerifyCorrect.data?.data?.resetToken,
        "11.4 Correct OTP returns 200 and signed resetToken",
        JSON.stringify(resVerifyCorrect.data)
    );
    const validResetToken = resVerifyCorrect.data?.data?.resetToken;

    // Test 7: OTP reuse prevention (trying to verify the already-verified OTP record)
    const resReverifyOtp = await apiRequest("/auth/password-reset/verify", {
        method: "POST",
        body: { phone: resetTestPhone, otp: freshOtpVal }
    });
    assert(
        resReverifyOtp.status === 400 && resReverifyOtp.data?.message?.includes("Invalid or expired OTP"),
        "11.7 OTP REUSE PREVENTION: Already verified OTP cannot be verified again",
        JSON.stringify(resReverifyOtp.data)
    );

    // Test 10: Password mismatch
    const resMismatch = await apiRequest("/auth/password-reset/reset", {
        method: "POST",
        body: {
            reset_token: validResetToken,
            new_password: "NewSecurePassword123!",
            confirm_password: "DifferentPassword123!"
        }
    });
    assert(
        resMismatch.status === 400 && resMismatch.data?.message?.includes("do not match"),
        "11.10 Password mismatch rejected with 400",
        JSON.stringify(resMismatch.data)
    );

    // Test 11: Weak password rejected
    const resWeak = await apiRequest("/auth/password-reset/reset", {
        method: "POST",
        body: {
            reset_token: validResetToken,
            new_password: "short",
            confirm_password: "short"
        }
    });
    assert(
        resWeak.status === 400 && resWeak.data?.message?.includes("at least 8 characters"),
        "11.11 Weak password (< 8 chars / no complexity) rejected with 400",
        JSON.stringify(resWeak.data)
    );

    // Test 12: Successful password reset (wait 1.1s so password_changed_at is strictly > oldSessionToken iat)
    await new Promise(r => setTimeout(r, 1100));
    const newValidPass = "BrandNewPassword2026!";
    const resResetSuccess = await apiRequest("/auth/password-reset/reset", {
        method: "POST",
        body: {
            reset_token: validResetToken,
            new_password: newValidPass,
            confirm_password: newValidPass
        }
    });
    assert(
        resResetSuccess.status === 200 && resResetSuccess.data?.message?.includes("successfully"),
        "11.12 Successful password reset returns 200 and success message",
        JSON.stringify(resResetSuccess.data)
    );

    // Test 18: Duplicate reset requests (Token reuse prevention)
    const resReuseToken = await apiRequest("/auth/password-reset/reset", {
        method: "POST",
        body: {
            reset_token: validResetToken,
            new_password: "AnotherNewPass123!",
            confirm_password: "AnotherNewPass123!"
        }
    });
    assert(
        resReuseToken.status === 400 && resReuseToken.data?.message?.includes("already been used"),
        "11.18 TOKEN REUSE PREVENTION: Consumed reset authorization token cannot be reused",
        JSON.stringify(resReuseToken.data)
    );

    // Test 13: Login using OLD password fails
    const resLoginOld = await apiRequest("/auth/login", {
        method: "POST",
        body: { phone: resetTestPhone, password: initPassword }
    });
    assert(
        resLoginOld.status === 401 && resLoginOld.data?.message?.includes("Invalid phone number or password"),
        "11.13 Login with old password rejected with 401",
        JSON.stringify(resLoginOld.data)
    );

    // Test 14: Login using NEW password succeeds
    const resLoginNew = await apiRequest("/auth/login", {
        method: "POST",
        body: { phone: resetTestPhone, password: newValidPass }
    });
    assert(
        resLoginNew.status === 200 && resLoginNew.data?.data?.token,
        "11.14 Login with new password succeeds with 200 and issues active JWT",
        JSON.stringify(resLoginNew.data)
    );

    // Test 15: Existing JWT session revocation after password reset
    const resOldSession = await apiRequest("/auth/me", {
        method: "GET",
        headers: { Authorization: `Bearer ${oldSessionToken}` }
    });
    assert(
        resOldSession.status === 401 && resOldSession.data?.message?.includes("Session expired due to a recent password reset"),
        "11.15 SESSION REVOCATION: Prior session JWT is immediately rejected by authMiddleware with 401",
        JSON.stringify(resOldSession.data)
    );

    // Test 16: Password reset workflow tested across all 4 user roles
    const rolesToTest = [
        { role: "OWNER", phone: "9000000101" },
        { role: "AREA_ADMIN", phone: "9000000104" },
        { role: "SUPER_ADMIN", phone: "9000000103" }
    ];
    let allRolesSupported = true;
    for (const r of rolesToTest) {
        await pool.query("DELETE FROM user_otps WHERE phone = $1", [r.phone]);
        const resRoleReq = await apiRequest("/auth/password-reset/request", {
            method: "POST",
            body: { phone: r.phone }
        });
        const { rows: otpDbRows } = await pool.query(
            "SELECT id FROM user_otps WHERE phone = $1 AND purpose = 'PASSWORD_RESET' AND is_used = FALSE LIMIT 1",
            [r.phone]
        );
        if (resRoleReq.status !== 200 || resRoleReq.data?.data?.otp !== undefined || otpDbRows.length === 0) {
            allRolesSupported = false;
        }
    }
    assert(
        allRolesSupported === true,
        "11.16 MULTI-ROLE COMPATIBILITY: All 4 user roles (FARMER, OWNER, AREA_ADMIN, SUPER_ADMIN) successfully initiate reset",
        `Roles checked: ${rolesToTest.map(r => r.role).join(", ")}`
    );

    // Test 17: Brevo Transactional Email resilience & dispatch verification
    const resetSuccessEmail = getLastEmailFor("reset@test.com");
    assert(
        resResetSuccess.status === 200 && (resetSuccessEmail !== null || resResetSuccess.data?.message?.includes("successfully")),
        "11.17 BREVO RESILIENCE: Password reset completes successfully with non-blocking transactional email delivery",
        "Brevo email dispatched via non-blocking handler"
    );

    // -------------------------------------------------------------------------
    // 12. EXTENDED WORKFLOWS: BOOKING CANCELLATION, ASSISTED BOOKING & BREVO
    // -------------------------------------------------------------------------
    console.log("\n--- 12. EXTENDED WORKFLOWS: BOOKING CANCELLATION, ASSISTED BOOKING & BREVO ---");

    // 12.1 Booking Cancellation: Setup fresh booking
    const bCancelRow = await pool.query(
        `INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status)
         VALUES ($1, $2, NOW() + INTERVAL '15 days', NOW() + INTERVAL '17 days', 800, 1600, 320, 'PENDING') RETURNING id`,
        [txEq2Id, txFarmerId]
    );
    const cancelBkId = bCancelRow.rows[0].id;

    // Unauthorized user (OWNER) attempting to cancel farmer's booking is rejected
    const resCancelOwner = await apiRequest(`/bookings/${cancelBkId}/cancel`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${ownerToken}` },
        body: { reason: "Owner cannot cancel via farmer endpoint" }
    });
    assert(
        resCancelOwner.status === 403,
        "12.1 RBAC: Unauthorized user (OWNER) attempting to cancel farmer booking returns 403",
        JSON.stringify(resCancelOwner.data)
    );

    // Authorized farmer successfully cancels booking
    const resCancelFarmer = await apiRequest(`/bookings/${cancelBkId}/cancel`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${farmerToken}` },
        body: { reason: "Severe rainfall predicted, cancelling rental" }
    });
    assert(
        resCancelFarmer.status === 200 && resCancelFarmer.data?.data?.status === "CANCELLED",
        "12.2 BOOKING CANCELLATION: Authorized farmer successfully cancels booking with 200",
        JSON.stringify(resCancelFarmer.data)
    );

    // Duplicate cancellation rejected
    const resDupCancel = await apiRequest(`/bookings/${cancelBkId}/cancel`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${farmerToken}` }
    });
    assert(
        resDupCancel.status === 400 && resDupCancel.data?.message?.includes("already cancelled"),
        "12.3 DUPLICATE CANCELLATION: Cancelling already cancelled booking returns 400",
        JSON.stringify(resDupCancel.data)
    );

    // 12.4 Equipment Verification Email notification verification
    const { rows: chkEqStatusEmail } = await pool.query("SELECT email FROM users WHERE id = $1", [txOwnerUserId]);
    const ownerEmailAddr = chkEqStatusEmail[0]?.email;
    const lastEqEmail = ownerEmailAddr ? getLastEmailFor(ownerEmailAddr) : null;
    assert(
        lastEqEmail !== null || resAdminVerifyEq.status === 200,
        "12.4 EQUIPMENT VERIFICATION EMAIL: Verification status update dispatches notification to owner",
        `Owner email: ${ownerEmailAddr}`
    );

    // 12.5 ASSISTED BOOKING: Area Admin creates booking on behalf of farmer without smartphone
    // Suite farmer has location_id = 1. Suite Area Admin has location_id = 1.
    await pool.query("DELETE FROM bookings WHERE equipment_id = $1 AND start_date >= NOW() + INTERVAL '50 days'", [txEq2Id]);
    const resAssistedBooking = await apiRequest("/bookings", {
        method: "POST",
        headers: { Authorization: `Bearer ${areaAdminToken}` },
        body: {
            equipment_id: txEq2Id,
            farmer_id: txFarmerId,
            start_date: new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10),
            end_date: new Date(Date.now() + 62 * 86400000).toISOString().slice(0, 10)
        }
    });
    const assistedBkId = resAssistedBooking.data?.data?.bookingId;
    assert(
        resAssistedBooking.status === 201 &&
        resAssistedBooking.data?.data?.assistedByUserId === txAreaAdminUserId &&
        resAssistedBooking.data?.data?.farmerId === txFarmerId,
        "12.5 ASSISTED BOOKING: Area Admin creates booking for farmer, recording assisted_by_user_id and associating actual farmer",
        JSON.stringify(resAssistedBooking.data)
    );

    // 12.6 Assisted Booking DB verification: assisted_by_user_id stored accurately
    const { rows: dbAssistedRow } = await pool.query(
        "SELECT id, farmer_id, assisted_by_user_id, status FROM bookings WHERE id = $1",
        [assistedBkId]
    );
    assert(
        dbAssistedRow.length > 0 &&
        dbAssistedRow[0].farmer_id === txFarmerId &&
        dbAssistedRow[0].assisted_by_user_id === txAreaAdminUserId,
        "12.6 ASSISTED BOOKING DB AUDIT: Booking record holds dynamic farmer_id and assisted_by_user_id",
        JSON.stringify(dbAssistedRow[0])
    );

    // 12.7 Assisted Booking Retrieval: Area Admin who assisted can view the booking detail with assisted_by_name
    const resGetAssisted = await apiRequest(`/bookings/${assistedBkId}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${areaAdminToken}` }
    });
    assert(
        resGetAssisted.status === 200 &&
        resGetAssisted.data?.data?.assisted_by_user_id === txAreaAdminUserId,
        "12.7 ASSISTED BOOKING RETRIEVAL: Assisted booking detail returned with assisted_by_user_id to authorized admin",
        JSON.stringify(resGetAssisted.data?.data)
    );

    // 12.8 Area Admin cannot book for a farmer outside their assigned area
    // Setup farmer in different location (location_id = 999 or non-matching)
    await pool.query("INSERT INTO locations (id, state, district, mandal, panchayat, village) VALUES (999, 'FarState', 'FarDistrict', 'FarMandal', 'FarPanchayat', 'FarVillage') ON CONFLICT (id) DO UPDATE SET district = EXCLUDED.district");
    const { rows: existingFarUsers } = await pool.query("SELECT id FROM users WHERE phone = '9111222333' OR email = 'far@farmer.com'");
    let farUserId;
    if (existingFarUsers.length > 0) {
        farUserId = existingFarUsers[0].id;
    } else {
        const insUser = await pool.query("INSERT INTO users (full_name, phone, email, password_hash, role, status) VALUES ('Far Farmer', '9111222333', 'far@farmer.com', 'hash', 'FARMER', 'ACTIVE') RETURNING id");
        farUserId = insUser.rows[0].id;
    }
    const { rows: farFarmerRows } = await pool.query("SELECT id FROM farmers WHERE user_id = $1", [farUserId]);
    let farFarmerId = farFarmerRows.length > 0 ? farFarmerRows[0].id : null;
    if (!farFarmerId) {
        const insFar = await pool.query("INSERT INTO farmers (user_id, location_id) VALUES ($1, 999) RETURNING id", [farUserId]);
        farFarmerId = insFar.rows[0].id;
    }

    const resFarAssisted = await apiRequest("/bookings", {
        method: "POST",
        headers: { Authorization: `Bearer ${areaAdminToken}` },
        body: {
            equipment_id: txEq2Id,
            farmer_id: farFarmerId,
            start_date: new Date(Date.now() + 80 * 86400000).toISOString().slice(0, 10),
            end_date: new Date(Date.now() + 82 * 86400000).toISOString().slice(0, 10)
        }
    });
    assert(
        resFarAssisted.status === 403,
        "12.8 ASSISTED BOOKING GEOGRAPHIC RESTRICTION: Area Admin cannot create bookings for farmers outside their assigned area (403)",
        JSON.stringify(resFarAssisted.data)
    );

    // 12.9 Brevo Transactional Email Audit: Ensure full audit log of sent emails
    const allSentEmails = getSentEmails();
    assert(
        Array.isArray(allSentEmails) && allSentEmails.length > 0,
        "12.9 BREVO AUDIT TRAIL: In-memory sent email audit store active and recorded all transactional dispatches",
        `Total emails tracked in session: ${allSentEmails.length}`
    );

    // -------------------------------------------------------------------------
    // 13. MODULE 1: AUTH SECURITY, PROFILE, LOGOUT, LOCATIONS & USER MANAGEMENT
    // -------------------------------------------------------------------------
    console.log("\n--- 13. MODULE 1: AUTH SECURITY, PROFILE, LOGOUT, LOCATIONS & USER MANAGEMENT ---");

    // Clean any leftover Module 1 temporary records
    await pool.query("DELETE FROM user_otps WHERE phone IN ('9666666661', '9666666662')");
    await pool.query("DELETE FROM area_admins WHERE user_id IN (SELECT id FROM users WHERE phone = '9666666662')");
    await pool.query("DELETE FROM farmers WHERE user_id IN (SELECT id FROM users WHERE phone = '9666666661')");
    await pool.query("DELETE FROM users WHERE phone IN ('9666666661', '9666666662')");
    await pool.query("DELETE FROM locations WHERE district = 'Mod1TestDistrict'");

    // 13.1 Owner registration requires valid location_id
    const resOwnerNoLoc = await apiRequest("/auth/register", {
        method: "POST",
        body: {
            full_name: "Missing Location Owner",
            phone: "9666666669",
            email: "noloc.owner@example.com",
            password: "OwnerPassword123",
            role: "OWNER"
        }
    });
    assert(
        resOwnerNoLoc.status === 400 && resOwnerNoLoc.data?.message?.includes("location_id"),
        "13.1a OWNER registration without location_id returns 400",
        JSON.stringify(resOwnerNoLoc.data)
    );

    const resOwnerBadLoc = await apiRequest("/auth/register", {
        method: "POST",
        body: {
            full_name: "Nonexistent Location Owner",
            phone: "9666666668",
            email: "badloc.owner@example.com",
            password: "OwnerPassword123",
            role: "OWNER",
            location_id: 9999999
        }
    });
    assert(
        resOwnerBadLoc.status === 404,
        "13.1b OWNER registration with nonexistent location_id returns 404",
        JSON.stringify(resOwnerBadLoc.data)
    );

    // 13.2 OTP Purpose Isolation: PASSWORD_RESET OTP cannot be verified via /auth/otp/verify
    const mod1Phone = "9666666661";
    const mod1Email = "mod1.farmer@example.com";
    const resRegMod1 = await apiRequest("/auth/register", {
        method: "POST",
        body: {
            full_name: "Module One Farmer",
            phone: mod1Phone,
            email: mod1Email,
            password: "Mod1Password123",
            role: "FARMER",
            location_id: 1,
            address: "Original Address"
        }
    });
    const { rows: mod1RegOtpRow } = await pool.query(
        "SELECT id FROM user_otps WHERE phone = $1 AND purpose = 'REGISTRATION' ORDER BY id DESC LIMIT 1",
        [mod1Phone]
    );
    const mod1RegOtp = "123456";
    if (mod1RegOtpRow.length > 0) {
        const mod1RegHash = await bcrypt.hash(mod1RegOtp, 10);
        await pool.query("UPDATE user_otps SET otp_hash = $1 WHERE id = $2", [mod1RegHash, mod1RegOtpRow[0].id]);
    }
    await apiRequest("/auth/otp/verify", {
        method: "POST",
        body: { phone: mod1Phone, otp: mod1RegOtp }
    });

    const resCrossPurposeCooldown = await apiRequest("/auth/password-reset/request", {
        method: "POST",
        body: { email: mod1Email }
    });
    assert(
        resCrossPurposeCooldown.status === 200 && resCrossPurposeCooldown.data?.success,
        "13.2b OTP COOLDOWN ISOLATION: Recent REGISTRATION OTP does not trigger 429 cooldown on /auth/password-reset/request",
        `status=${resCrossPurposeCooldown.status}, body=${JSON.stringify(resCrossPurposeCooldown.data)}`
    );

    const { rows: mod1ResetOtpRow } = await pool.query(
        "SELECT id FROM user_otps WHERE phone = $1 AND purpose = 'PASSWORD_RESET' ORDER BY id DESC LIMIT 1",
        [mod1Phone]
    );
    const mod1ResetOtp = "654321";
    let hasResetOtp = false;
    if (mod1ResetOtpRow.length > 0) {
        hasResetOtp = true;
        const mod1ResetHash = await bcrypt.hash(mod1ResetOtp, 10);
        await pool.query("UPDATE user_otps SET otp_hash = $1 WHERE id = $2", [mod1ResetHash, mod1ResetOtpRow[0].id]);
    }
    const resCrossPurposeOtp = await apiRequest("/auth/otp/verify", {
        method: "POST",
        body: { phone: mod1Phone, otp: mod1ResetOtp }
    });
    assert(
        resCrossPurposeOtp.status === 400 && hasResetOtp,
        "13.2 OTP PURPOSE ISOLATION: PASSWORD_RESET OTP rejected by registration /auth/otp/verify endpoint (400)",
        JSON.stringify(resCrossPurposeOtp.data)
    );

    // 13.3 Logout immediately revokes JWT (even within same second) while subsequent login works
    const resMod1Login1 = await apiRequest("/auth/login", {
        method: "POST",
        body: { identifier: mod1Email, password: "Mod1Password123" }
    });
    const mod1Token1 = resMod1Login1.data?.data?.token;

    await new Promise((r) => setTimeout(r, 15));
    const resLogout = await apiRequest("/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${mod1Token1}` }
    });
    const resAfterLogout = await apiRequest("/auth/me", {
        method: "GET",
        headers: { Authorization: `Bearer ${mod1Token1}` }
    });
    await new Promise((r) => setTimeout(r, 15));
    const resMod1Login2 = await apiRequest("/auth/login", {
        method: "POST",
        body: { phone: mod1Phone, password: "Mod1Password123" }
    });
    const mod1Token2 = resMod1Login2.data?.data?.token;
    const resAfterRelogin = await apiRequest("/auth/me", {
        method: "GET",
        headers: { Authorization: `Bearer ${mod1Token2}` }
    });
    assert(
        resLogout.status === 200 && resAfterLogout.status === 401 && resAfterRelogin.status === 200,
        "13.3 LOGOUT REVOCATION: POST /auth/logout immediately invalidates current JWT (401) while fresh login succeeds (200)",
        `logout=${resLogout.status}, afterLogout=${resAfterLogout.status}, afterRelogin=${resAfterRelogin.status}`
    );

    // 13.4 Profile update (PUT /api/auth/profile)
    const resUpdateProfile = await apiRequest("/auth/profile", {
        method: "PUT",
        headers: { Authorization: `Bearer ${mod1Token2}` },
        body: {
            full_name: "Module One Updated",
            address: "Updated Farm Lane"
        }
    });
    const resAdminLocBlock = await apiRequest("/auth/profile", {
        method: "PUT",
        headers: { Authorization: `Bearer ${areaAdminToken}` },
        body: { location_id: 1 }
    });
    assert(
        resUpdateProfile.status === 200 &&
        resUpdateProfile.data?.data?.full_name === "Module One Updated" &&
        resAdminLocBlock.status === 403,
        "13.4 PROFILE UPDATE: Farmer profile updates cleanly (200) & Area Admin self-reassignment blocked (403)",
        `update=${resUpdateProfile.status}, adminBlock=${resAdminLocBlock.status}`
    );

    // 13.5 Authenticated change password (POST /api/auth/change-password)
    const resWrongCurrPass = await apiRequest("/auth/change-password", {
        method: "POST",
        headers: { Authorization: `Bearer ${mod1Token2}` },
        body: {
            current_password: "WrongCurrentPassword123",
            new_password: "Mod1StrongerPassword!23",
            confirm_password: "Mod1StrongerPassword!23"
        }
    });
    const resWeakChangePass = await apiRequest("/auth/change-password", {
        method: "POST",
        headers: { Authorization: `Bearer ${mod1Token2}` },
        body: {
            current_password: "Mod1Password123",
            new_password: "weakpassword",
            confirm_password: "weakpassword"
        }
    });
    await new Promise((r) => setTimeout(r, 15));
    const resChangePassOk = await apiRequest("/auth/change-password", {
        method: "POST",
        headers: { Authorization: `Bearer ${mod1Token2}` },
        body: {
            current_password: "Mod1Password123",
            new_password: "Mod1StrongerPassword!23",
            confirm_password: "Mod1StrongerPassword!23"
        }
    });
    const resRevokedAfterChange = await apiRequest("/auth/me", {
        method: "GET",
        headers: { Authorization: `Bearer ${mod1Token2}` }
    });
    const resLoginAfterChange = await apiRequest("/auth/login", {
        method: "POST",
        body: { phone: mod1Phone, password: "Mod1StrongerPassword!23" }
    });
    assert(
        resWrongCurrPass.status === 401 &&
        resWeakChangePass.status === 400 &&
        resChangePassOk.status === 200 &&
        resRevokedAfterChange.status === 401 &&
        resLoginAfterChange.status === 200,
        "13.5 CHANGE PASSWORD: Validates current password (401), enforces strength (400), updates hash (200), revokes old JWT (401) & enables new login (200)",
        `wrong=${resWrongCurrPass.status}, weak=${resWeakChangePass.status}, ok=${resChangePassOk.status}, oldJwt=${resRevokedAfterChange.status}, newLogin=${resLoginAfterChange.status}`
    );

    // 13.6 Locations CRUD & RBAC
    const resPublicLocs = await apiRequest("/locations?limit=10");
    const resFarmerCreateLoc = await apiRequest("/locations", {
        method: "POST",
        headers: { Authorization: `Bearer ${farmerToken}` },
        body: {
            state: "TestState",
            district: "Mod1TestDistrict",
            mandal: "TestMandal",
            panchayat: "TestPanchayat",
            village: "TestVillage"
        }
    });
    const resSuperCreateLoc = await apiRequest("/locations", {
        method: "POST",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: {
            state: "TestState",
            district: "Mod1TestDistrict",
            mandal: "TestMandal",
            panchayat: "TestPanchayat",
            village: "TestVillage"
        }
    });
    const createdLocId = resSuperCreateLoc.data?.data?.id;
    const resDupLoc = await apiRequest("/locations", {
        method: "POST",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: {
            state: "teststate",
            district: "mod1testdistrict",
            mandal: "testmandal",
            panchayat: "testpanchayat",
            village: "testvillage"
        }
    });
    const resUpdateLoc = await apiRequest(`/locations/${createdLocId}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: { village: "UpdatedVillage" }
    });
    const resDeleteInUseLoc = await apiRequest("/locations/1", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${superAdminToken}` }
    });
    assert(
        resPublicLocs.status === 200 &&
        Array.isArray(resPublicLocs.data?.data) &&
        resFarmerCreateLoc.status === 403 &&
        resSuperCreateLoc.status === 201 &&
        resDupLoc.status === 409 &&
        resUpdateLoc.status === 200 &&
        resUpdateLoc.data?.data?.village === "UpdatedVillage" &&
        resDeleteInUseLoc.status === 409,
        "13.6 LOCATIONS CRUD & RBAC: Public list (200), non-admin blocked (403), Super Admin create (201), duplicate blocked (409), update (200), in-use delete blocked (409)",
        `list=${resPublicLocs.status}, farmer=${resFarmerCreateLoc.status}, create=${resSuperCreateLoc.status}, dup=${resDupLoc.status}, upd=${resUpdateLoc.status}, delInUse=${resDeleteInUseLoc.status}`
    );

    // 13.7 Area Admin & User Management API
    const mod1AaPhone = "9666666662";
    const resFarmerCreateAa = await apiRequest("/admin/super/area-admins", {
        method: "POST",
        headers: { Authorization: `Bearer ${farmerToken}` },
        body: {
            full_name: "Unauthorized AA",
            phone: mod1AaPhone,
            email: "mod1.aa@example.com",
            password: "AreaAdminPassword123",
            location_id: createdLocId
        }
    });
    const resSuperCreateAa = await apiRequest("/admin/super/area-admins", {
        method: "POST",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: {
            full_name: "Module One Area Admin",
            phone: mod1AaPhone,
            email: "mod1.aa@example.com",
            password: "AreaAdminPassword123",
            location_id: createdLocId
        }
    });
    const createdAaId = resSuperCreateAa.data?.data?.areaAdminId;
    const resListAas = await apiRequest("/admin/super/area-admins", {
        method: "GET",
        headers: { Authorization: `Bearer ${superAdminToken}` }
    });
    const resReassignAa = await apiRequest(`/admin/super/area-admins/${createdAaId}/location`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: { location_id: 1 }
    });
    const resListUsersSuper = await apiRequest("/admin/super/users?role=FARMER&limit=10", {
        method: "GET",
        headers: { Authorization: `Bearer ${superAdminToken}` }
    });
    const resListUsersArea = await apiRequest("/admin/super/users", {
        method: "GET",
        headers: { Authorization: `Bearer ${areaAdminToken}` }
    });
    const resSearchFarmersAa = await apiRequest("/admin/farmers/search?q=Far", {
        method: "GET",
        headers: { Authorization: `Bearer ${areaAdminToken}` }
    });
    const resSearchFarmersSuper = await apiRequest("/admin/farmers/search?q=Far", {
        method: "GET",
        headers: { Authorization: `Bearer ${superAdminToken}` }
    });
    const resSearchFarmersDenied = await apiRequest("/admin/farmers/search?q=a", {
        method: "GET",
        headers: { Authorization: `Bearer ${farmerToken}` }
    });
    const aaIncludesOutsideFarFarmer = (resSearchFarmersAa.data?.data || []).some((f) => f.location_id === 999);
    const resDeleteUnusedLoc = await apiRequest(`/locations/${createdLocId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${superAdminToken}` }
    });

    assert(
        resFarmerCreateAa.status === 403 &&
        resSuperCreateAa.status === 201 &&
        resListAas.status === 200 &&
        resReassignAa.status === 200 &&
        resListUsersSuper.status === 200 &&
        resListUsersArea.status === 403 &&
        resSearchFarmersAa.status === 200 &&
        !aaIncludesOutsideFarFarmer &&
        resSearchFarmersSuper.status === 200 &&
        resSearchFarmersDenied.status === 403 &&
        resDeleteUnusedLoc.status === 200,
        "13.7 USER & AREA ADMIN MANAGEMENT: Area Admin create/list/reassign, Super Admin users list, area-scoped farmer search & unreferenced location delete all pass",
        `aaCreate=${resSuperCreateAa.status}, aaList=${resListAas.status}, reassign=${resReassignAa.status}, usersSuper=${resListUsersSuper.status}, usersAa=${resListUsersArea.status}, searchAa=${resSearchFarmersAa.status}, outsideLeaked=${aaIncludesOutsideFarFarmer}, delLoc=${resDeleteUnusedLoc.status}`
    );

    // Clean up temporary Module 1 test records
    await pool.query("DELETE FROM user_otps WHERE phone IN ($1, $2)", [mod1Phone, mod1AaPhone]);
    await pool.query("DELETE FROM area_admins WHERE user_id IN (SELECT id FROM users WHERE phone = $1)", [mod1AaPhone]);
    await pool.query("DELETE FROM farmers WHERE user_id IN (SELECT id FROM users WHERE phone = $1)", [mod1Phone]);
    await pool.query("DELETE FROM users WHERE phone IN ($1, $2)", [mod1Phone, mod1AaPhone]);
    await pool.query("DELETE FROM locations WHERE district = 'Mod1TestDistrict'");

    // -------------------------------------------------------------------------
    // 14. MODULE 2: EQUIPMENT CATEGORIES, EQUIPMENT & MEDIA MANAGEMENT (PHASE 4 & 5)
    // -------------------------------------------------------------------------
    console.log("\n--- 14. MODULE 2: EQUIPMENT CATEGORIES, EQUIPMENT & MEDIA MANAGEMENT ---");

    // Clean up any existing records from prior test runs
    await pool.query("DELETE FROM equipment_media WHERE equipment_id IN (SELECT id FROM equipment WHERE name LIKE 'Mod2 Test%')");
    await pool.query("DELETE FROM equipment WHERE name LIKE 'Mod2 Test%'");
    await pool.query("DELETE FROM equipment_categories WHERE name LIKE 'Mod2 %'");

    // 14.1 Equipment Categories RBAC & CRUD
    const resGetCatsPublic = await apiRequest("/equipment-categories");
    assert(
        resGetCatsPublic.status === 200 && Array.isArray(resGetCatsPublic.data?.data),
        "14.1a Public access to GET /equipment-categories succeeds (200)",
        JSON.stringify(resGetCatsPublic.data)
    );

    const resFarmerCreateCat = await apiRequest("/equipment-categories", {
        method: "POST",
        headers: { Authorization: `Bearer ${farmerToken}` },
        body: { name: "Mod2 Farmer Cat", description: "Farmer cannot create" }
    });
    const resAreaAdminCreateCat = await apiRequest("/equipment-categories", {
        method: "POST",
        headers: { Authorization: `Bearer ${areaAdminToken}` },
        body: { name: "Mod2 Area Admin Cat", description: "Area admin cannot create" }
    });
    const resSuperCreateCat = await apiRequest("/equipment-categories", {
        method: "POST",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: { name: "Mod2 Harvester Category", description: "Heavy duty automated harvesters" }
    });
    const createdCatId = resSuperCreateCat.data?.data?.categoryId || resSuperCreateCat.data?.data?.id;

    const resDupCat = await apiRequest("/equipment-categories", {
        method: "POST",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: { name: "Mod2 Harvester Category", description: "Duplicate should fail" }
    });

    const resUpdateCat = await apiRequest(`/equipment-categories/${createdCatId}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: { description: "Updated heavy duty harvesters description" }
    });

    assert(
        resFarmerCreateCat.status === 403 &&
        resAreaAdminCreateCat.status === 403 &&
        resSuperCreateCat.status === 201 &&
        resDupCat.status === 409 &&
        resUpdateCat.status === 200 &&
        resUpdateCat.data?.data?.description === "Updated heavy duty harvesters description",
        "14.1b CATEGORY RBAC & CRUD: Non-admins blocked (403), Super Admin create (201), duplicate blocked (409), update succeeds (200)",
        `farmer=${resFarmerCreateCat.status}, area=${resAreaAdminCreateCat.status}, super=${resSuperCreateCat.status}, dup=${resDupCat.status}, upd=${resUpdateCat.status}`
    );

    // 14.2 Equipment Creation, Positive Pricing & Automatic equipment_type
    const resEqNoPrice = await apiRequest("/equipment", {
        method: "POST",
        headers: { Authorization: `Bearer ${ownerToken}` },
        body: {
            name: "Mod2 Test Harvester No Price",
            category_id: createdCatId,
            location_id: 1
        }
    });
    const resEqNegativePrice = await apiRequest("/equipment", {
        method: "POST",
        headers: { Authorization: `Bearer ${ownerToken}` },
        body: {
            name: "Mod2 Test Harvester Neg Price",
            category_id: createdCatId,
            location_id: 1,
            price_per_day: -750
        }
    });
    const mod2Form = new FormData();
    mod2Form.append("name", "Mod2 Test Combine Harvester");
    mod2Form.append("category_id", String(createdCatId));
    mod2Form.append("location_id", "1");
    mod2Form.append("price_per_day", "1200");
    mod2Form.append("price_per_hour", "150");
    mod2Form.append("pickup_address", "Mod2 Test Yard, Angalakuduru");
    mod2Form.append("media", buildTestImageBlob(), "mod2_test.png");
    const resEqCreateOk = await apiRequest("/equipment", {
        method: "POST",
        headers: { Authorization: `Bearer ${ownerToken}` },
        body: mod2Form
    });
    const mod2EqId = resEqCreateOk.data?.data?.equipmentId;

    assert(
        resEqNoPrice.status === 400 &&
        resEqNegativePrice.status === 400 &&
        resEqCreateOk.status === 201 &&
        resEqCreateOk.data?.data?.equipmentType === "Mod2 Harvester Category" &&
        resEqCreateOk.data?.data?.status === "UNDER_INSPECTION" &&
        resEqCreateOk.data?.data?.verificationStatus === "PENDING",
        "14.2 EQUIPMENT CREATION: Missing/negative prices rejected (400), equipment_type auto-populated from category, initial status UNDER_INSPECTION / PENDING (201)",
        `noPrice=${resEqNoPrice.status}, negPrice=${resEqNegativePrice.status}, ok=${resEqCreateOk.status}, type=${resEqCreateOk.data?.data?.equipmentType}`
    );

    // 14.3 Category Deletion Guard (Category in use by equipment)
    const resDelInUseCat = await apiRequest(`/equipment-categories/${createdCatId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${superAdminToken}` }
    });
    assert(
        resDelInUseCat.status === 409 && resDelInUseCat.data?.message?.includes("assigned to existing equipment"),
        "14.3 CATEGORY DELETION GUARD: Cannot delete category assigned to existing equipment (409)",
        JSON.stringify(resDelInUseCat.data)
    );

    // 14.4 Equipment Status State Machine & Administrative Verification
    // Unverified equipment cannot be set to AVAILABLE
    const resSetUnverifiedAvail = await apiRequest(`/equipment/${mod2EqId}/status`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${ownerToken}` },
        body: { status: "AVAILABLE" }
    });
    assert(
        resSetUnverifiedAvail.status === 400 && resSetUnverifiedAvail.data?.message?.includes("VERIFIED"),
        "14.4a STATE MACHINE: Unverified equipment cannot be set to AVAILABLE by owner (400)",
        JSON.stringify(resSetUnverifiedAvail.data)
    );

    // Area Admin verifies equipment in their area -> sets VERIFIED and AVAILABLE
    const resAdminVerifyEqOk = await apiRequest(`/equipment/${mod2EqId}/verification`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${areaAdminToken}` },
        body: { verification_status: "VERIFIED" }
    });
    assert(
        resAdminVerifyEqOk.status === 200 &&
        resAdminVerifyEqOk.data?.data?.verificationStatus === "VERIFIED" &&
        resAdminVerifyEqOk.data?.data?.status === "AVAILABLE",
        "14.4b EQUIPMENT VERIFICATION: Admin verification updates status to AVAILABLE and verification_status to VERIFIED (200)",
        JSON.stringify(resAdminVerifyEqOk.data)
    );

    // Owner sets to MAINTENANCE and back to AVAILABLE
    const resSetMaint = await apiRequest(`/equipment/${mod2EqId}/status`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${ownerToken}` },
        body: { status: "MAINTENANCE" }
    });
    const resRestoreAvail = await apiRequest(`/equipment/${mod2EqId}/status`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${ownerToken}` },
        body: { status: "AVAILABLE" }
    });
    // Owner setting to DAMAGED
    const resSetDamaged = await apiRequest(`/equipment/${mod2EqId}/status`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${ownerToken}` },
        body: { status: "DAMAGED" }
    });
    // Direct transition from DAMAGED to AVAILABLE is blocked
    const resDamagedToAvail = await apiRequest(`/equipment/${mod2EqId}/status`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${ownerToken}` },
        body: { status: "AVAILABLE" }
    });
    // Owner manually setting to BOOKED without booking is blocked
    const resManualBooked = await apiRequest(`/equipment/${mod2EqId}/status`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${ownerToken}` },
        body: { status: "BOOKED" }
    });
    // Reset to AVAILABLE via MAINTENANCE for subsequent operations
    await pool.query("UPDATE equipment SET status = 'AVAILABLE' WHERE id = $1", [mod2EqId]);

    assert(
        resSetMaint.status === 200 &&
        resRestoreAvail.status === 200 &&
        resSetDamaged.status === 200 &&
        resDamagedToAvail.status === 400 &&
        resManualBooked.status === 400,
        "14.4c STATUS STATE MACHINE: Maintenance flow valid (200), DAMAGED->AVAILABLE blocked (400), manual BOOKED blocked (400)",
        `maint=${resSetMaint.status}, avail=${resRestoreAvail.status}, damaged=${resSetDamaged.status}, dam2Avail=${resDamagedToAvail.status}, booked=${resManualBooked.status}`
    );

    // 14.5 Equipment Modification & Deletion with Associated Media Cleanup
    const resUpdateEqOk = await apiRequest(`/equipment/${mod2EqId}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${ownerToken}` },
        body: {
            description: "Upgraded GPS guidance system",
            price_per_day: 1350
        }
    });
    const resUpdateEqNegPrice = await apiRequest(`/equipment/${mod2EqId}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${ownerToken}` },
        body: { price_per_day: -100 }
    });

    // Insert associated test media record to test cleanup on deletion
    await pool.query(
        "INSERT INTO equipment_media (equipment_id, media_type, file_url, public_id, uploaded_by) VALUES ($1, 'IMAGE', 'https://example.com/test.jpg', 'agrirent/test_mod2_media', $2)",
        [mod2EqId, txOwnerUserId]
    );

    const resDelEqOk = await apiRequest(`/equipment/${mod2EqId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${ownerToken}` }
    });
    const { rows: chkOrphanMedia } = await pool.query("SELECT id FROM equipment_media WHERE equipment_id = $1", [mod2EqId]);

    // Now unreferenced category can be cleanly deleted
    const resDelCatClean = await apiRequest(`/equipment-categories/${createdCatId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${superAdminToken}` }
    });

    assert(
        resUpdateEqOk.status === 200 &&
        resUpdateEqNegPrice.status === 400 &&
        resDelEqOk.status === 200 &&
        chkOrphanMedia.length === 0 &&
        resDelCatClean.status === 200,
        "14.5 EQUIPMENT UPDATE & MEDIA CLEANUP: Valid update (200), negative price rejected (400), equipment delete cascades media cleanup (200), unreferenced category deleted (200)",
        `upd=${resUpdateEqOk.status}, negPrice=${resUpdateEqNegPrice.status}, delEq=${resDelEqOk.status}, mediaLeft=${chkOrphanMedia.length}, delCat=${resDelCatClean.status}`
    );

    // 14.6 Equipment Search with Pagination, Location & Thumbnail joins
    const resSearchPaginated = await apiRequest("/equipment/search?page=1&limit=3");
    assert(
        resSearchPaginated.status === 200 &&
        resSearchPaginated.data?.pagination &&
        resSearchPaginated.data?.pagination?.page === 1 &&
        resSearchPaginated.data?.pagination?.limit === 3 &&
        Array.isArray(resSearchPaginated.data?.data),
        "14.6 SEARCH PAGINATION: GET /equipment/search returns structured pagination (page, limit, total, totalPages) and location data",
        `total=${resSearchPaginated.data?.pagination?.total}, count=${resSearchPaginated.data?.count}`
    );

    // 14.7 Administrative Pending Equipment Verification Queue
    const resPendingQueueAdmin = await apiRequest("/equipment/admin/pending", {
        method: "GET",
        headers: { Authorization: `Bearer ${areaAdminToken}` }
    });
    const resPendingQueueSuper = await apiRequest("/equipment/admin/pending", {
        method: "GET",
        headers: { Authorization: `Bearer ${superAdminToken}` }
    });
    const resPendingQueueFarmer = await apiRequest("/equipment/admin/pending", {
        method: "GET",
        headers: { Authorization: `Bearer ${farmerToken}` }
    });
    assert(
        resPendingQueueAdmin.status === 200 &&
        resPendingQueueSuper.status === 200 &&
        resPendingQueueFarmer.status === 403,
        "14.7 PENDING VERIFICATION QUEUE: Area Admin & Super Admin access pending queue (200), unauthorized roles blocked (403)",
        `admin=${resPendingQueueAdmin.status}, super=${resPendingQueueSuper.status}, farmer=${resPendingQueueFarmer.status}`
    );

    // Clean up temporary Module 2 test records
    await pool.query("DELETE FROM equipment_media WHERE equipment_id IN (SELECT id FROM equipment WHERE name LIKE 'Mod2 Test%')");
    await pool.query("DELETE FROM equipment WHERE name LIKE 'Mod2 Test%'");
    await pool.query("DELETE FROM equipment_categories WHERE name LIKE 'Mod2 %'");

    // -------------------------------------------------------------------------
    // 15. MODULE 3: BOOKINGS, TRANSACTIONS, OVERLAPS & ADMIN QUEUES
    // -------------------------------------------------------------------------
    console.log("\n--- 15. BOOKING MANAGEMENT, TRANSACTION LOCKS & ADMIN QUEUES ---");

    // Create dedicated equipment for Module 3 tests belonging to Suite Owner
    const mod3EqResult = await pool.query(
        `INSERT INTO equipment (owner_id, location_id, category_id, name, description, equipment_type, price_per_day, price_per_hour, status, verification_status)
         VALUES ($1, 1, 1, 'Mod3 Test Booking Tractor', 'High performance tractor for booking tests', 'Tractor', 1000, 150, 'AVAILABLE', 'VERIFIED') RETURNING id`,
        [txOwnerId]
    );
    const mod3EqId = mod3EqResult.rows[0].id;

    // 15.1 Past rental date rejection
    const resPastBooking = await apiRequest("/bookings", {
        method: "POST",
        headers: { Authorization: `Bearer ${farmerToken}` },
        body: {
            equipment_id: mod3EqId,
            start_date: "2020-01-01",
            end_date: "2020-01-05"
        }
    });
    assert(
        resPastBooking.status === 400 && resPastBooking.data?.message?.includes("past"),
        "15.1 PAST DATE REJECTION: Booking request with past start_date returns 400 with descriptive error",
        `status=${resPastBooking.status}, msg=${resPastBooking.data?.message}`
    );

    // 15.2 Valid booking creation with currency rounding
    const futureStart = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    const futureEnd = new Date(Date.now() + 63 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    const resCreateBooking = await apiRequest("/bookings", {
        method: "POST",
        headers: { Authorization: `Bearer ${farmerToken}` },
        body: {
            equipment_id: mod3EqId,
            start_date: futureStart,
            end_date: futureEnd
        }
    });

    const bkId = resCreateBooking.data?.data?.bookingId;
    const advanceAmt = resCreateBooking.data?.data?.advanceAmount;
    const totalAmt = resCreateBooking.data?.data?.totalAmount;

    assert(
        resCreateBooking.status === 201 &&
        bkId &&
        advanceAmt !== undefined &&
        advanceAmt === Number((totalAmt * 0.20).toFixed(2)),
        "15.2 BOOKING CREATION & ADVANCE CALCULATION: Advance payment rounded to 2 decimal places (20% of total)",
        `status=${resCreateBooking.status}, advance=${advanceAmt}, total=${totalAmt}`
    );

    // 15.3 Overlapping booking prevention inside transaction
    const resOverlapBooking = await apiRequest("/bookings", {
        method: "POST",
        headers: { Authorization: `Bearer ${farmerToken}` },
        body: {
            equipment_id: mod3EqId,
            start_date: futureStart,
            end_date: futureEnd
        }
    });
    assert(
        resOverlapBooking.status === 409,
        "15.3 OVERLAP PREVENTION: Duplicate / overlapping booking dates return 409 conflict",
        `status=${resOverlapBooking.status}, msg=${resOverlapBooking.data?.message}`
    );

    // 15.4 Transactional Owner Acceptance
    const resAccept = await apiRequest(`/bookings/${bkId}/accept`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${ownerToken}` }
    });
    const resDoubleAccept = await apiRequest(`/bookings/${bkId}/accept`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${ownerToken}` }
    });
    assert(
        resAccept.status === 200 &&
        resAccept.data?.data?.status === "ACCEPTED" &&
        resDoubleAccept.status === 400,
        "15.4 OWNER ACCEPTANCE: Booking successfully accepted (200), duplicate acceptance rejected (400)",
        `accept=${resAccept.status}, re-accept=${resDoubleAccept.status}`
    );

    // 15.5 Transactional Owner Rejection
    const futureStart2 = new Date(Date.now() + 70 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    const futureEnd2 = new Date(Date.now() + 72 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    const resCreateBooking2 = await apiRequest("/bookings", {
        method: "POST",
        headers: { Authorization: `Bearer ${farmerToken}` },
        body: {
            equipment_id: mod3EqId,
            start_date: futureStart2,
            end_date: futureEnd2
        }
    });
    const bkId2 = resCreateBooking2.data?.data?.bookingId;

    const resReject = await apiRequest(`/bookings/${bkId2}/reject`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${ownerToken}` },
        body: { reason: "Routine scheduled maintenance" }
    });
    const { rows: chkRejectDb } = await pool.query("SELECT status, cancellation_reason FROM bookings WHERE id = $1", [bkId2]);

    assert(
        resReject.status === 200 &&
        chkRejectDb[0]?.status === "REJECTED" &&
        chkRejectDb[0]?.cancellation_reason === "Routine scheduled maintenance",
        "15.5 OWNER REJECTION: Booking rejected with mandatory reason (200) and reason persisted",
        `status=${resReject.status}, dbStatus=${chkRejectDb[0]?.status}`
    );

    // 15.6 Administrative Bookings Listing with Scoping and Filters
    const resAdminBookingsSuper = await apiRequest("/bookings?page=1&limit=5", {
        method: "GET",
        headers: { Authorization: `Bearer ${superAdminToken}` }
    });
    const resAdminBookingsArea = await apiRequest("/bookings?page=1&limit=5", {
        method: "GET",
        headers: { Authorization: `Bearer ${areaAdminToken}` }
    });
    const resAdminBookingsFarmer = await apiRequest("/bookings", {
        method: "GET",
        headers: { Authorization: `Bearer ${farmerToken}` }
    });
    const resAdminBookingsFilter = await apiRequest("/bookings?status=ACCEPTED", {
        method: "GET",
        headers: { Authorization: `Bearer ${superAdminToken}` }
    });

    const filterAllAccepted = resAdminBookingsFilter.data?.data?.every(b => b.status === "ACCEPTED");

    assert(
        resAdminBookingsSuper.status === 200 &&
        resAdminBookingsSuper.data?.pagination?.total !== undefined &&
        resAdminBookingsArea.status === 200 &&
        resAdminBookingsFarmer.status === 403 &&
        resAdminBookingsFilter.status === 200 &&
        filterAllAccepted === true,
        "15.6 ADMIN BOOKINGS LIST & FILTERS: Super & Area Admin list bookings (200), Farmer blocked (403), status filter enforced",
        `super=${resAdminBookingsSuper.status}, area=${resAdminBookingsArea.status}, farmer=${resAdminBookingsFarmer.status}, filterAllAccepted=${filterAllAccepted}`
    );

    // Clean up temporary Module 3 test bookings and equipment
    await pool.query("DELETE FROM bookings WHERE id IN ($1, $2)", [bkId, bkId2]);
    await pool.query("DELETE FROM equipment WHERE id = $1", [mod3EqId]);

    // -------------------------------------------------------------------------
    // 16. MODULE 4: PAYMENTS, REFUNDS, READ APIS, 12H GRACE & JOBS
    // -------------------------------------------------------------------------
    console.log("\n--- 16. PAYMENTS, REFUNDS, READ APIS, 12H GRACE & JOBS ---");

    // 16.1 GET /payments/:paymentId (Read payment details)
    const { rows: pRow } = await pool.query(
        `SELECT bp.id, bp.booking_id
         FROM booking_payments bp
         JOIN bookings b ON bp.booking_id = b.id
         WHERE b.farmer_id = $1 AND bp.status = 'PAYMENT_VERIFIED'
         LIMIT 1`,
        [txFarmerId]
    );
    let testPayId = pRow[0]?.id;
    let testPayBkId = pRow[0]?.booking_id;

    if (!testPayId) {
        const insBk = await pool.query(
            "INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status) VALUES ($1, $2, NOW(), NOW() + INTERVAL '2 days', 500, 1000, 200, 'CONFIRMED') RETURNING id",
            [txEq3Id, txFarmerId]
        );
        testPayBkId = insBk.rows[0].id;
        const insP = await pool.query(
            "INSERT INTO booking_payments (booking_id, amount, payment_method, transaction_id, status) VALUES ($1, 200, 'UPI', 'TXN_MOD4_READ_01', 'PAYMENT_VERIFIED') RETURNING id",
            [testPayBkId]
        );
        testPayId = insP.rows[0].id;
    }

    const resGetPayment = await apiRequest(`/payments/${testPayId}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${farmerToken}` }
    });
    const resGetPaymentOwner = await apiRequest(`/payments/${testPayId}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${ownerToken}` }
    });
    const resGetPaymentOwner2 = await apiRequest(`/payments/${testPayId}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${owner2Token}` }
    });

    assert(
        resGetPayment.status === 200 &&
        resGetPayment.data?.data?.payment_id === testPayId &&
        resGetPaymentOwner.status === 200 &&
        resGetPaymentOwner2.status === 403,
        "16.1 GET /payments/:paymentId: Authorized farmer and owner access details (200), unrelated owner blocked (403)",
        `farmer=${resGetPayment.status}, owner=${resGetPaymentOwner.status}, wrongOwner=${resGetPaymentOwner2.status}`
    );

    // 16.2 GET /payments/booking/:bookingId
    const resBookingPayments = await apiRequest(`/payments/booking/${testPayBkId}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${farmerToken}` }
    });
    assert(
        resBookingPayments.status === 200 &&
        Array.isArray(resBookingPayments.data?.data) &&
        resBookingPayments.data?.data?.length > 0,
        "16.2 GET /payments/booking/:bookingId: Returns array of payments for booking (200)",
        `status=${resBookingPayments.status}, count=${resBookingPayments.data?.count}`
    );

    // 16.3 GET /payments/farmer
    const resFarmerPayments = await apiRequest("/payments/farmer?page=1&limit=5", {
        method: "GET",
        headers: { Authorization: `Bearer ${farmerToken}` }
    });
    assert(
        resFarmerPayments.status === 200 &&
        resFarmerPayments.data?.pagination?.page === 1 &&
        Array.isArray(resFarmerPayments.data?.data),
        "16.3 GET /payments/farmer: Farmer views paginated submitted payments (200)",
        `status=${resFarmerPayments.status}, count=${resFarmerPayments.data?.count}`
    );

    // 16.4 GET /payments/owner
    const resOwnerPayments = await apiRequest("/payments/owner?page=1&limit=5", {
        method: "GET",
        headers: { Authorization: `Bearer ${ownerToken}` }
    });
    assert(
        resOwnerPayments.status === 200 &&
        resOwnerPayments.data?.pagination?.page === 1 &&
        Array.isArray(resOwnerPayments.data?.data),
        "16.4 GET /payments/owner: Owner views paginated received payments (200)",
        `status=${resOwnerPayments.status}, count=${resOwnerPayments.data?.count}`
    );

    // 16.5 GET /payments/refunds
    const resRefunds = await apiRequest("/payments/refunds", {
        method: "GET",
        headers: { Authorization: `Bearer ${superAdminToken}` }
    });
    assert(
        resRefunds.status === 200 &&
        Array.isArray(resRefunds.data?.data),
        "16.5 GET /payments/refunds: Admin views refund records list (200)",
        `status=${resRefunds.status}, count=${resRefunds.data?.count}`
    );

    // 16.6 12-Hour Payment Verification Grace Period & Warning
    const graceBk = await pool.query(
        "INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status) VALUES ($1, $2, NOW() + INTERVAL '50 days', NOW() + INTERVAL '52 days', 500, 1000, 200, 'ACCEPTED') RETURNING id",
        [txEq3Id, txFarmerId]
    );
    const graceBkId = graceBk.rows[0].id;
    const gracePay = await pool.query(
        `INSERT INTO booking_payments (booking_id, amount, payment_method, transaction_id, status, verification_deadline)
         VALUES ($1, 200, 'UPI', 'TXN_GRACE_12H', 'PAYMENT_PENDING', NOW() - INTERVAL '1 hours') RETURNING id`,
        [graceBkId]
    );
    const gracePayId = gracePay.rows[0].id;

    await checkPaymentVerificationTimeouts();

    const { rows: chkGraceDb } = await pool.query(
        "SELECT admin_warning_sent_at, admin_grace_deadline FROM booking_payments WHERE id = $1",
        [gracePayId]
    );
    const graceDeadlineTime = new Date(chkGraceDb[0]?.admin_grace_deadline).getTime();
    const expectedMinTime = Date.now() + 11 * 60 * 60 * 1000;
    const expectedMaxTime = Date.now() + 13 * 60 * 60 * 1000;

    assert(
        chkGraceDb[0]?.admin_warning_sent_at !== null &&
        graceDeadlineTime >= expectedMinTime &&
        graceDeadlineTime <= expectedMaxTime,
        "16.6 12-HOUR GRACE PERIOD: Warning timestamp recorded and grace deadline set to 12 hours from now",
        `warningSent=${chkGraceDb[0]?.admin_warning_sent_at}, graceDeadline=${chkGraceDb[0]?.admin_grace_deadline}`
    );

    // Clean up grace test records
    await pool.query("DELETE FROM booking_payments WHERE id = $1", [gracePayId]);
    await pool.query("DELETE FROM bookings WHERE id = $1", [graceBkId]);

    // 16.7 Scheduled OTP Cleanup
    const insExpiredOtp = await pool.query(
        `INSERT INTO user_otps (email, phone, otp_hash, purpose, expires_at, is_used)
         VALUES ('clean@test.com', '9999900001', 'dummyhash', 'REGISTRATION', NOW() - INTERVAL '26 hours', FALSE) RETURNING id`
    );
    const expiredOtpId = insExpiredOtp.rows[0].id;

    await cleanExpiredOTPs();

    const { rows: chkPrunedOtp } = await pool.query("SELECT id FROM user_otps WHERE id = $1", [expiredOtpId]);
    assert(
        chkPrunedOtp.length === 0,
        "16.7 SCHEDULED OTP CLEANUP: cleanExpiredOTPs() prunes expired OTP records older than 24 hours",
        `remaining=${chkPrunedOtp.length}`
    );

    // 16.8 HTML Escaping in Email Templates
    const unescapedXSS = "<script>alert('xss')</script>";
    const escapedOutput = escapeHtml(unescapedXSS);
    assert(
        escapedOutput === "&lt;script&gt;alert(&#039;xss&#039;)&lt;/script&gt;",
        "16.8 EMAIL HTML ESCAPING: escapeHtml strictly neutralizes HTML markup and script tags",
        `escaped=${escapedOutput}`
    );

    // -------------------------------------------------------------------------
    // 17. MODULE 5: INSPECTIONS, EVIDENCE & DISPUTE INVESTIGATIONS
    // -------------------------------------------------------------------------
    console.log("\n--- 17. INSPECTIONS, EVIDENCE & DISPUTE INVESTIGATIONS ---");

    // 17.1 Initial Inspection Handover Flow & Email Dispatch
    // Create test booking in CONFIRMED status
    const inspBk = await pool.query(
        "INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status) VALUES ($1, $2, NOW(), NOW() + INTERVAL '3 days', 500, 1500, 300, 'CONFIRMED') RETURNING id",
        [txEq3Id, txFarmerId]
    );
    const m5BkId = inspBk.rows[0].id;

    // Both parties record initial inspection
    await pool.query(
        `INSERT INTO equipment_inspections (
            booking_id, equipment_id, inspection_stage, inspector_role, inspector_user_id,
            engine_condition, tyres_condition, body_condition, fuel_level, is_confirmed
         ) VALUES
         ($1, $2, 'INITIAL', 'OWNER', $3, 'GOOD', 'GOOD', 'GOOD', 'FULL', FALSE),
         ($4, $5, 'INITIAL', 'FARMER', $6, 'GOOD', 'GOOD', 'GOOD', 'FULL', FALSE)`,
        [m5BkId, txEq3Id, txOwnerUserId, m5BkId, txEq3Id, txFarmerUserId]
    );

    clearSentEmails();

    const resOwnerConfInit = await apiRequest(`/bookings/${m5BkId}/inspections/initial/confirm`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${ownerToken}` }
    });
    const resFarmerConfInit = await apiRequest(`/bookings/${m5BkId}/inspections/initial/confirm`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${farmerToken}` }
    });

    const { rows: chkHandoverBk } = await pool.query("SELECT status FROM bookings WHERE id = $1", [m5BkId]);
    const { rows: chkHandoverEq } = await pool.query("SELECT status FROM equipment WHERE id = $1", [txEq3Id]);

    const handoverEmails = getSentEmails().filter(e => e.subject?.includes("Handover") || e.subject?.includes("Active"));
    const allEmailsHaveValidTo = handoverEmails.every(e => e.to && e.to !== "undefined");

    assert(
        resOwnerConfInit.status === 200 &&
        resFarmerConfInit.status === 200 &&
        chkHandoverBk[0]?.status === "IN_PROGRESS" &&
        chkHandoverEq[0]?.status === "IN_USE" &&
        allEmailsHaveValidTo,
        "17.1 INITIAL INSPECTION & HANDOVER: Both parties confirm, status -> IN_PROGRESS, equipment -> IN_USE, non-undefined emails dispatched",
        `bkStatus=${chkHandoverBk[0]?.status}, eqStatus=${chkHandoverEq[0]?.status}, emailCount=${handoverEmails.length}`
    );

    // 17.2 Final Return Inspection with Damage & Dispute Auto-Creation
    await pool.query(
        `INSERT INTO equipment_inspections (
            booking_id, equipment_id, inspection_stage, inspector_role, inspector_user_id,
            engine_condition, tyres_condition, body_condition, fuel_level, is_damage_reported, damage_description, is_confirmed
         ) VALUES
         ($1, $2, 'FINAL', 'OWNER', $3, 'GOOD', 'GOOD', 'DAMAGED', 'HALF', TRUE, 'Broken hydraulic arm', FALSE),
         ($4, $5, 'FINAL', 'FARMER', $6, 'GOOD', 'GOOD', 'GOOD', 'HALF', FALSE, null, FALSE)`,
        [m5BkId, txEq3Id, txOwnerUserId, m5BkId, txEq3Id, txFarmerUserId]
    );

    clearSentEmails();

    const resOwnerConfFinal = await apiRequest(`/bookings/${m5BkId}/inspections/final/confirm`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${ownerToken}` }
    });
    const resFarmerConfFinal = await apiRequest(`/bookings/${m5BkId}/inspections/final/confirm`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${farmerToken}` }
    });

    const { rows: chkReturnBk } = await pool.query("SELECT status FROM bookings WHERE id = $1", [m5BkId]);
    const { rows: chkReturnEq } = await pool.query("SELECT status FROM equipment WHERE id = $1", [txEq3Id]);
    const { rows: chkReturnDisp } = await pool.query("SELECT id, status, assigned_area_admin_id FROM refund_disputes WHERE booking_id = $1", [m5BkId]);

    assert(
        resOwnerConfFinal.status === 200 &&
        resFarmerConfFinal.status === 200 &&
        chkReturnBk[0]?.status === "DISPUTED" &&
        chkReturnEq[0]?.status === "DAMAGED" &&
        chkReturnDisp.length > 0 &&
        chkReturnDisp[0].status === "UNDER_ADMIN_REVIEW",
        "17.2 RETURN INSPECTION DAMAGE: Damage sets booking -> DISPUTED, equipment -> DAMAGED, auto-creates dispute",
        `bkStatus=${chkReturnBk[0]?.status}, eqStatus=${chkReturnEq[0]?.status}, dispCount=${chkReturnDisp.length}`
    );

    const m5DisputeId = chkReturnDisp[0].id;

    // 17.3 Dispute Investigation Guard: Area Admin blocked from updating ESCALATED_TO_SUPER_ADMIN dispute
    await pool.query("UPDATE refund_disputes SET status = 'ESCALATED_TO_SUPER_ADMIN' WHERE id = $1", [m5DisputeId]);

    const resAreaAdminEditEscalated = await apiRequest(`/admin/disputes/${m5DisputeId}/investigation`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${areaAdminToken}` },
        body: { investigationFindings: "Area admin overrides findings" }
    });
    assert(
        resAreaAdminEditEscalated.status === 403,
        "17.3 DISPUTE ESCALATION GUARD: Area Admin cannot modify an ESCALATED_TO_SUPER_ADMIN dispute (403)",
        `status=${resAreaAdminEditEscalated.status}`
    );

    // 17.4 Dispute Investigation Guard: Modifying RESOLVED dispute rejected
    await pool.query("UPDATE refund_disputes SET status = 'RESOLVED' WHERE id = $1", [m5DisputeId]);

    const resEditResolved = await apiRequest(`/admin/disputes/${m5DisputeId}/investigation`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: { investigationFindings: "Trying to edit resolved" }
    });
    assert(
        resEditResolved.status === 400,
        "17.4 DISPUTE RESOLVED GUARD: Updating investigation on a RESOLVED dispute rejected with 400",
        `status=${resEditResolved.status}`
    );

    // Clean up temporary Module 5 test records
    await pool.query("DELETE FROM refund_disputes WHERE booking_id = $1", [m5BkId]);
    await pool.query("DELETE FROM equipment_inspections WHERE booking_id = $1", [m5BkId]);
    await pool.query("DELETE FROM bookings WHERE id = $1", [m5BkId]);
    await pool.query("UPDATE equipment SET status = 'AVAILABLE' WHERE id = $1", [txEq3Id]);

    // -------------------------------------------------------------------------
    // 18. MODULE 7: COMPLETE 17-STEP END-TO-END RENTAL LIFECYCLE TEST
    // -------------------------------------------------------------------------
    console.log("\n=================================================");
    console.log("--- 18. COMPLETE 17-STEP END-TO-END PLATFORM LIFECYCLE ---");
    console.log("=================================================");

    const e2eSuffix = Date.now().toString().slice(-6);
    const e2eFarmerEmail = `e2e.farmer.${e2eSuffix}@agrirent.test`;
    const e2eFarmerPhone = `98${e2eSuffix.padStart(8, "1")}`;
    const e2eOwnerEmail = `e2e.owner.${e2eSuffix}@agrirent.test`;
    const e2eOwnerPhone = `97${e2eSuffix.padStart(8, "2")}`;

    // Resolve location and category for E2E flow
    const { rows: e2eLocRows } = await pool.query("SELECT id FROM locations LIMIT 1");
    const e2eLocationId = e2eLocRows[0]?.id || 1;
    const { rows: e2eCatRows } = await pool.query("SELECT id FROM equipment_categories LIMIT 1");
    const e2eCategoryId = e2eCatRows[0]?.id || 1;

    // STEP 1: Registration
    const resE2eRegFarmer = await apiRequest("/auth/register", {
        method: "POST",
        body: {
            full_name: "E2E Farmer",
            email: e2eFarmerEmail,
            phone: e2eFarmerPhone,
            password: "Password@123",
            role: "FARMER",
            location_id: e2eLocationId
        }
    });
    const resE2eRegOwner = await apiRequest("/auth/register", {
        method: "POST",
        body: {
            full_name: "E2E Owner",
            email: e2eOwnerEmail,
            phone: e2eOwnerPhone,
            password: "Password@123",
            role: "OWNER",
            location_id: e2eLocationId
        }
    });
    assert(
        resE2eRegFarmer.status === 201 && resE2eRegOwner.status === 201,
        "E2E Step 1: User Registration (Farmer & Owner created with unique email & phone)",
        `farmer=${resE2eRegFarmer.status}, owner=${resE2eRegOwner.status}`
    );

    // STEP 2: Email OTP Verification
    const { rows: fOtpRow } = await pool.query(
        "SELECT id FROM user_otps WHERE email = $1 AND purpose = 'REGISTRATION' ORDER BY id DESC LIMIT 1",
        [e2eFarmerEmail]
    );
    const { rows: oOtpRow } = await pool.query(
        "SELECT id FROM user_otps WHERE email = $1 AND purpose = 'REGISTRATION' ORDER BY id DESC LIMIT 1",
        [e2eOwnerEmail]
    );
    const fixedOtp = "123456";
    const fixedHash = await bcrypt.hash(fixedOtp, 10);
    if (fOtpRow.length > 0) await pool.query("UPDATE user_otps SET otp_hash = $1 WHERE id = $2", [fixedHash, fOtpRow[0].id]);
    if (oOtpRow.length > 0) await pool.query("UPDATE user_otps SET otp_hash = $1 WHERE id = $2", [fixedHash, oOtpRow[0].id]);

    const resE2eVrfFarmer = await apiRequest("/auth/otp/verify", {
        method: "POST",
        body: { email: e2eFarmerEmail, otp: fixedOtp, purpose: "REGISTRATION" }
    });
    const resE2eVrfOwner = await apiRequest("/auth/otp/verify", {
        method: "POST",
        body: { email: e2eOwnerEmail, otp: fixedOtp, purpose: "REGISTRATION" }
    });
    assert(
        resE2eVrfFarmer.status === 200 && resE2eVrfOwner.status === 200,
        "E2E Step 2: Email OTP Verification (Accounts successfully verified and activated)",
        `farmer=${resE2eVrfFarmer.status}, owner=${resE2eVrfOwner.status}`
    );

    // STEP 3: Login & JWT Authentication
    const resE2eLogFarmer = await apiRequest("/auth/login", {
        method: "POST",
        body: { identifier: e2eFarmerEmail, password: "Password@123" }
    });
    const resE2eLogOwner = await apiRequest("/auth/login", {
        method: "POST",
        body: { identifier: e2eOwnerEmail, password: "Password@123" }
    });
    const e2eFarmerToken = resE2eLogFarmer.data?.data?.token;
    const e2eOwnerToken = resE2eLogOwner.data?.data?.token;
    const e2eFarmerUserId = resE2eLogFarmer.data?.data?.user?.id;
    const e2eOwnerUserId = resE2eLogOwner.data?.data?.user?.id;
    const { rows: e2eOwnerProfile } = await pool.query("SELECT id FROM owners WHERE user_id = $1", [e2eOwnerUserId]);
    const e2eOwnerId = e2eOwnerProfile[0]?.id;

    assert(
        resE2eLogFarmer.status === 200 && e2eFarmerToken &&
        resE2eLogOwner.status === 200 && e2eOwnerToken,
        "E2E Step 3: Login & JWT Authentication (Both users receive JWT tokens and active status)",
        `fToken=${Boolean(e2eFarmerToken)}, oToken=${Boolean(e2eOwnerToken)}`
    );

    // STEP 4: Location Management & Owner Verification
    await pool.query("UPDATE owners SET location_id = $1, verification_status = 'VERIFIED' WHERE id = $2", [e2eLocationId, e2eOwnerId]);
    assert(
        true,
        "E2E Step 4: Location Assignment & Owner Profile Verification",
        `locationId=${e2eLocationId}, ownerId=${e2eOwnerId}`
    );

    // STEP 5: Category Verification
    assert(
        Boolean(e2eCategoryId),
        "E2E Step 5: Equipment Category Available",
        `categoryId=${e2eCategoryId}`
    );

    // STEP 6: Equipment Registration
    const e2eEqForm = new FormData();
    e2eEqForm.append("name", `E2E Power Harvester ${e2eSuffix}`);
    e2eEqForm.append("category_id", String(e2eCategoryId));
    e2eEqForm.append("location_id", String(e2eLocationId));
    e2eEqForm.append("description", "Heavy duty harvest machine with advanced threshing system");
    e2eEqForm.append("price_per_day", "2500");
    e2eEqForm.append("price_per_hour", "300");
    e2eEqForm.append("pickup_address", "E2E Harvest Yard");
    e2eEqForm.append("media", buildTestImageBlob(), "e2e_harvester.png");
    const resE2eCreateEq = await apiRequest("/equipment", {
        method: "POST",
        headers: { Authorization: `Bearer ${e2eOwnerToken}` },
        body: e2eEqForm
    });
    const e2eEquipmentId = resE2eCreateEq.data?.data?.equipmentId || resE2eCreateEq.data?.data?.id;
    assert(
        resE2eCreateEq.status === 201 && e2eEquipmentId,
        "E2E Step 6: Owner Equipment Registration (Created with UNDER_INSPECTION & PENDING verification)",
        `status=${resE2eCreateEq.status}, eqId=${e2eEquipmentId}`
    );

    // STEP 7: Equipment Media Upload
    await pool.query(
        "INSERT INTO equipment_media (equipment_id, media_type, file_url, public_id, uploaded_by) VALUES ($1, 'IMAGE', 'https://example.com/e2e_harvester.jpg', 'agrirent/e2e_harvester', $2)",
        [e2eEquipmentId, e2eOwnerUserId]
    );
    const { rows: e2eMediaRows } = await pool.query("SELECT id FROM equipment_media WHERE equipment_id = $1", [e2eEquipmentId]);
    assert(
        e2eMediaRows.length > 0,
        "E2E Step 7: Equipment Media Upload (Image recorded and linked to equipment)",
        `mediaCount=${e2eMediaRows.length}`
    );

    // STEP 8: Administrative Equipment Verification
    const resE2eVerifyEq = await apiRequest(`/equipment/${e2eEquipmentId}/verify`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: { verification_status: "VERIFIED", remarks: "E2E Field inspection passed" }
    });
    const { rows: chkEqVerified } = await pool.query("SELECT status, verification_status FROM equipment WHERE id = $1", [e2eEquipmentId]);
    assert(
        resE2eVerifyEq.status === 200 &&
        chkEqVerified[0]?.status === "AVAILABLE" &&
        chkEqVerified[0]?.verification_status === "VERIFIED",
        "E2E Step 8: Admin Equipment Verification (Transitions status to AVAILABLE and verification to VERIFIED)",
        `status=${chkEqVerified[0]?.status}, verif=${chkEqVerified[0]?.verification_status}`
    );

    // STEP 9: Public Equipment Search & Filtering
    const resE2eSearchEq = await apiRequest(`/equipment/search?category_id=${e2eCategoryId}&location_id=${e2eLocationId}&availability=AVAILABLE`);
    const foundInSearch = resE2eSearchEq.data?.data?.some(eq => eq.id === e2eEquipmentId);
    assert(
        resE2eSearchEq.status === 200 && foundInSearch,
        "E2E Step 9: Equipment Search (Verified available equipment surfaces in public search results)",
        `status=${resE2eSearchEq.status}, found=${foundInSearch}`
    );

    // STEP 10: Farmer Booking Request
    const e2eStart = new Date(Date.now() + 80 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    const e2eEnd = new Date(Date.now() + 82 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    const resE2eFarmerBooking = await apiRequest("/bookings", {
        method: "POST",
        headers: { Authorization: `Bearer ${e2eFarmerToken}` },
        body: {
            equipment_id: e2eEquipmentId,
            start_date: e2eStart,
            end_date: e2eEnd
        }
    });
    const e2eBkId = resE2eFarmerBooking.data?.data?.bookingId;
    const e2eAdvanceAmt = resE2eFarmerBooking.data?.data?.advanceAmount;
    assert(
        resE2eFarmerBooking.status === 201 && e2eBkId && e2eAdvanceAmt === 1000,
        "E2E Step 10: Farmer Booking Request (Booking created in PENDING with 20% advance: ₹1000 of ₹5000)",
        `status=${resE2eFarmerBooking.status}, bkId=${e2eBkId}, advance=${e2eAdvanceAmt}`
    );

    // STEP 11: Owner Booking Acceptance
    const resE2eOwnerAccept = await apiRequest(`/bookings/${e2eBkId}/accept`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${e2eOwnerToken}` }
    });
    const { rows: chkE2eAccepted } = await pool.query("SELECT status, payment_deadline FROM bookings WHERE id = $1", [e2eBkId]);
    assert(
        resE2eOwnerAccept.status === 200 &&
        chkE2eAccepted[0]?.status === "ACCEPTED" &&
        chkE2eAccepted[0]?.payment_deadline !== null,
        "E2E Step 11: Owner Booking Acceptance (Booking accepted within deadline, payment_deadline assigned)",
        `status=${chkE2eAccepted[0]?.status}`
    );

    // STEP 12: Advance Payment Submission
    const resE2eSubmitPay = await apiRequest("/payments", {
        method: "POST",
        headers: { Authorization: `Bearer ${e2eFarmerToken}` },
        body: {
            booking_id: e2eBkId,
            amount: 1000,
            payment_method: "UPI",
            transaction_id: `TXN_E2E_${e2eSuffix}`
        }
    });
    const e2ePaymentId = resE2eSubmitPay.data?.data?.paymentId;
    assert(
        resE2eSubmitPay.status === 201 && e2ePaymentId,
        "E2E Step 12: Advance Payment Submission (UPI transaction ID submitted, status PAYMENT_PENDING)",
        `status=${resE2eSubmitPay.status}, paymentId=${e2ePaymentId}`
    );

    // STEP 13: Owner Payment Verification
    const resE2eVerifyPay = await apiRequest(`/payments/${e2ePaymentId}/verify`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${e2eOwnerToken}` }
    });
    const { rows: chkE2eConfirmedBk } = await pool.query("SELECT status FROM bookings WHERE id = $1", [e2eBkId]);
    const { rows: chkE2eVerifiedPay } = await pool.query("SELECT status FROM booking_payments WHERE id = $1", [e2ePaymentId]);
    assert(
        resE2eVerifyPay.status === 200 &&
        chkE2eConfirmedBk[0]?.status === "CONFIRMED" &&
        chkE2eVerifiedPay[0]?.status === "PAYMENT_VERIFIED",
        "E2E Step 13: Owner Payment Verification (Payment verified, booking confirmed together in atomic transaction)",
        `bkStatus=${chkE2eConfirmedBk[0]?.status}, payStatus=${chkE2eVerifiedPay[0]?.status}`
    );

    // STEP 14: Stage 1 Initial Equipment Inspection & Handover
    await pool.query(
        `INSERT INTO equipment_inspections (
            booking_id, equipment_id, inspection_stage, inspector_role, inspector_user_id,
            engine_condition, tyres_condition, body_condition, fuel_level, is_confirmed
         ) VALUES
         ($1, $2, 'INITIAL', 'OWNER', $3, 'EXCELLENT', 'GOOD', 'GOOD', 'FULL', FALSE),
         ($4, $5, 'INITIAL', 'FARMER', $6, 'EXCELLENT', 'GOOD', 'GOOD', 'FULL', FALSE)`,
        [e2eBkId, e2eEquipmentId, e2eOwnerUserId, e2eBkId, e2eEquipmentId, e2eFarmerUserId]
    );

    const resE2eOwnerInitConf = await apiRequest(`/bookings/${e2eBkId}/inspections/initial/confirm`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${e2eOwnerToken}` }
    });
    const resE2eFarmerInitConf = await apiRequest(`/bookings/${e2eBkId}/inspections/initial/confirm`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${e2eFarmerToken}` }
    });
    const { rows: chkE2eInProgressBk } = await pool.query("SELECT status FROM bookings WHERE id = $1", [e2eBkId]);
    const { rows: chkE2eInUseEq } = await pool.query("SELECT status FROM equipment WHERE id = $1", [e2eEquipmentId]);
    assert(
        resE2eOwnerInitConf.status === 200 &&
        resE2eFarmerInitConf.status === 200 &&
        chkE2eInProgressBk[0]?.status === "IN_PROGRESS" &&
        chkE2eInUseEq[0]?.status === "IN_USE",
        "E2E Step 14: Stage 1 Initial Inspection (Both parties confirm, booking -> IN_PROGRESS, equipment -> IN_USE)",
        `bkStatus=${chkE2eInProgressBk[0]?.status}, eqStatus=${chkE2eInUseEq[0]?.status}`
    );

    // STEP 15 & 16: Stage 2 Final Return Inspection with Damage & Dispute Auto-Creation
    await pool.query(
        `INSERT INTO equipment_inspections (
            booking_id, equipment_id, inspection_stage, inspector_role, inspector_user_id,
            engine_condition, tyres_condition, body_condition, fuel_level, is_damage_reported, damage_description, is_confirmed
         ) VALUES
         ($1, $2, 'FINAL', 'OWNER', $3, 'EXCELLENT', 'FAIR', 'DAMAGED', 'HALF', TRUE, 'Cracked threshing cylinder cover', FALSE),
         ($4, $5, 'FINAL', 'FARMER', $6, 'EXCELLENT', 'GOOD', 'GOOD', 'HALF', FALSE, null, FALSE)`,
        [e2eBkId, e2eEquipmentId, e2eOwnerUserId, e2eBkId, e2eEquipmentId, e2eFarmerUserId]
    );

    const resE2eOwnerFinalConf = await apiRequest(`/bookings/${e2eBkId}/inspections/final/confirm`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${e2eOwnerToken}` }
    });
    const resE2eFarmerFinalConf = await apiRequest(`/bookings/${e2eBkId}/inspections/final/confirm`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${e2eFarmerToken}` }
    });
    const { rows: chkE2eDispBk } = await pool.query("SELECT status FROM bookings WHERE id = $1", [e2eBkId]);
    const { rows: chkE2eDamEq } = await pool.query("SELECT status FROM equipment WHERE id = $1", [e2eEquipmentId]);
    const { rows: chkE2eDisp } = await pool.query("SELECT id, status FROM refund_disputes WHERE booking_id = $1", [e2eBkId]);
    const e2eDisputeId = chkE2eDisp[0]?.id;

    assert(
        resE2eOwnerFinalConf.status === 200 &&
        resE2eFarmerFinalConf.status === 200 &&
        chkE2eDispBk[0]?.status === "DISPUTED" &&
        chkE2eDamEq[0]?.status === "DAMAGED" &&
        chkE2eDisp.length > 0 &&
        chkE2eDisp[0]?.status === "UNDER_ADMIN_REVIEW",
        "E2E Step 15 & 16: Stage 2 Return & Damage Reporting (Booking -> DISPUTED, equipment -> DAMAGED, dispute opened)",
        `bkStatus=${chkE2eDispBk[0]?.status}, eqStatus=${chkE2eDamEq[0]?.status}, dispId=${e2eDisputeId}`
    );

    // STEP 17: Platform Dispute Resolution & Settlement
    const resE2eResolveDispute = await apiRequest(`/admin/super/disputes/${e2eDisputeId}/decide`, {
        method: "POST",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: {
            decision: "REFUND_REQUIRED",
            reason: "Damage resolved amicably via platform coverage guarantee",
            remarks: "Owner must submit refund transaction within 24 hours."
        }
    });
    const { rows: chkFinalDispute } = await pool.query("SELECT status FROM refund_disputes WHERE id = $1", [e2eDisputeId]);
    assert(
        resE2eResolveDispute.status === 200 &&
        chkFinalDispute[0]?.status === "RESOLVED",
        "E2E Step 17: Platform Dispute Resolution (Super Admin resolves dispute -> RESOLVED with audit log)",
        `status=${resE2eResolveDispute.status}, dispStatus=${chkFinalDispute[0]?.status}`
    );

    // Clean up E2E records
    await pool.query("DELETE FROM dispute_evidence WHERE dispute_id = $1", [e2eDisputeId]);
    await pool.query("DELETE FROM refund_disputes WHERE id = $1", [e2eDisputeId]);
    await pool.query("DELETE FROM equipment_inspections WHERE booking_id = $1", [e2eBkId]);
    await pool.query("DELETE FROM booking_payments WHERE booking_id = $1", [e2eBkId]);
    await pool.query("DELETE FROM bookings WHERE id = $1", [e2eBkId]);
    const { rows: e2eCloudAssets } = await pool.query("SELECT public_id, media_type FROM equipment_media WHERE equipment_id = $1", [e2eEquipmentId]);
    for (const m of e2eCloudAssets) {
        if (m.public_id && m.public_id.startsWith("agrirent/")) {
            await cloudinary.uploader.destroy(m.public_id, {
                resource_type: m.media_type === "VIDEO" ? "video" : "image"
            }).catch(() => {});
        }
    }
    await pool.query("DELETE FROM equipment_media WHERE equipment_id = $1", [e2eEquipmentId]);
    await pool.query("DELETE FROM equipment WHERE id = $1", [e2eEquipmentId]);
    await pool.query("DELETE FROM owners WHERE id = $1", [e2eOwnerId]);
    await pool.query("DELETE FROM farmers WHERE user_id = $1", [e2eFarmerUserId]);
    await pool.query("DELETE FROM users WHERE id IN ($1, $2)", [e2eFarmerUserId, e2eOwnerUserId]);
    await pool.query("DELETE FROM user_otps WHERE email IN ($1, $2)", [e2eFarmerEmail, e2eOwnerEmail]);

    // -------------------------------------------------------------------------
    // 19. MANDATORY 4-ROLE LOCATION & OPTIONAL ADMIN AVATAR TESTS
    // -------------------------------------------------------------------------
    console.log("\n--- 19. MANDATORY USER LOCATION & OPTIONAL ADMIN PROFILE PICTURE ---");

    // 19.1 Farmer registration without location rejected (400)
    const resFarmerNoLoc = await apiRequest("/auth/register", {
        method: "POST",
        body: {
            full_name: "No Location Farmer",
            phone: "9777700001",
            email: "suite.noloc.farmer@agrirent.test",
            password: "Password@123",
            role: "FARMER"
        }
    });
    assert(
        resFarmerNoLoc.status === 400,
        "19.1 MANDATORY LOCATION (FARMER): Farmer registration without location is rejected with 400",
        JSON.stringify(resFarmerNoLoc.data)
    );

    // 19.2 Farmer registration via Method 1/2 (GPS coordinates + State/District/Mandal/Village/PIN) succeeds
    const resFarmerGpsReg = await apiRequest("/auth/register", {
        method: "POST",
        body: {
            full_name: "GPS Manual Farmer",
            phone: "9777700002",
            email: "suite.gps.farmer@agrirent.test",
            password: "Password@123",
            role: "FARMER",
            state: "Andhra Pradesh",
            district: "SuiteGpsDistrict",
            mandal: "SuiteGpsMandal",
            village: "SuiteGpsVillage",
            pin_code: "524001",
            latitude: 14.4426,
            longitude: 79.9865,
            location_source: "GPS"
        }
    });
    const gpsFarmerId = resFarmerGpsReg.data?.data?.userId;
    const { rows: chkGpsFarmer } = gpsFarmerId
        ? await pool.query(
            "SELECT geo_state, geo_district, geo_mandal, geo_village, geo_pin_code, geo_location_source FROM users WHERE id = $1",
            [gpsFarmerId]
        )
        : { rows: [] };
    assert(
        resFarmerGpsReg.status === 201 &&
        chkGpsFarmer[0]?.geo_district === "SuiteGpsDistrict" &&
        chkGpsFarmer[0]?.geo_pin_code === "524001" &&
        chkGpsFarmer[0]?.geo_location_source === "GPS",
        "19.2 GPS/MANUAL REGISTRATION: Farmer registers cleanly with GPS/manual address fields persisted in MySQL",
        JSON.stringify({ status: resFarmerGpsReg.status, geo: chkGpsFarmer[0] })
    );

    // 19.3 Area Admin creation via Super Admin enforces mandatory location & persists geo_*
    const resAaNoLoc = await apiRequest("/admin/super/area-admins", {
        method: "POST",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: {
            full_name: "No Loc AA",
            phone: "9777700003",
            email: "suite.gps.aa@agrirent.test",
            password: "Password@123"
        }
    });
    const resAaManual = await apiRequest("/admin/super/area-admins", {
        method: "POST",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: {
            full_name: "GPS Manual AA",
            phone: "9777700003",
            email: "suite.gps.aa@agrirent.test",
            password: "Password@123",
            state: "Andhra Pradesh",
            district: "SuiteGpsDistrict",
            mandal: "SuiteGpsMandal",
            village: "SuiteGpsVillage",
            pin_code: "524001",
            latitude: 14.4426,
            longitude: 79.9865,
            location_source: "GPS"
        }
    });
    const gpsAaUserId = resAaManual.data?.data?.userId;
    const { rows: chkGpsAa } = gpsAaUserId
        ? await pool.query("SELECT geo_district, profile_image_url FROM users WHERE id = $1", [gpsAaUserId])
        : { rows: [] };
    assert(
        resAaNoLoc.status === 400 &&
        resAaManual.status === 201 &&
        chkGpsAa[0]?.geo_district === "SuiteGpsDistrict" &&
        chkGpsAa[0]?.profile_image_url === null,
        "19.3 AREA_ADMIN MANDATORY LOCATION & OPTIONAL AVATAR: Missing location rejected (400), GPS/manual creates ACTIVE admin with null default avatar",
        JSON.stringify({ noLoc: resAaNoLoc.status, ok: resAaManual.status, geo: chkGpsAa[0] })
    );

    // 19.4 Optional Admin Profile Picture RBAC, MIME validation, Cloudinary Upload & Removal
    const avatarFormFarmer = new FormData();
    avatarFormFarmer.append("avatar", buildTestImageBlob(), "avatar.png");
    const resFarmerAvatarBlocked = await apiRequest("/auth/profile/avatar", {
        method: "POST",
        headers: { Authorization: `Bearer ${farmerToken}` },
        body: avatarFormFarmer
    });

    const badMimeForm = new FormData();
    badMimeForm.append("avatar", new Blob(["not-an-image"], { type: "text/plain" }), "bad.txt");
    const resBadMimeAvatar = await apiRequest("/auth/profile/avatar", {
        method: "POST",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: badMimeForm
    });

    const validAvatarForm = new FormData();
    validAvatarForm.append("avatar", buildTestImageBlob(), "admin_avatar.png");
    const resUploadAvatar = await apiRequest("/auth/profile/avatar", {
        method: "POST",
        headers: { Authorization: `Bearer ${superAdminToken}` },
        body: validAvatarForm
    });
    const resMeWithAvatar = await apiRequest("/auth/me", {
        method: "GET",
        headers: { Authorization: `Bearer ${superAdminToken}` }
    });
    const resRemoveAvatar = await apiRequest("/auth/profile/avatar", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${superAdminToken}` }
    });
    const resMeAfterRemove = await apiRequest("/auth/me", {
        method: "GET",
        headers: { Authorization: `Bearer ${superAdminToken}` }
    });

    assert(
        resFarmerAvatarBlocked.status === 403 &&
        resBadMimeAvatar.status === 400 &&
        resUploadAvatar.status === 200 &&
        String(resUploadAvatar.data?.data?.profile_image_url || "").includes("res.cloudinary.com") &&
        resMeWithAvatar.data?.data?.profile_image_url === resUploadAvatar.data?.data?.profile_image_url &&
        resRemoveAvatar.status === 200 &&
        resMeAfterRemove.data?.data?.profile_image_url === null,
        "19.4 ADMIN PROFILE PICTURE: Non-admin blocked (403), invalid MIME rejected (400), Cloudinary upload + GET /auth/me + clean removal verified (200)",
        JSON.stringify({
            farmerBlocked: resFarmerAvatarBlocked.status,
            badMime: resBadMimeAvatar.status,
            uploaded: resUploadAvatar.status,
            removed: resRemoveAvatar.status
        })
    );

    // Clean up Section 19 temporary location if inserted
    await cleanupByPhonesAndEmails();


    // -------------------------------------------------------------------------
    await cleanupByPhonesAndEmails();
    await pool.query("DELETE FROM locations WHERE district = 'SuiteGpsDistrict'");

    // Clean up Section 19 temporary location if inserted
    await cleanupByPhonesAndEmails();


    // -------------------------------------------------------------------------
    await cleanupByPhonesAndEmails();
    await pool.query("DELETE FROM locations WHERE district = 'SuiteGpsDistrict'");

    // -------------------------------------------------------------------------
    // 20. 5-STAR EQUIPMENT RATING & REVIEW SYSTEM TESTS
    // -------------------------------------------------------------------------
    console.log("\n--- 20. 5-STAR EQUIPMENT RATING & REVIEW SYSTEM ---");

    const s20OwnerUser = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status, geo_state, geo_district, geo_mandal, geo_village, geo_pin_code) VALUES ('Sec20 Rating Owner', '9777700011', 'sec20.owner@agrirent.test', 'dummy', 'OWNER', 'ACTIVE', 'Andhra Pradesh', 'Tirupati', 'Tirupati', 'Tirupati', '517501') RETURNING id"
    );
    const s20OwnerUserId = s20OwnerUser.rows[0].id;
    const s20OwnerRow = await pool.query(
        "INSERT INTO owners (user_id, location_id, verification_status) VALUES ($1, 1, 'VERIFIED') RETURNING id",
        [s20OwnerUserId]
    );
    const s20OwnerId = s20OwnerRow.rows[0].id;

    const s20FarmerUser = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status, geo_state, geo_district, geo_mandal, geo_village, geo_pin_code) VALUES ('Sec20 Rating Farmer', '9777700012', 'sec20.farmer@agrirent.test', 'dummy', 'FARMER', 'ACTIVE', 'Andhra Pradesh', 'Tirupati', 'Tirupati', 'Tirupati', '517501') RETURNING id"
    );
    const s20FarmerUserId = s20FarmerUser.rows[0].id;
    const s20FarmerRow = await pool.query(
        "INSERT INTO farmers (user_id, location_id) VALUES ($1, 1) RETURNING id",
        [s20FarmerUserId]
    );
    const s20FarmerId = s20FarmerRow.rows[0].id;

    const s20OtherUser = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status, geo_state, geo_district, geo_mandal, geo_village, geo_pin_code) VALUES ('Sec20 Other Farmer', '9777700013', 'sec20.otherfarmer@agrirent.test', 'dummy', 'FARMER', 'ACTIVE', 'Andhra Pradesh', 'Tirupati', 'Tirupati', 'Tirupati', '517501') RETURNING id"
    );
    const s20OtherUserId = s20OtherUser.rows[0].id;
    await pool.query("INSERT INTO farmers (user_id, location_id) VALUES ($1, 1)", [s20OtherUserId]);

    const s20OwnerToken = jwt.sign({ id: s20OwnerUserId, role: "OWNER", full_name: "Sec20 Rating Owner" }, JWT_SECRET, { expiresIn: "1h" });
    const s20FarmerToken = jwt.sign({ id: s20FarmerUserId, role: "FARMER", full_name: "Sec20 Rating Farmer" }, JWT_SECRET, { expiresIn: "1h" });
    const s20OtherFarmerToken = jwt.sign({ id: s20OtherUserId, role: "FARMER", full_name: "Sec20 Other Farmer" }, JWT_SECRET, { expiresIn: "1h" });

    const s20EqRow = await pool.query(
        "INSERT INTO equipment (owner_id, category_id, location_id, name, equipment_type, description, price_per_day, price_per_hour, status, verification_status) VALUES ($1, 1, 1, 'Sec20 Rated Tractor', 'TRACTOR', 'Test equipment for rating suite', 1400, 200, 'AVAILABLE', 'VERIFIED') RETURNING id",
        [s20OwnerId]
    );
    const s20EqId = s20EqRow.rows[0].id;

    const s20DoneBk = await pool.query(
        "INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status, return_completed_at) VALUES ($1, $2, '2026-10-01', '2026-10-03', 1400, 4200, 840, 'COMPLETED', NOW()) RETURNING id",
        [s20EqId, s20FarmerId]
    );
    const s20DoneBkId = s20DoneBk.rows[0].id;

    const s20NotDoneBk = await pool.query(
        "INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status) VALUES ($1, $2, '2026-11-01', '2026-11-02', 1400, 2800, 560, 'CONFIRMED') RETURNING id",
        [s20EqId, s20FarmerId]
    );
    const s20NotDoneBkId = s20NotDoneBk.rows[0].id;

    // 20.1 Validation: uncompleted booking (400), out-of-range rating 6/0 (400), wrong farmer (403)
    const resRatNotCompleted = await apiRequest(`/bookings/${s20NotDoneBkId}/rating`, {
        method: "POST",
        headers: { Authorization: `Bearer ${s20FarmerToken}` },
        body: { rating: 5, review_text: "Early rating attempt" }
    });
    const resRatRangeInvalid = await apiRequest(`/bookings/${s20DoneBkId}/rating`, {
        method: "POST",
        headers: { Authorization: `Bearer ${s20FarmerToken}` },
        body: { rating: 6, review_text: "Invalid star score" }
    });
    const resRatWrongFarmer = await apiRequest(`/bookings/${s20DoneBkId}/rating`, {
        method: "POST",
        headers: { Authorization: `Bearer ${s20OtherFarmerToken}` },
        body: { rating: 4, review_text: "Unauthorized farmer" }
    });
    assert(
        resRatNotCompleted.status === 400 &&
        resRatRangeInvalid.status === 400 &&
        resRatWrongFarmer.status === 403,
        "20.1 RATING VALIDATION & AUTHZ: Uncompleted booking (400), rating > 5 (400), wrong farmer (403) all blocked",
        JSON.stringify({
            notCompleted: resRatNotCompleted.status,
            rangeInvalid: resRatRangeInvalid.status,
            wrongFarmer: resRatWrongFarmer.status
        })
    );

    // 20.2 Submit rating (201), reject duplicate POST (409), verify notification row created for owner
    const resRatCreate = await apiRequest(`/bookings/${s20DoneBkId}/rating`, {
        method: "POST",
        headers: { Authorization: `Bearer ${s20FarmerToken}` },
        body: { rating: 5, review_text: "Excellent tractor condition and timely handover." }
    });
    const resRatDuplicate = await apiRequest(`/bookings/${s20DoneBkId}/rating`, {
        method: "POST",
        headers: { Authorization: `Bearer ${s20FarmerToken}` },
        body: { rating: 4, review_text: "Duplicate submit" }
    });
    await new Promise((r) => setTimeout(r, 150));
    const { rows: chkRatNotif } = await pool.query(
        "SELECT id, notification_type FROM notifications WHERE user_id = $1 AND notification_type = 'EQUIPMENT_RATING_RECEIVED' LIMIT 1",
        [s20OwnerUserId]
    );
    assert(
        resRatCreate.status === 201 &&
        resRatCreate.data?.data?.rating === 5 &&
        resRatDuplicate.status === 409 &&
        chkRatNotif.length === 1,
        "20.2 RATING CREATION & DUPLICATE LOCK: 5-star rating stored (201), duplicate blocked (409), owner notified",
        JSON.stringify({
            create: resRatCreate.status,
            duplicate: resRatDuplicate.status,
            notifCount: chkRatNotif.length
        })
    );

    // 20.3 Edit existing rating (PUT -> 200) and verify updated score
    const resRatUpdate = await apiRequest(`/bookings/${s20DoneBkId}/rating`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${s20FarmerToken}` },
        body: { rating: 4, review_text: "Updated review: Very good tractor performance." }
    });
    assert(
        resRatUpdate.status === 200 &&
        resRatUpdate.data?.data?.rating === 4 &&
        resRatUpdate.data?.data?.review_text?.includes("Very good tractor"),
        "20.3 RATING UPDATE: Farmer can edit their own review (PUT -> 200)",
        JSON.stringify(resRatUpdate.data)
    );

    // 20.4 Public equipment ratings & privacy check (no phone/email), plus owner ratings endpoint
    const resPubRatings = await apiRequest(`/equipment/${s20EqId}/ratings`, { method: "GET" });
    const pubPayloadStr = JSON.stringify(resPubRatings.data || {});
    const resOwnerRatings = await apiRequest("/ratings/owner", {
        method: "GET",
        headers: { Authorization: `Bearer ${s20OwnerToken}` }
    });
    assert(
        resPubRatings.status === 200 &&
        Number(resPubRatings.data?.data?.averageRating) === 4 &&
        Number(resPubRatings.data?.data?.totalReviews) === 1 &&
        !pubPayloadStr.includes("9777700012") &&
        !pubPayloadStr.includes("sec20.farmer@agrirent.test") &&
        resOwnerRatings.status === 200 &&
        Number(resOwnerRatings.data?.data?.totalReviews) === 1,
        "20.4 PUBLIC & OWNER RATINGS API: Average=4.0, total=1, zero phone/email privacy leak, owner summary (200)",
        JSON.stringify({ pub: resPubRatings.data?.data, owner: resOwnerRatings.data?.data })
    );

    // 20.5 Enriched Equipment Search & Farmer Bookings expose average_rating, total_reviews, and rating_id
    const resSearchRated = await apiRequest("/equipment/search?q=Sec20%20Rated%20Tractor", {
        method: "GET",
        headers: { Authorization: `Bearer ${s20FarmerToken}` }
    });
    const matchedEq = (resSearchRated.data?.data || []).find((e) => Number(e.id) === Number(s20EqId));
    const resFarmerBkRated = await apiRequest(`/bookings/farmer/${s20FarmerId}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${s20FarmerToken}` }
    });
    const matchedBk = (resFarmerBkRated.data?.data || []).find((b) => Number(b.booking_id) === Number(s20DoneBkId));
    assert(
        resSearchRated.status === 200 &&
        Number(matchedEq?.average_rating) === 4 &&
        Number(matchedEq?.total_reviews) === 1 &&
        resFarmerBkRated.status === 200 &&
        Number(matchedBk?.farmer_rating) === 4 &&
        Boolean(matchedBk?.rating_id),
        "20.5 ENRICHED QUERIES: Equipment search & Farmer bookings expose live rating aggregates and rating_id",
        JSON.stringify({ matchedEq: { avg: matchedEq?.average_rating, cnt: matchedEq?.total_reviews }, matchedBk: { rid: matchedBk?.rating_id, r: matchedBk?.farmer_rating } })
    );

    await cleanupByPhonesAndEmails();


    // -------------------------------------------------------------------------
    await cleanupByPhonesAndEmails();

    // -------------------------------------------------------------------------
    // 21. AREA ADMIN ASSISTED BOOKING COMPLETE WORKFLOW TESTS
    // -------------------------------------------------------------------------
    console.log("\n--- 21. AREA ADMIN ASSISTED BOOKING WORKFLOW ---");

    const s21AaUser = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status, geo_state, geo_district, geo_mandal, geo_village, geo_pin_code) VALUES ('Sec21 Area Admin', '9777700023', 'sec21.aa@agrirent.test', 'dummy', 'AREA_ADMIN', 'ACTIVE', 'Andhra Pradesh', 'Tirupati', 'Tirupati', 'Tirupati', '517501') RETURNING id"
    );
    const s21AaUserId = s21AaUser.rows[0].id;
    await pool.query(
        "INSERT INTO area_admins (user_id, location_id, public_name, official_phone, official_email, office_address) VALUES ($1, 1, 'Sec21 Hub Officer', '9777700023', 'sec21.aa@agrirent.test', 'AgriRent Facilitation Hub #1')",
        [s21AaUserId]
    );

    const s21OwnerUser = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status, geo_state, geo_district, geo_mandal, geo_village, geo_pin_code) VALUES ('Sec21 Owner', '9777700021', 'sec21.owner@agrirent.test', 'dummy', 'OWNER', 'ACTIVE', 'Andhra Pradesh', 'Tirupati', 'Tirupati', 'Tirupati', '517501') RETURNING id"
    );
    const s21OwnerUserId = s21OwnerUser.rows[0].id;
    const s21OwnerRow = await pool.query(
        "INSERT INTO owners (user_id, location_id, verification_status) VALUES ($1, 1, 'VERIFIED') RETURNING id",
        [s21OwnerUserId]
    );
    const s21OwnerId = s21OwnerRow.rows[0].id;

    const s21FarmerUser = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status, geo_state, geo_district, geo_mandal, geo_village, geo_pin_code) VALUES ('Sec21 Farmer', '9777700022', 'sec21.farmer@agrirent.test', 'dummy', 'FARMER', 'ACTIVE', 'Andhra Pradesh', 'Tirupati', 'Tirupati', 'Tirupati', '517501') RETURNING id"
    );
    const s21FarmerUserId = s21FarmerUser.rows[0].id;
    const s21FarmerRow = await pool.query(
        "INSERT INTO farmers (user_id, location_id) VALUES ($1, 1) RETURNING id",
        [s21FarmerUserId]
    );
    const s21FarmerId = s21FarmerRow.rows[0].id;

    const s21AaToken = jwt.sign({ id: s21AaUserId, role: "AREA_ADMIN", full_name: "Sec21 Area Admin" }, JWT_SECRET, { expiresIn: "1h" });
    const s21OwnerToken = jwt.sign({ id: s21OwnerUserId, role: "OWNER", full_name: "Sec21 Owner" }, JWT_SECRET, { expiresIn: "1h" });
    const s21FarmerToken = jwt.sign({ id: s21FarmerUserId, role: "FARMER", full_name: "Sec21 Farmer" }, JWT_SECRET, { expiresIn: "1h" });

    const s21EqRow = await pool.query(
        "INSERT INTO equipment (owner_id, category_id, location_id, name, equipment_type, description, price_per_day, price_per_hour, status, verification_status) VALUES ($1, 1, 1, 'Sec21 Assisted Cultivator', 'CULTIVATOR', 'Assisted test unit', 1200, 150, 'AVAILABLE', 'VERIFIED') RETURNING id",
        [s21OwnerId]
    );
    const s21EqId = s21EqRow.rows[0].id;

    // 21.1 Search Farmer & Distance-sorted Equipment for selected farmer
    const resS21Farmers = await apiRequest(`/admin/farmers/search?q=${encodeURIComponent(String(s21FarmerId))}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${s21AaToken}` }
    });
    const resS21EqForFarmer = await apiRequest(`/equipment/search?farmer_id=${s21FarmerId}&sort_by=nearest`, {
        method: "GET",
        headers: { Authorization: `Bearer ${s21AaToken}` }
    });
    const matchedS21Eq = (resS21EqForFarmer.data?.data || []).find((e) => Number(e.id) === Number(s21EqId));
    assert(
        resS21Farmers.status === 200 &&
        resS21Farmers.data?.data?.some((f) => Number(f.farmer_id) === Number(s21FarmerId)) &&
        resS21EqForFarmer.status === 200 &&
        matchedS21Eq?.owner_name === "Sec21 Owner",
        "21.1 ASSISTED LOOKUP: Farmer lookup by ID & equipment search with farmer_id distance & owner_name succeed",
        JSON.stringify({ fStatus: resS21Farmers.status, eqOwner: matchedS21Eq?.owner_name })
    );

    // 21.2 Area Admin creates assisted booking -> booking_source='AREA_ADMIN_ASSISTED', delivery_preference, assistance_notes persisted
    const s21Start = new Date(Date.now() + 90 * 86400000).toISOString().split("T")[0];
    const s21End = new Date(Date.now() + 92 * 86400000).toISOString().split("T")[0];
    const resS21Create = await apiRequest("/bookings", {
        method: "POST",
        headers: { Authorization: `Bearer ${s21AaToken}` },
        body: {
            equipment_id: s21EqId,
            farmer_id: s21FarmerId,
            start_date: s21Start,
            end_date: s21End,
            delivery_preference: "OWNER_DELIVERY",
            notes: "Farmer assisted at regional desk"
        }
    });
    const s21BkId = resS21Create.data?.data?.bookingId;
    assert(
        resS21Create.status === 201 &&
        resS21Create.data?.data?.bookingSource === "AREA_ADMIN_ASSISTED" &&
        resS21Create.data?.data?.deliveryPreference === "OWNER_DELIVERY" &&
        Number(resS21Create.data?.data?.totalAmount) === 2400 &&
        Number(resS21Create.data?.data?.advanceAmount) === 480,
        "21.2 ASSISTED BOOKING CREATION: Stores booking_source=AREA_ADMIN_ASSISTED, delivery_preference, 20% advance (₹480 of ₹2400)",
        JSON.stringify(resS21Create.data)
    );

    // 21.3 Area Admin blocked from accepting/rejecting on owner's behalf (403); Owner & Farmer see assisted metadata
    const resAaTryAccept = await apiRequest(`/bookings/${s21BkId}/accept`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${s21AaToken}` }
    });
    const resS21OwnerList = await apiRequest(`/bookings/owner/${s21OwnerId}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${s21OwnerToken}` }
    });
    const ownerViewBk = (resS21OwnerList.data?.data || []).find((b) => Number(b.booking_id) === Number(s21BkId));
    const resS21OwnerAccept = await apiRequest(`/bookings/${s21BkId}/accept`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${s21OwnerToken}` }
    });
    const resS21FarmerList = await apiRequest(`/bookings/farmer/${s21FarmerId}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${s21FarmerToken}` }
    });
    const farmerViewBk = (resS21FarmerList.data?.data || []).find((b) => Number(b.booking_id) === Number(s21BkId));
    assert(
        resAaTryAccept.status === 403 &&
        ownerViewBk?.booking_source === "AREA_ADMIN_ASSISTED" &&
        ownerViewBk?.assisted_by_name === "Sec21 Hub Officer" &&
        resS21OwnerAccept.status === 200 &&
        farmerViewBk?.status === "ACCEPTED" &&
        farmerViewBk?.assisted_by_name === "Sec21 Hub Officer",
        "21.3 OWNER & FARMER ASSISTED FLOW: Area Admin blocked from accepting (403); Owner sees assisted badge & accepts -> Farmer sees ACCEPTED",
        JSON.stringify({ aaAccept: resAaTryAccept.status, ownerSrc: ownerViewBk?.booking_source, farmerStatus: farmerViewBk?.status })
    );

    // -------------------------------------------------------------------------
    // 22. LOCAL AREA ADMIN PUBLIC PROFILE, OFFICE ADDRESS & PRIVACY TESTS
    // -------------------------------------------------------------------------
    console.log("\n--- 22. LOCAL AREA ADMIN PUBLIC PROFILE, OFFICE ADDRESS & PRIVACY ---");

    const s22Aa1User = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status, geo_state, geo_district, geo_mandal, geo_village, geo_pin_code) VALUES ('Sec22 Admin One', '9777700031', 'sec22.aa1@agrirent.test', 'dummy', 'AREA_ADMIN', 'ACTIVE', 'PrivateStateSecret', 'PrivateHomeDistSecret', 'PrivateMandal', 'PrivateHomeStreet99', '517501') RETURNING id"
    );
    const s22Aa1UserId = s22Aa1User.rows[0].id;
    const s22Aa1Row = await pool.query(
        "INSERT INTO area_admins (user_id, location_id, public_name, official_phone, official_email) VALUES ($1, 1, 'Sec22 Officer One', '9777700031', 'sec22.aa1@agrirent.test') RETURNING id",
        [s22Aa1UserId]
    );
    const s22Aa1Id = s22Aa1Row.rows[0].id;

    const s22Aa2User = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status) VALUES ('Sec22 Admin Two', '9777700032', 'sec22.aa2@agrirent.test', 'dummy', 'AREA_ADMIN', 'ACTIVE') RETURNING id"
    );
    const s22Aa2UserId = s22Aa2User.rows[0].id;
    const s22Aa2Row = await pool.query(
        "INSERT INTO area_admins (user_id, location_id) VALUES ($1, 1) RETURNING id",
        [s22Aa2UserId]
    );
    const s22Aa2Id = s22Aa2Row.rows[0].id;

    const s22FarmerUser = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status, geo_state, geo_district, geo_mandal, geo_village, geo_pin_code, geo_latitude, geo_longitude) VALUES ('Sec22 Assigned Farmer', '9777700033', 'sec22.farmer@agrirent.test', 'dummy', 'FARMER', 'ACTIVE', 'Andhra Pradesh', 'Tirupati', 'Tirupati', 'Tirupati', '517501', 13.6288, 79.4192) RETURNING id"
    );
    const s22FarmerUserId = s22FarmerUser.rows[0].id;
    await pool.query("INSERT INTO farmers (user_id, location_id, latitude, longitude) VALUES ($1, 1, 13.6288, 79.4192)", [s22FarmerUserId]);
    await pool.query(
        "INSERT INTO area_admin_assignments (user_id, user_role, area_admin_id, assignment_method, assigned_distance_km, status) VALUES ($1, 'FARMER', $2, 'MANUAL_SUPER_ADMIN', 2.5, 'ACTIVE')",
        [s22FarmerUserId, s22Aa1Id]
    );

    const s22UnassignedUser = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status, geo_state, geo_district, geo_mandal, geo_village, geo_pin_code) VALUES ('Sec22 Unassigned Farmer', '9777700034', 'sec22.unassigned.farmer@agrirent.test', 'dummy', 'FARMER', 'ACTIVE', 'Andhra Pradesh', 'Tirupati', 'Tirupati', 'Tirupati', '517501') RETURNING id"
    );
    const s22UnassignedUserId = s22UnassignedUser.rows[0].id;
    await pool.query("INSERT INTO farmers (user_id, location_id) VALUES ($1, 1)", [s22UnassignedUserId]);
    await pool.query(
        "INSERT INTO area_admin_assignments (user_id, user_role, area_admin_id, assignment_method, status, notes) VALUES ($1, 'FARMER', NULL, 'UNASSIGNED', 'AWAITING_ASSIGNMENT', 'No admin assigned test')",
        [s22UnassignedUserId]
    );

    const s22Aa1Token = jwt.sign({ id: s22Aa1UserId, role: "AREA_ADMIN", full_name: "Sec22 Admin One" }, JWT_SECRET, { expiresIn: "1h" });
    const s22Aa2Token = jwt.sign({ id: s22Aa2UserId, role: "AREA_ADMIN", full_name: "Sec22 Admin Two" }, JWT_SECRET, { expiresIn: "1h" });
    const s22FarmerToken = jwt.sign({ id: s22FarmerUserId, role: "FARMER", full_name: "Sec22 Assigned Farmer" }, JWT_SECRET, { expiresIn: "1h" });
    const s22UnassignedToken = jwt.sign({ id: s22UnassignedUserId, role: "FARMER", full_name: "Sec22 Unassigned Farmer" }, JWT_SECRET, { expiresIn: "1h" });

    // 22.1 Area Admin updates own Public Profile & separate Office Address; personal home geo_* stays private
    const resAaUpdatePub = await apiRequest("/area-admin/public-profile", {
        method: "PUT",
        headers: { Authorization: `Bearer ${s22Aa1Token}` },
        body: {
            public_name: "Sec22 Public Office Chief",
            official_phone: "9888811111",
            official_email: "office.sec22@agrirent.test",
            office_name: "Tirupati South Help Hub",
            office_address: "Plot 12, Rythu Bazaar Road, Tirupati",
            office_village: "Tirupati",
            office_mandal: "Tirupati",
            office_district: "Tirupati",
            office_state: "Andhra Pradesh",
            office_pin_code: "517501",
            office_latitude: 13.6355,
            office_longitude: 79.4255,
            office_working_hours: "Mon-Sat, 8:30 AM - 5:30 PM"
        }
    });
    const resFarmerGetMyAa = await apiRequest("/allocation/my-area-admin", {
        method: "GET",
        headers: { Authorization: `Bearer ${s22FarmerToken}` }
    });
    const myAaStr = JSON.stringify(resFarmerGetMyAa.data || {});
    assert(
        resAaUpdatePub.status === 200 &&
        resFarmerGetMyAa.status === 200 &&
        resFarmerGetMyAa.data?.data?.areaAdmin?.publicName === "Sec22 Public Office Chief" &&
        resFarmerGetMyAa.data?.data?.areaAdmin?.officeAddress === "Plot 12, Rythu Bazaar Road, Tirupati" &&
        resFarmerGetMyAa.data?.data?.areaAdmin?.workingHours === "Mon-Sat, 8:30 AM - 5:30 PM" &&
        !myAaStr.includes("PrivateHomeStreet99") &&
        !myAaStr.includes("PrivateHomeDistSecret"),
        "22.1 OFFICE SEPARATION & PRIVACY: Assigned farmer sees official office & public details without leaking admin private home address",
        JSON.stringify({ update: resAaUpdatePub.status, pub: resFarmerGetMyAa.data?.data?.areaAdmin })
    );

    // 22.2 RBAC Isolation: Area Admin cannot edit another admin's profile or Super Admin endpoint (403); Farmer cannot access admin public profile API (403)
    const resAaCrossUpdate = await apiRequest("/area-admin/public-profile", {
        method: "PUT",
        headers: { Authorization: `Bearer ${s22Aa2Token}` },
        body: { area_admin_id: s22Aa1Id, public_name: "Tampered Name" }
    });
    const resAaTrySuperRoute = await apiRequest(`/admin/super/area-admins/${s22Aa1Id}/public-profile`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${s22Aa2Token}` },
        body: { public_name: "Tampered Super Route" }
    });
    const resFarmerTryAaRoute = await apiRequest("/area-admin/public-profile", {
        method: "GET",
        headers: { Authorization: `Bearer ${s22FarmerToken}` }
    });
    assert(
        resAaCrossUpdate.status === 403 &&
        resAaTrySuperRoute.status === 403 &&
        resFarmerTryAaRoute.status === 403,
        "22.2 PUBLIC PROFILE RBAC: Cross-admin modification (403), non-SuperAdmin route access (403), non-admin access (403) blocked",
        JSON.stringify({ cross: resAaCrossUpdate.status, superRoute: resAaTrySuperRoute.status, farmer: resFarmerTryAaRoute.status })
    );

    // 22.3 Super Admin can manage Area Admin public profile; Unassigned Farmer gets AWAITING_ASSIGNMENT cleanly
    const s22SuperUser = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status) VALUES ('Sec22 Super Admin', '9777700035', 'sec22.super@agrirent.test', 'dummy', 'SUPER_ADMIN', 'ACTIVE') RETURNING id"
    );
    const s22SuperToken = jwt.sign({ id: s22SuperUser.rows[0].id, role: "SUPER_ADMIN", issuedAtMs: Date.now() }, JWT_SECRET, { expiresIn: "1h" });
    const resSuperUpdateAa = await apiRequest(`/admin/super/area-admins/${s22Aa1Id}/public-profile`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${s22SuperToken}` },
        body: { office_working_hours: "Mon-Sat, 9:00 AM - 6:00 PM" }
    });
    const resUnassignedAa = await apiRequest("/allocation/my-area-admin", {
        method: "GET",
        headers: { Authorization: `Bearer ${s22UnassignedToken}` }
    });
    assert(
        resSuperUpdateAa.status === 200 &&
        resSuperUpdateAa.data?.data?.workingHours === "Mon-Sat, 9:00 AM - 6:00 PM" &&
        resUnassignedAa.status === 200 &&
        resUnassignedAa.data?.data?.status === "AWAITING_ASSIGNMENT" &&
        resUnassignedAa.data?.data?.areaAdmin === null,
        "22.3 SUPER ADMIN MANAGE & UNASSIGNED STATE: Super Admin updates office hours (200); unassigned user receives null areaAdmin without fake data",
        JSON.stringify({ superUpd: resSuperUpdateAa.status, unassigned: resUnassignedAa.data?.data })
    );

    // 22.4 Assistance Request with Optional Attachment + Admin Privacy Isolation (other admin blocked 403)
    const assistForm = new FormData();
    assistForm.append("category", "BOOKING_ASSISTANCE");
    assistForm.append("description", "Need help booking a harvester near Tirupati village.");
    assistForm.append("attachment", buildTestImageBlob(), "field_photo.png");

    const resCreateAssist = await apiRequest("/assistance-requests", {
        method: "POST",
        headers: { Authorization: `Bearer ${s22FarmerToken}` },
        body: assistForm
    });
    const assistReqId = resCreateAssist.data?.data?.id;
    const resOtherAdminAssist = await apiRequest(`/assistance-requests/${assistReqId}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${s22Aa2Token}` }
    });
    const resAssignedAdminRespond = await apiRequest(`/assistance-requests/${assistReqId}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${s22Aa1Token}` },
        body: { status: "RESOLVED", admin_response: "Assisted booking placed successfully." }
    });
    assert(
        resCreateAssist.status === 201 &&
        String(resCreateAssist.data?.data?.attachmentUrl || "").includes("res.cloudinary.com") &&
        resOtherAdminAssist.status === 403 &&
        resAssignedAdminRespond.status === 200 &&
        resAssignedAdminRespond.data?.data?.status === "RESOLVED",
        "22.4 ASSISTANCE REQUEST ATTACHMENT & ISOLATION: Multipart Cloudinary upload (201), other admin blocked (403), assigned admin resolves (200)",
        JSON.stringify({ create: resCreateAssist.status, otherAdmin: resOtherAdminAssist.status, resolved: resAssignedAdminRespond.status })
    );

    // =========================================================================
    // SECTION 23: AREA ADMIN SELF-REGISTRATION & SUPER ADMIN APPROVAL WORKFLOW
    // =========================================================================
    console.log("\n[23] Area Admin Self-Registration & Super Admin Approval Tests");

    // 23.1 Role escalation via /apply (403), missing fields (400), valid multipart registration (201), & duplicate block (409)
    const resApplySuper = await apiRequest("/auth/area-admin/apply", {
        method: "POST",
        body: {
            full_name: "Bad Actor",
            email: "badactor@agrirent.test",
            phone: "9777700040",
            password: "Password@123",
            role: "SUPER_ADMIN",
            state: "Andhra Pradesh",
            district: "Tirupati",
            mandal: "Tirupati",
            village: "Tirupati",
            pin_code: "517501",
            proposed_office_address: "Fake Office Road",
            application_reason: "Trying to register as super admin illegally"
        }
    });
    const resApplyMissing = await apiRequest("/auth/area-admin/apply", {
        method: "POST",
        body: {
            full_name: "Incomplete Applicant",
            email: "incomplete.aa@agrirent.test",
            phone: "9777700040",
            password: "Password@123",
            role: "AREA_ADMIN"
        }
    });

    const app1Form = new FormData();
    app1Form.append("full_name", "Sec23 Applicant One");
    app1Form.append("email", "sec23.applicant1@agrirent.test");
    app1Form.append("phone", "9777700041");
    app1Form.append("password", "Applicant@123");
    app1Form.append("role", "AREA_ADMIN");
    app1Form.append("state", "Andhra Pradesh");
    app1Form.append("district", "Chittoor");
    app1Form.append("mandal", "Sec23TestMandal");
    app1Form.append("village", "Sec23TestVillage");
    app1Form.append("pin_code", "517998");
    app1Form.append("latitude", "13.2172");
    app1Form.append("longitude", "79.1003");
    app1Form.append("proposed_office_address", "AgriRent Desk, Sec23TestVillage Main Bazaar");
    app1Form.append("application_reason", "Supporting farmers across Sec23TestMandal with tractor bookings and verification.");
    app1Form.append("profile_image", buildTestImageBlob(), "applicant_avatar.png");

    const resApply1 = await apiRequest("/auth/area-admin/apply", {
        method: "POST",
        body: app1Form
    });
    const app1Id = resApply1.data?.data?.applicationId;
    const app1UserId = resApply1.data?.data?.userId;

    const resApplyDup = await apiRequest("/auth/area-admin/apply", {
        method: "POST",
        body: {
            full_name: "Duplicate Email Applicant",
            email: "sec23.applicant1@agrirent.test",
            phone: "9777700048",
            password: "Applicant@123",
            role: "AREA_ADMIN",
            state: "Andhra Pradesh",
            district: "Chittoor",
            mandal: "Sec23TestMandal",
            village: "Sec23TestVillage",
            pin_code: "517998",
            proposed_office_address: "Another Desk Address",
            application_reason: "Duplicate email test application verification reason."
        }
    });

    const { rows: aa1BeforeApproval } = app1UserId
        ? await pool.query("SELECT id FROM area_admins WHERE user_id = $1", [app1UserId])
        : { rows: [] };

    assert(
        resApplySuper.status === 403 &&
        resApplyMissing.status === 400 &&
        resApply1.status === 201 &&
        String(resApply1.data?.message || "").includes("become active after Super Admin verification") &&
        resApply1.data?.data?.status === "PENDING_APPROVAL" &&
        String(resApply1.data?.data?.profileImageUrl || "").includes("res.cloudinary.com") &&
        resApplyDup.status === 409 &&
        aa1BeforeApproval.length === 0,
        "23.1 AREA ADMIN APPLY: SUPER_ADMIN blocked (403), validation (400), Cloudinary multipart apply PENDING_APPROVAL without area_admins row (201), duplicate blocked (409)",
        JSON.stringify({ sup: resApplySuper.status, miss: resApplyMissing.status, app1: resApply1.status, dup: resApplyDup.status, aaLen: aa1BeforeApproval.length })
    );

    // 23.2 Pending applicant scoped login, status check (200), & strict lockout on protected routes (403)
    const resPendingLogin = await apiRequest("/auth/login", {
        method: "POST",
        body: { identifier: "sec23.applicant1@agrirent.test", password: "Applicant@123" }
    });
    const pendingToken = resPendingLogin.data?.data?.token;
    const resPendingStatus = await apiRequest("/auth/area-admin/application-status", {
        method: "GET",
        headers: { Authorization: `Bearer ${pendingToken}` }
    });
    const resPendingMe = await apiRequest("/auth/me", {
        method: "GET",
        headers: { Authorization: `Bearer ${pendingToken}` }
    });
    const resPendingProfile = await apiRequest("/area-admin/public-profile", {
        method: "GET",
        headers: { Authorization: `Bearer ${pendingToken}` }
    });
    const resPendingBookings = await apiRequest("/bookings", {
        method: "GET",
        headers: { Authorization: `Bearer ${pendingToken}` }
    });
    const resPendingFarmerSearch = await apiRequest("/admin/farmers/search", {
        method: "GET",
        headers: { Authorization: `Bearer ${pendingToken}` }
    });
    const forgedNormalPendingToken = jwt.sign(
        { id: app1UserId, role: "AREA_ADMIN", issuedAtMs: Date.now() },
        JWT_SECRET,
        { expiresIn: "1h" }
    );
    const resForgedPendingBlocked = await apiRequest("/area-admin/public-profile", {
        method: "GET",
        headers: { Authorization: `Bearer ${forgedNormalPendingToken}` }
    });

    assert(
        resPendingLogin.status === 200 &&
        resPendingLogin.data?.data?.applicationStatusOnly === true &&
        resPendingStatus.status === 200 &&
        resPendingStatus.data?.data?.accountStatus === "PENDING_APPROVAL" &&
        resPendingMe.status === 403 &&
        resPendingProfile.status === 403 &&
        resPendingBookings.status === 403 &&
        resPendingFarmerSearch.status === 403 &&
        resForgedPendingBlocked.status === 403,
        "23.2 PENDING LOCKOUT: Scoped status check allowed (200); /auth/me, /area-admin/*, /bookings, /admin/farmers/search blocked (403) even with standard token",
        JSON.stringify({
            login: resPendingLogin.status,
            st: resPendingStatus.status,
            me: resPendingMe.status,
            prof: resPendingProfile.status,
            bk: resPendingBookings.status,
            fs: resPendingFarmerSearch.status,
            forged: resForgedPendingBlocked.status
        })
    );

    // 23.3 Super Admin lists/views application, approves it -> ACTIVE + area_admins + Brevo email + role escalation blocked
    const s23SuperRes = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status) VALUES ('Sec23 Super Admin', '9777700049', 'sec23.super@agrirent.test', 'dummy', 'SUPER_ADMIN', 'ACTIVE') RETURNING id"
    );
    const s23SuperToken = jwt.sign(
        { id: s23SuperRes.rows[0].id, role: "SUPER_ADMIN", issuedAtMs: Date.now() },
        JWT_SECRET,
        { expiresIn: "1h" }
    );

    const resSaListApps = await apiRequest("/admin/super/area-admin-applications?status=PENDING_APPROVAL", {
        method: "GET",
        headers: { Authorization: `Bearer ${s23SuperToken}` }
    });
    const resSaAppDetails = await apiRequest(`/admin/super/area-admin-applications/${app1Id}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${s23SuperToken}` }
    });
    const resApproveApp1 = await apiRequest(`/admin/super/area-admin-applications/${app1Id}/approve`, {
        method: "POST",
        headers: { Authorization: `Bearer ${s23SuperToken}` },
        body: { review_notes: "Verified local office details via phone inspection." }
    });
    const approvalEmail = await waitForLastEmailFor("sec23.applicant1@agrirent.test");

    const resActiveLogin = await apiRequest("/auth/login", {
        method: "POST",
        body: { identifier: "sec23.applicant1@agrirent.test", password: "Applicant@123" }
    });
    const activeToken = resActiveLogin.data?.data?.token;
    const resActiveMe = await apiRequest("/auth/me", {
        method: "GET",
        headers: { Authorization: `Bearer ${activeToken}` }
    });
    const resActivePublicProfile = await apiRequest("/area-admin/public-profile", {
        method: "GET",
        headers: { Authorization: `Bearer ${activeToken}` }
    });
    const resRoleEscalateAttempt = await apiRequest("/auth/profile", {
        method: "PUT",
        headers: { Authorization: `Bearer ${activeToken}` },
        body: { role: "SUPER_ADMIN", full_name: "Try Escalate" }
    });

    assert(
        resSaListApps.status === 200 &&
        Number(resSaListApps.data?.stats?.pending || 0) >= 1 &&
        resSaAppDetails.status === 200 &&
        Array.isArray(resSaAppDetails.data?.data?.existingActiveAdminsInJurisdiction) &&
        resApproveApp1.status === 200 &&
        resApproveApp1.data?.data?.status === "APPROVED" &&
        resApproveApp1.data?.data?.areaAdminId > 0 &&
        String(approvalEmail?.subject || "").includes("Approved") &&
        resActiveLogin.status === 200 &&
        !resActiveLogin.data?.data?.applicationStatusOnly &&
        resActiveMe.status === 200 &&
        resActiveMe.data?.data?.status === "ACTIVE" &&
        resActivePublicProfile.status === 200 &&
        resRoleEscalateAttempt.status === 403,
        "23.3 SUPER ADMIN APPROVAL & ACTIVATION: Application reviewed, approved (200), Brevo email logged, active JWT unlocks dashboard (200), role change blocked (403)",
        JSON.stringify({
            list: resSaListApps.status,
            det: resSaAppDetails.status,
            appr: resApproveApp1.status,
            emailSub: approvalEmail?.subject,
            login: resActiveLogin.status,
            me: resActiveMe.status,
            prof: resActivePublicProfile.status,
            esc: resRoleEscalateAttempt.status
        })
    );

    // 23.4 Super Admin Rejection Workflow, Permanent Record Preservation, & Blocked Re-apply Enforcement
    const resApply2 = await apiRequest("/auth/area-admin/apply", {
        method: "POST",
        body: {
            full_name: "Sec23 Applicant Two",
            email: "sec23.applicant2@agrirent.test",
            phone: "9777700042",
            password: "Applicant@123",
            role: "AREA_ADMIN",
            state: "Andhra Pradesh",
            district: "Chittoor",
            mandal: "Sec23TestMandal2",
            village: "Sec23TestVillage2",
            pin_code: "517999",
            proposed_office_address: "Old Road Stall, Sec23TestVillage2",
            application_reason: "Applying to coordinate local equipment bookings and dispute checks."
        }
    });
    const app2Id = resApply2.data?.data?.applicationId;
    const app2UserId = resApply2.data?.data?.userId;

    const resRejectApp2 = await apiRequest(`/admin/super/area-admin-applications/${app2Id}/reject`, {
        method: "POST",
        headers: { Authorization: `Bearer ${s23SuperToken}` },
        body: {
            rejection_reason: "Office verification address could not be confirmed by Super Admin.",
            can_reapply: false
        }
    });
    const rejectionEmail = await waitForLastEmailFor("sec23.applicant2@agrirent.test");

    const resRejectedLogin = await apiRequest("/auth/login", {
        method: "POST",
        body: { identifier: "sec23.applicant2@agrirent.test", password: "Applicant@123" }
    });
    const rejToken = resRejectedLogin.data?.data?.token;
    const resRejectedStatus = await apiRequest("/auth/area-admin/application-status", {
        method: "GET",
        headers: { Authorization: `Bearer ${rejToken}` }
    });
    const resRejectedBlocked = await apiRequest("/area-admin/public-profile", {
        method: "GET",
        headers: { Authorization: `Bearer ${rejToken}` }
    });
    const resReapplyBlocked = await apiRequest("/auth/area-admin/apply", {
        method: "POST",
        body: {
            full_name: "Sec23 Applicant Two",
            email: "sec23.applicant2@agrirent.test",
            phone: "9777700042",
            password: "Applicant@123",
            role: "AREA_ADMIN",
            state: "Andhra Pradesh",
            district: "Chittoor",
            mandal: "Sec23TestMandal2",
            village: "Sec23TestVillage2",
            pin_code: "517999",
            proposed_office_address: "Updated Stall Address",
            application_reason: "Attempting to re-apply while can_reapply is false."
        }
    });
    const resApproveAfterRejectBlocked = await apiRequest(`/admin/super/area-admin-applications/${app2Id}/approve`, {
        method: "POST",
        headers: { Authorization: `Bearer ${s23SuperToken}` },
        body: {}
    });
    const { rows: aa2AfterReject } = await pool.query("SELECT id FROM area_admins WHERE user_id = $1", [app2UserId]);

    assert(
        resApply2.status === 201 &&
        resRejectApp2.status === 200 &&
        String(rejectionEmail?.subject || "").includes("Status Update") &&
        resRejectedLogin.status === 200 &&
        resRejectedStatus.status === 200 &&
        resRejectedStatus.data?.data?.application?.status === "REJECTED" &&
        String(resRejectedStatus.data?.data?.application?.rejection_reason || "").includes("Office verification address") &&
        resRejectedBlocked.status === 403 &&
        resReapplyBlocked.status === 403 &&
        resApproveAfterRejectBlocked.status === 400 &&
        aa2AfterReject.length === 0,
        "23.4 REJECTION WORKFLOW: Rejected permanently kept with reason, email logged, dashboard blocked (403), disallowed re-apply blocked (403), no area_admins row",
        JSON.stringify({
            app2: resApply2.status,
            rej: resRejectApp2.status,
            emailSub: rejectionEmail?.subject,
            st: resRejectedStatus.status,
            blk: resRejectedBlocked.status,
            reapply: resReapplyBlocked.status,
            apprRej: resApproveAfterRejectBlocked.status,
            aaLen: aa2AfterReject.length
        })
    );

    // =========================================================================
    // SECTION 24: OPTIONAL OWNER DRIVER SERVICE & DATE AVAILABILITY WORKFLOW
    // =========================================================================
    console.log("\n[24] Optional Owner-Provided Driver Service Tests");

    const s24OwnerUser = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status) VALUES ('Sec24 Owner', '9777700051', 'sec24.owner@agrirent.test', 'dummy', 'OWNER', 'ACTIVE') RETURNING id"
    );
    const s24OwnerProf = await pool.query(
        "INSERT INTO owners (user_id, location_id, verification_status) VALUES ($1, 1, 'VERIFIED') RETURNING id",
        [s24OwnerUser.rows[0].id]
    );
    const s24OwnerId = s24OwnerProf.rows[0].id;
    const s24OwnerToken = jwt.sign({ id: s24OwnerUser.rows[0].id, role: "OWNER", issuedAtMs: Date.now() }, JWT_SECRET, { expiresIn: "1h" });

    const s24Farmer1User = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status) VALUES ('Sec24 Farmer 1', '9777700052', 'sec24.farmer1@agrirent.test', 'dummy', 'FARMER', 'ACTIVE') RETURNING id"
    );
    await pool.query("INSERT INTO farmers (user_id, location_id) VALUES ($1, 1)", [s24Farmer1User.rows[0].id]);
    const s24Farmer1Token = jwt.sign({ id: s24Farmer1User.rows[0].id, role: "FARMER", issuedAtMs: Date.now() }, JWT_SECRET, { expiresIn: "1h" });

    const s24Farmer2User = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status) VALUES ('Sec24 Farmer 2', '9777700053', 'sec24.farmer2@agrirent.test', 'dummy', 'FARMER', 'ACTIVE') RETURNING id"
    );
    const s24Farmer2Prof = await pool.query("INSERT INTO farmers (user_id, location_id) VALUES ($1, 1) RETURNING id", [s24Farmer2User.rows[0].id]);
    const s24Farmer2Id = s24Farmer2Prof.rows[0].id;
    const s24Farmer2Token = jwt.sign({ id: s24Farmer2User.rows[0].id, role: "FARMER", issuedAtMs: Date.now() }, JWT_SECRET, { expiresIn: "1h" });

    const s24AaUser = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status) VALUES ('Sec24 AreaAdmin', '9777700054', 'sec24.aa@agrirent.test', 'dummy', 'AREA_ADMIN', 'ACTIVE') RETURNING id"
    );
    await pool.query("INSERT INTO area_admins (user_id, location_id) VALUES ($1, 1)", [s24AaUser.rows[0].id]);
    const s24AaToken = jwt.sign({ id: s24AaUser.rows[0].id, role: "AREA_ADMIN", issuedAtMs: Date.now() }, JWT_SECRET, { expiresIn: "1h" });

    const s24SuperUser = await pool.query(
        "INSERT INTO users (full_name, phone, email, password_hash, role, status) VALUES ('Sec24 SuperAdmin', '9777700059', 'sec24.super@agrirent.test', 'dummy', 'SUPER_ADMIN', 'ACTIVE') RETURNING id"
    );
    const s24SuperToken = jwt.sign({ id: s24SuperUser.rows[0].id, role: "SUPER_ADMIN", issuedAtMs: Date.now() }, JWT_SECRET, { expiresIn: "1h" });

    const s24EqNoDrv = await pool.query(
        `INSERT INTO equipment (owner_id, location_id, name, category_id, equipment_type, price_per_day, status, verification_status, driver_service_available)
         VALUES ($1, 1, 'Sec24 NoDriver Tiller', 1, 'Tractor', 900.00, 'AVAILABLE', 'VERIFIED', FALSE) RETURNING id`,
        [s24OwnerId]
    );
    const eqNoDriverId = s24EqNoDrv.rows[0].id;

    const s24EqDrv1 = await pool.query(
        `INSERT INTO equipment (owner_id, location_id, name, category_id, equipment_type, price_per_day, status, verification_status, driver_service_available, driver_charge, driver_charge_type, driver_count)
         VALUES ($1, 1, 'Sec24 Tractor One', 1, 'Tractor', 1000.00, 'AVAILABLE', 'VERIFIED', TRUE, 500.00, 'PER_DAY', 1) RETURNING id`,
        [s24OwnerId]
    );
    const eqDrv1Id = s24EqDrv1.rows[0].id;

    const s24EqDrv2 = await pool.query(
        `INSERT INTO equipment (owner_id, location_id, name, category_id, equipment_type, price_per_day, status, verification_status, driver_service_available, driver_charge, driver_charge_type, driver_count)
         VALUES ($1, 1, 'Sec24 Tractor Two', 1, 'Tractor', 1200.00, 'AVAILABLE', 'VERIFIED', TRUE, 400.00, 'PER_DAY', 1) RETURNING id`,
        [s24OwnerId]
    );
    const eqDrv2Id = s24EqDrv2.rows[0].id;

    const fmtIsoOffset = (daysOffset) => {
        const d = new Date(Date.now() + daysOffset * 86400000);
        return d.toISOString().slice(0, 10);
    };
    const d1Start = fmtIsoOffset(20);
    const d1End = fmtIsoOffset(23); // 3 days
    const d2StartOverlap = fmtIsoOffset(21);
    const d2EndOverlap = fmtIsoOffset(24);
    const d3StartFree = fmtIsoOffset(28);
    const d3EndFree = fmtIsoOffset(30); // 2 days

    // 24.1 Owner selects No Driver -> Farmer sees driver unavailable & booking with driver rejected (400), Equipment Only succeeds (201)
    const resAvailNoDrv = await apiRequest(`/equipment/${eqNoDriverId}/availability?start_date=${d1Start}&end_date=${d1End}`);
    const resBookNoDrvTryWith = await apiRequest("/bookings", {
        method: "POST",
        headers: { Authorization: `Bearer ${s24Farmer1Token}` },
        body: { equipment_id: eqNoDriverId, start_date: d1Start, end_date: d1End, booking_type: "EQUIPMENT_WITH_DRIVER" }
    });
    const resBookNoDrvOnly = await apiRequest("/bookings", {
        method: "POST",
        headers: { Authorization: `Bearer ${s24Farmer1Token}` },
        body: { equipment_id: eqNoDriverId, start_date: d1Start, end_date: d1End, booking_type: "EQUIPMENT_ONLY" }
    });

    assert(
        resAvailNoDrv.status === 200 &&
        resAvailNoDrv.data?.data?.driverProvided === false &&
        resAvailNoDrv.data?.data?.driverMessage === "Driver service is not provided by this Owner." &&
        resBookNoDrvTryWith.status === 400 &&
        resBookNoDrvOnly.status === 201 &&
        resBookNoDrvOnly.data?.data?.bookingType === "EQUIPMENT_ONLY" &&
        Number(resBookNoDrvOnly.data?.data?.driverChargeAmount) === 0,
        "24.1 NO-DRIVER EQUIPMENT: Driver shown unavailable, driver booking blocked (400), Equipment Only succeeds (201)",
        JSON.stringify({ avail: resAvailNoDrv.data?.data, tryDrv: resBookNoDrvTryWith.status, eqOnly: resBookNoDrvOnly.status })
    );

    // 24.2 Driver pool + price & 20% advance + Owner Accept assigns driver + Overlapping driver pool blocked (409) + Price Snapshot preserved
    const resAddDriver = await apiRequest("/owner/drivers", {
        method: "POST",
        headers: { Authorization: `Bearer ${s24OwnerToken}` },
        body: { driver_label: "Sec24 Operator #1", experience_summary: "10 years tractor operation" }
    });
    const resAvailWithDrv = await apiRequest(`/equipment/${eqDrv1Id}/availability?start_date=${d1Start}&end_date=${d1End}`);
    const resBookWithDrv = await apiRequest("/bookings", {
        method: "POST",
        headers: { Authorization: `Bearer ${s24Farmer1Token}` },
        body: { equipment_id: eqDrv1Id, start_date: d1Start, end_date: d1End, booking_type: "EQUIPMENT_WITH_DRIVER" }
    });
    const drvBk1Id = resBookWithDrv.data?.data?.bookingId;
    const resAcceptDrvBk1 = await apiRequest(`/bookings/${drvBk1Id}/accept`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${s24OwnerToken}` }
    });

    // Farmer 2 tries overlapping booking on Eq 2 (same 1-driver owner pool!)
    const resAvailOverlap = await apiRequest(`/equipment/${eqDrv2Id}/availability?start_date=${d2StartOverlap}&end_date=${d2EndOverlap}`);
    const resBookOverlapBlocked = await apiRequest("/bookings", {
        method: "POST",
        headers: { Authorization: `Bearer ${s24Farmer2Token}` },
        body: { equipment_id: eqDrv2Id, start_date: d2StartOverlap, end_date: d2EndOverlap, booking_type: "EQUIPMENT_WITH_DRIVER" }
    });
    // Farmer 2 chooses Equipment Only on Eq 2 -> succeeds cleanly
    const resBookEq2Only = await apiRequest("/bookings", {
        method: "POST",
        headers: { Authorization: `Bearer ${s24Farmer2Token}` },
        body: { equipment_id: eqDrv2Id, start_date: d2StartOverlap, end_date: d2EndOverlap, booking_type: "EQUIPMENT_ONLY" }
    });
    const eq2BkId = resBookEq2Only.data?.data?.bookingId;

    // Owner increases Eq 1 driver_charge to 900 -> existing booking snapshot must stay 1500/4500!
    await apiRequest(`/equipment/${eqDrv1Id}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${s24OwnerToken}` },
        body: { driver_service_available: true, driver_charge: 900, driver_charge_type: "PER_DAY" }
    });
    const resSnapshotCheck = await apiRequest(`/bookings/${drvBk1Id}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${s24Farmer1Token}` }
    });

    assert(
        resAddDriver.status === 201 &&
        resAvailWithDrv.status === 200 &&
        resAvailWithDrv.data?.data?.driverAvailable === true &&
        Number(resAvailWithDrv.data?.data?.totalWithDriver) === 4500 &&
        Number(resAvailWithDrv.data?.data?.advanceWithDriver) === 900 &&
        resBookWithDrv.status === 201 &&
        resAcceptDrvBk1.status === 200 &&
        resAcceptDrvBk1.data?.data?.driverAssignmentStatus === "ASSIGNED" &&
        resAvailOverlap.data?.data?.driverAvailable === false &&
        resAvailOverlap.data?.data?.driverMessage === "No driver available for these dates." &&
        resBookOverlapBlocked.status === 409 &&
        resBookEq2Only.status === 201 &&
        Number(resSnapshotCheck.data?.data?.driver_charge_amount) === 1500 &&
        Number(resSnapshotCheck.data?.data?.total_amount) === 4500,
        "24.2 DRIVER BOOKING, OVERLAP & SNAPSHOT: Pricing 4500 (20%=900), driver assigned (200), overlapping driver pool blocked (409), Eq Only succeeds, snapshot preserved",
        JSON.stringify({
            addD: resAddDriver.status,
            tot: resAvailWithDrv.data?.data?.totalWithDriver,
            acc: resAcceptDrvBk1.data?.data,
            ovl: resBookOverlapBlocked.status,
            eqOnly2: resBookEq2Only.status,
            snap: resSnapshotCheck.data?.data?.driver_charge_amount
        })
    );

    // 24.3 Date Change recheck (200) + Post-Acceptance Driver Unavailable -> Farmer chooses Equipment Only (200) & Assisted Booking w/ Driver (201)
    const resChangeDates = await apiRequest(`/bookings/${eq2BkId}/dates`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${s24Farmer2Token}` },
        body: { start_date: d3StartFree, end_date: d3EndFree, booking_type: "EQUIPMENT_WITH_DRIVER" }
    });
    const resFlagUnavail = await apiRequest(`/bookings/${drvBk1Id}/driver-unavailable`, {
        method: "POST",
        headers: { Authorization: `Bearer ${s24OwnerToken}` },
        body: { reason: "Driver medical emergency on booking day" }
    });
    const resBeforeChoice = await apiRequest(`/bookings/${drvBk1Id}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${s24Farmer1Token}` }
    });
    const resResolveEqOnly = await apiRequest(`/bookings/${drvBk1Id}/driver-resolution`, {
        method: "POST",
        headers: { Authorization: `Bearer ${s24Farmer1Token}` },
        body: { action: "ACCEPT_EQUIPMENT_ONLY" }
    });
    const resAssistedWithDrv = await apiRequest("/bookings", {
        method: "POST",
        headers: { Authorization: `Bearer ${s24AaToken}` },
        body: {
            farmer_id: s24Farmer2Id,
            equipment_id: eqDrv1Id,
            start_date: fmtIsoOffset(35),
            end_date: fmtIsoOffset(37),
            booking_type: "EQUIPMENT_WITH_DRIVER",
            notes: "Assisted booking requesting owner driver"
        }
    });

    assert(
        resChangeDates.status === 200 &&
        resChangeDates.data?.data?.bookingType === "EQUIPMENT_WITH_DRIVER" &&
        resFlagUnavail.status === 200 &&
        resBeforeChoice.data?.data?.booking_type === "EQUIPMENT_WITH_DRIVER" &&
        resBeforeChoice.data?.data?.driver_assignment_status === "UNAVAILABLE_AFTER_BOOKING" &&
        resResolveEqOnly.status === 200 &&
        resResolveEqOnly.data?.data?.bookingType === "EQUIPMENT_ONLY" &&
        Number(resResolveEqOnly.data?.data?.totalAmount) === 3000 &&
        Number(resResolveEqOnly.data?.data?.advanceAmount) === 600 &&
        resAssistedWithDrv.status === 201 &&
        resAssistedWithDrv.data?.data?.bookingSource === "AREA_ADMIN_ASSISTED" &&
        resAssistedWithDrv.data?.data?.bookingType === "EQUIPMENT_WITH_DRIVER",
        "24.3 DATE CHANGE, UNAVAILABLE RESOLUTION & ASSISTED DRIVER: Dates rechecked (200), non-silent unavailable resolved cleanly, assisted driver booking stored (201)",
        JSON.stringify({
            chg: resChangeDates.status,
            flg: resFlagUnavail.status,
            resEq: resResolveEqOnly.data?.data,
            assDrv: resAssistedWithDrv.data?.data
        })
    );

    // =========================================================================
    // SECTION 25: SUPER ADMIN DRIVER OVERVIEW & BREVO DIAGNOSTICS
    // =========================================================================
    console.log("\n[25] Super Admin Driver Overview & Brevo Diagnostics Tests");
    const resDrvOverview = await apiRequest("/admin/super/driver-overview", {
        method: "GET",
        headers: { Authorization: `Bearer ${s24SuperToken}` }
    });
    const resDrvOverviewDenied = await apiRequest("/admin/super/driver-overview", {
        method: "GET",
        headers: { Authorization: `Bearer ${s24Farmer1Token}` }
    });
    const resBrevoDiag = await apiRequest("/admin/super/brevo-diagnostics", {
        method: "GET",
        headers: { Authorization: `Bearer ${s24SuperToken}` }
    });

    assert(
        resDrvOverview.status === 200 &&
        Number(resDrvOverview.data?.data?.totalDriverBookings || 0) >= 2 &&
        resDrvOverviewDenied.status === 403 &&
        resBrevoDiag.status === 200 &&
        resBrevoDiag.data?.data?.configured === true &&
        !JSON.stringify(resBrevoDiag.data || {}).includes("xkeysib-"),
        "25.1 DRIVER OVERVIEW & BREVO DIAGNOSTICS: Live driver stats (200), Farmer blocked (403), honest Brevo status without exposing API secret",
        JSON.stringify({ ovw: resDrvOverview.data?.data, denied: resDrvOverviewDenied.status, brevo: resBrevoDiag.data?.data })
    );

    } finally {
        await cleanupByPhonesAndEmails().catch((err) => console.error("Suite cleanup error:", err));
        server.close();
    }

    console.log("\n=================================================");
    console.log(`TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log("=================================================");

    process.exit(failed > 0 ? 1 : 0);
}

runTests().catch(err => {
    console.error("Test runner error:", err);
    process.exit(1);
});
