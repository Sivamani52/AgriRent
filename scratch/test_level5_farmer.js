// scratch/test_level5_farmer.js
// Verification suite for AgriRent Level 5: Farmer Dashboard & Equipment Browsing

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

async function runLevel5Tests() {
  console.log('====================================================');
  console.log('🚜 AGRIRENT LEVEL 5: FARMER DASHBOARD & BROWSING SUITE');
  console.log('====================================================\n');

  // 1. Farmer Login
  console.log('1. Farmer Authentication & Session Resolution:');
  const loginRes = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      identifier: 'farmer@agrirent.com',
      password: 'Farmer@2026!',
    }),
  });

  assert(loginRes.ok && loginRes.data.success, 'Farmer login succeeded');
  const token = loginRes.data.data?.token;
  const user = loginRes.data.data?.user;
  assert(Boolean(token), 'JWT Token returned upon login');
  assert(user?.role === 'FARMER', 'User role is FARMER');
  const farmerId = user?.farmerId || user?.farmer_id;
  assert(Boolean(farmerId), `Farmer profile ID resolved (${farmerId})`);

  const authHeaders = { Authorization: `Bearer ${token}` };

  // 2. Auth Profile & Location Verification
  console.log('\n2. Farmer Profile & Location Resolution (/api/auth/me):');
  const meRes = await request('/auth/me', { headers: authHeaders });
  assert(meRes.ok && meRes.data.success, 'GET /api/auth/me succeeded');
  assert(meRes.data.data?.role === 'FARMER', 'Profile role confirmed as FARMER');
  assert(meRes.data.data?.farmer_id === farmerId, `Farmer ID matches between login and me endpoints (${farmerId})`);

  // 3. Equipment Categories
  console.log('\n3. Equipment Categories Retrieval (/api/equipment-categories):');
  const catRes = await request('/equipment-categories');
  assert(catRes.ok && catRes.data.success, 'GET /api/equipment-categories succeeded');
  const categories = catRes.data.data || [];
  assert(categories.length > 0, `Active categories found: ${categories.length}`);
  const firstCat = categories[0];
  console.log(`     Sample category: ${firstCat.name} (ID: ${firstCat.id})`);

  // 4. Equipment Browsing & Catalog
  console.log('\n4. Equipment Browsing & Search (/api/equipment/search):');
  const searchRes = await request('/equipment/search?limit=10');
  assert(searchRes.ok && searchRes.data.success, 'GET /api/equipment/search returned 200');
  const equipmentList = searchRes.data.data?.equipment || searchRes.data.data || [];
  assert(equipmentList.length > 0, `Available equipment items found: ${equipmentList.length}`);
  const targetEquip = equipmentList[0];
  console.log(`     Target equipment: ${targetEquip.name} (ID: ${targetEquip.id})`);
  assert(Boolean(targetEquip.price_per_day), `Daily rental rate defined: ₹${targetEquip.price_per_day}`);

  // 5. Equipment Details by ID
  console.log(`\n5. Equipment Details by ID (/api/equipment/${targetEquip.id}):`);
  const detailsRes = await request(`/equipment/${targetEquip.id}`);
  assert(detailsRes.ok && detailsRes.data.success, 'GET /api/equipment/:id succeeded');
  const equipDetails = detailsRes.data.data;
  assert(equipDetails.id === targetEquip.id, 'Equipment ID matches');
  assert(Boolean(equipDetails.owner_name), `Owner details included: ${equipDetails.owner_name}`);
  assert(Array.isArray(equipDetails.media), `Media array present with ${equipDetails.media?.length || 0} media items`);

  // 6. Category Filter Verification
  console.log(`\n6. Equipment Filter Verification (category_id=${firstCat.id}):`);
  const filterRes = await request(`/equipment/search?category_id=${firstCat.id}`);
  assert(filterRes.ok && filterRes.data.success, 'Search with category filter succeeded');
  const filteredList = filterRes.data.data?.equipment || filterRes.data.data || [];
  assert(Array.isArray(filteredList), `Filtered result array returned (${filteredList.length} items)`);

  // 7. Booking Creation (POST /api/bookings)
  console.log('\n7. Booking Creation (POST /api/bookings):');
  // Choose future dates: 7 days from now to 10 days from now (3 days rental)
  const dStart = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const dEnd = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
  const start_date = dStart.toISOString().split('T')[0];
  const end_date = dEnd.toISOString().split('T')[0];

  const bookRes = await request('/bookings', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      equipment_id: targetEquip.id,
      start_date,
      end_date,
    }),
  });

  let createdBookingId = null;
  if (bookRes.status === 201) {
    assert(true, 'Booking created successfully with status 201');
    const bData = bookRes.data.data;
    createdBookingId = bData.bookingId;
    assert(bData.status === 'PENDING', 'Booking initial status is PENDING');
    assert(bData.rentalDays === 3, `Rental days calculated correctly: ${bData.rentalDays} days`);
    const expectedTotal = bData.pricePerDay * 3;
    assert(bData.totalAmount === expectedTotal, `Total amount calculated correctly: ₹${bData.totalAmount}`);
    const expectedAdvance = Number((expectedTotal * 0.20).toFixed(2));
    assert(bData.advanceAmount === expectedAdvance, `20% Advance amount calculated correctly: ₹${bData.advanceAmount}`);
  } else if (bookRes.status === 409) {
    console.log('     Note: Dates already booked for this item. Fetching existing bookings...');
    assert(true, 'Overlap protection active (HTTP 409)');
  } else {
    assert(false, `Unexpected booking response: ${bookRes.status} ${JSON.stringify(bookRes.data)}`);
  }

  // 8. Farmer Bookings List (GET /api/bookings/farmer/:farmerId)
  console.log(`\n8. Farmer Bookings Retrieval (/api/bookings/farmer/${farmerId}):`);
  const farmerBookingsRes = await request(`/bookings/farmer/${farmerId}`, {
    headers: authHeaders,
  });
  assert(farmerBookingsRes.ok && farmerBookingsRes.data.success, 'GET /api/bookings/farmer/:farmerId succeeded');
  const bookings = farmerBookingsRes.data.data || [];
  assert(Array.isArray(bookings), `Bookings array returned with count: ${bookings.length}`);
  if (bookings.length > 0) {
    const sample = bookings[0];
    assert(Boolean(sample.booking_id || sample.id), `Booking ID present: #${sample.booking_id || sample.id}`);
    assert(Boolean(sample.status), `Booking status present: ${sample.status}`);
    assert(Boolean(sample.total_amount), `Total amount present: ₹${sample.total_amount}`);
    assert(Boolean(sample.advance_amount), `Advance amount present: ₹${sample.advance_amount}`);
  }

  // 9. Booking Details by ID (GET /api/bookings/:bookingId)
  const bookingToInspect = createdBookingId || (bookings.length > 0 ? (bookings[0].booking_id || bookings[0].id) : null);
  if (bookingToInspect) {
    console.log(`\n9. Single Booking Details (/api/bookings/${bookingToInspect}):`);
    const singleRes = await request(`/bookings/${bookingToInspect}`, {
      headers: authHeaders,
    });
    assert(singleRes.ok && singleRes.data.success, 'GET /api/bookings/:id succeeded');
    const singleData = singleRes.data.data;
    assert(singleData.booking_id === bookingToInspect, 'Booking reference matches');
    assert(Boolean(singleData.owner_name), `Owner contact info present: ${singleData.owner_name} (${singleData.owner_phone})`);
  }

  // 10. Booking Cancellation (PATCH /api/bookings/:bookingId/cancel)
  if (createdBookingId) {
    console.log(`\n10. Booking Cancellation (/api/bookings/${createdBookingId}/cancel):`);
    const cancelRes = await request(`/bookings/${createdBookingId}/cancel`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ reason: 'Verification test cancellation' }),
    });
    assert(cancelRes.ok && cancelRes.data.success, 'Booking cancelled successfully (status 200)');
    assert(cancelRes.data.data?.status === 'CANCELLED', 'Returned status is CANCELLED');

    // Verify in farmer bookings list
    const verifyListRes = await request(`/bookings/farmer/${farmerId}`, {
      headers: authHeaders,
    });
    const updatedItem = verifyListRes.data.data?.find(b => (b.booking_id || b.id) === createdBookingId);
    assert(updatedItem?.status === 'CANCELLED', 'Booking reflected as CANCELLED in farmer bookings list');
  }

  console.log('\n====================================================');
  console.log(`🏁 LEVEL 5 TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================');
}

runLevel5Tests().catch(err => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
