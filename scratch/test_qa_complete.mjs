import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import "../backend/config/env.js";
import pool from "../backend/db.js";
import cloudinary from "../backend/config/cloudinary.js";
import { checkEmailReachability } from "./qa_email_probe.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, "../backend");

const PORT = 5099;
const baseUrl = `http://127.0.0.1:${PORT}/api`;

const results = {
  passed: 0,
  failed: 0,
  failures: [],
};

function check(cond, name, detail = "") {
  if (cond) {
    console.log(`  [PASS] ${name}`);
    results.passed++;
  } else {
    console.error(`  [FAIL] ${name} -> ${detail}`);
    results.failed++;
    results.failures.push({ name, detail });
  }
}

async function req(urlPath, { method = "GET", token = null, body = null, formData = null, rawBody = null, extraHeaders = {} } = {}) {
  const headers = { ...extraHeaders };
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (formData) {
    payload = formData;
  } else if (rawBody !== null) {
    headers["Content-Type"] = "application/json";
    payload = rawBody;
  } else if (body !== null) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${baseUrl}${urlPath}`, { method, headers, body: payload });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, headers: res.headers, data };
}

async function waitForServer(timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${baseUrl}/health`);
      if (r.ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Test server did not become ready in time");
}

const VALID_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

async function main() {
  const serverProc = spawn("node", ["server.js"], {
    cwd: backendDir,
    env: {
      ...process.env,
      PORT: String(PORT),
      DISABLE_SCHEDULER: "true",
      RATE_LIMIT_MAX_OVERRIDE: "500",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  let serverStderr = "";
  serverProc.stderr.on("data", (d) => {
    serverStderr += d.toString();
  });

  const createdUserIds = [];
  const createdBookingIds = [];
  const createdEquipmentIds = [];
  const createdLocationIds = [];
  const tag = Date.now().toString().slice(-6);

  try {
    await waitForServer();
    console.log("=== QA AUDIT TEST SUITE START (REAL server.js on port " + PORT + ") ===");

    // 1. Health, DB-check, CORS & 404 JSON check
    const health = await req("/health");
    check(health.status === 200 && health.data?.success, "GET /api/health returns 200");
    const dbCheck = await req("/db-check");
    check(dbCheck.status === 200 && dbCheck.data?.solution === 2, "GET /api/db-check verifies MySQL connection");
    const notFound = await req("/non-existent-route-qa");
    check(notFound.status === 404 && notFound.data?.success === false, "404 catch-all returns JSON");
    const badJson = await req("/auth/login", { method: "POST", rawBody: "{bad-json" });
    check(badJson.status === 400, "Invalid JSON payload handled cleanly with 400", JSON.stringify(badJson.data));
    const blockedCors = await req("/locations", { extraHeaders: { Origin: "https://evil-attacker.example" } });
    check(blockedCors.status === 403, "Disallowed CORS origin blocked with 403", JSON.stringify(blockedCors.data));
    const okCors = await req("/locations", { extraHeaders: { Origin: "http://localhost:5173" } });
    check(okCors.status === 200 && okCors.headers.get("access-control-allow-origin") === "http://localhost:5173", "Allowed frontend CORS origin permitted");

    check(okCors.headers.get("x-content-type-options") === "nosniff", "Security header X-Content-Type-Options set");
    check(okCors.headers.get("x-frame-options") === "DENY", "Security header X-Frame-Options set");
    check(!okCors.headers.get("x-powered-by"), "X-Powered-By header disabled");

    // 2. Cloudinary & Brevo check
    try {
      const ping = await cloudinary.api.ping();
      check(ping?.status === "ok", "Cloudinary API ping succeeds");
    } catch (err) {
      check(false, "Cloudinary API ping succeeds", err.message);
    }
    await checkEmailReachability();

    // 3. Seed isolated locations/users via real auth/admin APIs!
    const [locs] = await pool.query("SELECT id FROM locations ORDER BY id ASC LIMIT 2");
    let loc1 = locs[0]?.id;
    let loc2 = locs[1]?.id;
    if (!loc2) {
      const [lr] = await pool.query(
        "INSERT INTO locations (state, district, mandal, panchayat, village) VALUES ('AP', 'TestDist', 'TestMandal2', 'TestPan2', ?)",
        [`QA_Village_${tag}`]
      );
      loc2 = lr.insertId;
      createdLocationIds.push(loc2);
    }
    const [cats] = await pool.query("SELECT id FROM equipment_categories WHERE status = 'ACTIVE' LIMIT 1");
    const catId = cats[0].id;

    // Login existing seeded SUPER_ADMIN from .env
    const saEmail = process.env.SUPER_ADMIN_EMAIL || "superadmin@agrirent.com";
    const saPass = process.env.SUPER_ADMIN_PASSWORD || "SuperAdmin@2026!";
    const saLogin = await req("/auth/login", { method: "POST", body: { identifier: saEmail, password: saPass } });
    check(saLogin.status === 200 && Boolean(saLogin.data?.data?.token), "Seeded SUPER_ADMIN login works", JSON.stringify(saLogin.data));
    const saToken = saLogin.data?.data?.token;

    // Register Farmer 1, Farmer 2, Owner 1, Owner 2 via REAL /auth/register + DB OTP activation (simulating real registration)
    const registerAndActivate = async (role, suffix, locationId) => {
      const phone = `6${String(Math.floor(100000000 + Math.random() * 899999999))}`;
      const email = `qa_${role.toLowerCase()}_${tag}_${suffix}@agrirent.test`;
      const password = "TestPass@2026!";
      const regRes = await req("/auth/register", {
        method: "POST",
        body: { full_name: `QA ${role} ${suffix}`, phone, email, password, role, location_id: locationId, address: "QA Farm Rd" },
      });
      if (regRes.status !== 201) throw new Error(`Register failed for ${role}: ${JSON.stringify(regRes.data)}`);
      const userId = regRes.data.data.userId;
      createdUserIds.push(userId);
      // Activate for test via DB (since Brevo IP auth is external) and log in via /auth/login
      await pool.query("UPDATE users SET status = 'ACTIVE' WHERE id = ?", [userId]);
      if (role === "OWNER") {
        await pool.query("UPDATE owners SET verification_status = 'VERIFIED' WHERE user_id = ?", [userId]);
      }
      const loginRes = await req("/auth/login", { method: "POST", body: { identifier: email, password } });
      if (loginRes.status !== 200) throw new Error(`Login failed for ${role}: ${JSON.stringify(loginRes.data)}`);
      return {
        userId,
        token: loginRes.data.data.token,
        user: loginRes.data.data.user,
        email,
        phone,
        password,
        locationId,
      };
    };

    const farmer1 = await registerAndActivate("FARMER", "f1", loc1);
    const farmer2 = await registerAndActivate("FARMER", "f2", loc2);
    const owner1 = await registerAndActivate("OWNER", "o1", loc1);
    const owner2 = await registerAndActivate("OWNER", "o2", loc2);

    // Create Area Admin for loc1 via REAL Super Admin endpoint POST /api/admin/super/area-admins
    const aaPhone = `6${String(Math.floor(100000000 + Math.random() * 899999999))}`;
    const aaEmail = `qa_aa_${tag}@agrirent.test`;
    const aaCreate = await req("/admin/super/area-admins", {
      method: "POST",
      token: saToken,
      body: { full_name: `QA AreaAdmin ${tag}`, phone: aaPhone, email: aaEmail, password: "AreaPass@2026!", location_id: loc1 },
    });
    check(aaCreate.status === 201, "Super Admin creates Area Admin (201)", JSON.stringify(aaCreate.data));
    const aaUserId = aaCreate.data?.data?.userId;
    if (aaUserId) createdUserIds.push(aaUserId);
    const aaLogin = await req("/auth/login", { method: "POST", body: { identifier: aaEmail, password: "AreaPass@2026!" } });
    const aa1 = {
      userId: aaUserId,
      profileId: aaCreate.data?.data?.areaAdminId,
      token: aaLogin.data?.data?.token,
      locationId: loc1,
    };

    // 4. Auth negative / security tests
    console.log("\n--- Auth & Security Tests ---");
    const regSuper = await req("/auth/register", {
      method: "POST",
      body: { full_name: "Hacker", phone: "9876543211", email: `hk_${tag}@test.com`, password: "Password1", role: "SUPER_ADMIN" },
    });
    check(regSuper.status === 400, "Public registration as SUPER_ADMIN blocked (400)");

    const sqliLogin = await req("/auth/login", { method: "POST", body: { identifier: "' OR '1'='1", password: "' OR '1'='1" } });
    check(sqliLogin.status === 401, "SQLi attempt in login safely returns 401");

    const sqliSearch = await req(`/equipment/search?name=${encodeURIComponent("' OR 1=1 -- ")}`);
    check(sqliSearch.status === 200 && Array.isArray(sqliSearch.data?.data), "SQLi in equipment search safely parameterized");

    // Password change + immediate login within <500ms (tests datetime rounding!)
    const cpUser = await registerAndActivate("FARMER", "cp", loc1);
    const cpRes = await req("/auth/change-password", {
      method: "POST",
      token: cpUser.token,
      body: { current_password: cpUser.password, new_password: "NewPass@2026!", confirm_password: "NewPass@2026!" },
    });
    check(cpRes.status === 200, "Change password succeeds (200)");
    const oldTokenCheck = await req("/auth/me", { token: cpUser.token });
    check(oldTokenCheck.status === 401, "Old JWT rejected after password change (401)");
    const reLogin = await req("/auth/login", { method: "POST", body: { identifier: cpUser.email, password: "NewPass@2026!" } });
    const freshToken = reLogin.data?.data?.token;
    const immediateMe = await req("/auth/me", { token: freshToken });
    check(immediateMe.status === 200, "Immediate /auth/me right after password change succeeds (200)", JSON.stringify(immediateMe.data));

    const logoutRes = await req("/auth/logout", { method: "POST", token: freshToken });
    check(logoutRes.status === 200, "Logout succeeds (200)");
    const afterLogoutMe = await req("/auth/me", { token: freshToken });
    check(afterLogoutMe.status === 401, "Token rejected after logout (401)");

    // 5. Equipment & Cloudinary real upload/delete
    console.log("\n--- Equipment & Cloudinary Tests ---");
    const eq1Create = await req("/equipment", {
      method: "POST",
      token: owner1.token,
      body: { name: `QA Tractor Loc1 ${tag}`, category_id: catId, price_per_day: 2500, location_id: loc1 },
    });
    check(eq1Create.status === 201, "Owner1 creates equipment (201)");
    const eq1Id = eq1Create.data?.data?.equipmentId;
    if (eq1Id) createdEquipmentIds.push(eq1Id);

    const eq2Create = await req("/equipment", {
      method: "POST",
      token: owner2.token,
      body: { name: `QA Tractor Loc2 ${tag}`, category_id: catId, price_per_day: 3000, location_id: loc2 },
    });
    const eq2Id = eq2Create.data?.data?.equipmentId;
    if (eq2Id) createdEquipmentIds.push(eq2Id);

    const fdMedia = new FormData();
    fdMedia.append("media", new Blob([Buffer.from(VALID_PNG_BASE64, "base64")], { type: "image/png" }), "qa.png");
    const upMediaRes = await req(`/equipment/${eq1Id}/media`, { method: "POST", token: owner1.token, formData: fdMedia });
    check(upMediaRes.status === 201 && Boolean(upMediaRes.data?.data?.fileUrl), "Cloudinary real image upload succeeds (201)", JSON.stringify(upMediaRes.data));
    const mediaId = upMediaRes.data?.data?.id;

    const fdBad = new FormData();
    fdBad.append("media", new Blob(["bad"], { type: "text/plain" }), "bad.txt");
    const badUpload = await req(`/equipment/${eq1Id}/media`, { method: "POST", token: owner1.token, formData: fdBad });
    check(badUpload.status === 400 || badUpload.status === 500, "Invalid file type rejected cleanly", JSON.stringify(badUpload));

    if (mediaId) {
      const delMedia = await req(`/equipment/${eq1Id}/media/${mediaId}`, { method: "DELETE", token: owner1.token });
      check(delMedia.status === 200, "Cloudinary media delete succeeds (200)");
    }

    // Check public GET /equipment/:id PII exposure
    const pubEqDetails = await req(`/equipment/${eq1Id}`);
    check(
      pubEqDetails.status === 200 && pubEqDetails.data?.data?.owner_email === undefined,
      "Public GET /equipment/:id does not expose owner_email",
      `owner_email=${pubEqDetails.data?.data?.owner_email}`
    );

    const aaWrongVerify = await req(`/equipment/${eq2Id}/verification`, { method: "PATCH", token: aa1.token, body: { verification_status: "VERIFIED" } });
    check(aaWrongVerify.status === 403, "Area Admin blocked from verifying equipment outside assigned area (403)");
    const aaRightVerify = await req(`/equipment/${eq1Id}/verification`, { method: "PATCH", token: aa1.token, body: { verification_status: "VERIFIED" } });
    check(aaRightVerify.status === 200, "Area Admin verifies equipment in assigned area (200)");
    await req(`/equipment/${eq2Id}/verification`, { method: "PATCH", token: saToken, body: { verification_status: "VERIFIED" } });

    const aaSuspend = await req(`/admin/super/users/${farmer1.userId}/account-action`, {
      method: "POST",
      token: aa1.token,
      body: { actionType: "SUSPEND", reason: "Forbidden" },
    });
    check(aaSuspend.status === 403, "Area Admin blocked from suspending users (403)");

    // 6. Booking & Payment bug checks
    console.log("\n--- Booking, Payment & Inspection Tests ---");
    const d1 = new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10);
    const d2 = new Date(Date.now() + 22 * 86400000).toISOString().slice(0, 10);
    const [bConc1, bConc2] = await Promise.all([
      req("/bookings", { method: "POST", token: farmer1.token, body: { equipment_id: eq1Id, start_date: d1, end_date: d2 } }),
      req("/bookings", { method: "POST", token: farmer2.token, body: { equipment_id: eq1Id, start_date: d1, end_date: d2 } }),
    ]);
    const statuses = [bConc1.status, bConc2.status].sort();
    check(statuses[0] === 201 && statuses[1] === 409, "Simultaneous booking conflict prevents double booking", JSON.stringify(statuses));
    const b1Id = bConc1.status === 201 ? bConc1.data.data.bookingId : bConc2.data.data.bookingId;
    const b1FarmerToken = bConc1.status === 201 ? farmer1.token : farmer2.token;
    if (b1Id) createdBookingIds.push(b1Id);

    const payPending = await req("/payments", {
      method: "POST",
      token: b1FarmerToken,
      body: { booking_id: b1Id, transaction_id: `PREPAY_${tag}`, payment_method: "UPI" },
    });
    const [b1Row] = await pool.query("SELECT status FROM bookings WHERE id = ?", [b1Id]);
    check(
      payPending.status === 400 && b1Row[0]?.status === "PENDING",
      "Payment on PENDING booking rejected (400) WITHOUT cancelling PENDING booking",
      `payStatus=${payPending.status}, msg=${payPending.data?.message}, dbStatus=${b1Row[0]?.status}`
    );

    if (b1Row[0]?.status === "PENDING") {
      await req(`/bookings/${b1Id}/accept`, { method: "PATCH", token: owner1.token });
      const pay = await req("/payments", {
        method: "POST",
        token: b1FarmerToken,
        body: { booking_id: b1Id, transaction_id: `TXN_QA_${tag}`, payment_method: "UPI" },
      });
      check(pay.status === 201 && Number(pay.data?.data?.amount) === 1000, "20% advance payment submitted (₹1000 of ₹5000)");
      const p1Id = pay.data?.data?.paymentId;

      const ver = await req(`/payments/${p1Id}/verify`, { method: "PATCH", token: owner1.token });
      check(ver.status === 200, "Owner verifies payment -> CONFIRMED");

      // Payment on CONFIRMED booking MUST NOT cancel CONFIRMED booking
      const payConfirmed = await req("/payments", {
        method: "POST",
        token: b1FarmerToken,
        body: { booking_id: b1Id, transaction_id: `CONF_${tag}`, payment_method: "UPI" },
      });
      const [b1AfterConfPay] = await pool.query("SELECT status FROM bookings WHERE id = ?", [b1Id]);
      check(
        payConfirmed.status === 400 && b1AfterConfPay[0]?.status === "CONFIRMED",
        "Payment on CONFIRMED booking rejected without cancelling booking",
        `dbStatus=${b1AfterConfPay[0]?.status}`
      );

      // Complete Stage 1 + Stage 2
      const inspPayload = {
        engine_condition: "EXCELLENT",
        tyres_condition: "GOOD",
        body_condition: "GOOD",
        fuel_level: "FULL",
        odometer_hours: 100,
        checklist_notes: "Clean",
        is_damage_reported: false,
      };
      await req(`/bookings/${b1Id}/inspections/initial`, { method: "POST", token: owner1.token, body: inspPayload });
      await req(`/bookings/${b1Id}/inspections/initial`, { method: "POST", token: b1FarmerToken, body: inspPayload });
      await req(`/bookings/${b1Id}/inspections/initial/confirm`, { method: "PATCH", token: owner1.token });
      const c1 = await req(`/bookings/${b1Id}/inspections/initial/confirm`, { method: "PATCH", token: b1FarmerToken });
      check(c1.status === 200 && c1.data?.data?.bookingStatus === "IN_PROGRESS", "Handover finalized -> IN_PROGRESS");

      await req(`/bookings/${b1Id}/inspections/final`, { method: "POST", token: owner1.token, body: inspPayload });
      await req(`/bookings/${b1Id}/inspections/final`, { method: "POST", token: b1FarmerToken, body: inspPayload });
      await req(`/bookings/${b1Id}/inspections/final/confirm`, { method: "PATCH", token: owner1.token });
      const c2 = await req(`/bookings/${b1Id}/inspections/final/confirm`, { method: "PATCH", token: b1FarmerToken });
      check(c2.status === 200 && c2.data?.data?.bookingStatus === "COMPLETED", "Return finalized -> COMPLETED");
    }

    // 7. Dispute evidence Video + PDF upload bug check
    console.log("\n--- Dispute Evidence Tests ---");
    const [bDispIns] = await pool.query(
      `INSERT INTO bookings (equipment_id, farmer_id, start_date, end_date, price_per_day, total_amount, advance_amount, status)
       VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY), DATE_ADD(NOW(), INTERVAL 31 DAY), 2500, 2500, 500, 'DISPUTED')`,
      [eq1Id, farmer1.user.farmerId]
    );
    const dispBookingId = bDispIns.insertId;
    createdBookingIds.push(dispBookingId);
    const [rdIns] = await pool.query(
      `INSERT INTO refund_disputes (booking_id, dispute_reason, dispute_category, raised_by_user_id, raised_by_role, status, assigned_area_admin_id)
       VALUES (?, 'QA Test Dispute', 'EQUIPMENT_DAMAGE_DISPUTE', ?, 'FARMER', 'UNDER_ADMIN_REVIEW', ?)`,
      [dispBookingId, farmer1.userId, aa1.profileId]
    );
    const dispId = rdIns.insertId;

    const fdPdf = new FormData();
    fdPdf.append("evidence", new Blob(["%PDF-1.4 QA test"], { type: "application/pdf" }), "qa_receipt.pdf");
    fdPdf.append("title", "QA PDF Receipt");
    const pdfRes = await req(`/admin/disputes/${dispId}/evidence`, { method: "POST", token: aa1.token, formData: fdPdf });
    check(pdfRes.status === 201, "PDF dispute evidence upload succeeds (201)", JSON.stringify(pdfRes.data));

    const fdVidBad = new FormData();
    fdVidBad.append("evidence", new Blob([Buffer.from("00000018667479706d703432", "hex")], { type: "video/mp4" }), "qa_clip.mp4");
    fdVidBad.append("title", "Corrupt MP4 Clip");
    const vidBadRes = await req(`/admin/disputes/${dispId}/evidence`, { method: "POST", token: aa1.token, formData: fdVidBad });
    check(vidBadRes.status === 400, "Corrupt video (.mp4) rejected cleanly with 400 instead of 500", JSON.stringify(vidBadRes.data));

    const fdVidEnum = new FormData();
    fdVidEnum.append("evidence", new Blob([Buffer.from(VALID_PNG_BASE64, "base64")], { type: "image/png" }), "qa_frame.png");
    fdVidEnum.append("title", "Video Fallback Enum Check");
    fdVidEnum.append("evidence_type", "VIDEO");
    const vidEnumRes = await req(`/admin/disputes/${dispId}/evidence`, { method: "POST", token: aa1.token, formData: fdVidEnum });
    check(
      vidEnumRes.status === 201 && vidEnumRes.data?.data?.[0]?.evidenceType === "IMAGE",
      "Dispute evidence invalid VIDEO type falls back cleanly to DB ENUM IMAGE (201)",
      JSON.stringify(vidEnumRes.data)
    );
    for (const r of [pdfRes, vidEnumRes]) {
      for (const item of r.data?.data || []) {
        if (item.publicId) {
          await cloudinary.uploader.destroy(item.publicId, {
            resource_type: item.evidenceType === "IMAGE" ? "image" : "raw",
          }).catch(() => {});
        }
      }
    }

    console.log(`\n=== QA SUMMARY: ${results.passed} PASSED, ${results.failed} FAILED ===`);
    if (results.failures.length > 0) {
      console.log("Failures:", JSON.stringify(results.failures, null, 2));
    }
    if (serverStderr.trim()) {
      console.log("Server stderr snippet:", serverStderr.slice(0, 600));
    }
  } finally {
    try {
      if (createdBookingIds.length > 0) {
        await pool.query("DELETE FROM dispute_audit_logs WHERE dispute_id IN (SELECT id FROM refund_disputes WHERE booking_id IN (?))", [createdBookingIds]);
        await pool.query("DELETE FROM dispute_evidence WHERE dispute_id IN (SELECT id FROM refund_disputes WHERE booking_id IN (?))", [createdBookingIds]);
        await pool.query("DELETE FROM refund_disputes WHERE booking_id IN (?)", [createdBookingIds]);
        await pool.query("DELETE FROM inspection_media WHERE booking_id IN (?)", [createdBookingIds]);
        await pool.query("DELETE FROM equipment_inspections WHERE booking_id IN (?)", [createdBookingIds]);
        await pool.query("DELETE FROM booking_payments WHERE booking_id IN (?)", [createdBookingIds]);
        await pool.query("DELETE FROM bookings WHERE id IN (?)", [createdBookingIds]);
      }
      if (createdEquipmentIds.length > 0) {
        await pool.query("DELETE FROM equipment_media WHERE equipment_id IN (?)", [createdEquipmentIds]);
        await pool.query("DELETE FROM equipment WHERE id IN (?)", [createdEquipmentIds]);
      }
      if (createdUserIds.length > 0) {
        await pool.query("DELETE FROM farmers WHERE user_id IN (?)", [createdUserIds]);
        await pool.query("DELETE FROM owners WHERE user_id IN (?)", [createdUserIds]);
        await pool.query("DELETE FROM area_admins WHERE user_id IN (?)", [createdUserIds]);
        await pool.query("DELETE FROM users WHERE id IN (?)", [createdUserIds]);
      }
      if (createdLocationIds.length > 0) {
        await pool.query("DELETE FROM locations WHERE id IN (?)", [createdLocationIds]);
      }
    } catch (cleanErr) {
      console.warn("Cleanup warning:", cleanErr.message);
    }
    serverProc.kill("SIGTERM");
    process.exit(results.failed > 0 ? 1 : 0);
  }
}

main().catch((err) => {
  console.error("Fatal QA script error:", err);
  process.exit(1);
});
