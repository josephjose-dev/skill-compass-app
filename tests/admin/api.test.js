const test = require('node:test');
const assert = require('node:assert/strict');
const now = () => Date.parse('2026-10-10T12:00:00Z');
const claims = { sub: 'owner-id', session_id: '11111111-1111-4111-8111-111111111111', email: 'owner@example.invalid', aal: 'aal2', iat: now() / 1000 - 60, exp: now() / 1000 + 3600 };

function fixture() {
  const rows = [
    { report_id: 'SC-AAA-0001', source: 'real', school_code: 'AAA', grade: 12, stream_group: 'commerce', created_at: '2026-10-09T09:00:00Z', final_top3: [{ id: 'bcom', pct: 90 }], override: { accepted: true }, honesty: { q1: 'flagged' }, ai_status: 'fallback_timeout', cost_inr: 1.5, question_set_id: 'set-1', answers: { a: 3 }, feedback: { felt_right: 2, wanted_course_id: 'bca' }, review: { status: 'reviewed', tags: ['check'] } },
    { report_id: 'SC-AAA-0002', source: 'real', school_code: 'AAA', grade: 11, stream_group: 'humanities', created_at: '2026-10-09T11:00:00Z', final_top3: [{ id: 'ba' }], override: { accepted: 'true' }, honesty: { q1: 'genuine' }, ai_status: 'ok', cost_inr: 0.5, feedback: { felt_right: 4, wanted_course_id: 'ba' }, review: null },
    { report_id: 'SC-BBB-0003', source: 'real', school_code: 'BBB', grade: 12, stream_group: 'commerce', created_at: '2026-10-10T09:00:00Z', final_top3: [{ id: 'bcom' }], override: { accepted: false }, ai_status: null, cost_inr: null, feedback: null, review: null },
    ...['synthetic', 'staff_test', 'dry_run'].map((source, i) => ({ report_id: `SC-AAA-TEST${i}`, source, school_code: 'AAA', grade: 12, created_at: '2026-10-10T10:00:00Z', feedback: null, review: null }))
  ];
  const audit = [];
  const store = {
    isAdmin: async () => true,
    getSessionFirstSeen: async () => new Date(now()).toISOString(),
    recordAudit: async (row) => { audit.push(structuredClone(row)); },
    listJourneys: async () => structuredClone(rows),
    getJourney: async (id) => structuredClone(rows.find((row) => row.report_id === id) || null),
    getQuestionSet: async (id) => id === 'set-1' ? { id, items: [{ id: 'q1', text: 'Example question' }] } : null,
    getSpend: async () => ({ total_inr: 2.25, cap_inr: 3000 })
  };
  return { rows, audit, store };
}
async function setup(options = {}) {
  const { createAdminHandler } = await import('../../netlify/functions/admin-api.mjs');
  const data = fixture();
  return { ...data, handler: createAdminHandler({ store: data.store, verifyToken: async () => claims, now, ...options }) };
}
function request(query = 'op=list', options = {}) {
  return new Request(`https://example.invalid/admin-api?${query}`, { headers: { Authorization: 'Bearer test-token' }, ...options });
}

test('default list returns only real Responses with feedback and review, and audits the read', async () => {
  const { handler, audit } = await setup();
  const response = await handler(request());
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(body.rows.map((row) => row.report_id), ['SC-BBB-0003', 'SC-AAA-0002', 'SC-AAA-0001']);
  assert.equal(body.rows[2].feedback.felt_right, 2);
  assert.equal(body.rows[2].review.status, 'reviewed');
  assert.equal(body.testData, false);
  assert.equal(body.total, 3);
  assert.equal(body.pageSize, 50);
  assert.deepEqual(audit, [{ email: claims.email, action: 'list', detail: { filters: { source: 'real' }, status: 200 } }]);
});

test('list applies every filter, inclusive date bounds, source banners and 50-row pagination', async () => {
  const { handler, rows } = await setup();
  const cases = [
    ['school=AAA', ['SC-AAA-0002', 'SC-AAA-0001']],
    ['grade=11', ['SC-AAA-0002']],
    ['stream=commerce', ['SC-BBB-0003', 'SC-AAA-0001']],
    ['felt_max=2', ['SC-AAA-0001']],
    ['overridden=true', ['SC-AAA-0002', 'SC-AAA-0001']],
    ['overridden=false', ['SC-BBB-0003']],
    ['honesty_flag=flagged', ['SC-AAA-0001']],
    ['honesty_flag=true', ['SC-AAA-0001']],
    ['honesty_flag=false', ['SC-BBB-0003', 'SC-AAA-0002']],
    ['wanted_mismatch=true', ['SC-AAA-0001']],
    ['wanted_mismatch=false', ['SC-AAA-0002']],
    ['from=2026-10-10', ['SC-BBB-0003']],
    ['to=2026-10-09', ['SC-AAA-0002', 'SC-AAA-0001']],
    ['from=2026-10-09T10:00:00Z&to=2026-10-09T12:00:00Z', ['SC-AAA-0002']],
    ['school=AAA&grade=12&stream=commerce&felt_max=2&overridden=true&honesty_flag=flagged&wanted_mismatch=true&from=2026-10-09&to=2026-10-09', ['SC-AAA-0001']]
  ];
  for (const [query, expected] of cases) {
    const response = await handler(request(`op=list&${query}`));
    assert.equal(response.status, 200, query);
    assert.deepEqual((await response.json()).rows.map((row) => row.report_id), expected, query);
  }
  for (const source of ['synthetic', 'staff_test', 'dry_run', 'all']) {
    const body = await (await handler(request(`op=list&source=${source}`))).json();
    assert.equal(body.testData, true);
    assert.equal(body.total, source === 'all' ? 6 : 1);
  }
  for (let i = 0; i < 55; i++) rows.push({ ...rows[0], report_id: `SC-AAA-P${String(i).padStart(3, '0')}` });
  const first = await (await handler(request())).json();
  const second = await (await handler(request('op=list&page=2'))).json();
  assert.equal(first.rows.length, 50);
  assert.equal(second.rows.length, 8);
  assert.equal(second.total, 58);
  assert.equal(new Set([...first.rows, ...second.rows].map((row) => row.report_id)).size, 58);
});

test('bad filter values are rejected and cannot silently broaden a read', async () => {
  const { handler } = await setup();
  for (const query of ['source=bogus', 'grade=10', 'grade=12junk', 'page=0', 'page=1.5', 'page=1e20', 'felt_max=6', 'felt_max=NaN',
    'overridden=yes', 'wanted_mismatch=yes', 'from=yesterday', 'from=2026-02-30', 'from=2026-10-11&to=2026-10-09',
    'school=AAA&school=BBB', 'unknown=value', 'source=', 'honesty_flag=', 'stream=']) {
    assert.equal((await handler(request(`op=list&${query}`))).status, 400, query);
  }
});

test('detail returns the full anonymous journey and matching question set, respecting source', async () => {
  const { handler, rows, audit } = await setup();
  const response = await handler(request('op=detail&report_id=SC-AAA-0001'));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(body.row, rows[0]);
  assert.deepEqual(body.question_set, { id: 'set-1', items: [{ id: 'q1', text: 'Example question' }] });
  assert.equal(body.testData, false);
  assert.equal((await handler(request('op=detail&report_id=SC-AAA-TEST0'))).status, 404);
  const synthetic = await (await handler(request('op=detail&report_id=SC-AAA-TEST0&source=synthetic'))).json();
  assert.equal(synthetic.testData, true);
  assert.equal(synthetic.question_set, null);
  assert.equal((await handler(request('op=detail&report_id=SC-AAA-0001&school=BBB'))).status, 404);
  assert.equal((await handler(request('op=detail'))).status, 400);
  assert.equal((await handler(request('op=detail&report_id=missing'))).status, 404);
  assert.equal(audit[0].detail.report_id, 'SC-AAA-0001');
});

test('overview aggregates by School code and UTC date with feedback, rates, spend and Courses', async () => {
  const { handler } = await setup();
  const body = await (await handler(request('op=overview'))).json();
  assert.deepEqual(body.groups.map(({ai_pick_pct, ai_guide_interest, plans, skipped_boxes, skipped_responses, ...existing}) => existing), [
    { school_code: 'AAA', date: '2026-10-09', count: 2, feedback_count: 2, avg_felt_right: 3,
      overridden_pct: 100, ai_fallback_pct: 50, cost_inr: 2, top_courses: { ba: 1, bcom: 1 } },
    { school_code: 'BBB', date: '2026-10-10', count: 1, feedback_count: 0, avg_felt_right: null,
      overridden_pct: 0, ai_fallback_pct: 0, cost_inr: 0, top_courses: { bcom: 1 } }
  ]);
  assert.deepEqual(body.spend, { total_inr: 2.25, cap_inr: 3000 });
  assert.equal(body.testData, false);
  const filtered = await (await handler(request('op=overview&school=AAA&felt_max=2'))).json();
  assert.equal(filtered.groups[0].count, 1);
  assert.equal(filtered.groups[0].avg_felt_right, 2);
  const all = await (await handler(request('op=overview&source=all'))).json();
  assert.equal(all.testData, true);
});

test('authorized calls are audited including invalid reads; pre-auth calls cannot write audits', async () => {
  const { handler, audit, store } = await setup();
  const queries = ['op=list', 'op=overview', 'op=detail&report_id=missing', 'op=list&grade=10', 'op=unknown', 'op=review'];
  for (const query of queries) await handler(request(query));
  await handler(request('op=list', { method: 'POST' }));
  await handler(request('op=list', { headers: {} }));
  assert.equal(audit.length, 7);
  assert.deepEqual(audit.map((row) => row.detail.status), [200, 200, 404, 400, 400, 405, 405]);
  assert.ok(audit.every((row) => row.email === claims.email));
  assert.equal(audit.some((row) => JSON.stringify(row).includes('test-token')), false);
  store.recordAudit = async () => { throw new Error('private database details'); };
  const failed = await handler(request());
  assert.equal(failed.status, 503);
  assert.deepEqual(await failed.json(), { error: 'Admin service unavailable' });
  assert.match(failed.headers.get('cache-control'), /no-store/);
});

test('authentication failures never reach Response reads or audit writes', async () => {
  const { createAdminHandler } = await import('../../netlify/functions/admin-api.mjs');
  const cases = [
    [null, true, 401], [{ ...claims, aal: 'aal1' }, true, 403],
    [claims, false, 403], [{ ...claims, session_id: undefined }, true, 401]
  ];
  for (const [verified, allowlisted, status] of cases) {
    const data = fixture();
    data.store.isAdmin = async () => allowlisted;
    data.store.listJourneys = async () => assert.fail('Unauthorized Response read');
    const handler = createAdminHandler({ store: data.store, now, verifyToken: async () => verified });
    const response = await handler(request());
    assert.equal(response.status, status);
    assert.deepEqual(await response.json(), { error: 'Unauthorized' });
    assert.equal(data.audit.length, 0);
  }
});

test('unauthenticated flooding and Auth outages do not write audits or session records', async () => {
  const { handler, store, audit } = await setup();
  store.isAdmin = async () => assert.fail('Unauthenticated allowlist query');
  store.getSessionFirstSeen = async () => assert.fail('Unauthenticated session write');
  for (let i = 0; i < 100; i++) assert.equal((await handler(request('op=list', { headers: {} }))).status, 401);
  assert.equal(audit.length, 0);
  const unavailable = await setup({ verifyToken: async () => { throw new Error('private Auth outage'); } });
  const response = await unavailable.handler(request());
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'Admin service unavailable' });
  assert.equal(unavailable.audit.length, 0);
});

test('read failures are generic and audited; empty pages retain the filter-wide test-data banner', async () => {
  const { handler, store, audit } = await setup();
  const body = await (await handler(request('op=list&source=synthetic&page=2'))).json();
  assert.deepEqual(body.rows, []);
  assert.equal(body.testData, true);
  store.listJourneys = async () => { throw new Error('private backend details'); };
  const response = await handler(request());
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'Admin service unavailable' });
  assert.equal(audit[1].detail.status, 503);
});

test('testData covers the whole filtered result even when the first page contains only real rows', async () => {
  const { handler, rows } = await setup();
  const real = rows[0];
  const synthetic = rows[3];
  rows.splice(0, rows.length, ...Array.from({ length: 51 }, (_, i) => ({ ...real,
    report_id: `SC-AAA-${String(i).padStart(4, '0')}`, created_at: '2026-10-11T12:00:00Z'
  })), synthetic);
  const body = await (await handler(request('op=list&source=all'))).json();
  assert.equal(body.total, 52);
  assert.equal(body.rows.length, 50);
  assert.ok(body.rows.every((row) => row.source === 'real'));
  assert.equal(body.testData, true);
  const realOnly = await (await handler(request('op=list&source=real'))).json();
  assert.equal(realOnly.testData, false);
  const empty = await (await handler(request('op=list&source=all&school=BBB'))).json();
  assert.equal(empty.testData, false);
});

test('TEST- School codes remain test data even if a legacy Response was labelled real', async () => {
  const { handler, rows } = await setup();
  rows.push({ ...rows[0], report_id: 'SC-TEST-AAA-0001', school_code: 'TEST-AAA', source: 'real' });
  const normal = await (await handler(request())).json();
  assert.equal(normal.total, 3);
  const all = await (await handler(request('op=list&source=all&school=TEST-AAA'))).json();
  assert.equal(all.rows.length, 1);
  assert.equal(all.testData, true);
  assert.equal((await handler(request('op=detail&report_id=SC-TEST-AAA-0001'))).status, 404);
  const detail = await (await handler(request('op=detail&report_id=SC-TEST-AAA-0001&source=all'))).json();
  assert.equal(detail.testData, true);
});
