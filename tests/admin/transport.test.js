const test = require('node:test');
const assert = require('node:assert/strict');
const authUrl = 'https://dev.example.invalid';
const token = (claims) => `header.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.signature`;
const claims = { sub: 'owner-id', session_id: '11111111-1111-4111-8111-111111111111', email: 'owner@example.invalid', aal: 'aal2', iat: 1791633540, exp: 1791637200 };

test('Supabase verifies the bearer before claims are trusted; remote failure and subject mismatch reject', async () => {
  const { createSupabaseTokenVerifier } = await import('../../netlify/functions/lib/adminAuth.mjs');
  const calls = [];
  let user = { id: 'owner-id', email: claims.email, email_confirmed_at: '2026-10-10T10:00:00Z' };
  let status = 200;
  const verifier = createSupabaseTokenVerifier({ url: authUrl, key: 'server-test-key', fetchImpl: async (url, init) => {
    calls.push({ url: String(url), init });
    return Response.json(user, { status });
  } });
  assert.deepEqual(await verifier(token(claims)), claims);
  assert.equal(calls[0].url, `${authUrl}/auth/v1/user`);
  assert.equal(calls[0].init.headers.Authorization, `Bearer ${token(claims)}`);
  assert.equal(calls[0].init.headers.apikey, 'server-test-key');
  user = { ...user, email: '  Owner@Example.Invalid  ' };
  assert.deepEqual(await verifier(token({ ...claims, email: 'OWNER@EXAMPLE.INVALID' })), claims);
  user = { ...user, id: 'other-id' };
  assert.equal(await verifier(token(claims)), null);
  user = { id: 'owner-id', email: 'someone@example.invalid', email_confirmed_at: '2026-10-10T10:00:00Z' };
  assert.equal(await verifier(token(claims)), null);
  status = 401;
  assert.equal(await verifier(token(claims)), null);
  assert.equal(await verifier('not-a-jwt'), null);
  assert.throws(() => createSupabaseTokenVerifier({ url: 'http://dev.example.invalid', key: 'test' }), /HTTPS/);
});

test('server REST adapter reads complete paginated journeys and can only append audits', async () => {
  const { createSupabaseAdminStore } = await import('../../netlify/functions/admin-api.mjs');
  const submissions = Array.from({ length: 1001 }, (_, i) => ({ report_id: `SC-AAA-${i}`, source: 'real', question_set_id: 'set-1' }));
  const tables = {
    admins: [{ email: claims.email }], submissions,
    feedback: [{ report_id: 'SC-AAA-1000', felt_right: 2 }],
    reviews: [{ report_id: 'SC-AAA-1000', status: 'reviewed' }],
    question_sets: [{ id: 'set-1', items: [{ id: 'q1' }] }], spend: [{ id: 1, total_inr: 0.75, cap_inr: 3000 }]
  };
  const calls = [];
  const store = createSupabaseAdminStore({ url: authUrl, key: 'server-test-key', fetchImpl: async (url, init) => {
    const endpoint = new URL(url);
    const table = endpoint.pathname.split('/').at(-1);
    calls.push({ table, init, endpoint });
    if (init.method === 'POST') return new Response(null, { status: 201 });
    let rows = tables[table] || [];
    for (const key of ['report_id', 'id', 'email']) {
      const value = endpoint.searchParams.get(key);
      if (value) rows = rows.filter((row) => String(row[key]) === value.slice(3));
    }
    const offset = Number(endpoint.searchParams.get('offset') || 0);
    return Response.json(rows.slice(offset, offset + Number(endpoint.searchParams.get('limit') || 500)));
  } });
  assert.equal(await store.isAdmin(claims.email), true);
  assert.equal(await store.isAdmin('  Owner@Example.Invalid  '), true);
  assert.equal(await store.isAdmin('other@example.invalid'), false);
  const journeys = await store.listJourneys();
  assert.equal(journeys.length, 1001);
  assert.equal(journeys[1000].feedback.felt_right, 2);
  assert.equal(journeys[1000].review.status, 'reviewed');
  assert.equal(journeys[0].feedback, null);
  assert.deepEqual(await store.getJourney('SC-AAA-1000'), journeys[1000]);
  assert.equal(await store.getJourney('absent'), null);
  assert.deepEqual(await store.getQuestionSet('set-1'), tables.question_sets[0]);
  assert.deepEqual(await store.getSpend(), tables.spend[0]);
  await store.recordAudit({ email: claims.email, action: 'list', detail: { filters: { source: 'real' }, status: 200 } });
  assert.deepEqual(calls.filter(({ init }) => init.method !== 'GET').map(({ table, init }) => [table, init.method]), [['admin_audit', 'POST']]);
  assert.ok(calls.every(({ init }) => init.headers.Authorization === 'Bearer server-test-key'));
  assert.ok(calls.filter(({ table }) => table === 'submissions').some(({ endpoint }) => endpoint.searchParams.get('offset') === '1000'));
  assert.throws(() => createSupabaseAdminStore({ url: 'http://dev.example.invalid', key: 'test' }), /HTTPS/);
});

test('unavailable database returns no fabricated journeys or spend', async () => {
  const { createSupabaseAdminStore } = await import('../../netlify/functions/admin-api.mjs');
  const store = createSupabaseAdminStore({ url: authUrl, key: 'server-test-key', fetchImpl: async () => Response.json({ code: 'PGRST205', message: 'private schema details' }, { status: 404 }) });
  await assert.rejects(() => store.listJourneys(), /Admin storage unavailable/);
  await assert.rejects(() => store.getSpend(), /Admin storage unavailable/);
});

test('first-seen session time is obtained from a server RPC and survives token refresh', async () => {
  const { createSupabaseAdminStore } = await import('../../netlify/functions/admin-api.mjs');
  const calls = [];
  const store = createSupabaseAdminStore({ url: authUrl, key: 'server-test-key', fetchImpl: async (url, init) => {
    calls.push({ url: String(url), init });
    return Response.json('2026-10-10T12:00:00+00:00');
  } });
  assert.equal(await store.getSessionFirstSeen(claims.session_id), '2026-10-10T12:00:00+00:00');
  assert.equal(await store.getSessionFirstSeen(claims.session_id), '2026-10-10T12:00:00+00:00');
  assert.equal(calls[0].url, `${authUrl}/rest/v1/rpc/admin_session_first_seen`);
  assert.equal(calls[0].init.method, 'POST');
  assert.deepEqual(JSON.parse(calls[0].init.body), { p_session_id: claims.session_id });
  assert.equal(calls[0].init.headers.Authorization, 'Bearer server-test-key');
});

test('Auth HTTP outages propagate as service failures while invalid bearer tokens remain rejected', async () => {
  const { createSupabaseTokenVerifier } = await import('../../netlify/functions/lib/adminAuth.mjs');
  let status = 503;
  const verifier = createSupabaseTokenVerifier({ url: authUrl, key: 'server-test-key',
    fetchImpl: async () => Response.json({ message: 'private service details' }, { status }) });
  for (const unavailable of [500, 503, 429]) {
    status = unavailable;
    await assert.rejects(() => verifier(token(claims)), /Admin authentication unavailable/);
  }
  for (const rejected of [400, 401, 403]) {
    status = rejected;
    assert.equal(await verifier(token(claims)), null);
  }
});
