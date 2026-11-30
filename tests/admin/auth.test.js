const test = require('node:test');
const assert = require('node:assert/strict');

const now = () => Date.parse('2026-10-10T12:00:00Z');
const valid = { sub: 'owner-id', session_id: '11111111-1111-4111-8111-111111111111', email: 'owner@example.invalid', aal: 'aal2', iat: now() / 1000 - 60, exp: now() / 1000 + 3600 };
const request = (token = 'verified-token') => new Request('https://example.invalid/admin-api?op=list', {
  headers: token ? { Authorization: `Bearer ${token}` } : {}
});

test('only a verified, MFA-completed, allowlisted session under eight hours can read', async () => {
  const { createAdminAuth } = await import('../../netlify/functions/lib/adminAuth.mjs');
  const cases = [
    [null, valid, true, 401],
    ['bad', null, true, 401],
    ['valid', { ...valid, aal: 'aal1' }, true, 403],
    ['valid', valid, false, 403],
    ['valid', { ...valid, session_id: undefined }, true, 401],
    ['valid', { ...valid, session_id: 'invalid' }, true, 401],
    ['valid', { ...valid, exp: now() / 1000 - 1 }, true, 401],
    ['valid', { ...valid, iat: now() / 1000 + 1 }, true, 401],
    ['valid', { ...valid, iat: undefined }, true, 401],
    ['valid', valid, true, 200]
  ];
  for (const [token, claims, allowed, status] of cases) {
    const auth = createAdminAuth({ verifyToken: async () => claims, store: {
      isAdmin: async () => allowed, getSessionFirstSeen: async () => new Date(now()).toISOString()
    }, now });
    const result = await auth(request(token));
    assert.equal(result.status, status);
    if (status === 200) assert.equal(result.email, valid.email);
    else assert.deepEqual(result, { status });
  }
});

test('refreshing a token and recreating the handler cannot restart a session first seen eight hours ago', async () => {
  const { createAdminAuth } = await import('../../netlify/functions/lib/adminAuth.mjs');
  let time = now();
  let claims = { ...valid };
  const sessions = new Map();
  const store = {
    isAdmin: async () => true,
    getSessionFirstSeen: async (id) => {
      if (!sessions.has(id)) sessions.set(id, new Date(time).toISOString());
      return sessions.get(id);
    }
  };
  const makeAuth = () => createAdminAuth({ store, verifyToken: async () => claims, now: () => time });
  assert.equal((await makeAuth()(request())).status, 200);
  const firstSeen = sessions.get(valid.session_id);
  time += 28800000 - 1000;
  claims = { ...valid, iat: time / 1000, exp: time / 1000 + 3600 };
  assert.equal((await makeAuth()(request('refreshed'))).status, 200);
  time += 1000;
  claims = { ...claims, iat: time / 1000, exp: time / 1000 + 3600 };
  assert.deepEqual(await makeAuth()(request('refreshed-again')), { status: 401 });
  time += 1000;
  assert.equal((await makeAuth()(request('still-refreshed'))).status, 401);
  assert.equal(sessions.get(valid.session_id), firstSeen);
  claims = { ...claims, session_id: '22222222-2222-4222-8222-222222222222' };
  assert.equal((await makeAuth()(request('new-session'))).status, 200);
});

test('allowlist lookup and returned admin email are trimmed and lower-cased', async () => {
  const { createAdminAuth } = await import('../../netlify/functions/lib/adminAuth.mjs');
  const lookup = [];
  const auth = createAdminAuth({
    now, verifyToken: async () => ({ ...valid, email: '  Owner@Example.Invalid  ' }),
    store: {
      isAdmin: async (email) => { lookup.push(email); return email === 'owner@example.invalid'; },
      getSessionFirstSeen: async () => new Date(now()).toISOString()
    }
  });
  assert.deepEqual(await auth(request()), { status: 200, email: 'owner@example.invalid' });
  assert.deepEqual(lookup, ['owner@example.invalid']);
});

test('a token verifier outage returns service unavailable rather than asking the admin to re-login', async () => {
  const { createAdminAuth } = await import('../../netlify/functions/lib/adminAuth.mjs');
  const auth = createAdminAuth({ now, store: {}, verifyToken: async () => { throw new Error('Auth timeout'); } });
  assert.deepEqual(await auth(request()), { status: 503 });
});

test('session expiry is checked after the persisted first-seen lookup completes', async () => {
  const { createAdminAuth } = await import('../../netlify/functions/lib/adminAuth.mjs');
  let time = now();
  const firstSeen = new Date(time - 28800000 + 1000).toISOString();
  const auth = createAdminAuth({ now: () => time, verifyToken: async () => valid, store: {
    isAdmin: async () => true,
    getSessionFirstSeen: async () => { time += 2000; return firstSeen; }
  } });
  assert.deepEqual(await auth(request()), { status: 401 });
});
