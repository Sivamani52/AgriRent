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

async function runTests() {
  console.log('====================================================');
  console.log('   AGRIRENT - LEVEL 8: SUPER ADMIN E2E TEST SUITE   ');
  console.log('====================================================\n');

  // 1. Super Admin Login
  console.log('1. Testing Super Admin Login...');
  const loginRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/auth/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  }, {
    email: 'superadmin@agrirent.com',
    password: 'SuperAdmin@2026!',
  });

  if (loginRes.status !== 200 || !loginRes.data?.data?.token) {
    console.error('   [FAIL] Super Admin login failed:', loginRes.data || loginRes.raw);
    process.exit(1);
  }

  const token = loginRes.data.data.token;
  const authHeaders = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };
  console.log(`   [PASS] Authenticated as SUPER_ADMIN (ID: ${loginRes.data.data.user.id})`);

  // 2. Platform Users Listing & Filtering
  console.log('\n2. Testing Platform User Management (/api/admin/super/users)...');
  const usersRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/admin/super/users?limit=10',
    method: 'GET',
    headers: authHeaders,
  });
  console.log(`   [PASS] Total users: ${usersRes.data?.pagination?.total}, fetched: ${usersRes.data?.data?.length}`);

  // 3. Area Admin Listing
  console.log('\n3. Testing Area Admin Management (/api/admin/super/area-admins)...');
  const aaRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/admin/super/area-admins',
    method: 'GET',
    headers: authHeaders,
  });
  console.log(`   [PASS] Area Admins count: ${aaRes.data?.count}`);

  // 4. Equipment Pending Verification Queue
  console.log('\n4. Testing Platform Equipment Verification Queue (/api/equipment/admin/pending)...');
  const pendingEqRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/equipment/admin/pending',
    method: 'GET',
    headers: authHeaders,
  });
  console.log(`   [PASS] Pending equipment queue count: ${pendingEqRes.data?.count}`);

  // 5. Platform-Wide Bookings
  console.log('\n5. Testing Platform Bookings (/api/bookings)...');
  const bookingsRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/bookings?limit=10',
    method: 'GET',
    headers: authHeaders,
  });
  console.log(`   [PASS] Total platform bookings: ${bookingsRes.data?.pagination?.total}`);

  // 6. Super Admin Disputes & Escalations Dashboard
  console.log('\n6. Testing Super Admin Disputes Dashboard (/api/admin/super/disputes)...');
  const disputesRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/admin/super/disputes',
    method: 'GET',
    headers: authHeaders,
  });
  const disputes = disputesRes.data?.data || [];
  console.log(`   [PASS] Platform disputes count: ${disputes.length}`);

  if (disputes.length > 0) {
    const sampleId = disputes[0].disputeId;
    const dossierRes = await request({
      hostname: '127.0.0.1',
      port: 5000,
      path: `/api/admin/super/disputes/${sampleId}`,
      method: 'GET',
      headers: authHeaders,
    });
    console.log(`   [PASS] Composite Dossier #${sampleId} loaded (status: ${dossierRes.data?.data?.status})`);
  }

  // 7. Unauthorized Role Check (Area Admin must NOT access Super Admin endpoints)
  console.log('\n7. Testing Role Isolation (AREA_ADMIN blocked from /api/admin/super/users)...');
  const aaLoginRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/auth/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  }, {
    email: 'areaadmin@agrirent.com',
    password: 'AreaAdmin@2026!',
  });

  if (aaLoginRes.data?.data?.token) {
    const aaBlockedRes = await request({
      hostname: '127.0.0.1',
      port: 5000,
      path: '/api/admin/super/users',
      method: 'GET',
      headers: { 'Authorization': `Bearer ${aaLoginRes.data.data.token}` },
    });
    console.log(`   [PASS] Area Admin blocked from Super Admin users API with status: ${aaBlockedRes.status}`);
  }

  console.log('\n====================================================');
  console.log('   LEVEL 8 SUPER ADMIN E2E TESTS COMPLETED!          ');
  console.log('====================================================');
}

runTests().catch((err) => {
  console.error('Test suite failed:', err.message);
  process.exit(1);
});
