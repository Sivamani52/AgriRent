// scratch/test_level6_owner_booking_lifecycle.js
const BASE_URL = 'http://127.0.0.1:5000/api';

async function request(path, options = {}) {
  const url = `${BASE_URL}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data };
}

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    failed++;
  }
}

async function run() {
  console.log('Testing Owner Full Booking Lifecycle with Admin Verification...');

  // 1. Owner Login
  const oLogin = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier: 'owner@agrirent.com', password: 'Owner@2026!' }),
  });
  const oToken = oLogin.data.data?.token;
  const oHeaders = { Authorization: `Bearer ${oToken}` };
  const ownerId = oLogin.data.data?.user?.owner_id || oLogin.data.data?.user?.ownerId;

  // 2. Super Admin Login
  const aLogin = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier: 'superadmin@agrirent.com', password: 'SuperAdmin@2026!' }),
  });
  const aToken = aLogin.data.data?.token;
  const aHeaders = { Authorization: `Bearer ${aToken}` };

  // 3. Farmer Login
  const fLogin = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier: 'farmer@agrirent.com', password: 'Farmer@2026!' }),
  });
  const fToken = fLogin.data.data?.token;
  const fHeaders = { Authorization: `Bearer ${fToken}` };

  // 4. Owner creates equipment
  const createRes = await request('/equipment', {
    method: 'POST',
    headers: oHeaders,
    body: JSON.stringify({
      name: 'John Deere 5050D Tractor',
      category_id: 1,
      location_id: 1,
      price_per_day: 1500,
      description: 'Reliable 50 HP tractor for seasonal farming.',
    }),
  });
  const equipId = createRes.data.data?.equipmentId;
  assert(Boolean(equipId), `Equipment created (#${equipId})`);

  // 5. Admin verifies equipment
  const verifyRes = await request(`/equipment/${equipId}/verification`, {
    method: 'PATCH',
    headers: aHeaders,
    body: JSON.stringify({ verification_status: 'VERIFIED' }),
  });
  assert(verifyRes.ok && verifyRes.data.success, 'Super Admin verified equipment');

  // 6. Farmer requests booking 1
  const s1 = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const e1 = new Date(Date.now() + 32 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const bRes1 = await request('/bookings', {
    method: 'POST',
    headers: fHeaders,
    body: JSON.stringify({ equipment_id: equipId, start_date: s1, end_date: e1 }),
  });
  const bId1 = bRes1.data.data?.bookingId;
  assert(Boolean(bId1), `Booking 1 created (#BK-${bId1}) in status PENDING`);

  // 7. Owner accepts booking 1
  const acceptRes = await request(`/bookings/${bId1}/accept`, {
    method: 'PATCH',
    headers: oHeaders,
  });
  assert(acceptRes.ok && acceptRes.data.data?.status === 'ACCEPTED', 'Owner accepted booking 1');

  // 8. Farmer requests booking 2
  const s2 = new Date(Date.now() + 35 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const e2 = new Date(Date.now() + 37 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const bRes2 = await request('/bookings', {
    method: 'POST',
    headers: fHeaders,
    body: JSON.stringify({ equipment_id: equipId, start_date: s2, end_date: e2 }),
  });
  const bId2 = bRes2.data.data?.bookingId;
  assert(Boolean(bId2), `Booking 2 created (#BK-${bId2}) in status PENDING`);

  // 9. Owner rejects booking 2
  const rejectRes = await request(`/bookings/${bId2}/reject`, {
    method: 'PATCH',
    headers: oHeaders,
    body: JSON.stringify({ reason: 'Tractor booked for field irrigation maintenance' }),
  });
  assert(rejectRes.ok && rejectRes.data.data?.status === 'REJECTED', 'Owner rejected booking 2');

  // 10. Check Owner Bookings List contains both
  const listRes = await request(`/bookings/owner/${ownerId}`, { headers: oHeaders });
  const item1 = listRes.data.data?.find((b) => (b.booking_id || b.id) === bId1);
  const item2 = listRes.data.data?.find((b) => (b.booking_id || b.id) === bId2);
  assert(item1?.status === 'ACCEPTED', 'Booking 1 visible as ACCEPTED in owner list');
  assert(item2?.status === 'REJECTED', 'Booking 2 visible as REJECTED in owner list');

  console.log(`\nLifecycle test summary: ${passed} PASSED, ${failed} FAILED`);
}

run().catch(console.error);
