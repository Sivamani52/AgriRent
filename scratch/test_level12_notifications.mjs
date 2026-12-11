import fs from 'fs';
import path from 'path';
import '../backend/config/env.js';
import { renderTemplate, sendEmail } from '../backend/services/emailService.js';

const BASE = 'http://127.0.0.1:5000/api';

async function apiJson(method, urlPath, token, body = null) {
  const res = await fetch(`${BASE}${urlPath}`, {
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
  // 1. Verify Brevo credentials not exposed in frontend source or build
  const frontendSrcDir = path.resolve('./frontend/src');
  const distDir = path.resolve('./frontend/dist');
  let exposed = false;
  const brevoKey = process.env.BREVO_API_KEY || '';
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        const text = fs.readFileSync(full, 'utf8');
        if (text.includes('BREVO_API_KEY') || (brevoKey && brevoKey.length > 8 && text.includes(brevoKey))) {
          exposed = true;
        }
      }
    }
  };
  walk(frontendSrcDir);
  walk(distDir);
  check('Brevo API key is never exposed in frontend src or dist', !exposed);

  // 2. Verify all 7 email templates render without unescaped broken placeholders
  const templates = [
    ['otpEmail.html', { title: 'OTP', purposeMessage: 'Verify account', otp: '123456' }],
    ['bookingNotification.html', { title: 'Booking', badgeClass: 'badge-info', statusTitle: 'Booked', statusMessage: 'Requested', bookingId: 1, equipmentName: 'Tractor', startDate: '2026-12-12', endDate: '2026-12-13', totalAmount: '1000', alertBoxClass: 'info-box', actionGuidance: 'Confirm' }],
    ['paymentNotification.html', { title: 'Pay', badgeClass: 'badge-info', paymentTitle: 'Adv', paymentMessage: 'Paid', bookingId: 1, equipmentName: 'Tractor', paymentType: 'Advance', amount: '200', alertBoxClass: 'info-box', actionGuidance: 'Verify' }],
    ['refundNotification.html', { title: 'Refund', badgeClass: 'badge-info', refundTitle: 'Ref', refundMessage: 'Initiated', bookingId: 1, refundAmount: '200', alertBoxClass: 'warning-box', actionGuidance: 'Confirm' }],
    ['inspectionNotification.html', { title: 'Inspect', badgeClass: 'badge-info', inspectionTitle: 'Stage 1', inspectionMessage: 'Recorded', bookingId: 1, inspectionType: 'INITIAL', status: 'Pending', alertBoxClass: 'info-box', actionGuidance: 'Sign off' }],
    ['disputeNotification.html', { title: 'Dispute', badgeClass: 'badge-danger', disputeTitle: 'Escalated', disputeMessage: 'Escalated', disputeId: 1, bookingId: 1, stage: 'Super Admin', alertBoxClass: 'alert-box', actionGuidance: 'Review' }],
    ['accountActionNotification.html', { title: 'Account', badgeClass: 'badge-warning', actionTitle: 'Updated', actionMessage: 'Updated', accountStatus: 'ACTIVE', effectiveDate: 'Today', reason: 'Test', alertBoxClass: 'info-box', actionGuidance: 'Check' }],
  ];
  for (const [tpl, data] of templates) {
    const html = renderTemplate(tpl, data);
    check(`Render Brevo HTML template ${tpl}`, typeof html === 'string' && html.length > 200 && !html.includes('{{{bodyContent}}}'));
  }

  // 3. Verify safe error handling on invalid recipient email (non-blocking)
  const badEmailRes = await sendEmail({ to: 'not-an-email', subject: 'Test', template: 'otpEmail.html', templateData: { otp: '000000' } });
  check('Brevo sendEmail safely rejects invalid email without throwing', badEmailRes.success === false && badEmailRes.reason === 'INVALID_EMAIL');

  // 4. Role-scoped Notification & Activity API access across all 4 roles
  const [farmer, owner, areaAdmin, superAdmin] = await Promise.all([
    login(process.env.DEMO_FARMER_EMAIL || 'farmer@agrirent.com', process.env.DEMO_FARMER_PASSWORD || 'Farmer@2026!'),
    login(process.env.DEMO_OWNER_EMAIL || 'owner@agrirent.com', process.env.DEMO_OWNER_PASSWORD || 'Owner@2026!'),
    login(process.env.DEMO_AREA_ADMIN_EMAIL || 'areaadmin@agrirent.com', process.env.DEMO_AREA_ADMIN_PASSWORD || 'AreaAdmin@2026!'),
    login(process.env.DEMO_SUPER_ADMIN_EMAIL || 'superadmin@agrirent.com', process.env.DEMO_SUPER_ADMIN_PASSWORD || 'SuperAdmin@2026!'),
  ]);
  check('Authenticate all 4 roles', Boolean(farmer.token && owner.token && areaAdmin.token && superAdmin.token));

  const [fBk, fPay, oBk, oEq, aaDisp, saDisp, saAudit] = await Promise.all([
    apiJson('GET', `/bookings/farmer/${farmer.user.farmerId}`, farmer.token),
    apiJson('GET', '/payments/farmer?limit=10', farmer.token),
    apiJson('GET', `/bookings/owner/${owner.user.ownerId}`, owner.token),
    apiJson('GET', `/equipment/owner/${owner.user.ownerId}`, owner.token),
    apiJson('GET', '/admin/refund-disputes', areaAdmin.token),
    apiJson('GET', '/admin/super/disputes', superAdmin.token),
    apiJson('GET', `/admin/super/users/${farmer.user.id}/audit-history`, superAdmin.token),
  ]);

  check('Farmer fetches own bookings & payment feeds', fBk.status === 200 && fPay.status === 200);
  check('Owner fetches own booking & equipment feeds', oBk.status === 200 && oEq.status === 200);
  check('Area Admin fetches assigned regional disputes feed', aaDisp.status === 200 && Array.isArray(aaDisp.data?.data));
  check('Super Admin fetches global disputes & user audit feeds', saDisp.status === 200 && saAudit.status === 200);

  // 5. Cross-user & RBAC isolation checks
  const crossFarmerRes = await apiJson('GET', '/bookings/farmer/1', farmer.token);
  const farmerAuditBlock = await apiJson('GET', `/admin/super/users/${farmer.user.id}/audit-history`, farmer.token);
  const ownerAdminBlock = await apiJson('GET', '/admin/refund-disputes', owner.token);
  const aaSuperBlock = await apiJson('GET', '/admin/super/disputes', areaAdmin.token);

  check('Farmer blocked from another farmer bookings (403)', crossFarmerRes.status === 403, `status=${crossFarmerRes.status}`);
  check('Farmer blocked from Super Admin audit history (403)', farmerAuditBlock.status === 403, `status=${farmerAuditBlock.status}`);
  check('Owner blocked from admin dispute feed (403)', ownerAdminBlock.status === 403, `status=${ownerAdminBlock.status}`);
  check('Area Admin blocked from Super Admin global dispute feed (403)', aaSuperBlock.status === 403, `status=${aaSuperBlock.status}`);

  console.log(`\nSUMMARY: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Level 12 verification failed:', err);
  process.exit(1);
});
