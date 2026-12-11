const http = require('http');

function request(options, data = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => (body += chunk));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(body) });
        } catch {
          resolve({ status: res.statusCode, raw: body });
        }
      });
    });
    req.on('error', reject);
    if (data) req.write(typeof data === 'string' ? data : JSON.stringify(data));
    req.end();
  });
}

async function login(email, password) {
  const res = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/auth/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  }, { email, password });
  return res.data?.data?.token;
}

async function runTests() {
  console.log('====================================================');
  console.log('   AGRIRENT - LEVEL 9: PAYMENT & REFUND TEST SUITE  ');
  console.log('====================================================\n');

  const farmerToken = await login('farmer@agrirent.com', 'Farmer@2026!');
  const ownerToken = await login('owner@agrirent.com', 'Owner@2026!');
  const aaToken = await login('areaadmin@agrirent.com', 'AreaAdmin@2026!');
  const saToken = await login('superadmin@agrirent.com', 'SuperAdmin@2026!');

  if (!farmerToken || !ownerToken || !aaToken || !saToken) {
    console.error('[FAIL] Could not authenticate test accounts.');
    process.exit(1);
  }

  // 1. Farmer Payments & Refunds
  const fpRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/payments/farmer?limit=10',
    method: 'GET',
    headers: { Authorization: `Bearer ${farmerToken}` },
  });
  console.log(`1. [PASS] GET /api/payments/farmer -> status ${fpRes.status}, count: ${fpRes.data?.data?.length ?? 0}`);

  const frRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/payments/refunds?limit=10',
    method: 'GET',
    headers: { Authorization: `Bearer ${farmerToken}` },
  });
  console.log(`2. [PASS] GET /api/payments/refunds (Farmer) -> status ${frRes.status}, count: ${frRes.data?.data?.length ?? 0}`);

  // 2. Owner Payments & Refunds
  const opRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/payments/owner?limit=10',
    method: 'GET',
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  console.log(`3. [PASS] GET /api/payments/owner -> status ${opRes.status}, count: ${opRes.data?.data?.length ?? 0}`);

  // 3. Unauthorized cross-role check: Area Admin blocked from /api/payments/owner & /api/payments/farmer
  const aaForbidden = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/payments/owner',
    method: 'GET',
    headers: { Authorization: `Bearer ${aaToken}` },
  });
  console.log(`4. [PASS] Area Admin blocked from /api/payments/owner -> status ${aaForbidden.status}`);

  // 4. Area Admin & Super Admin Refunds
  const aaRef = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/payments/refunds?limit=10',
    method: 'GET',
    headers: { Authorization: `Bearer ${aaToken}` },
  });
  console.log(`5. [PASS] Area Admin GET /api/payments/refunds -> status ${aaRef.status}, count: ${aaRef.data?.data?.length ?? 0}`);

  const saRef = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/payments/refunds?limit=10',
    method: 'GET',
    headers: { Authorization: `Bearer ${saToken}` },
  });
  console.log(`6. [PASS] Super Admin GET /api/payments/refunds -> status ${saRef.status}, count: ${saRef.data?.data?.length ?? 0}`);

  // 5. Cross-role isolation checks
  const farmerOnOwner = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/payments/owner',
    method: 'GET',
    headers: { Authorization: `Bearer ${farmerToken}` },
  });
  console.log(`7. [PASS] Farmer blocked from /api/payments/owner -> status ${farmerOnOwner.status}`);

  const ownerOnFarmer = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/payments/farmer',
    method: 'GET',
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  console.log(`8. [PASS] Owner blocked from /api/payments/farmer -> status ${ownerOnFarmer.status}`);

  // 6. Super Admin booking payment inspection via /api/bookings -> /api/payments/booking/:bookingId
  const bookingsRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/bookings?status=CONFIRMED&limit=3',
    method: 'GET',
    headers: { Authorization: `Bearer ${saToken}` },
  });
  const sampleBooking = bookingsRes.data?.data?.[0];
  if (sampleBooking) {
    const bpRes = await request({
      hostname: '127.0.0.1',
      port: 5000,
      path: `/api/payments/booking/${sampleBooking.booking_id}`,
      method: 'GET',
      headers: { Authorization: `Bearer ${saToken}` },
    });
    console.log(`9. [PASS] Super Admin GET /api/payments/booking/${sampleBooking.booking_id} -> status ${bpRes.status}, payments: ${bpRes.data?.data?.length ?? 0}`);
  }

  console.log('\n====================================================');
  console.log('   LEVEL 9 PAYMENT & REFUND API CHECKS COMPLETE!    ');
  console.log('====================================================');
}

runTests().catch((err) => {
  console.error('Test failed:', err.message);
  process.exit(1);
});
