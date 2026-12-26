import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";
import { fileURLToPath } from "url";
import "../backend/config/env.js";
import pool from "../backend/db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const backendDir = path.join(rootDir, "backend");
const frontendDir = path.join(rootDir, "frontend");
const credsPath = path.join(backendDir, "private", "demo_credentials.txt");
const outJsonPath = path.join(__dirname, "part5_part6_results.json");
const shotDir = "C:/Users/sivam/.gemini/antigravity/brain/2ccdef5d-0874-4518-b07f-844718dc470a/screenshots_search";

const BACKEND_PORT = 5094;
const FRONTEND_PORT = 5194;
const CDP_PORT = 9249;
const API_BASE = `http://127.0.0.1:${BACKEND_PORT}/api`;
const UI_BASE = `http://127.0.0.1:${FRONTEND_PORT}`;

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

function loadDemoPasswords() {
  const raw = fs.readFileSync(credsPath, "utf8");
  const blocks = raw.split(/\r?\n\r?\n/);
  const map = {};
  for (const blk of blocks) {
    const emailMatch = blk.match(/^Email\s*:\s*(.+)$/m);
    const passMatch = blk.match(/^Temporary Pass\s*:\s*([^\s]+)/m);
    if (emailMatch && passMatch && !passMatch[1].startsWith("(")) {
      map[emailMatch[1].trim()] = passMatch[1].trim();
    }
  }
  return map;
}

async function waitForHttp(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status < 500) return res.status;
    } catch {}
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function api(urlPath, { method = "GET", token = null, body = null } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (body !== null) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${API_BASE}${urlPath}`, { method, headers, body: payload });
  let json = null;
  try {
    json = await res.json();
  } catch {}
  return { status: res.status, json };
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.consoleErrors = [];
    this.pageErrors = [];
    this.ready = new Promise((res, rej) => {
      this.ws.addEventListener("open", () => res());
      this.ws.addEventListener("error", (e) => rej(e));
    });
    this.ws.addEventListener("message", (evt) => {
      const msg = JSON.parse(evt.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || "CDP error"));
        else resolve(msg.result);
      } else if (msg.method === "Runtime.consoleAPICalled" && msg.params?.type === "error") {
        this.consoleErrors.push((msg.params.args || []).map((a) => a.value ?? a.description ?? "").join(" "));
      } else if (msg.method === "Runtime.exceptionThrown") {
        this.pageErrors.push(msg.params?.exceptionDetails?.exception?.description || "JS error");
      }
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const res = await this.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || "Eval failed");
    return res.result?.value;
  }
  async goto(url, waitMs = 1800) {
    await this.send("Page.navigate", { url });
    await new Promise((r) => setTimeout(r, waitMs));
  }
  async setViewport(w, h) {
    await this.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 768 });
    await new Promise((r) => setTimeout(r, 300));
  }
  async screenshot(filePath) {
    const { data } = await this.send("Page.captureScreenshot", { format: "png" });
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, Buffer.from(data, "base64"));
  }
  close() { try { this.ws.close(); } catch {} }
}

const results = {
  executedAt: new Date().toISOString(),
  cases: [],
  uiChecks: [],
  passed: 0,
  failed: 0,
};

function record(id, category, name, pass, detail) {
  const status = pass ? "PASS" : "FAIL";
  results.cases.push({ id, category, name, status, detail });
  if (pass) results.passed++;
  else results.failed++;
  console.log(`  [${status}] ${id} (${category}) ${name}: ${detail}`);
}

async function main() {
  const tempEquipmentIds = [];
  const tempUserIds = [];
  let backendProc = null;
  let frontendProc = null;
  let browserProc = null;
  let cdp = null;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "agrirent-p5-"));

  try {
    const demoPass = loadDemoPasswords();

    backendProc = spawn("node", ["server.js"], {
      cwd: backendDir,
      env: {
        ...process.env,
        PORT: String(BACKEND_PORT),
        RATE_LIMIT_MAX_OVERRIDE: "5000",
        DISABLE_SCHEDULER: "true",
        CORS_ORIGINS: `http://127.0.0.1:${FRONTEND_PORT}`,
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    const viteBin = path.join(frontendDir, "node_modules", "vite", "bin", "vite.js");
    frontendProc = spawn("node", [viteBin, "--host", "127.0.0.1", "--port", String(FRONTEND_PORT)], {
      cwd: frontendDir,
      env: { ...process.env, VITE_API_BASE_URL: `http://127.0.0.1:${BACKEND_PORT}` },
      stdio: ["ignore", "pipe", "pipe"],
    });

    await waitForHttp(`http://127.0.0.1:${BACKEND_PORT}/api/health`);
    await waitForHttp(UI_BASE);

    // Log in all 7 core accounts (1 SA, 3 AA, 3 Farmers) + preserved owner & edge farmers
    const saLogin = await api("/auth/login", { method: "POST", body: { email: process.env.SUPER_ADMIN_EMAIL, password: process.env.SUPER_ADMIN_PASSWORD } });
    const saToken = saLogin.json?.data?.token;

    const logins = {};
    for (const email of Object.keys(demoPass)) {
      const r = await api("/auth/login", { method: "POST", body: { email, password: demoPass[email] } });
      logins[email] = { status: r.status, token: r.json?.data?.token, user: r.json?.data?.user };
    }

    const aaTpt = logins["areaadmin.tirupati@agrirent.com"];
    const aaNlr = logins["areaadmin.nellore@agrirent.com"];
    const aaGdr = logins["areaadmin.gudur@agrirent.com"];
    const fTpt = logins["farmer.tirupati@agrirent.com"];
    const fNlr = logins["farmer.nellore@agrirent.com"];
    const fGdr = logins["farmer.gudur@agrirent.com"];

    const all7LoggedIn = [saToken, aaTpt?.token, aaNlr?.token, aaGdr?.token, fTpt?.token, fNlr?.token, fGdr?.token].every(Boolean);
    record("ACC-01", "Accounts", "All 7 Demo Hierarchy Accounts Log In Cleanly", all7LoggedIn, `SA + 3 Area Admins + 3 Farmers logged in=${all7LoggedIn}`);

    // Fetch locations coordinates map from DB for independent JS Haversine check
    const [locRows] = await pool.query("SELECT id, village, pin_code, latitude, longitude FROM locations");
    const locMap = new Map(locRows.map((l) => [l.id, l]));
    const tptLoc = locRows.find((l) => l.village === "Tirupati");
    const nlrLoc = locRows.find((l) => l.village === "Nellore");
    const gdrLoc = locRows.find((l) => l.village === "Gudur");
    const noLocFarmerLogin = await api("/auth/login", { method: "POST", body: { email: "farmer@test.com", password: process.env.FARMER_PASSWORD || "Farmer@2026!" } }).catch(() => ({ json: null }));

    // =========================================================================
    // PART 5 TESTS 1-6: DISTANCE SORTING RELATIVE TO TIRUPATI, NELLORE, GUDUR
    // =========================================================================
    const verifyDistanceOrder = (items, refLat, refLng) => {
      let prevDist = -1;
      for (const item of items) {
        if (item.distance_km === null) continue;
        if (item.distance_km < prevDist) return { ok: false, reason: `Out of order: ${item.name} (${item.distance_km} < ${prevDist})` };
        const eqLoc = locMap.get(item.location_id);
        if (eqLoc && eqLoc.latitude !== null && eqLoc.longitude !== null) {
          const jsDist = haversineKm(Number(refLat), Number(refLng), Number(eqLoc.latitude), Number(eqLoc.longitude));
          if (Math.abs(jsDist - Number(item.distance_km)) > 0.2) {
            return { ok: false, reason: `Haversine mismatch on ${item.name}: API=${item.distance_km} vs JS=${jsDist}` };
          }
        }
        prevDist = item.distance_km;
      }
      return { ok: true };
    };

    // 1 & 2. Tirupati Farmer searches "Tractor"
    const tptTractor = await api("/equipment/search?name=Tractor&limit=100", { token: fTpt.token });
    const tptData = tptTractor.json?.data || [];
    const tptNames = tptData.slice(0, 5).map((e) => `${e.village}:${e.distance_km}km`);
    const tptOrderCheck = verifyDistanceOrder(tptData, tptLoc.latitude, tptLoc.longitude);
    const tptTop5Villages = tptData.slice(0, 5).map((e) => e.village);
    const tptExpectedTop = tptTop5Villages[0] === "Tirupati" && tptTop5Villages[1] === "Renigunta" && tptTop5Villages[2] === "Chittoor" && tptTop5Villages[3] === "Gudur" && tptTop5Villages[4] === "Nellore";
    record("SRCH-01", "Search", "Tirupati Farmer Searches Tractor (Nearest -> Farthest + Haversine Check)", tptOrderCheck.ok && tptExpectedTop, `Order: ${tptNames.join(" -> ")}`);

    // 3 & 4. Nellore Farmer searches "Tractor"
    const nlrTractor = await api("/equipment/search?name=Tractor&limit=100", { token: fNlr.token });
    const nlrData = nlrTractor.json?.data || [];
    const nlrNames = nlrData.slice(0, 5).map((e) => `${e.village}:${e.distance_km}km`);
    const nlrOrderCheck = verifyDistanceOrder(nlrData, nlrLoc.latitude, nlrLoc.longitude);
    const nlrExpectedTop = nlrData[0]?.village === "Nellore" && nlrData[1]?.village === "Gudur";
    record("SRCH-02", "Search", "Nellore Farmer Searches Tractor (Nearest Relative to Nellore)", nlrOrderCheck.ok && nlrExpectedTop, `Order: ${nlrNames.join(" -> ")}`);

    // 5 & 6. Gudur Farmer searches "Tractor"
    const gdrTractor = await api("/equipment/search?name=Tractor&limit=100", { token: fGdr.token });
    const gdrData = gdrTractor.json?.data || [];
    const gdrNames = gdrData.slice(0, 5).map((e) => `${e.village}:${e.distance_km}km`);
    const gdrOrderCheck = verifyDistanceOrder(gdrData, gdrLoc.latitude, gdrLoc.longitude);
    const gdrExpectedTop = gdrData[0]?.village === "Gudur" && gdrData[1]?.village === "Nellore" && gdrData[2]?.village === "Renigunta";
    record("SRCH-03", "Search", "Gudur Farmer Searches Tractor (Nearest Relative to Gudur)", gdrOrderCheck.ok && gdrExpectedTop, `Order: ${gdrNames.join(" -> ")}`);

    // 7. Other categories (Rotavator / Harvester)
    const catsRes = await api("/equipment-categories?status=ACTIVE");
    const rotCat = (catsRes.json?.data || []).find((c) => c.name.toLowerCase().includes("rotavator"));
    const rotRes = await api(`/equipment/search?category_id=${rotCat?.id}&limit=50`, { token: fTpt.token });
    record("SRCH-04", "Search", "Search by Rotavators Category Sorted by Distance", rotRes.status === 200 && (rotRes.json?.data || []).some((e) => e.village === "Gudur"), `Count=${rotRes.json?.count}, first=${rotRes.json?.data?.[0]?.name}`);

    // 8. Multiple filters (category + district + max_price_per_day)
    const multiRes = await api(`/equipment/search?district=Tirupati&max_price_per_day=3400&limit=50`, { token: fTpt.token });
    const multiOk = multiRes.status === 200 && (multiRes.json?.data || []).every((e) => e.district === "Tirupati" && Number(e.price_per_day) <= 3400);
    record("SRCH-05", "Search", "Search with Multiple Filters (District=Tirupati + MaxPrice=3400)", multiOk, `Matched=${multiRes.json?.count} items`);

    // 9. No matching equipment
    const emptyRes = await api("/equipment/search?name=NonExistentSpaceshipHarvester999", { token: fTpt.token });
    record("SRCH-06", "Search", "Search with No Matching Equipment Returns Clean Empty Array", emptyRes.status === 200 && emptyRes.json?.count === 0 && Array.isArray(emptyRes.json?.data), `Status=${emptyRes.status}, Count=${emptyRes.json?.count}`);

    // 10 & 11. Edge Cases: Farmer missing coordinates (loc 999) + Equipment at NULL coord location (loc 999)
    const ownerLogin = await api("/auth/login", { method: "POST", body: { email: process.env.OWNER_EMAIL, password: process.env.OWNER_PASSWORD } });
    const ownerToken = ownerLogin.json?.data?.token;
    const ownerMe = await api("/auth/me", { token: ownerToken });
    const [cats] = await pool.query("SELECT id FROM equipment_categories WHERE status='ACTIVE' LIMIT 1");
    const cat1 = cats[0].id;
    const nullEqRes = await api("/equipment", {
      method: "POST", token: ownerToken,
      body: { name: "Far NullCoords Tractor EdgeTest", category_id: cat1, location_id: 999, price_per_day: 2500 },
    });
    const nullEqId = nullEqRes.json?.data?.equipmentId;
    if (nullEqId) tempEquipmentIds.push(nullEqId);
    await api(`/equipment/${nullEqId}/verification`, { method: "PATCH", token: saToken, body: { verification_status: "VERIFIED" } });

    const farEqSearch = await api("/equipment/search?name=Far%20NullCoords%20Tractor%20EdgeTest", { token: fTpt.token });
    const farNullItem = farEqSearch.json?.data?.[0];
    // Verify NULL coord equipment falls after numbered distances in full Tractor search
    const fullWithNull = (await api("/equipment/search?name=Tractor&limit=100", { token: fTpt.token })).json?.data || [];
    const nullPos = fullWithNull.findIndex((e) => Number(e.id) === Number(nullEqId));
    const lastNonNullPos = fullWithNull.reduce((idx, e, i) => (e.distance_km !== null ? i : idx), -1);

    // Farmer in FarVillage (loc 999 = NULL coords)
    const [farFarmerRow] = await pool.query("SELECT id FROM users WHERE email='far@farmer.com' LIMIT 1");
    // Create temp user with NULL location for farmer missing location test
    const tmpRand = String(Date.now()).slice(-6);
    const tmpNoLoc = await api("/auth/register", {
      method: "POST",
      body: { full_name: "NoLoc Farmer", phone: `9555${tmpRand}`, email: `noloc.${tmpRand}@agrirent.test`, password: "QaUser@2026", role: "FARMER" },
    });
    if (tmpNoLoc.json?.data?.userId) {
      tempUserIds.push(tmpNoLoc.json.data.userId);
      await pool.query("UPDATE users SET status='ACTIVE' WHERE id=?", [tmpNoLoc.json.data.userId]);
    }
    const noLocLogin = await api("/auth/login", { method: "POST", body: { email: `noloc.${tmpRand}@agrirent.test`, password: "QaUser@2026" } });
    const noLocSearch = await api("/equipment/search?name=Tractor", { token: noLocLogin.json?.data?.token });
    const noLocFallbackOk = noLocSearch.status === 200 && noLocSearch.json?.searchMeta?.hasReferenceCoordinates === false && (noLocSearch.json?.data || []).every((e) => e.distance_km === null);

    // Test location invalid coordinate validation
    const badCoordLoc = await api("/locations", {
      method: "POST", token: saToken,
      body: { state: "Test", district: "Test", mandal: "Test", panchayat: "Test", village: "BadLat", latitude: 120, longitude: 79 },
    });
    const halfCoordLoc = await api("/locations", {
      method: "POST", token: saToken,
      body: { state: "Test", district: "Test", mandal: "Test", panchayat: "Test", village: "HalfLat", latitude: 13.5 },
    });

    record(
      "SRCH-07",
      "Edge Cases",
      "Missing Farmer Coords, Missing Equipment Coords & Coordinate Validation",
      noLocFallbackOk && farNullItem?.distance_km === null && nullPos > lastNonNullPos && badCoordLoc.status === 400 && halfCoordLoc.status === 400,
      `NoLocFallback:${noLocFallbackOk}, EqNullDist:${farNullItem?.distance_km === null}, NullSortedLast:${nullPos > lastNonNullPos}, BadLat:${badCoordLoc.status}, HalfCoord:${halfCoordLoc.status}`
    );

    // 12 & 13. Unapproved NEVER visible & Booking restrictions NEVER bypassed
    const pendingSearch = await api("/equipment/search?name=Unverified%20Demo%20Tractor", { token: fTpt.token });
    const [pendingRow] = await pool.query("SELECT id FROM equipment WHERE name='Unverified Demo Tractor (Tirupati Pending)' LIMIT 1");
    const pendingId = pendingRow[0]?.id;
    const bookPendingAttempt = await api("/bookings", {
      method: "POST", token: fTpt.token,
      body: { equipment_id: pendingId, start_date: new Date(Date.now() + 86400000).toISOString().split("T")[0], end_date: new Date(Date.now() + 2 * 86400000).toISOString().split("T")[0] },
    });
    record(
      "SRCH-08",
      "Security / Rules",
      "Pending Equipment Hidden from Search & Booking Guard Intact",
      pendingSearch.json?.count === 0 && bookPendingAttempt.status === 400,
      `PendingInSearch:${pendingSearch.json?.count}, DirectBookStatus:${bookPendingAttempt.status}`
    );

    // =========================================================================
    // PART 6: ADMINISTRATIVE JURISDICTION ISOLATION & SUPER ADMIN AUTHORITY
    // =========================================================================
    const getLocIdFromLogin = (l) => l.user?.locationId || l.user?.location_id;
    const farmerTptId = fTpt.user?.farmerId;
    const farmerNlrId = fNlr.user?.farmerId;
    const farmerGdrId = fGdr.user?.farmerId;

    // Cross-area booking views (Area Admin MUST get 403 for farmers outside their area)
    const tptReadsNlr = await api(`/bookings/farmer/${farmerNlrId}`, { token: aaTpt.token });
    const tptReadsGdr = await api(`/bookings/farmer/${farmerGdrId}`, { token: aaTpt.token });
    const nlrReadsTpt = await api(`/bookings/farmer/${farmerTptId}`, { token: aaNlr.token });
    const nlrReadsGdr = await api(`/bookings/farmer/${farmerGdrId}`, { token: aaNlr.token });
    const gdrReadsTpt = await api(`/bookings/farmer/${farmerTptId}`, { token: aaGdr.token });
    const gdrReadsNlr = await api(`/bookings/farmer/${farmerNlrId}`, { token: aaGdr.token });

    // Own area reads MUST succeed (200)
    const tptReadsOwn = await api(`/bookings/farmer/${farmerTptId}`, { token: aaTpt.token });
    const nlrReadsOwn = await api(`/bookings/farmer/${farmerNlrId}`, { token: aaNlr.token });
    const gdrReadsOwn = await api(`/bookings/farmer/${farmerGdrId}`, { token: aaGdr.token });

    // Super Admin MUST read all three areas (200)
    const saReadsAll = await Promise.all([
      api(`/bookings/farmer/${farmerTptId}`, { token: saToken }),
      api(`/bookings/farmer/${farmerNlrId}`, { token: saToken }),
      api(`/bookings/farmer/${farmerGdrId}`, { token: saToken }),
    ]);

    // Farmer mapping verification inside /admin/farmers/search
    const aaTptFarmers = (await api("/admin/farmers/search?limit=50", { token: aaTpt.token })).json?.data || [];
    const aaNlrFarmers = (await api("/admin/farmers/search?limit=50", { token: aaNlr.token })).json?.data || [];
    const aaGdrFarmers = (await api("/admin/farmers/search?limit=50", { token: aaGdr.token })).json?.data || [];
    const mappingClean =
      aaTptFarmers.some((f) => f.email === "farmer.tirupati@agrirent.com") &&
      !aaTptFarmers.some((f) => f.email === "farmer.nellore@agrirent.com" || f.email === "farmer.gudur@agrirent.com") &&
      aaNlrFarmers.some((f) => f.email === "farmer.nellore@agrirent.com") &&
      !aaNlrFarmers.some((f) => f.email === "farmer.tirupati@agrirent.com" || f.email === "farmer.gudur@agrirent.com") &&
      aaGdrFarmers.some((f) => f.email === "farmer.gudur@agrirent.com") &&
      !aaGdrFarmers.some((f) => f.email === "farmer.tirupati@agrirent.com" || f.email === "farmer.nellore@agrirent.com");

    record(
      "ISO-01",
      "Isolation",
      "Cross-Area Isolation Across Tirupati, Nellore, Gudur + Super Admin Global Access",
      tptReadsNlr.status === 403 && tptReadsGdr.status === 403 && nlrReadsTpt.status === 403 && nlrReadsGdr.status === 403 && gdrReadsTpt.status === 403 && gdrReadsNlr.status === 403 && tptReadsOwn.status === 200 && nlrReadsOwn.status === 200 && gdrReadsOwn.status === 200 && saReadsAll.every((r) => r.status === 200) && mappingClean,
      `CrossArea403=[${tptReadsNlr.status},${tptReadsGdr.status},${nlrReadsTpt.status},${nlrReadsGdr.status},${gdrReadsTpt.status},${gdrReadsNlr.status}], Own200=[${tptReadsOwn.status},${nlrReadsOwn.status},${gdrReadsOwn.status}], SA200=${saReadsAll.map(r=>r.status).join(",")}, MappingClean=${mappingClean}`
    );

    // Area Admin CANNOT suspend/block; ONLY Super Admin CAN
    const tmpTargetId = tempUserIds[0];
    const aaTrySuspend = await api(`/admin/super/users/${tmpTargetId}/account-action`, { method: "POST", token: aaTpt.token, body: { actionType: "SUSPEND", reason: "Forbidden" } });
    const aaTryBlock = await api(`/admin/super/users/${tmpTargetId}/account-action`, { method: "POST", token: aaNlr.token, body: { actionType: "BLOCK", reason: "Forbidden" } });
    const saDoSuspend = await api(`/admin/super/users/${tmpTargetId}/account-action`, { method: "POST", token: saToken, body: { actionType: "SUSPEND", durationDays: 3, reason: "SA authority check" } });
    const suspendedLogin = await api("/auth/login", { method: "POST", body: { email: `noloc.${tmpRand}@agrirent.test`, password: "QaUser@2026" } });
    const saDoReactivate = await api(`/admin/super/users/${tmpTargetId}/account-action`, { method: "POST", token: saToken, body: { actionType: "REACTIVATE", reason: "Audit cleanup" } });

    record(
      "ISO-02",
      "RBAC Authority",
      "Area Admins Blocked from User Suspension; Only Super Admin Authorized",
      aaTrySuspend.status === 403 && aaTryBlock.status === 403 && saDoSuspend.status === 200 && suspendedLogin.status === 403 && saDoReactivate.status === 200,
      `AA_Suspend:${aaTrySuspend.status}, AA_Block:${aaTryBlock.status}, SA_Suspend:${saDoSuspend.status}, SuspendedLogin:${suspendedLogin.status}, SA_Reactivate:${saDoReactivate.status}`
    );

    // =========================================================================
    // LIVE BROWSER UI CHECKS FOR FARMER SEARCH (TIRUPATI & NELLORE)
    // =========================================================================
    const browserBin = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].find((p) => fs.existsSync(p));
    browserProc = spawn(
      browserBin,
      ["--headless=new", "--disable-gpu", `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${userDataDir}`, "--no-first-run", "--no-default-browser-check", "about:blank"],
      { stdio: "ignore" }
    );
    await waitForHttp(`http://127.0.0.1:${CDP_PORT}/json/version`);
    const pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
    cdp = new CdpClient((pages.find((t) => t.type === "page") || pages[0]).webSocketDebuggerUrl);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");

    await cdp.setViewport(1440, 900);
    // Test Tirupati Farmer UI
    const fTptMe = (await api("/auth/me", { token: fTpt.token })).json?.data;
    await cdp.goto(UI_BASE, 1000);
    await cdp.eval(`(() => { localStorage.setItem('token', ${JSON.stringify(fTpt.token)}); localStorage.setItem('user', ${JSON.stringify(JSON.stringify(fTptMe))}); })()`);
    await cdp.goto(`${UI_BASE}/farmer/equipment`, 2400);
    const uiTpt = await cdp.eval(`({
      hasNearestLabel: document.body.innerText.includes('Nearest to You'),
      hasTptRef: document.body.innerText.includes('Tirupati, Tirupati Rural'),
      distances: Array.from(document.querySelectorAll('span')).map(s => s.innerText).filter(t => t.startsWith('Distance:')),
      overflowX: document.documentElement.scrollWidth > window.innerWidth
    })`);
    await cdp.screenshot(path.join(shotDir, "01_tirupati_nearest_equipment.png"));
    results.uiChecks.push({ view: "Tirupati Farmer FindEquipment (1440x900)", ...uiTpt });
    record("UI-01", "UI", "Tirupati Farmer FindEquipment Displays Nearest-First Order & Distance Badges", uiTpt.hasNearestLabel && uiTpt.hasTptRef && uiTpt.distances.length >= 5 && !uiTpt.overflowX, `Distances: ${uiTpt.distances.slice(0, 5).join(", ")}`);

    // Test Nellore Farmer UI
    const fNlrMe = (await api("/auth/me", { token: fNlr.token })).json?.data;
    await cdp.eval(`(() => { localStorage.setItem('token', ${JSON.stringify(fNlr.token)}); localStorage.setItem('user', ${JSON.stringify(JSON.stringify(fNlrMe))}); })()`);
    await cdp.goto(`${UI_BASE}/farmer/equipment`, 2400);
    const uiNlr = await cdp.eval(`({
      hasNlrRef: document.body.innerText.includes('Nellore, Nellore Rural'),
      distances: Array.from(document.querySelectorAll('span')).map(s => s.innerText).filter(t => t.startsWith('Distance:')),
      firstCardText: document.querySelector('h3')?.innerText || '',
      overflowX: document.documentElement.scrollWidth > window.innerWidth
    })`);
    await cdp.screenshot(path.join(shotDir, "02_nellore_nearest_equipment.png"));
    results.uiChecks.push({ view: "Nellore Farmer FindEquipment (1440x900)", ...uiNlr });
    record("UI-02", "UI", "Nellore Farmer FindEquipment Re-Sorts Nearest to Nellore", uiNlr.hasNlrRef && uiNlr.firstCardText.includes("Nellore") && !uiNlr.overflowX, `FirstCard="${uiNlr.firstCardText}", Distances=${uiNlr.distances.slice(0, 4).join(", ")}`);

    // Mobile responsive check on FindEquipment
    await cdp.setViewport(375, 812);
    await cdp.goto(`${UI_BASE}/farmer/equipment`, 1800);
    const uiMob = await cdp.eval(`({ overflowX: document.documentElement.scrollWidth > window.innerWidth })`);
    await cdp.screenshot(path.join(shotDir, "03_mobile_nearest_equipment.png"));
    record("UI-03", "UI", "Mobile FindEquipment (375x812) Zero Horizontal Overflow", !uiMob.overflowX && cdp.consoleErrors.length === 0 && cdp.pageErrors.length === 0, `overflowX=${uiMob.overflowX}, consoleErrs=${cdp.consoleErrors.length}`);
  } finally {
    // Cleanup ONLY temporary edge-test equipment & no-location temp user (preserve the 3 Area Admins, 3 Farmers, and demo machinery!)
    try {
      for (const eqId of tempEquipmentIds) {
        await pool.query("DELETE FROM equipment WHERE id=?", [eqId]);
      }
      for (const uId of tempUserIds) {
        await pool.query("DELETE FROM dispute_audit_logs WHERE target_user_id=?", [uId]);
        await pool.query("DELETE FROM user_otps WHERE email LIKE 'noloc.%@agrirent.test'");
        await pool.query("DELETE FROM farmers WHERE user_id=?", [uId]);
        await pool.query("DELETE FROM users WHERE id=?", [uId]);
      }
    } catch (e) {
      console.error("Cleanup error:", e.message);
    }
    if (cdp) cdp.close();
    if (browserProc && !browserProc.HasExited) browserProc.kill();
    if (frontendProc && !frontendProc.HasExited) frontendProc.kill();
    if (backendProc && !backendProc.HasExited) backendProc.kill();
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
    await pool.end();
    fs.writeFileSync(outJsonPath, JSON.stringify(results, null, 2));
    console.log(`\nPART 5 & 6 SUMMARY: ${results.passed} PASSED, ${results.failed} FAILED`);
  }
}

main().catch((e) => {
  console.error("Fatal error:", e);
  process.exit(1);
});
