// Owner requirement (2026-10-31): a class of 40 behind one school Wi-Fi shares one IP, so no student may get
// "Too many requests" and lose the AI that a classmate got. Local only: memory store, fake provider.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { payload, request, fakeStore } = require('./fixtures.js');

const texts = [
  'What do you enjoy making during a school festival?', 'How do you feel when a friend asks you to explain a puzzle?',
  'What kind of work makes a rainy afternoon enjoyable?', 'Tell us about a task you finished even when it felt hard.',
  'Which part of caring for plants do you find satisfying?', 'How would you like to spend a free morning at the beach?',
  'What matters most when you choose a club to join?', 'How do you feel about planning a trip for your classmates?',
  'Tell us about helping someone learn to use a phone.', 'Whose daily work do you admire and why?',
  'What would you enjoy doing at an animal shelter?', 'How do you feel about rehearsing a play with friends?',
  'Which role appeals to you when organising a sports match?', 'Tell us about finding a creative way to reuse something.',
  'What makes a day spent learning feel worthwhile to you?'
];
const dims = ['interest', 'strength', 'values', 'work_style', 'lived_experience', 'doubt'];
// Fake provider: answers from the schema it was given, nothing else. Question wording depends on the batch only.
async function fakeGemini(body) {
  await new Promise(resolve => setImmediate(resolve));
  const schema = body.generationConfig.responseJsonSchema;
  const data = JSON.parse(body.contents[0].parts[0].text.match(/<student_text>(.*?)<\/student_text>/s)[1]);
  const ids = schema.properties.questions.items.properties.id.enum, count = schema.properties.questions.maxItems;
  const first = ids.includes('N1');
  const selected = first ? ids : [...ids.filter(id => /c\d+$/.test(id)).slice(0, count - 2), ...ids.filter(id => /w\d+$/.test(id)).slice(0, 2)];
  const offset = first ? 0 : ids[0].startsWith('Nb2') ? 4 : 10;
  const written = id => id === 'N7' || /w\d+$/.test(id);
  const output = { labels: Object.fromEntries(data.written.map(w => [w.id, 'genuine'])), extra_courses: [],
    questions: selected.map((id, i) => ({ id, type: written(id) ? 'written' : 'choice', text: texts[offset + i], dimension: dims[i % dims.length],
      ...(written(id) ? {} : { options: ['a', 'b', 'c'].map((letter, k) => ({ id: id + letter,
        text: ['Making something useful', 'Exploring a new idea', 'Working together'][k], w: { [data.allowed_courses[k].id]: 2 } })) }) })) };
  if (schema.properties.confident) output.confident = false;
  return { output, tokensIn: 100, tokensOut: 100 };
}
// The one Field the fixed quiz payload answered, if its Subject group needs a picker.
function fieldPickFor(group) {
  const session = require('../../scoring.js').createSession(group), fixed = payload(group);
  for (const [id, value] of Object.entries(fixed.ratings)) session.rate(id, value);
  const info = session.nextQuestions();
  return info.needsPicker ? info.pickerOptions[0].id : null;
}
const choiceAnswers = section => Object.fromEntries(section.questions.filter(q => q.type === 'choice').map(q => [q.id, [q.options[0].id]]));

async function classroom({ capInr } = {}) {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  const { createSubmitHandler } = await import('../../netlify/functions/submit.mjs');
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSpend } = await import('../../netlify/functions/lib/spend.mjs');
  const memory = createMemoryStore({ capInr, now: () => Date.parse('2026-10-31T10:00:00Z') });
  await memory.putSchool({ code: '777', active: true });
  const store = { ...fakeStore(), ...memory };
  const real = createSpend({ store });
  const ledger = { reserves: 0, denied: 0, inFlight: 0, peak: 0 };
  const spend = {
    async reserve(inr) { ledger.reserves++; const ok = await real.reserve(inr); if (ok) { ledger.inFlight += inr; ledger.peak = Math.max(ledger.peak, ledger.inFlight); } else ledger.denied++; return ok; },
    async reconcile(estimate, actual) { ledger.inFlight -= estimate; return real.reconcile(estimate, actual); }
  };
  const common = { store, spend, log: () => {} };
  return { store, spend, ledger,
    generate: createGenerateSectionHandler({ ...common, mode: 'ai', questionMode: 'counsellor', gemini: fakeGemini, thinking: { questionsFor: () => null } }),
    reason: createReasonHandler({ ...common, mode: 'ai', gemini: fakeReason }), submit: createSubmitHandler({ store }) };
}
// Fake reason provider: no new Written answers in this journey, so no labels and no adjustments are owed.
async function fakeReason() {
  await new Promise(resolve => setImmediate(resolve));
  return { output: { labels: {}, adjustments: [], note: require('./fixtures.js').plainNote }, tokensIn: 100, tokensOut: 100 };
}
const ctx = { ip: 'school-wifi' };
const post = (handler, body) => handler(request(body), ctx);

async function journey(room, { onlyFirst = false } = {}) {
  const fixed = payload('math');
  const statuses = [], fieldPick = fieldPickFor('math');
  const step = async (handler, body) => { const response = await post(handler, body); statuses.push(response.status); return response; };
  const one = await (await step(room.generate, { ...fixed, school_code: '777', elapsed_ms: 1000 })).json();
  const result = { ai: !one.deterministic, batches: one.deterministic ? 0 : 1, statuses };
  if (one.deterministic || onlyFirst) return result;
  // Like the browser: each next batch carries only the answers to the batch just shown; the reason pass gets them all.
  const everything = choiceAnswers(one.section);
  let current = one, latest = choiceAnswers(one.section);
  for (let guard = 0; guard < 2 && current.batch.more; guard++) {
    current = await (await step(room.generate, { ai_session_id: one.ai_session_id, section_answers: latest, elapsed_ms: 60000 * (guard + 2) })).json();
    if (current.deterministic) { result.ai = false; return result; }
    result.batches++;
    latest = choiceAnswers(current.section);
    Object.assign(everything, latest);
  }
  // The closing questions are server-authored; the reason pass accepts only answers to what was shown.
  const reasoned = await step(room.reason, { ai_session_id: one.ai_session_id, section_answers: { ...everything, ...choiceAnswers({ questions: one.closing }) }, batches_seen: result.batches });
  result.reasoned = reasoned.status;
  const saved = await step(room.submit, { school_code: '777', submission_key: crypto.randomUUID(), source: 'real', grade: 12, stream_group: 'math',
    quiz_version: '2', question_set_id: 'fixed-v2', ai_questions_asked: 15, elapsed_ms: 600000, ai_session_id: one.ai_session_id,
    answers: { activities: fixed.ratings, tie_answers: fixed.answers, field_pick: fieldPick } });
  result.saved = saved.status; result.report = (await saved.json()).report_id;
  return result;
}

test('rate limits come from one config place: 600 a minute for AI, save and submit, feedback lower', async () => {
  const { limitFor, LIMITS_PER_MINUTE } = await import('../../netlify/functions/lib/rateLimits.mjs');
  for (const name of ['ai-generate', 'ai-reason', 'school', '']) assert.equal(limitFor(name), 600, name || 'submit');
  assert.equal(limitFor('ai-new-session'), 120, 'a new paid session has its own lower limit');
  assert.equal(limitFor('client-fallback'), 30, 'the unused fallback endpoint keeps the strict default');
  assert.ok(limitFor('feedback') < 600 && limitFor('feedback') >= 30);
  assert.equal(limitFor('anything-new'), 30, 'an unknown endpoint keeps the strict old default');
  assert.ok(Object.isFrozen(LIMITS_PER_MINUTE));
});

test('the memory store enforces each endpoint maximum exactly', async () => {
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { limitFor } = await import('../../netlify/functions/lib/rateLimits.mjs');
  for (const name of ['ai-generate', 'feedback', '']) {
    const store = createMemoryStore({ now: () => 1_700_000_000_000 }), max = limitFor(name);
    for (let i = 0; i < max; i++) assert.equal(await store.consumeSubmitLimit('same-ip', name), true, name + ' ' + i);
    assert.equal(await store.consumeSubmitLimit('same-ip', name), false, name + ' over the maximum');
    assert.equal(await store.consumeSubmitLimit('other-ip', name), true);
  }
});

test('the Supabase adapter sends the per-endpoint maximum to the new limit function, never the IP', async () => {
  const { createSupabaseStore } = await import('../../netlify/functions/lib/db.mjs');
  const sent = [];
  const store = createSupabaseStore({ url: 'https://dev.invalid', key: 'placeholder-only', fetchImpl: async (url, init) => {
    sent.push({ path: new URL(url).pathname, body: JSON.parse(init.body), raw: init.body }); return Response.json(true); } });
  assert.equal(await store.consumeSubmitLimit('192.0.2.1', 'ai-generate'), true);
  await store.consumeSubmitLimit('192.0.2.1', 'feedback');
  assert.equal(sent[0].path, '/rest/v1/rpc/consume_submit_limit_max');
  assert.deepEqual(Object.keys(sent[0].body).sort(), ['p_ip_hash', 'p_max']);
  assert.equal(sent[0].body.p_max, 600);
  assert.ok(sent[1].body.p_max < 600);
  assert.ok(!sent[0].raw.includes('192.0.2.1'));
});

test('migration 0023 is a file only: new parameterised limit, old function kept, higher counter bound', () => {
  const sql = fs.readFileSync(path.join(__dirname, '../../supabase/migrations/0023_rate_limit_per_endpoint.sql'), 'utf8');
  assert.match(sql, /create function public\.consume_submit_limit_max\(p_ip_hash text, p_max integer\)/i);
  assert.doesNotMatch(sql, /drop function[^;]*consume_submit_limit\(text\)/i, 'the old function stays for compatibility');
  assert.match(sql, /revoke all on function public\.consume_submit_limit_max\(text, integer\) from public, anon, authenticated/i);
  assert.match(sql, /grant execute on function public\.consume_submit_limit_max\(text, integer\) to service_role/i);
  assert.match(sql, /no inequality: every student gets the same AI treatment/i);
  assert.match(sql, /submit_rate_limits_requests_check/);
  assert.match(sql, /p_max not between 1 and 10000/i);
});

test('40 students on one IP all run the whole journey at once: AI questions, a saved result, no 429, exact spend', async () => {
  const room = await classroom();
  const results = await Promise.all(Array.from({ length: 40 }, () => journey(room)));
  const all = results.flatMap(r => r.statuses);
  assert.ok(!all.includes(429), 'nobody is rate limited');
  assert.ok(all.every(status => status === 200 || status === 201), [...new Set(all)].join(','));
  assert.ok(results.every(r => r.ai && r.batches === 3), 'every student got all three AI batches');
  assert.ok(results.every(r => r.reasoned === 200 && r.saved === 201));
  assert.equal(new Set(results.map(r => r.report)).size, 40, 'forty distinct saved results');
  assert.equal((await room.store.listResponses()).length, 40);
  // 40 students x (3 generation calls + 1 reason call), each reserved and settled once.
  assert.equal(room.ledger.reserves, 160);
  assert.equal(room.ledger.denied, 0);
  assert.equal(room.ledger.inFlight, 0, 'every reservation was settled');
  const { usageCost } = await import('../../netlify/functions/lib/aiConfig.mjs');
  const each = usageCost(100, 100, new Date('2026-10-31T10:00:00Z'));
  assert.ok(Math.abs(await room.store.reconcileSpend(0, 0) - 160 * each) < 0.0002, 'total spend is exactly the sum of actual costs');
});

test('under a tight cap the same 40 students never over-reserve, and the rest get the deterministic result', async () => {
  const { GENERATE_RESERVATION_INR } = await import('../../netlify/functions/lib/aiConfig.mjs');
  const room = await classroom({ capInr: GENERATE_RESERVATION_INR * 4 });
  const results = await Promise.all(Array.from({ length: 40 }, () => journey(room, { onlyFirst: true })));
  assert.ok(!results.flatMap(r => r.statuses).includes(429));
  assert.equal(results.filter(r => r.ai).length, 4, 'exactly the reservations that fit were granted');
  assert.equal(room.ledger.denied, 36);
  assert.ok(room.ledger.peak <= GENERATE_RESERVATION_INR * 4, 'never reserved beyond the cap');
  assert.equal(room.ledger.inFlight, 0);
  const total = await room.store.reconcileSpend(0, 0);
  assert.ok(total > 0 && total < GENERATE_RESERVATION_INR * 4);
});

test('the reason handler cannot bypass the spend breaker in ai mode', async () => {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  const store = fakeStore();
  let providerCalls = 0, reserves = 0;
  const open = { async reserve() { return true; }, async reconcile() {} };
  const closed = { async reserve() { reserves++; return false; }, async reconcile() { throw new Error('nothing was reserved'); } };
  const generated = await createGenerateSectionHandler({ store, mode: 'ai', questionMode: 'four', spend: open, log: () => {},
    gemini: async () => ({ output: require('./fixtures.js').output(), tokensIn: 1, tokensOut: 1 }) })(request(payload()));
  const one = await generated.json();
  const reason = createReasonHandler({ store, mode: 'ai', spend: closed, log: () => {}, gemini: async () => { providerCalls++; throw new Error('Unreserved provider call'); } });
  const answers = Object.fromEntries(one.section.questions.filter(q => q.type === 'choice').map(q => [q.id, q.options[0].id]));
  const response = await reason(request({ ai_session_id: one.ai_session_id, section_answers: answers }));
  assert.equal(response.status, 200);
  assert.equal(reserves, 1, 'the reason handler asked the breaker first');
  assert.equal(providerCalls, 0, 'the denied reservation stopped the provider call');
  assert.equal((await store.getAiSession(one.ai_session_id)).reason_fallback_reason, 'cap');
});

// HIGH-1 / MEDIUM-1 (fix round 2): the real handlers' 429 carries the seconds to the next minute bucket, and a new
// AI session needs an active School code and its own lower limit.
const newSession = (extra = {}) => ({ ...payload('math'), school_code: '777', elapsed_ms: 1000, ...extra });
const secondsLeft = (nowMs) => 60 - Math.floor((nowMs % 60000) / 1000);

test('without a School code no paid model call is made: a deterministic result, no error', async () => {
  const room = await classroom();
  let providerCalls = 0;
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const handler = createGenerateSectionHandler({ store: room.store, mode: 'ai', questionMode: 'counsellor', spend: room.spend, log: () => {},
    thinking: { questionsFor: () => null }, gemini: async () => { providerCalls++; throw new Error('no model call expected'); } });
  const body = newSession(); delete body.school_code;
  const response = await handler(request(body), ctx);
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.deterministic, true);
  assert.ok(data.ai_session_id);
  assert.equal(providerCalls, 0);
  assert.equal(room.ledger.reserves, 0, 'nothing was reserved');
});

test('the 121st new AI session in a minute gets 429 with Retry-After for the next minute; continuations are not counted', async (t) => {
  const room = await classroom();
  const at = Date.parse('2026-10-31T10:00:17Z');
  t.mock.method(Date, 'now', () => at);
  const first = [];
  for (let i = 0; i < 120; i++) first.push(await post(room.generate, newSession()));
  assert.ok(first.every(r => r.status === 200), 'the first 120 are served');
  const over = await post(room.generate, newSession());
  assert.equal(over.status, 429);
  assert.equal(over.headers.get('Retry-After'), String(secondsLeft(at)));
  assert.equal(secondsLeft(at), 43);
  const one = await first[0].json();
  const continued = await post(room.generate, { ai_session_id: one.ai_session_id, section_answers: choiceAnswers(one.section), elapsed_ms: 120000 });
  assert.equal(continued.status, 200, 'a later batch is not a new session and keeps the roomy limit');
  assert.equal((await post(room.generate, newSession())).status, 429, 'still limited inside the same minute');
});

test('every 429 from the AI and save endpoints carries 1 to 60 seconds to the next minute bucket', async (t) => {
  const { secondsToNextMinute } = await import('../../netlify/functions/lib/rateLimits.mjs');
  for (const [ms, expected] of [[Date.parse('2026-10-31T10:00:00Z'), 60], [Date.parse('2026-10-31T10:00:59.999Z'), 1], [Date.parse('2026-10-31T10:00:30.5Z'), 30]]) {
    assert.equal(secondsToNextMinute(ms), expected);
  }
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  const { createSubmitHandler } = await import('../../netlify/functions/submit.mjs');
  t.mock.method(Date, 'now', () => Date.parse('2026-10-31T10:00:41Z'));
  const deny = { ...fakeStore(), async consumeSubmitLimit() { return false; } };
  for (const handler of [createGenerateSectionHandler({ store: deny, mode: 'off' }), createReasonHandler({ store: deny, mode: 'off' }), createSubmitHandler({ store: deny })]) {
    const response = await handler(request({}), ctx);
    assert.equal(response.status, 429);
    assert.equal(response.headers.get('Retry-After'), '19');
  }
});

// Fix round 3 (MEDIUM-2): only a NEW session uses the School code's daily quota, not later batches, reason or save.
test('a whole journey of three batches, reason and save uses the daily quota exactly once', async () => {
  const room = await classroom();
  const real = room.store.consumeSchoolAiQuota.bind(room.store);
  let used = 0;
  room.store.consumeSchoolAiQuota = async (...args) => { used++; return real(...args); };
  const result = await journey(room);
  assert.equal(result.batches, 3);
  assert.equal(result.saved, 201);
  assert.equal(used, 1);
});
