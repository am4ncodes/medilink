import { j } from './test-helpers.mjs';

console.log('\nMediLink API test suite → http://localhost:3001\n');

let passed = 0, failed = 0;
const assert = (cond, name) => {
  if (cond) { passed++; console.log(`  ✔ ${name}`); }
  else { failed++; console.error(`  ✘ ${name}`); };
};

// Helper: request with auth token
const request = async (method, path, body, token) => {
  const res = await fetch(BASE + path, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
};

// 1. health
{
  const r = await j('GET', '/health');
  ok(r.status === 200 && r.data.ok, 'health check');
}

// 2. register + duplicate rejection
{
  const email = `t${Date.now()}@test.io`;
  const r = await j('POST', '/auth/register', { name: 'Test User', email, password: 'password123' });
  ok(r.status === 201 && r.data.accessToken && r.data.refreshToken, 'register returns token pair');
  const dup = await j('POST', '/auth/register', { name: 'Test User', email, password: 'password123' });
  ok(dup.status === 409, 'duplicate register rejected (409)');
}

// 3. login + refresh rotation + reuse detection
const loginRes = await j('POST', '/auth/login', { email: 'alex@example.com', password: 'secret123' });
ok(loginRes.status === 200 && loginRes.data.accessToken, 'login works');
{
  const bad = await j('POST', '/auth/login', { email: 'alex@example.com', password: 'wrong' });
  ok(bad.status === 401 && bad.data.error === 'Invalid credentials.', 'bad password → uniform 401');
}
{
  const r1 = await j('POST', '/auth/token/refresh', { refreshToken: loginRes.data.refreshToken });
  ok(r1.status === 200 && r1.data.accessToken, 'refresh rotation issues new pair');
  const r2 = await j('POST', '/auth/token/refresh', { refreshToken: loginRes.data.refreshToken });
  ok(r2.status === 401, 'reused refresh token rejected');
  const r3 = await j('POST', '/auth/token/refresh', { refreshToken: r1.data.refreshToken });
  ok(r3.status === 401, 'whole token family revoked after reuse');
}

// 4. SMS OTP
{
  const phone = '+15550001111';
  const req = await j('POST', '/auth/otp/request', { phone });
  ok(req.status === 200 && req.data.sent, 'OTP request accepted');
  const code = req.data.devCode;
  const wrong = await j('POST', '/auth/otp/verify', { phone: phone.replace(/\s/g, ''), code: '000000' });
  ok(wrong.status === 401, 'wrong OTP rejected');
  const good = await j('POST', '/auth/otp/verify', { phone: phone.replace(/\s/g, ''), code });
  ok(good.status === 200 && good.data.user.phone.endsWith('1111'), 'correct OTP → passwordless login');
}

// 5. Google bridge (mock mode)
{
  const g = await j('POST', '/auth/google', { email: `g${Date.now()}@gmail.com`, name: 'G User' });
  ok(g.status === 200 && g.data.user.role === 'patient', 'google bridge upserts user');
}

// 6. Screening banding
{
  const pt = (await j('POST', '/auth/login', { email: 'alex@example.com', password: 'secret123' })).data.accessToken;
  const s1 = await j('POST', '/screenings', { hb: 9.4, confidence: 87, region: 'eyelid' });
  ok(s1.status === 201 && s1.data.screening.level === 'Moderate anemia' && s1.data.screening.flagged, 'banding: 9.4 → Moderate + flagged (server-side)');
  const s2 = await j('POST', '/screenings', { hb: 13.2, confidence: 91, region: 'nail' });
  ok(s2.data.screening.level === 'No anemia' && !s2.data.screening.flagged, 'banding: 13.2 → No anemia');
  const mine = await j('GET', '/screenings/mine', null, loginRes.data.accessToken);
  ok(mine.status === 200 && mine.data.screenings.length >= 2, 'screening history readable');
  const forbidden = await j('GET', '/screenings/stats', null, loginRes.data.accessToken);
  ok(forbidden.status === 403, 'patient blocked from admin stats (403)');
  const noAuthResp = await fetch(BASE + '/screenings/mine');
  ok(noAuthResp.status === 401, 'unauthenticated request rejected (401)');

  // appointments: double-booking guard + cancel
  const provs = (await j('GET', '/providers')).data.providers;
  const pid = provs[0].id;
  const slot = { providerId: pid, date: `2027-01-${String(1 + Math.floor(Math.random() * 27)).padStart(2, '0')}`, time: '10:30', mode: 'Video visit' };
  const b1 = await j('POST', '/appointments', slot, loginRes.data.accessToken);
  ok(b1.status === 201 && b1.data.appointment.status === 'Pending', 'booking creates Pending appointment');
  const b2 = await j('POST', '/appointments', slot, loginRes.data.accessToken);
  ok(b2.status === 409, 'double-booking same slot → 409');
  const del = await j('DELETE', `/appointments/${b1.data.appointment.id}`, null, loginRes.data.accessToken);
  ok(del.status === 200, 'cancel own appointment');
  const list = await j('GET', '/appointments', null, loginRes.data.accessToken);
  ok(list.status === 200 && Array.isArray(list.data.appointments), 'appointment list role-scoped');
}

// 7. admin-only analytics + FHIR
{
  const admin = await j('POST', '/auth/login', { email: 'admin@medilink.demo', password: 'admin123' }).data;
  const stats = await j('GET', '/screenings/stats', null, admin.accessToken);
  ok(stats.status === 200 && typeof stats.data.total === 'number', 'admin screening stats accessible');
  // FHIR test
  const obs = await j('GET', `/fhir/Observation?patient=${loginRes.data.user.id}`, null, admin.accessToken);
  ok(obs.status === 200 && obs.data.resourceType === 'Bundle', 'FHIR Observation bundle shape correct');
}

// 8. billing mock checkout
{
  const pt = await j('POST', '/auth/login', { email: 'alex@example.com', password: 'secret123' }).data.accessToken;
  const co = await j('POST', '/billing/checkout', { plan: 'practice' }, pt);
  ok(co.status === 200 && co.data.sessionId?.startsWith('mock_'), 'stripe mock checkout session issued');
}

console.log(`\n════════════════════════════════`);
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
