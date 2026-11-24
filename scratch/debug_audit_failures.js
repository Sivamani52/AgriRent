const BASE_URL = 'http://127.0.0.1:5000/api';

async function test() {
  const loginFarmer = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'farmer@agrirent.com', password: 'Farmer@2026!' })
  }).then(r => r.json());

  console.log('Farmer login response:', loginFarmer);
  const farmerToken = loginFarmer.data.token;
  const farmerUser = loginFarmer.data.user;
  console.log('Farmer user:', farmerUser);

  const farmerBookings = await fetch(`${BASE_URL}/bookings/farmer/${farmerUser.id}`, {
    headers: { Authorization: `Bearer ${farmerToken}` }
  }).then(async r => ({ status: r.status, body: await r.json() }));
  console.log('Farmer bookings response:', farmerBookings);

  const loginOwner = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'owner@agrirent.com', password: 'Owner@2026!' })
  }).then(r => r.json());

  const ownerToken = loginOwner.data.token;
  const ownerUser = loginOwner.data.user;
  console.log('Owner user:', ownerUser);

  const ownerEq = await fetch(`${BASE_URL}/equipment/owner/${ownerUser.id}`, {
    headers: { Authorization: `Bearer ${ownerToken}` }
  }).then(async r => ({ status: r.status, body: await r.json() }));
  console.log('Owner equipment response:', ownerEq);

  const ownerBookings = await fetch(`${BASE_URL}/bookings/owner/${ownerUser.id}`, {
    headers: { Authorization: `Bearer ${ownerToken}` }
  }).then(async r => ({ status: r.status, body: await r.json() }));
  console.log('Owner bookings response:', ownerBookings);
}

test();
