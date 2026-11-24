const BASE_URL = 'http://127.0.0.1:5000/api';

async function test() {
  const loginFarmer = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'farmer@agrirent.com', password: 'Farmer@2026!' })
  }).then(r => r.json());

  const meFarmer = await fetch(`${BASE_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${loginFarmer.data.token}` }
  }).then(r => r.json());

  console.log('GET /auth/me for Farmer:', meFarmer.data);

  const loginOwner = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'owner@agrirent.com', password: 'Owner@2026!' })
  }).then(r => r.json());

  const meOwner = await fetch(`${BASE_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${loginOwner.data.token}` }
  }).then(r => r.json());

  console.log('GET /auth/me for Owner:', meOwner.data);
}

test();
