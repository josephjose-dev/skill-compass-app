// Ticket #72 fix round 3. Local only: memory store, fake provider, no live AI.
// MEDIUM-1 real wait budget on every request; MEDIUM-2 daily quota of NEW AI sessions per School code;
// LOW-2 unknown or inactive code; LOW-3 own fallback reason for a session without a School code.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { payload, request, fakeStore, output } = require('./fixtures.js');

const DAY = Date.parse('2026-10-31T10:00:00Z');
async function setup({ schools = ['777'], now = { t: DAY } } = {}) {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const memory = createMemoryStore({ now: () => now.t });
  for (const code of schools) await memory.putSchool({ code, name: 'School ' + code, active: true });
  const ledger = { providerCalls: 0, reserves: 0, quotaCalls: 0, lastTimeoutMs: null };
  const store = { ...fakeStore(), ...memory, async consumeSchoolAiQuota(...args) { ledger.quotaCalls++; return memory.consumeSchoolAiQuota(...args); } };
  const spend = { async reserve() { ledger.reserves++; return true; }, async reconcile() {} };
  const gemini = async (_body, opts = {}) => { ledger.providerCalls++; ledger.lastTimeoutMs = opts.deadline - Date.now(); return { output: output(), tokensIn: 1, tokensOut: 1 }; };
  const common = { store, spend, log: () => {}, gemini, now: () => now.t };
  return { store, ledger, now, memory,
    generate: createGenerateSectionHandler({ ...common, mode: 'ai', questionMode: 'four', thinking: { questionsFor: () => null } }),
    reason: createReasonHandler({ ...common, mode: 'ai' }) };
}
let n = 0;
const start = (room, code, extra = {}) => room.generate(request({ ...payload('math'), school_code: code, ...extra }), { ip: 'ip-' + (n++) });
const fallbackReason = async (room, response) => (await room.store.getAiSession((await response.json()).ai_session_id)).fallback_reason;

test('quota defaults live in one config place: 60 a day, the open demo code 30, WEB none', async () => {
  const { quotaFor, DEFAULT_AI_DAILY_QUOTA, CODE_AI_DAILY_QUOTA } = await import('../../netlify/functions/lib/schoolQuota.mjs');
  assert.equal(DEFAULT_AI_DAILY_QUOTA, 60);
  assert.equal(quotaFor('777', { active: true }), 60);
  assert.equal(quotaFor('100', { active: true }), 30);
  assert.equal(quotaFor('WEB', { active: true }), 0);
  assert.equal(quotaFor('777', { active: true, ai_daily_quota: null }), 60, 'null means the default');
  assert.equal(quotaFor('777', { active: true, ai_daily_quota: 5 }), 5, 'a stored value wins');
  assert.equal(quotaFor('100', { active: true, ai_daily_quota: null }), 30, 'null keeps the per-code default');
  assert.ok(Object.isFrozen(CODE_AI_DAILY_QUOTA));
});

test('the 61st new session of a normal School code gets the deterministic result and no model call', async () => {
  const room = await setup();
  for (let i = 0; i < 60; i++) {
    const response = await start(room, '777');
    assert.equal(response.status, 200);
    assert.equal(await fallbackReason(room, response), null, 'AI session ' + (i + 1));
  }
  assert.equal(room.ledger.providerCalls, 60);
  const over = await start(room, '777');
  assert.equal(over.status, 200, 'no error is shown');
  const data = await over.json();
  assert.equal(data.deterministic, true);
  assert.equal(data.error, undefined);
  const stored = await room.store.getAiSession(data.ai_session_id);
  assert.equal(stored.source, 'fallback');
  assert.equal(stored.fallback_reason, 'school_quota');
  assert.equal(room.ledger.providerCalls, 60, 'no model call');
  assert.equal(room.ledger.reserves, 60, 'no reservation');
});

test('the open demo code 100 stops at 30 and WEB never reaches the model', async () => {
  const room = await setup({ schools: ['100', 'WEB'] });
  for (let i = 0; i < 30; i++) assert.equal(await fallbackReason(room, await start(room, '100')), null);
  assert.equal(await fallbackReason(room, await start(room, '100')), 'school_quota');
  assert.equal(room.ledger.providerCalls, 30);
  assert.equal(await fallbackReason(room, await start(room, 'WEB')), 'school_quota');
  assert.equal(room.ledger.providerCalls, 30, 'WEB made no model call');
  assert.equal(room.ledger.reserves, 30);
});

test('a stored ai_daily_quota overrides the default and each School code counts on its own', async () => {
  const room = await setup({ schools: ['777', '888'] });
  await room.memory.putSchool({ code: '777', name: 'School 777', active: true, ai_daily_quota: 2 });
  for (let i = 0; i < 2; i++) assert.equal(await fallbackReason(room, await start(room, '777')), null);
  assert.equal(await fallbackReason(room, await start(room, '777')), 'school_quota');
  assert.equal(await fallbackReason(room, await start(room, '888')), null, 'another code is unaffected');
});

test('a new day resets the count', async () => {
  const room = await setup({ schools: ['100'] });
  for (let i = 0; i < 30; i++) await start(room, '100');
  assert.equal(await fallbackReason(room, await start(room, '100')), 'school_quota');
  room.now.t += 24 * 60 * 60 * 1000;
  assert.equal(await fallbackReason(room, await start(room, '100')), null, 'the next day starts again');
});

test('the counter is atomic: 80 simultaneous new sessions let in exactly 60', async () => {
  const room = await setup();
  const responses = await Promise.all(Array.from({ length: 80 }, () => start(room, '777')));
  const reasons = await Promise.all(responses.map(r => fallbackReason(room, r)));
  assert.equal(reasons.filter(r => r === null).length, 60);
  assert.equal(reasons.filter(r => r === 'school_quota').length, 20);
  assert.equal(room.ledger.providerCalls, 60);
});

test('a reason call does not count against the quota', async () => {
  const room = await setup();
  const one = await (await start(room, '777')).json();
  assert.equal(room.ledger.quotaCalls, 1);
  const answers = Object.fromEntries(one.section.questions.filter(q => q.type === 'choice').map(q => [q.id, q.options[0].id]));
  const response = await room.reason(request({ ai_session_id: one.ai_session_id, section_answers: answers }), { ip: 'ip-r' });
  assert.equal(response.status, 200);
  assert.equal(room.ledger.quotaCalls, 1);
});

test('an unknown or inactive School code gets 400, no reservation, no quota use and no model call', async () => {
  const room = await setup({ schools: [] });
  await room.memory.putSchool({ code: '101', name: 'Closed', active: false });
  for (const code of ['101', '555']) {
    const response = await start(room, code);
    assert.equal(response.status, 400, code);
  }
  assert.deepEqual({ ...room.ledger, lastTimeoutMs: null }, { providerCalls: 0, reserves: 0, quotaCalls: 0, lastTimeoutMs: null });
});

test('a session without a School code is stored as no_school_code, not ai_off', async () => {
  const room = await setup();
  const body = payload('math'); delete body.school_code;
  const response = await room.generate(request(body), { ip: 'ip-x' });
  const data = await response.json();
  assert.equal(data.deterministic, true);
  assert.equal((await room.store.getAiSession(data.ai_session_id)).fallback_reason, 'no_school_code');
  assert.deepEqual({ ...room.ledger, lastTimeoutMs: null }, { providerCalls: 0, reserves: 0, quotaCalls: 0, lastTimeoutMs: null });
});

test('every request carries the real wait budget: with 2 s left a new session makes no model call, no reservation, no quota use', async () => {
  const room = await setup();
  const response = await start(room, '777', { wait_budget_ms: 2000 });
  assert.equal(response.status, 200);
  assert.equal(await fallbackReason(room, response), 'budget');
  assert.deepEqual({ ...room.ledger, lastTimeoutMs: null }, { providerCalls: 0, reserves: 0, quotaCalls: 0, lastTimeoutMs: null });
  const roomy = await start(room, '777', { wait_budget_ms: 46000 });
  assert.equal(await fallbackReason(room, roomy), null, 'a real budget still reaches the model');
  for (const bad of [-1, 1.5, '46000', 92001]) assert.equal((await start(room, '777', { wait_budget_ms: bad })).status, 400, String(bad));
});

test('the reason call with 2 s left makes no model call and no reservation', async () => {
  const room = await setup();
  const one = await (await start(room, '777')).json();
  const before = { ...room.ledger };
  const answers = Object.fromEntries(one.section.questions.filter(q => q.type === 'choice').map(q => [q.id, q.options[0].id]));
  const response = await room.reason(request({ ai_session_id: one.ai_session_id, section_answers: answers, wait_budget_ms: 2000 }), { ip: 'ip-r2' });
  assert.equal(response.status, 200);
  assert.equal(room.ledger.providerCalls, before.providerCalls);
  assert.equal(room.ledger.reserves, before.reserves);
  assert.equal((await room.store.getAiSession(one.ai_session_id)).reason_fallback_reason, 'budget');
});

// Fix round 4 (MEDIUM-1): the provider timeout is capped by the wait budget, and too little time left means no call.
test('a new session with 8 s left makes no model call, no reservation and no quota use; with 20 s left the model gets an 18 s timeout', async () => {
  const room = await setup();
  const late = await start(room, '777', { wait_budget_ms: 8000 });
  assert.equal(await fallbackReason(room, late), 'budget');
  assert.equal(room.ledger.providerCalls, 0);
  assert.equal(room.ledger.reserves, 0);
  assert.equal(room.ledger.quotaCalls, 0);
  const roomy = await start(room, '777', { wait_budget_ms: 20000 });
  assert.equal(await fallbackReason(room, roomy), null);
  assert.equal(room.ledger.providerCalls, 1);
  assert.ok(room.ledger.lastTimeoutMs > 17000 && room.ledger.lastTimeoutMs <= 18000, 'timeout ' + room.ledger.lastTimeoutMs);
});

test('the reason call with 8 s left makes no model call and no reservation; with 20 s left it gets an 18 s timeout', async () => {
  const room = await setup();
  const make = async () => {
    const one = await (await start(room, '777')).json();
    const answers = Object.fromEntries(one.section.questions.filter(q => q.type === 'choice').map(q => [q.id, q.options[0].id]));
    return { one, answers };
  };
  const a = await make();
  const before = { ...room.ledger };
  await room.reason(request({ ai_session_id: a.one.ai_session_id, section_answers: a.answers, wait_budget_ms: 8000 }), { ip: 'ip-r8' });
  assert.equal(room.ledger.providerCalls, before.providerCalls);
  assert.equal(room.ledger.reserves, before.reserves);
  assert.equal((await room.store.getAiSession(a.one.ai_session_id)).reason_fallback_reason, 'budget');
  const b = await make();
  const mid = { ...room.ledger };
  await room.reason(request({ ai_session_id: b.one.ai_session_id, section_answers: b.answers, wait_budget_ms: 20000 }), { ip: 'ip-r20' });
  assert.equal(room.ledger.providerCalls, mid.providerCalls + 1);
  assert.ok(room.ledger.lastTimeoutMs > 17000 && room.ledger.lastTimeoutMs <= 18000, 'timeout ' + room.ledger.lastTimeoutMs);
});

test('the Supabase adapter sends only the code and the maximum to the quota function', async () => {
  const { createSupabaseStore } = await import('../../netlify/functions/lib/db.mjs');
  const sent = [];
  const store = createSupabaseStore({ url: 'https://dev.invalid', key: 'placeholder-only', fetchImpl: async (url, init) => {
    sent.push({ path: new URL(url).pathname, body: JSON.parse(init.body) }); return Response.json(true); } });
  assert.equal(await store.consumeSchoolAiQuota('777', 60), true);
  assert.equal(sent[0].path, '/rest/v1/rpc/consume_school_ai_quota');
  assert.deepEqual(sent[0].body, { p_school_code: '777', p_max: 60 });
});

test('migration 0024 is a file only: nullable quota column and an atomic service-role-only counter', () => {
  const sql = fs.readFileSync(path.join(__dirname, '../../supabase/migrations/0024_school_ai_quota.sql'), 'utf8');
  assert.match(sql, /add column ai_daily_quota integer/i);
  assert.match(sql, /ai_daily_quota between 0 and 1000/i);
  assert.doesNotMatch(sql, /ai_daily_quota integer[^,;]*not null/i, 'null means the default');
  assert.match(sql, /create function public\.consume_school_ai_quota\(p_school_code text, p_max integer\)/i);
  assert.match(sql, /security invoker set search_path = ''/i);
  assert.match(sql, /update public\.schools as school/i, 'one UPDATE is the atomic step');
  assert.match(sql, /< p_max/i);
  assert.doesNotMatch(sql, /create table/i, 'no new table');
  assert.match(sql, /revoke all on function public\.consume_school_ai_quota\(text, integer\) from public, anon, authenticated/i);
  assert.match(sql, /grant execute on function public\.consume_school_ai_quota\(text, integer\) to service_role/i);
  assert.match(sql, /owner decision 2026-10-31/i);
});
