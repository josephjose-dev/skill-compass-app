const test = require('node:test');
const assert = require('node:assert/strict');
const now = () => Date.parse('2026-10-11T12:00:00Z');
const claims = {
  sub: 'owner',
  email: 'owner@example.invalid',
  session_id: '11111111-1111-4111-8111-111111111111',
  aal: 'aal2',
  iat: now() / 1000 - 60,
  exp: now() / 1000 + 3600
};
const seed = [
  {
    source: 'real',
    school_code: '101',
    created_at: '2026-10-11T10:00:00Z',
    feedback: { felt_right: 4, followup_interest: 'yes' },
    plans: { years: '3', where: 'near_home', district: 'kottayam' },
    override: { accepted: true },
    ai_status: 'ok',
    final_top3: [{ id: 'bca' }],
    cost_inr: 0.5,
    session_id: '11111111-1111-4111-8111-111111111111'
  },
  {
    source: 'real',
    school_code: '101',
    created_at: '2026-10-11T10:01:00Z',
    feedback: { felt_right: 2, followup_interest: 'maybe' },
    plans: { years: '4', where: 'kerala', district: 'prefer_not' },
    ai_status: 'fallback_timeout',
    final_top3: [{ id: 'bcom' }],
    cost_inr: 0.25
  },
  {
    source: 'real',
    school_code: '101',
    created_at: '2026-10-11T10:02:00Z',
    feedback: { followup_interest: 'no' },
    plans: null,
    final_top3: [{ id: 'bca' }]
  },
  { source: 'real', school_code: '101', created_at: '2026-10-11T10:03:00Z', feedback: null }
];
async function setup(rows = seed, verified = claims, allowlisted = true) {
  const { createAdminHandler } = await import('../../netlify/functions/admin-api.mjs');
  const audit = [];
  const store = {
    isAdmin: async () => allowlisted,
    getSessionFirstSeen: async () => new Date(now()).toISOString(),
    listJourneys: async () => structuredClone(rows),
    getAiPicks: async () => [
      { session_id: seed[0].session_id, pick: { course_id: 'bca', quote: 'fixture words' } }
    ],
    getSpend: async () => ({ total_inr: 0.75, cap_inr: 3000 }),
    recordAudit: async (row) => audit.push(row)
  };
  return { audit, handler: createAdminHandler({ store, verifyToken: async () => verified, now }) };
}
const request = (query = '') =>
  new Request('https://example.invalid/.netlify/functions/admin-api?op=overview' + query, {
    headers: { Authorization: 'Bearer fake' }
  });
test('Overview reports seeded School guide interest, plans and AI pick counts without losing existing metrics', async () => {
  const { handler, audit } = await setup();
  const response = await handler(request());
  assert.equal(response.status, 200);
  const body = await response.json();
  const group = body.groups[0];
  assert.equal(group.count, 4);
  assert.equal(group.avg_felt_right, 3);
  assert.equal(group.ai_pick_pct, 25);
  assert.equal(group.ai_fallback_pct, 25);
  assert.equal(group.cost_inr, 0.75);
  assert.deepEqual(group.top_courses, { bca: 2, bcom: 1 });
  assert.deepEqual(group.ai_guide_interest, { yes: 1, maybe: 1, no: 1, not_recorded: 1 });
  assert.deepEqual(group.plans, {
    years: { 3: 1, 4: 1, not_recorded: 2 },
    where: { near_home: 1, kerala: 1, not_recorded: 2 },
    district: { kottayam: 1, prefer_not: 1, not_recorded: 2 }
  });
  assert.deepEqual(body.spend, { total_inr: 0.75, cap_inr: 3000 });
  assert.equal(audit[0].action, 'overview');
});
test('School numbers 900–999 and TEST- codes are test data even on legacy real rows', async () => {
  const schools = ['899', '900', '950', '999', '1000', 'TEST-AAA'];
  const rows = schools.map((school_code) => ({
    ...seed[0],
    school_code,
    report_id: '0001-' + school_code
  }));
  const { handler } = await setup(rows);
  const real = await (await handler(request())).json();
  assert.deepEqual(
    real.groups.map((g) => g.school_code),
    ['1000', '899']
  );
  assert.equal(real.testData, false);
  const all = await (await handler(request('&source=all'))).json();
  assert.equal(all.groups.length, 6);
  assert.equal(all.testData, true);
  const staff = await (await handler(request('&source=staff_test'))).json();
  assert.deepEqual(
    staff.groups.map((g) => g.school_code),
    ['900', '950', '999', 'TEST-AAA']
  );
});
test('Overview refuses aal1 and non-allowlisted sessions without data or audit writes', async () => {
  for (const [verified, allowlisted] of [
    [{ ...claims, aal: 'aal1' }, true],
    [claims, false]
  ]) {
    const { handler, audit } = await setup(seed, verified, allowlisted);
    const response = await handler(request());
    assert.equal(response.status, 403);
    assert.deepEqual(await response.json(), { error: 'Unauthorized' });
    assert.equal(audit.length, 0);
  }
});
test('AI pick rate uses stored non-null session picks, independently of legacy override acceptance', async () => {
  const rows = [
    { ...seed[0], override: { accepted: false } },
    {
      ...seed[1],
      override: { accepted: true },
      session_id: '22222222-2222-4222-8222-222222222222'
    },
    { ...seed[2], override: { accepted: true } },
    { ...seed[3] }
  ];
  const { handler } = await setup(rows);
  const body = await (await handler(request())).json();
  assert.equal(body.groups[0].ai_pick_pct, 25);
  assert.equal(body.groups[0].overridden_pct, 50);
});
test('Supabase Overview pick lookup reads only session IDs/picks in bounded batches, deduplicating IDs', async () => {
  const { createSupabaseAdminStore } = await import('../../netlify/functions/admin-api.mjs');
  const ids = Array.from(
    { length: 201 },
    (_, i) => '11111111-1111-4111-8111-' + String(i).padStart(12, '0')
  );
  const calls = [];
  const store = createSupabaseAdminStore({
    url: 'https://example.invalid',
    key: 'fake',
    fetchImpl: async (url, init) => {
      const endpoint = new URL(url);
      calls.push(endpoint);
      assert.equal(init.method, 'GET');
      assert.equal(endpoint.pathname, '/rest/v1/ai_sessions');
      assert.equal(endpoint.searchParams.get('select'), 'session_id,pick');
      const requested = endpoint.searchParams.get('session_id').slice(4, -1).split(',');
      assert.ok(requested.length <= 100);
      return Response.json(
        requested.map((session_id, i) => ({
          session_id,
          pick: i === 0 ? { course_id: 'bca' } : null
        }))
      );
    }
  });
  assert.equal((await store.getAiPicks([...ids, ids[0]])).length, 201);
  assert.equal(calls.length, 3);
  assert.deepEqual(await store.getAiPicks([]), []);
  assert.equal(calls.length, 3);
});
