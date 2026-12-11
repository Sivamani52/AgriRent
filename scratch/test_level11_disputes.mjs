import '../backend/config/env.js';
import pool from '../backend/db.js';
import cloudinary from '../backend/config/cloudinary.js';

const BASE = 'http://127.0.0.1:5000/api';

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);
const TINY_PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'utf8');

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

async function uploadEvidenceFile(disputeId, token, buffer, fileName, mime, title) {
  const form = new FormData();
  form.append('title', title);
  form.append('description', 'Level 11 automated verification file');
  form.append('evidence', new Blob([buffer], { type: mime }), fileName);

  const res = await fetch(`${BASE}/admin/disputes/${disputeId}/evidence`, {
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
  return { token: res.data?.data?.token, user: res.data?.data?.user };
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
  let bookingId = null;
  let paymentId = null;
  let disputeId = null;
  const uploadedPublicIds = [];

  try {
    const fEmail = process.env.DEMO_FARMER_EMAIL || 'farmer@agrirent.com';
    const fPass = process.env.DEMO_FARMER_PASSWORD || 'Farmer@2026!';
    const oEmail = process.env.DEMO_OWNER_EMAIL || 'owner@agrirent.com';
    const oPass = process.env.DEMO_OWNER_PASSWORD || 'Owner@2026!';
    const aaEmail = process.env.DEMO_AREA_ADMIN_EMAIL || 'areaadmin@agrirent.com';
    const aaPass = process.env.DEMO_AREA_ADMIN_PASSWORD || 'AreaAdmin@2026!';
    const saEmail = process.env.DEMO_SUPER_ADMIN_EMAIL || 'superadmin@agrirent.com';
    const saPass = process.env.DEMO_SUPER_ADMIN_PASSWORD || 'SuperAdmin@2026!';

    const [farmer, owner, areaAdmin, superAdmin] = await Promise.all([
      login(fEmail, fPass),
      login(oEmail, oPass),
      login(aaEmail, aaPass),
      login(saEmail, saPass),
    ]);

    check('Authenticate all 4 roles', Boolean(farmer.token && owner.token && areaAdmin.token && superAdmin.token));

    // Negative check: invalid dispute ID
    const badDossier = await apiJson('GET', '/admin/super/disputes/99999999', superAdmin.token);
    check('Invalid dispute ID returns 404', badDossier.status === 404, `status=${badDossier.status}`);

    // Ensure demo owner equipment #153 or any verified AVAILABLE equipment is restored cleanly on exit
    let eqRes = await apiJson('GET', `/equipment/owner/${owner.user.ownerId}`, owner.token);
    let eqItem = (eqRes.data?.data || []).find((e) => e.verification_status === 'VERIFIED' && e.status === 'AVAILABLE');
    let activeOwner = owner;
    if (!eqItem) {
      const [availRows] = await pool.query("SELECT id FROM equipment WHERE owner_id = ? AND verification_status = 'VERIFIED' AND status = 'AVAILABLE' LIMIT 1", [owner.user.ownerId]);
      if (availRows.length > 0) eqItem = availRows[0];
    }
    if (!eqItem) throw new Error('No verified + AVAILABLE equipment found for test owner');
    const origEqStatus = eqItem.status;

    const offset = Math.floor(Math.random() * 200) + 750;
    const startDt = new Date(Date.now() + offset * 86400000);
    const endDt = new Date(startDt.getTime() + 2 * 86400000);
    const fmt = (d) => d.toISOString().slice(0, 10);

    const bRes = await apiJson('POST', '/bookings', farmer.token, {
      equipment_id: eqItem.id,
      start_date: fmt(startDt),
      end_date: fmt(endDt),
    });
    bookingId = bRes.data?.data?.bookingId || bRes.data?.data?.id || bRes.data?.data?.booking_id;
    check('Create booking for Level 11 test', bRes.status === 201 && Boolean(bookingId), `status=${bRes.status} msg=${bRes.data?.message || ''} bookingId=${bookingId}`);

    await apiJson('PATCH', `/bookings/${bookingId}/accept`, activeOwner.token);
    const payRes = await apiJson('POST', '/payments', farmer.token, {
      booking_id: bookingId,
      transaction_id: `L11TEST-${Date.now()}`,
      payment_method: 'UPI',
    });
    paymentId = payRes.data?.data?.paymentId || payRes.data?.data?.id;
    check('Farmer submits advance payment', payRes.status === 201 && Boolean(paymentId));

    const rejRes = await apiJson('PATCH', `/payments/${paymentId}/reject`, activeOwner.token, {
      reason: 'Payment UTR mismatch test for Level 11 dispute',
    });
    check('Owner rejects payment -> REFUND_REQUIRED', rejRes.status === 200);

    const subRefRes = await apiJson('PATCH', `/payments/${paymentId}/refund`, activeOwner.token, {
      refund_transaction_id: `UTR-L11-${Date.now()}`,
    });
    check('Owner submits refund UTR -> REFUND_SUBMITTED', subRefRes.status === 200);

    // 1. Farmer submits refund complaint
    const raiseRes = await apiJson('PATCH', `/payments/${paymentId}/refund/dispute`, farmer.token, {
      reason: 'Refund UTR submitted by owner was not credited to farmer bank account',
    });
    disputeId = raiseRes.data?.data?.disputeId || raiseRes.data?.data?.dispute_id;
    if (!disputeId) {
      const [rows] = await pool.query('SELECT id FROM refund_disputes WHERE booking_id = ?', [bookingId]);
      disputeId = rows[0]?.id;
    }
    check('Farmer submits refund dispute complaint', raiseRes.status === 200 && Boolean(disputeId), `disputeId=${disputeId}`);

    // 2. Farmer checks refund history shows REFUND_DISPUTED
    const fRefundsRes = await apiJson('GET', '/payments/refunds', farmer.token);
    const fMatched = (fRefundsRes.data?.data || []).find((r) => Number(r.payment_id) === Number(paymentId));
    check('Farmer views REFUND_DISPUTED record in refund history', fMatched?.refund_status === 'REFUND_DISPUTED');

    // 3. Owner checks refund history shows REFUND_DISPUTED
    const oRefundsRes = await apiJson('GET', '/payments/refunds', activeOwner.token);
    const oMatched = (oRefundsRes.data?.data || []).find((r) => Number(r.payment_id) === Number(paymentId));
    check('Owner views disputed refund on booking', oMatched?.refund_status === 'REFUND_DISPUTED');

    // 4. Unauthorized RBAC checks
    const aaFinalBlock = await apiJson('POST', `/admin/super/disputes/${disputeId}/decide`, areaAdmin.token, {
      decision: 'REFUND_CONFIRMED',
      reason: 'Should fail for Area Admin',
    });
    check('Area Admin blocked from final ruling (403)', aaFinalBlock.status === 403, `status=${aaFinalBlock.status}`);

    const aaSuspendBlock = await apiJson('POST', `/admin/super/users/${farmer.user.id}/account-action`, areaAdmin.token, {
      actionType: 'SUSPEND',
      reason: 'Should fail',
      durationDays: 3,
    });
    check('Area Admin blocked from suspending users (403)', aaSuspendBlock.status === 403, `status=${aaSuspendBlock.status}`);

    const fInvBlock = await apiJson('PUT', `/admin/disputes/${disputeId}/investigation`, farmer.token, {
      adminNotes: 'Unauthorized',
    });
    check('Farmer blocked from modifying admin investigation (403)', fInvBlock.status === 403, `status=${fInvBlock.status}`);

    // 5. Farmer & Owner upload dispute evidence
    const fEvRes = await uploadEvidenceFile(disputeId, farmer.token, TINY_PNG, 'bank_proof.png', 'image/png', 'Farmer Bank Passbook');
    check('Farmer uploads IMAGE evidence to dispute', fEvRes.status === 201 && fEvRes.data?.data?.length === 1);

    const oEvRes = await uploadEvidenceFile(disputeId, activeOwner.token, TINY_PNG, 'utr_receipt.png', 'image/png', 'Owner Transfer Receipt');
    check('Owner uploads IMAGE evidence to dispute', oEvRes.status === 201 && oEvRes.data?.data?.length === 1, `status=${oEvRes.status}`);

    // 6. Area Admin lists disputes, records investigation notes + owner explanation, and checks inspections
    const aaListRes = await apiJson('GET', '/admin/refund-disputes', areaAdmin.token);
    const aaCase = (aaListRes.data?.data || []).find((d) => Number(d.dispute_id) === Number(disputeId));
    check('Area Admin views complaint in assigned area list', Boolean(aaCase));

    const aaInvRes = await apiJson('PUT', `/admin/disputes/${disputeId}/investigation`, areaAdmin.token, {
      investigationFindings: 'Verified owner transfer UTR and farmer bank statement mismatch',
      recommendedAction: 'REFUND_CONFIRMED',
      ownerExplanation: 'Owner submitted bank receipt and clarified NEFT settlement delay',
      adminNotes: 'Reviewed supporting bank documents from both parties',
    });
    check('Area Admin records findings, owner explanation & notes', aaInvRes.status === 200 && aaInvRes.data?.data?.status === 'UNDER_ADMIN_REVIEW');

    // 7. Area Admin escalates unresolved case to Super Admin
    const escRes = await apiJson('POST', `/admin/disputes/${disputeId}/escalate`, areaAdmin.token, {
      reason: 'Requires binding financial confirmation by Super Admin',
    });
    check('Area Admin escalates case -> ESCALATED_TO_SUPER_ADMIN', escRes.status === 200 && escRes.data?.data?.status === 'ESCALATED_TO_SUPER_ADMIN');

    // 8. Super Admin views full composite dossier
    const saDossierRes = await apiJson('GET', `/admin/super/disputes/${disputeId}`, superAdmin.token);
    const dossier = saDossierRes.data?.data;
    check(
      'Super Admin reviews composite dossier with evidence & audit trail',
      saDossierRes.status === 200 &&
        dossier?.evidenceFiles?.length === 2 &&
        Boolean(dossier?.ownerExplanation) &&
        dossier?.auditTrail?.length >= 1,
      `evidence=${dossier?.evidenceFiles?.length}, auditLogs=${dossier?.auditTrail?.length}`
    );

    // 9. Super Admin records final binding decision
    const decideRes = await apiJson('POST', `/admin/super/disputes/${disputeId}/decide`, superAdmin.token, {
      decision: 'REFUND_CONFIRMED',
      reason: 'Bank transfer receipt verified against farmer account credit',
      remarks: 'Closed after Level 11 review',
    });
    check('Super Admin records binding resolution (decision=REFUND_CONFIRMED)', decideRes.status === 200 && decideRes.data?.data?.decision === 'REFUND_CONFIRMED', `status=${decideRes.status}`);

    // 10. Super Admin dossier remains accessible after resolution
    const closedDossierRes = await apiJson('GET', `/admin/super/disputes/${disputeId}`, superAdmin.token);
    check(
      'Dispute dossier & resolution remain accessible after resolution (RESOLVED)',
      closedDossierRes.status === 200 &&
        closedDossierRes.data?.data?.status === 'RESOLVED' &&
        closedDossierRes.data?.data?.resolutionOutcome === 'REFUND_CONFIRMED'
    );

    const [evRows] = await pool.query('SELECT public_id FROM dispute_evidence WHERE dispute_id = ?', [disputeId]);
    evRows.forEach((r) => r.public_id && uploadedPublicIds.push({ public_id: r.public_id }));
  } finally {
    for (const item of uploadedPublicIds) {
      await cloudinary.uploader.destroy(item.public_id, { invalidate: true }).catch(() => {});
    }
    if (disputeId) {
      await pool.query('DELETE FROM dispute_audit_logs WHERE dispute_id = ?', [disputeId]).catch(() => {});
      await pool.query('DELETE FROM dispute_evidence WHERE dispute_id = ?', [disputeId]).catch(() => {});
      await pool.query('DELETE FROM refund_disputes WHERE id = ?', [disputeId]).catch(() => {});
    }
    if (bookingId) {
      await pool.query('DELETE FROM booking_payments WHERE booking_id = ?', [bookingId]).catch(() => {});
      await pool.query('DELETE FROM bookings WHERE id = ?', [bookingId]).catch(() => {});
      await pool.query('UPDATE equipment SET status = ? WHERE id = 153', ['AVAILABLE']).catch(() => {});
      console.log(`[CLEANUP] Removed temporary Level 11 test booking #${bookingId} & dispute #${disputeId}`);
    }
    await pool.end();
  }

  console.log(`\nSUMMARY: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Level 11 test runner failed:', err);
  process.exit(1);
});
