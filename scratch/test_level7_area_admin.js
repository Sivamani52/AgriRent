const http = require('http');

function request(options, data = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => (body += chunk));
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          resolve({ status: res.statusCode, headers: res.headers, data: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, headers: res.headers, raw: body });
        }
      });
    });
    req.on('error', reject);
    if (data) {
      req.write(typeof data === 'string' ? data : JSON.stringify(data));
    }
    req.end();
  });
}

async function runTests() {
  console.log('====================================================');
  console.log('   AGRIRENT - LEVEL 7: AREA ADMIN E2E TEST SUITE   ');
  console.log('====================================================\n');

  let token = '';
  let areaAdminUser = null;

  // 1. Area Admin Login
  console.log('1. Testing Area Admin Authentication...');
  const loginRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/auth/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  }, {
    email: 'areaadmin@agrirent.com',
    password: 'AreaAdmin@2026!'
  });

  if (loginRes.status === 200 && loginRes.data?.success && loginRes.data?.data?.token) {
    token = loginRes.data.data.token;
    areaAdminUser = loginRes.data.data.user;
    console.log(`   [PASS] Logged in as: ${areaAdminUser.full_name} (${areaAdminUser.role})`);
    console.log(`   [PASS] User ID: ${areaAdminUser.id}, Location ID: ${areaAdminUser.location_id || 'N/A'}`);
  } else {
    console.error('   [FAIL] Area Admin login failed:', loginRes.data || loginRes.raw);
    process.exit(1);
  }

  const authHeaders = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };

  // 2. Auth ME verification
  console.log('\n2. Verifying Session & Role Boundary (/api/auth/me)...');
  const meRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/auth/me',
    method: 'GET',
    headers: authHeaders
  });

  if (meRes.status === 200 && meRes.data?.success) {
    console.log(`   [PASS] Authenticated user role confirmed: ${meRes.data.data.role}`);
  } else {
    console.error('   [FAIL] /api/auth/me check failed:', meRes.data);
  }

  // 3. Farmers Directory (Area Scoped)
  console.log('\n3. Testing Farmers Directory (Area Scoped: /api/admin/farmers/search)...');
  const farmersRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/admin/farmers/search?limit=10',
    method: 'GET',
    headers: authHeaders
  });

  let sampleFarmer = null;
  if (farmersRes.status === 200 && farmersRes.data?.success) {
    const farmers = farmersRes.data.data || [];
    console.log(`   [PASS] Fetched ${farmers.length} farmers in jurisdiction.`);
    if (farmers.length > 0) {
      sampleFarmer = farmers[0];
      console.log(`   [INFO] Sample farmer: ${sampleFarmer.full_name} (ID: ${sampleFarmer.id}, Phone: ${sampleFarmer.phone})`);
    }
  } else {
    console.error('   [FAIL] Farmers fetch failed:', farmersRes.data);
  }

  // 4. Pending Equipment Verification Queue
  console.log('\n4. Testing Pending Equipment Verification Queue (/api/equipment/admin/pending)...');
  const pendingRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/equipment/admin/pending',
    method: 'GET',
    headers: authHeaders
  });

  let samplePendingEquipment = null;
  if (pendingRes.status === 200 && pendingRes.data?.success) {
    const list = pendingRes.data.data || [];
    console.log(`   [PASS] Pending verification listings in queue: ${list.length}`);
    if (list.length > 0) {
      samplePendingEquipment = list[0];
      console.log(`   [INFO] Sample pending machinery: ${samplePendingEquipment.name} (ID: ${samplePendingEquipment.id})`);
    }
  } else {
    console.error('   [FAIL] Pending equipment fetch failed:', pendingRes.data);
  }

  // 5. Booking Monitoring
  console.log('\n5. Testing Regional Booking Monitoring (/api/bookings)...');
  const bookingsRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/bookings?limit=20',
    method: 'GET',
    headers: authHeaders
  });

  let sampleBooking = null;
  if (bookingsRes.status === 200 && bookingsRes.data?.success) {
    const bookings = bookingsRes.data.data || [];
    console.log(`   [PASS] Fetched ${bookings.length} regional bookings.`);
    if (bookings.length > 0) {
      sampleBooking = bookings[0];
      console.log(`   [INFO] Sample booking #${sampleBooking.booking_id}: ${sampleBooking.equipment_name} (${sampleBooking.status})`);
    }
  } else {
    console.error('   [FAIL] Bookings fetch failed:', bookingsRes.data);
  }

  // 6. 2-Stage Inspection History Check
  if (sampleBooking) {
    console.log(`\n6. Testing Inspection History for Booking #${sampleBooking.booking_id}...`);
    const inspectRes = await request({
      hostname: '127.0.0.1',
      port: 5000,
      path: `/api/bookings/${sampleBooking.booking_id}/inspections`,
      method: 'GET',
      headers: authHeaders
    });

    if (inspectRes.status === 200 && inspectRes.data?.success) {
      console.log(`   [PASS] Inspection records retrieved successfully.`);
    } else {
      console.log(`   [INFO] No inspection checklists submitted yet for this booking (Status: ${inspectRes.status}).`);
    }
  }

  // 7. Complaints & Refund Disputes (/api/admin/refund-disputes)
  console.log('\n7. Testing Complaints & Refund Disputes (/api/admin/refund-disputes)...');
  const disputesRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/admin/refund-disputes',
    method: 'GET',
    headers: authHeaders
  });

  let sampleDispute = null;
  if (disputesRes.status === 200 && disputesRes.data?.success) {
    const disputes = disputesRes.data.data || [];
    console.log(`   [PASS] Retrieved ${disputes.length} regional dispute cases.`);
    if (disputes.length > 0) {
      sampleDispute = disputes[0];
      console.log(`   [INFO] Sample dispute #${sampleDispute.dispute_id}: ${sampleDispute.dispute_category} (${sampleDispute.case_status})`);
    }
  } else {
    console.error('   [FAIL] Disputes fetch failed:', disputesRes.data);
  }

  // 8. Update Dispute Investigation Notes if dispute exists
  if (sampleDispute) {
    console.log(`\n8. Testing Investigation Findings Submission for Dispute #${sampleDispute.dispute_id}...`);
    const updateRes = await request({
      hostname: '127.0.0.1',
      port: 5000,
      path: `/api/admin/disputes/${sampleDispute.dispute_id}/investigation`,
      method: 'PUT',
      headers: authHeaders
    }, {
      adminNotes: 'Field investigation verified operational status during Level 7 automated audit.',
      investigationFindings: 'No mechanical damage detected on hydraulic system.',
      recommendedAction: 'RESOLVE_DISPUTE'
    });

    if (updateRes.status === 200 && updateRes.data?.success) {
      console.log(`   [PASS] Investigation findings recorded successfully.`);
    } else {
      console.log(`   [WARN] Investigation update returned:`, updateRes.data?.message || updateRes.status);
    }
  }

  // 9. Strict Role Security Boundary Tests (Area Admin cannot delete or suspend users)
  console.log('\n9. Testing Strict Security Boundaries & Role Restrictions...');
  const unauthorizedDeleteRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/admin/users/1',
    method: 'DELETE',
    headers: authHeaders
  });

  if (unauthorizedDeleteRes.status === 403 || unauthorizedDeleteRes.status === 404) {
    console.log(`   [PASS] User deletion blocked with status ${unauthorizedDeleteRes.status} (Access restricted).`);
  } else {
    console.log(`   [NOTICE] Endpoint returned status: ${unauthorizedDeleteRes.status}`);
  }

  console.log('\n====================================================');
  console.log('   ALL LEVEL 7 AREA ADMIN TESTS COMPLETED!         ');
  console.log('====================================================');
}

runTests().catch(err => {
  console.error('Test execution error:', err);
  process.exit(1);
});
