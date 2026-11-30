const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const now = () => Date.parse('2026-10-10T12:00:00Z');
const claims = { sub: 'owner', session_id: '11111111-1111-4111-8111-111111111111', email: 'owner@example.invalid', aal: 'aal2', iat: now() / 1000 - 60, exp: now() / 1000 + 3600 };
const input = { report_id: 'SC-AAA-0001', status: 'reviewed', tags: ['follow-up'], note: 'Check the Course choice.' };
function request(body = input, options = {}) {
  return new Request('https://example.invalid/admin-api?op=review', {
    method: 'POST', headers: { Authorization: 'Bearer test-token', 'Content-Type': 'application/json' },
    body: JSON.stringify(body), ...options
  });
}
async function setup(options = {}) {
  const { createAdminHandler } = await import('../../netlify/functions/admin-api.mjs');
  const row = { report_id: input.report_id, source: 'real', school_code: 'AAA', feedback: { felt_right: 2 }, review: null };
  const audit = [];
  const store = {
    isAdmin: async () => true, getSessionFirstSeen: async () => new Date(now()).toISOString(),
    recordAudit: async (entry) => audit.push(entry),
    getJourney: async (id) => id === row.report_id ? structuredClone(row) : null,
    async writeReview(review, email) {
      if (review.report_id !== row.report_id) return null;
      row.review = { ...review, reviewer: email, updated_at: new Date(now()).toISOString() };
      audit.push({ email, action: 'review', detail: { report_id: review.report_id, status: 200, review_status: review.status } });
      return { review: structuredClone(row.review), source: row.source, school_code: row.school_code };
    }, ...options.store
  };
  return { row, audit, handler: createAdminHandler({ store, verifyToken: async () => claims, now, ...options, store }) };
}

test('owner creates and replaces a review, visible through detail, with server identity and one audit per write', async () => {
  const { handler, row, audit } = await setup();
  const original = structuredClone(row);
  for (const status of ['reviewed', 'actioned', 'new']) {
    const response = await handler(request({ ...input, status }));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { review: { ...input, status, reviewer: claims.email, updated_at: '2026-10-10T12:00:00.000Z' }, testData: false });
    assert.equal(audit.length, ['reviewed', 'actioned', 'new'].indexOf(status) + 1);
  }
  const detail = await handler(new Request(`https://example.invalid/admin-api?op=detail&report_id=${input.report_id}`, { headers: { Authorization: 'Bearer test-token' } }));
  assert.equal((await detail.json()).row.review.status, 'new');
  assert.deepEqual({ ...row, review: null }, original);
  assert.deepEqual(audit[0], { email: claims.email, action: 'review', detail: { report_id: input.report_id, status: 200, review_status: 'reviewed' } });
});

test('next migration grants only review INSERT/UPDATE and couples each upsert to an append-only audit', () => {
  const sql = fs.readFileSync('supabase/migrations/0005_admin_review.sql', 'utf8');
  assert.match(sql, /grant insert, update on public\.reviews to service_role;/i);
  assert.doesNotMatch(sql, /^grant[^;\n]*(?:delete|truncate|all)[^;\n]*to/im);
  assert.doesNotMatch(sql, /^grant[^;\n]*on public\.(?:admin_audit|submissions|feedback|question_sets)/im);
  assert.match(sql, /security invoker set search_path = ''/i);
  assert.match(sql, /revoke all on function public\.admin_write_review\(text, text, text\[\], text, text\) from public, anon, authenticated;/i);
  assert.match(sql, /grant execute on function public\.admin_write_review\(text, text, text\[\], text, text\) to service_role;/i);
  assert.match(sql, /insert into public\.reviews[\s\S]*on conflict \(report_id\) do update[\s\S]*updated_at = excluded\.updated_at[\s\S]*insert into public\.admin_audit/i);
  assert.doesNotMatch(sql, /exception\s+when|security definer|(?:update|delete from|truncate)\s+public\.(?:submissions|feedback|admin_audit)/i);
});

test('review writes retain MFA, allowlist and immutable eight-hour session authorization', async () => {
  const cases = [
    [{ verifyToken: async () => null }, 401],
    [{ verifyToken: async () => ({ ...claims, aal: 'aal1' }) }, 403],
    [{ store: { isAdmin: async () => false } }, 403],
    [{ store: { getSessionFirstSeen: async () => new Date(now() - 28800000).toISOString() } }, 401],
    [{ verifyToken: async () => ({ ...claims, exp: now() / 1000 }) }, 401]
  ];
  for (const [options, status] of cases) {
    const { handler, row, audit } = await setup(options);
    assert.equal((await handler(request())).status, status);
    assert.equal(row.review, null);
    assert.equal(audit.length, 0);
  }
  const { handler, row, audit } = await setup();
  assert.equal((await handler(request(input, { headers: {} }))).status, 401);
  assert.equal(row.review, null);
  assert.equal(audit.length, 0);
});

test('review only allows POST; missing Responses and failed transactions never become success', async () => {
  const { handler, row, audit } = await setup();
  for (const method of ['GET', 'PUT', 'PATCH', 'DELETE']) {
    assert.equal((await handler(request(input, { method, body: method === 'GET' ? undefined : JSON.stringify(input) }))).status, 405);
  }
  assert.equal((await handler(request({ ...input, report_id: 'missing' }))).status, 404);
  assert.equal(row.review, null);
  assert.deepEqual(audit.map((entry) => entry.detail.status), [405, 405, 405, 405, 404]);
  const failed = await setup({ store: { writeReview: async () => { throw new Error('private audit transaction failure'); } } });
  const response = await failed.handler(request());
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'Admin service unavailable' });
  assert.equal(failed.row.review, null);
  assert.equal(failed.audit[0].detail.status, 503);
});

test('reviews of non-real Responses carry a test-data banner and preserve note text as JSON data', async () => {
  for (const [source, school] of [['synthetic', 'AAA'], ['staff_test', 'AAA'], ['dry_run', 'AAA'], ['real', 'TEST-AAA']]) {
    const { handler, row } = await setup();
    row.source = source;
    row.school_code = school;
    const note = '<img src=x onerror=alert(1)>';
    const response = await handler(request({ ...input, tags: [], note }));
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.testData, true);
    assert.equal(body.review.note, note);
    assert.match(response.headers.get('content-type'), /application\/json/);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
});

test('Supabase review write uses one RPC for an atomic upsert and audit, with no Response or feedback mutations', async () => {
  const { createSupabaseAdminStore } = await import('../../netlify/functions/admin-api.mjs');
  const calls = [];
  const stored = { review: { ...input, reviewer: claims.email, updated_at: '2026-10-10T12:00:00Z' }, source: 'real', school_code: 'AAA' };
  const store = createSupabaseAdminStore({ url: 'https://dev.example.invalid', key: 'server-test-key', fetchImpl: async (url, init) => {
    calls.push({ path: new URL(url).pathname, method: init.method, body: JSON.parse(init.body) });
    return Response.json(stored);
  } });
  assert.deepEqual(await store.writeReview(input, claims.email), stored);
  assert.deepEqual(calls, [{ path: '/rest/v1/rpc/admin_write_review', method: 'POST', body: {
    p_report_id: input.report_id, p_status: input.status, p_tags: input.tags, p_note: input.note, p_reviewer: claims.email
  } }]);
  const unavailable = createSupabaseAdminStore({ url: 'https://dev.example.invalid', key: 'server-test-key', fetchImpl: async () => Response.json({ message: 'private SQL details' }, { status: 500 }) });
  await assert.rejects(() => unavailable.writeReview(input, claims.email), /Admin storage unavailable/);
});

test('invalid review input cannot change a Response or its review; rejected authorized attempts are audited', async () => {
  const { handler, row, audit } = await setup();
  const bad = [null, [], {}, { ...input, status: 'deleted' }, { ...input, report_id: 'x&or=(true)' },
    { ...input, tags: 'tag' }, { ...input, tags: [3] }, { ...input, tags: [''] },
    { ...input, tags: Array(21).fill('tag') }, { ...input, tags: ['x'.repeat(51)] },
    { ...input, note: 7 }, { ...input, note: 'x'.repeat(2001) }, { ...input, reviewer: 'spoof@example.invalid' },
    { ...input, updated_at: '2000-01-01' }, { ...input, answers: {} },
    { ...input, note: '\ud800' }, { ...input, tags: ['\udfff'] },
    { ...input, note: '\u0000' }, { ...input, tags: ['\u0000'] }];
  for (const body of bad) assert.equal((await handler(request(body))).status, 400, JSON.stringify(body));
  assert.equal((await handler(request(input, { body: '{broken' }))).status, 400);
  assert.equal((await handler(request(input, { headers: { Authorization: 'Bearer test-token', 'Content-Type': 'text/plain' } }))).status, 415);
  assert.equal((await handler(request(input, { body: ' '.repeat(17000) }))).status, 413);
  for (const query of ['op=review&op=review', 'op=review&report_id=other', 'op=review&source=all']) {
    const req = request();
    assert.equal((await handler(new Request(`https://example.invalid/admin-api?${query}`, req))).status, 400);
  }
  assert.equal(row.review, null);
  assert.equal(audit.length, bad.length + 6);
  assert.ok(audit.every((entry) => !JSON.stringify(entry).includes(input.note)));
});
