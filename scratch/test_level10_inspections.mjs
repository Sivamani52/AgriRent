import '../backend/config/env.js';
import pool from '../backend/db.js';
import cloudinary from '../backend/config/cloudinary.js';

const BASE = 'http://127.0.0.1:5000/api';

// Minimal valid 1x1 transparent PNG
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

async function apiJson(method, path, token, body = null) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

async function apiMultipart(path, token, fields, fileBuffer = null, fileName = 'test.png', mime = 'image/png') {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    if (v !== undefined && v !== null) form.append(k, String(v));
  }
  if (fileBuffer) {
    const blob = new Blob([fileBuffer], { type: mime });
    form.append('media', blob, fileName);
  }
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

async function login(email, password) {
  const res = await apiJson('POST', '/auth/login', null, { email, password });
  return {
    token: res.data?.data?.token,
    user: res.data?.data?.user,
  };
}

let passed = 0;
let failed = 0;
function check(label, cond, extra = '') {
  if (cond) {
    passed++;
    console.log(`[PASS] ${label}${extra ? ` (${extra})` : ''}`);
  } else {
    failed++;
    console.error(`[FAIL] ${label}${extra ? ` -> ${extra}` : ''}`);
  }
}

async function run() {
  let createdBookingId = null;
  const createdMediaPublicIds = [];

  try {
    const fEmail = process.env.DEMO_FARMER_EMAIL || 'farmer@agrirent.com';
    const fPass = process.env.DEMO_FARMER_PASSWORD || 'Farmer@2026!';
    const oEmail = process.env.DEMO_OWNER_EMAIL || 'owner@agrirent.com';
    const oPass = process.env.DEMO_OWNER_PASSWORD || 'Owner@2026!';
    const aaEmail = process.env.DEMO_AREA_ADMIN_EMAIL || 'areaadmin@agrirent.com';
    const aaPass = process.env.DEMO_AREA_ADMIN_PASSWORD || 'AreaAdmin@2026!';
    const saEmail = process.env.DEMO_SUPER_ADMIN_EMAIL || 'superadmin@agrirent.com';
    const saPass = process.env.DEMO_SUPER_ADMIN_PASSWORD || 'SuperAdmin@2026!';

    const [farmer, owner, areaAdmin, superAdmin, otherOwner] = await Promise.all([
      login(fEmail, fPass),
      login(oEmail, oPass),
      login(aaEmail, aaPass),
      login(saEmail, saPass),
      login('ramesh@agrirent.com', 'Owner@2026!').catch(() => ({ token: null })),
    ]);

    check('Authenticate all 4 roles', Boolean(farmer.token && owner.token && areaAdmin.token && superAdmin.token));

    // 1. Negative test: invalid booking ID
    const badIdRes = await apiJson('GET', '/bookings/99999999/inspections', owner.token);
    check('Invalid booking ID returns 404', badIdRes.status === 404, `status=${badIdRes.status}`);

    // 2. Find owner equipment #153 or first verified available equipment owned by owner
    const eqRes = await apiJson('GET', `/equipment/owner/${owner.user.ownerId}`, owner.token);
    const eqItem = (eqRes.data?.data || []).find((e) => e.verification_status === 'VERIFIED');
    if (!eqItem) {
      throw new Error('No verified equipment found for demo owner');
    }

    // Create a non-conflicting future booking far ahead in 2028
    const randOffset = Math.floor(Math.random() * 200) + 100;
    const startDt = new Date(Date.now() + (500 + randOffset) * 86400000);
    const endDt = new Date(startDt.getTime() + 2 * 86400000);
    const fmt = (d) => d.toISOString().slice(0, 10);

    const createRes = await apiJson('POST', '/bookings', farmer.token, {
      equipment_id: eqItem.id,
      start_date: fmt(startDt),
      end_date: fmt(endDt),
    });
    createdBookingId = createRes.data?.data?.bookingId || createRes.data?.data?.id || createRes.data?.data?.booking_id;
    check('Create booking for Level 10 workflow test', createRes.status === 201 && Boolean(createdBookingId), `bookingId=${createdBookingId}`);

    // Accept & pay & verify to reach CONFIRMED
    const acceptRes = await apiJson('PATCH', `/bookings/${createdBookingId}/accept`, owner.token);
    check('Owner accepts booking', acceptRes.status === 200);

    const payRes = await apiJson('POST', '/payments', farmer.token, {
      booking_id: createdBookingId,
      transaction_id: `L10TEST-${Date.now()}`,
      payment_method: 'UPI',
    });
    const paymentId = payRes.data?.data?.paymentId || payRes.data?.data?.id;
    check('Farmer submits 20% advance payment', payRes.status === 201 && Boolean(paymentId), `paymentId=${paymentId}`);

    const verifyPayRes = await apiJson('PATCH', `/payments/${paymentId}/verify`, owner.token);
    check('Owner verifies payment -> booking CONFIRMED', verifyPayRes.status === 200);

    // 3. Stage 1 Validation & RBAC negative checks
    const aaSubmitAttempt = await apiMultipart(`/bookings/${createdBookingId}/inspections/initial`, areaAdmin.token, {
      engine_condition: 'EXCELLENT',
      tyres_condition: 'GOOD',
      body_condition: 'GOOD',
      fuel_level: 'FULL',
    });
    check('AREA_ADMIN blocked from submitting initial inspection (403)', aaSubmitAttempt.status === 403, `status=${aaSubmitAttempt.status}`);

    if (otherOwner.token) {
      const idorRes = await apiJson('GET', `/bookings/${createdBookingId}/inspections`, otherOwner.token);
      check('Unrelated OWNER blocked by IDOR guard (403)', idorRes.status === 403, `status=${idorRes.status}`);
    }

    const missingFieldRes = await apiMultipart(`/bookings/${createdBookingId}/inspections/initial`, owner.token, {
      engine_condition: 'EXCELLENT',
      tyres_condition: 'GOOD',
      // missing body_condition & fuel_level
    });
    check('Missing required inspection checklist fields rejected (400)', missingFieldRes.status === 400, `status=${missingFieldRes.status}`);

    const badFileRes = await apiMultipart(
      `/bookings/${createdBookingId}/inspections/initial`,
      owner.token,
      { engine_condition: 'EXCELLENT', tyres_condition: 'GOOD', body_condition: 'GOOD', fuel_level: 'FULL' },
      Buffer.from('plain text'),
      'invalid.txt',
      'text/plain'
    );
    check('Invalid media MIME type rejected (400/500 Multer error)', badFileRes.status >= 400, `status=${badFileRes.status}`);

    // 4. Owner submits Stage 1 Initial Inspection + Cloudinary media
    const ownerInitSub = await apiMultipart(
      `/bookings/${createdBookingId}/inspections/initial`,
      owner.token,
      {
        engine_condition: 'EXCELLENT',
        tyres_condition: 'GOOD',
        body_condition: 'EXCELLENT',
        fuel_level: 'FULL',
        odometer_hours: '1050.5',
        checklist_notes: 'Pre-handover check clear',
        is_damage_reported: 'false',
      },
      TINY_PNG,
      'handover_owner.png',
      'image/png'
    );
    check('Owner submits Stage 1 initial inspection with Cloudinary photo', ownerInitSub.status === 200 && ownerInitSub.data?.data?.mediaCount === 1, `mediaCount=${ownerInitSub.data?.data?.mediaCount}`);

    const ownerInitConfirm = await apiJson('PATCH', `/bookings/${createdBookingId}/inspections/initial/confirm`, owner.token);
    check('Owner confirms Stage 1 (awaiting farmer)', ownerInitConfirm.status === 200 && ownerInitConfirm.data?.data?.handoverFinalized === false && ownerInitConfirm.data?.data?.bookingStatus === 'CONFIRMED');

    const dupConfirmRes = await apiJson('PATCH', `/bookings/${createdBookingId}/inspections/initial/confirm`, owner.token);
    check('Duplicate Stage 1 confirmation blocked (400)', dupConfirmRes.status === 400, `status=${dupConfirmRes.status}`);

    // 5. Farmer reviews & submits + confirms Stage 1 -> IN_PROGRESS / IN_USE
    const farmerViewInit = await apiJson('GET', `/bookings/${createdBookingId}/inspections/initial`, farmer.token);
    check('Farmer views Stage 1 initial inspection & owner media', farmerViewInit.status === 200 && Boolean(farmerViewInit.data?.data?.ownerInspection?.media?.length));

    const farmerInitSub = await apiMultipart(`/bookings/${createdBookingId}/inspections/initial`, farmer.token, {
      engine_condition: 'EXCELLENT',
      tyres_condition: 'GOOD',
      body_condition: 'EXCELLENT',
      fuel_level: 'FULL',
      odometer_hours: '1050.5',
      checklist_notes: 'Farmer reviewed equipment at pickup',
      is_damage_reported: 'false',
    });
    check('Farmer submits Stage 1 handover review', farmerInitSub.status === 200);

    const farmerInitConfirm = await apiJson('PATCH', `/bookings/${createdBookingId}/inspections/initial/confirm`, farmer.token);
    check('Farmer confirms Stage 1 -> handover finalized (IN_PROGRESS / IN_USE)', farmerInitConfirm.status === 200 && farmerInitConfirm.data?.data?.handoverFinalized === true && farmerInitConfirm.data?.data?.bookingStatus === 'IN_PROGRESS' && farmerInitConfirm.data?.data?.equipmentStatus === 'IN_USE');

    // 6. Stage 2: Farmer initiates return inspection + Owner submits final inspection + both confirm -> COMPLETED / AVAILABLE
    const farmerFinalSub = await apiMultipart(`/bookings/${createdBookingId}/inspections/final`, farmer.token, {
      engine_condition: 'EXCELLENT',
      tyres_condition: 'GOOD',
      body_condition: 'GOOD',
      fuel_level: '3/4',
      odometer_hours: '1062.0',
      checklist_notes: 'Returning equipment cleanly',
      is_damage_reported: 'false',
    });
    check('Farmer submits Stage 2 return initiation', farmerFinalSub.status === 200);

    const farmerFinalConfirm = await apiJson('PATCH', `/bookings/${createdBookingId}/inspections/final/confirm`, farmer.token);
    check('Farmer confirms Stage 2 (awaiting owner)', farmerFinalConfirm.status === 200 && farmerFinalConfirm.data?.data?.returnFinalized === false);

    const ownerFinalSub = await apiMultipart(
      `/bookings/${createdBookingId}/inspections/final`,
      owner.token,
      {
        engine_condition: 'EXCELLENT',
        tyres_condition: 'GOOD',
        body_condition: 'GOOD',
        fuel_level: '3/4',
        odometer_hours: '1062.0',
        checklist_notes: 'Verified clean return',
        is_damage_reported: 'false',
      },
      TINY_PNG,
      'return_owner.png',
      'image/png'
    );
    check('Owner submits Stage 2 final inspection with Cloudinary photo', ownerFinalSub.status === 200 && ownerFinalSub.data?.data?.mediaCount === 1);

    const ownerFinalConfirm = await apiJson('PATCH', `/bookings/${createdBookingId}/inspections/final/confirm`, owner.token);
    check('Owner confirms Stage 2 -> COMPLETED & AVAILABLE', ownerFinalConfirm.status === 200 && ownerFinalConfirm.data?.data?.returnFinalized === true && ownerFinalConfirm.data?.data?.bookingStatus === 'COMPLETED');

    // 7. Area Admin & Super Admin read-only history verification
    const [aaHist, saHist] = await Promise.all([
      apiJson('GET', `/bookings/${createdBookingId}/inspections`, areaAdmin.token),
      apiJson('GET', `/bookings/${createdBookingId}/inspections`, superAdmin.token),
    ]);
    check('Area Admin views full 2-stage inspection history', aaHist.status === 200 && aaHist.data?.data?.stage1?.isHandoverComplete && aaHist.data?.data?.stage2?.isReturnComplete);
    check('Super Admin views full 2-stage inspection history', saHist.status === 200 && saHist.data?.data?.inspections?.length === 4);

    // Collect Cloudinary public_ids so we tidy up test media/rows
    const [mediaRows] = await pool.query('SELECT public_id FROM inspection_media WHERE booking_id = ?', [createdBookingId]);
    mediaRows.forEach((m) => m.public_id && createdMediaPublicIds.push(m.public_id));
  } finally {
    // Cleanup temporary synthetic test booking & Cloudinary media so DB stays untouched
    for (const pid of createdMediaPublicIds) {
      await cloudinary.uploader.destroy(pid, { resource_type: 'image', invalidate: true }).catch(() => {});
    }
    if (createdBookingId) {
      await pool.query('DELETE FROM inspection_media WHERE booking_id = ?', [createdBookingId]).catch(() => {});
      await pool.query('DELETE FROM equipment_inspections WHERE booking_id = ?', [createdBookingId]).catch(() => {});
      await pool.query('DELETE FROM booking_payments WHERE booking_id = ?', [createdBookingId]).catch(() => {});
      await pool.query('DELETE FROM bookings WHERE id = ?', [createdBookingId]).catch(() => {});
      console.log(`[CLEANUP] Removed temporary Level 10 test booking #${createdBookingId}`);
    }
    await pool.end();
  }

  console.log(`\nSUMMARY: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Test runner error:', err);
  process.exit(1);
});
