const test = require('node:test');
const assert = require('node:assert/strict');

const input = { report_id: 'SC-WEB-7K4Q', felt_right: 4, learned_new: true,
  recommend: 8, wanted_course_id: 'aiml', wanted_other: '', why: 'Useful' };
const request = (body = input, options = {}) => new Request('https://example.invalid/feedback', {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), ...options
});

async function setup() {
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createFeedbackHandler } = await import('../../netlify/functions/feedback.mjs');
  const store = createMemoryStore();
  await store.insertResponse({ report_id: input.report_id });
  return { store, handler: createFeedbackHandler({ store }) };
}

test('feedback is stored once per Report ID, including concurrent duplicates', async () => {
  const { store, handler } = await setup();
  const results = await Promise.all(Array.from({ length: 20 }, () => handler(request())));
  assert.equal(results.filter(({ status }) => status === 200).length, 20);
  assert.deepEqual(await store.getFeedback(input.report_id), input);
  assert.equal((await handler(request({ ...input, felt_right: 1 }))).status, 200);
  assert.equal((await store.getFeedback(input.report_id)).felt_right, 4);
});

test('feedback accepts nullable follow-up interest choices and rejects every other value', async () => {
  for (const followup_interest of ['yes', 'maybe', 'no', null, undefined]) {
    const { store, handler } = await setup();
    assert.equal((await handler(request({ ...input, followup_interest }))).status, 200);
    assert.equal((await store.getFeedback(input.report_id)).followup_interest ?? null, followup_interest ?? null);
  }
  const { store, handler } = await setup();
  for (const followup_interest of ['', 'YES', 'later', ' yes ', 0, true, [], {}, 'student@example.invalid']) {
    assert.equal((await handler(request({ ...input, followup_interest }))).status, 400);
  }
  assert.equal(await store.getFeedback(input.report_id), null);
});

test('invalid or identifying feedback is rejected without storage', async () => {
  const { store, handler } = await setup();
  const invalid = [null, [], {},
    { ...input, report_id: 'x&or=(true)' }, { ...input, felt_right: 0 }, { ...input, felt_right: 6 },
    { ...input, felt_right: 1.5 }, { ...input, learned_new: 'true' }, { ...input, recommend: -1 },
    { ...input, recommend: 11 }, { ...input, recommend: 0.5 },
    { ...input, wanted_course_id: 'not-a-course' }, { ...input, wanted_course_id: 'student@example.invalid' },
    { ...input, wanted_other: 7 }, { ...input, why: {} }, { ...input, name: 'Student' },
    { ...input, why: '\u0000' }, { ...input, why: '\ud800' }];
  for (const body of invalid) assert.equal((await handler(request(body))).status, 400, JSON.stringify(body));
  assert.equal(await store.getFeedback(input.report_id), null);
});

test('feedback HTTP boundary enforces method, JSON media type and byte cap with safe errors', async () => {
  const { handler } = await setup();
  assert.equal((await handler(new Request('https://example.invalid/feedback'))).status, 405);
  assert.equal((await handler(request(input, { body: '{' }))).status, 400);
  assert.equal((await handler(request(input, { headers: { 'content-type': 'text/plain' } }))).status, 415);
  assert.equal((await handler(request(input, { body: 'മ'.repeat(23000) }))).status, 413);
  const { createFeedbackHandler } = await import('../../netlify/functions/feedback.mjs');
  const failing = createFeedbackHandler({ store: { consumeSubmitLimit: async () => true,
    insertFeedback: async () => { throw new Error('private credentials'); } } });
  const response = await failing(request());
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'Feedback storage unavailable' });
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  const limiterUnavailable = createFeedbackHandler({ store: { consumeSubmitLimit: async () => { throw new Error('private credentials'); } } });
  assert.equal((await limiterUnavailable(request())).status, 503);
});

test('all feedback Written answers use shared redaction and its 300-character cap', async () => {
  const { store, handler } = await setup();
  const body = { ...input, wanted_course_id: 'other',
    wanted_other: 'B.Tech call +91 98765 43210 or student@example.invalid',
    why: 'I am good at maths. https://example.invalid ' + 'മ'.repeat(400) };
  assert.equal((await handler(request(body))).status, 200);
  const stored = await store.getFeedback(input.report_id);
  assert.equal(stored.wanted_course_id, null);
  assert.equal(stored.wanted_other, 'B.Tech call [removed] or [removed]');
  assert.equal(stored.why, 'I am good at maths. [removed] ' + 'മ'.repeat(270));
  assert.equal(Array.from(stored.why).length, 300);
});

test('Supabase feedback transport inserts without upsert and preserves database constraint errors', async () => {
  const { createSupabaseStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createFeedbackHandler } = await import('../../netlify/functions/feedback.mjs');
  const calls = [];
  let row;
  const store = createSupabaseStore({ url: 'https://dev.example.invalid', key: 'test-only-placeholder', fetchImpl: async (url, init) => {
    if (new URL(url).pathname === '/rest/v1/rpc/consume_submit_limit_max') return Response.json(true);
    calls.push({ url: new URL(url), init });
    if (init.method === 'GET') return Response.json(row ? [row] : []);
    const body = JSON.parse(init.body);
    if (body.report_id !== input.report_id) return Response.json({ code: '23503', message: 'private FK detail' }, { status: 409 });
    if (row) return Response.json({ code: '23505', message: 'private conflict detail' }, { status: 409 });
    row = body;
    return new Response(null, { status: 201 });
  } });
  const handler = createFeedbackHandler({ store });
  assert.equal((await handler(request())).status, 200);
  assert.equal((await handler(request())).status, 200);
  assert.equal((await handler(request({ ...input, report_id: 'SC-WEB-0000' }))).status, 200);
  assert.deepEqual(await store.getFeedback(input.report_id), input);
  assert.ok(calls.every(({ url }) => url.pathname === '/rest/v1/feedback'));
  assert.ok(calls.filter(({ init }) => init.method === 'POST').every(({ url, init }) =>
    init.headers.Prefer === 'return=minimal' && !url.searchParams.has('on_conflict')));
  assert.equal(calls.at(-1).url.searchParams.get('report_id'), 'eq.SC-WEB-7K4Q');
});

test('feedback uses a separate atomic IP budget, ignores spoofed headers and recovers next minute', async () => {
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createFeedbackHandler } = await import('../../netlify/functions/feedback.mjs');
  let now = 0;
  const store = createMemoryStore({ now: () => now });
  const handler = createFeedbackHandler({ store });
  const { limitFor } = await import('../../netlify/functions/lib/rateLimits.mjs');
  // Issue #72: the feedback maximum now comes from one config place (was a fixed 30).
  for (let index = 0; index < limitFor('feedback'); index++) {
    const req = request(null, { headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': `spoof-${index}` } });
    assert.equal((await handler(req, { ip: 'trusted-test-ip' })).status, 400);
  }
  const limited = await handler(request(null), { ip: 'trusted-test-ip' });
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), '60');
  assert.equal(await store.consumeSubmitLimit('trusted-test-ip'), true, 'feedback cannot use up quiz submission budget');
  assert.equal((await handler(request(null), { ip: 'another-trusted-ip' })).status, 400);
  now = 60000;
  assert.equal((await handler(request(null), { ip: 'trusted-test-ip' })).status, 400);
});

test('Supabase limiter keeps feedback and submit hashes separate and never sends the raw IP', async () => {
  const { createSupabaseStore } = await import('../../netlify/functions/lib/db.mjs');
  const hashes = [];
  const store = createSupabaseStore({ url: 'https://dev.example.invalid', key: 'test-only-placeholder', fetchImpl: async (url, init) => {
    assert.equal(new URL(url).pathname, '/rest/v1/rpc/consume_submit_limit_max');
    assert.equal(init.method, 'POST');
    assert.equal(init.body.includes('trusted-test-ip'), false);
    const body = JSON.parse(init.body);
    assert.deepEqual(Object.keys(body), ['p_ip_hash', 'p_max']);
    assert.match(body.p_ip_hash, /^[a-f0-9]{64}$/);
    hashes.push(body.p_ip_hash);
    return Response.json(true);
  } });
  assert.equal(await store.consumeSubmitLimit('trusted-test-ip'), true);
  assert.equal(await store.consumeSubmitLimit('trusted-test-ip', 'feedback'), true);
  assert.notEqual(hashes[0], hashes[1]);
});


test('accepted, duplicate and unknown feedback have identical responses and keep only the first row', async () => {
  const { store, handler } = await setup();
  const replies = [];
  for (const body of [input, { ...input, felt_right: 1 }, { ...input, report_id: '0001-999' }]) {
    const response = await handler(request(body));
    replies.push({ status: response.status, headers: Object.fromEntries(response.headers), body: await response.json() });
  }
  assert.deepEqual(replies[0], { status: 200, headers: replies[0].headers, body: { ok: true } });
  assert.deepEqual(replies[1], replies[0]);
  assert.deepEqual(replies[2], replies[0]);
  assert.deepEqual(await store.getFeedback(input.report_id), input);
  assert.equal(await store.getFeedback('0001-999'), null);
});
