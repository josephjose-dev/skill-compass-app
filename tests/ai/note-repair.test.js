// Note fix 2026-11-02 (school run 2026-11-03). Live: 7 of 30 notes fell back with missing_dream_course_card because
// the Dream slot was applied after the model wrote the note. Seams: the reason handler (fake provider, store, spend,
// clock) and modelNote. No live AI.
const test = require('node:test');
const assert = require('node:assert/strict');
const Scoring = require('../../scoring.js');

const SESSION = '12345678-1234-4234-8234-123456789abc';
const DREAM = 'I really love statistics and data';
const DREAM_QUOTE = 'statistics and data';

function seen(body) {
  const text = body.contents[0].parts[0].text;
  const data = JSON.parse(text.slice(text.indexOf('<student_text>') + 14, text.indexOf('</student_text>')));
  return { text, data, rules: body.systemInstruction.parts.map(p => p.text) };
}

// A model that writes a clean card for each of the first three courses it was shown.
function goodOutput(body) {
  const { data } = seen(body);
  return {
    labels: { N7: 'genuine' }, adjustments: [],
    note: {
      courses: data.ranking.slice(0, 3).map(c => ({ course_id: c.id, explanation: 'You enjoy this kind of work.',
        evidence: c.id === 'stats' ? [{ quote: DREAM_QUOTE }] : [] })),
      overall: 'You showed a few close directions, so compare what a normal week looks like in each.'
    }
  };
}
// The old failure: cards only for the unslotted top three, no Dream card.
function noDreamCardOutput(body) {
  const out = goodOutput(body);
  out.note.courses = out.note.courses.filter(c => c.course_id !== 'stats');
  return out;
}

async function setup({ gemini, dream = DREAM, mapping = [{ course_id: 'stats', quote: DREAM_QUOTE }], dreamCourseId = 'stats',
  dreamClash = false, now, money, body: extra = {} } = {}) {
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { fakeStore, payload, request } = await import('./fixtures.js');
  const store = { ...createMemoryStore(), ...fakeStore() };
  const fixed = payload('math');
  const session = Scoring.createSession('math', undefined, { subjects: ['english', 'physics', 'chemistry', 'maths', 'computer_science'], mathsAnswer: 'yes', streamFit: 'yes' });
  for (const [id, value] of Object.entries(fixed.ratings)) session.rate(id, value);
  const info = session.nextQuestions();
  session.pickField(info.needsPicker ? info.pickerOptions[0].id : null);
  await store.insertAiSession({
    session_id: SESSION, school_code: '101', grade: 12, stream_group: 'math', status: 'generated', source: 'ai',
    ranking: [], candidates: [{ id: 'bca' }, { id: 'aiml' }, { id: 'cyber' }],
    fixed_context: { ratings: fixed.ratings, answers: fixed.answers, field_pick: session.fieldPick(), subjects: session.subjects,
      maths_answer: 'yes', stream_fit: 'yes', ...(dream ? { dream } : {}) },
    questions: { questions: [
      { id: 'N1', type: 'choice', text: 'Q1', options: [{ id: 'N1a', text: 'Opt1', w: {} }] },
      { id: 'N2', type: 'choice', text: 'Q2', options: [{ id: 'N2a', text: 'Opt2', w: {} }] },
      { id: 'N3', type: 'choice', text: 'Q3', options: [{ id: 'N3a', text: 'Opt3', w: {} }] },
      { id: 'N7', type: 'written', text: 'Tell us more' }] },
    written: {}, dream_course_id: dreamCourseId, dream_mapping: mapping, ...(dreamClash ? { dream_clash: true } : {})
  });
  const events = [], calls = [], settlements = [];
  let reserves = 0;
  const spend = money || { async reserve() { reserves++; return true; }, async reconcile(e, a) { settlements.push([e, a]); } };
  const provider = async (body, options) => { calls.push({ body, remaining: options.deadline - Date.now() }); return gemini(body, calls.length); };
  const handler = createReasonHandler({ store, gemini: provider, mode: 'ai', spend, log: e => events.push(e), ...(now ? { now } : {}) });
  const res = await handler(request({ ai_session_id: SESSION, section_answers: { N1: 'N1a', N2: 'N2a', N3: 'N3a' }, written: { N7: 'I like statistics and data a lot' }, ...extra }));
  return { res, data: await res.json(), saved: await store.getAiSession(SESSION), events, calls, settlements, reserves: () => reserves };
}
const wrap = (output) => ({ output, tokensIn: 500, tokensOut: 200 });

test('dream card known up front: the model is told the Dream Course, sees it in the top three, and its note is kept', async () => {
  const run = await setup({ gemini: body => wrap(goodOutput(body)) });
  assert.equal(run.res.status, 200);
  const { text, data, rules } = seen(run.calls[0].body);
  assert.match(text, /<dream_course>\{"course_id":"stats"\}<\/dream_course>/);
  assert.ok(data.ranking.slice(0, 3).some(c => c.id === 'stats'), 'the ranking the model sees has the Dream Course in its first three');
  assert.ok(rules.some(r => r.startsWith('DREAM COURSE CARD')), 'one short rule says a card with an exact dream quote is needed');
  assert.doesNotMatch(rules.find(r => r.startsWith('DREAM COURSE CARD')), /BVM|Holy Cross|college|university/i, 'neutral rule');
  assert.equal(run.saved.reason_source, 'ai');
  assert.equal(run.saved.dream_slot_applied, true);
  assert.deepEqual(run.data.ranking.slice(0, 3).map(c => c.id), data.ranking.slice(0, 3).map(c => c.id), 'the model saw the ranking the student sees');
  assert.ok(run.data.note.courses.some(c => c.course_id === 'stats'), 'the AI note (not the template) is shown');
  assert.ok(!run.events.some(e => e.event === 'note_fallback'));
  assert.equal(run.calls.length, 1);
});

test('no Dream Course, or a clashing one: no dream_course block and no card rule', async () => {
  for (const opts of [{ dream: null, mapping: [], dreamCourseId: null }, { mapping: [{ course_id: 'mbbs_not_allowed', quote: DREAM_QUOTE }], dreamCourseId: 'mbbs_not_allowed', dreamClash: true }]) {
    const run = await setup({ ...opts, gemini: body => wrap(goodOutput(body)) });
    const { text, rules } = seen(run.calls[0].body);
    assert.doesNotMatch(text, /<dream_course>/);
    assert.ok(!rules.some(r => r.startsWith('DREAM COURSE CARD')));
  }
});

test('one repair: a note that fails a server check is re-asked once with the rule code, and the repaired note is kept', async () => {
  const run = await setup({ gemini: (body, n) => wrap(n === 1 ? noDreamCardOutput(body) : goodOutput(body)) });
  assert.equal(run.calls.length, 2);
  const repairRules = seen(run.calls[1].body).rules.filter(r => r.startsWith('NOTE REPAIR'));
  assert.equal(repairRules.length, 1);
  assert.match(repairRules[0], /missing_dream_course_card/);
  assert.doesNotMatch(repairRules[0], /statistics|really love/i, 'no student text outside the delimited data');
  assert.ok(!seen(run.calls[0].body).rules.some(r => r.startsWith('NOTE REPAIR')));
  assert.equal(seen(run.calls[1].body).text, seen(run.calls[0].body).text, 'same delimited data');
  assert.equal(run.saved.reason_source, 'ai');
  assert.ok(run.data.note.courses.some(c => c.course_id === 'stats'), 'repaired AI note shown');
  const repair = run.events.filter(e => e.event === 'note_repair');
  assert.deepEqual(repair.map(e => e.outcome), ['attempted', 'accepted']);
  assert.equal(repair[0].rule, 'missing_dream_course_card');
  assert.ok(repair.every(e => !JSON.stringify(e).includes('statistics')), 'no student text in the log');
  // Spend: each call reserved and reconciled on its own, never double counted; the row holds the sum.
  assert.equal(run.reserves(), 2);
  assert.equal(run.settlements.length, 2);
  const total = run.settlements.reduce((s, [, a]) => s + a, 0);
  assert.ok(Math.abs(run.saved.reason_cost_inr - total) < 1e-9);
  assert.ok(run.settlements.every(([e, a]) => e === 4 && a > 0 && a < 4));
  assert.equal(run.saved.reason_tokens_in, 1000);
  assert.equal(run.saved.reason_tokens_out, 400);
});

test('a repair that also fails leaves the template note; nothing from either attempt leaks into the note', async () => {
  const run = await setup({ gemini: body => wrap(noDreamCardOutput(body)) });
  assert.equal(run.calls.length, 2, 'exactly one repair');
  assert.equal(typeof run.data.note, 'object');
  assert.deepEqual(run.events.filter(e => e.event === 'note_repair').map(e => e.outcome), ['attempted', 'failed']);
  assert.equal(run.events.filter(e => e.event === 'note_fallback').length, 1);
  assert.equal(run.settlements.length, 2);
});

test('no repair after a provider error, timeout-like failure, invalid output or cap', async () => {
  const { SafetyBlock } = await import('../../netlify/functions/lib/gemini.mjs');
  for (const failing of [() => { throw new Error('boom'); }, () => { throw new SafetyBlock(); }, () => wrap({ nonsense: true })]) {
    const run = await setup({ gemini: failing });
    assert.equal(run.calls.length, 1);
    assert.ok(!run.events.some(e => e.event === 'note_repair'));
  }
  const capped = await setup({ gemini: body => wrap(noDreamCardOutput(body)), money: { async reserve() { return false; }, async reconcile() {} } });
  assert.equal(capped.calls.length, 0);
});

test('repair is skipped when the first call ended too late, and bounded by the time left when it runs', async () => {
  const { NOTE_REPAIR_DEADLINE_MS } = await import('../../netlify/functions/lib/waitBudget.mjs');
  const { MIN_MODEL_MS, PROVIDER_TIMEOUT_MS } = { ...(await import('../../netlify/functions/lib/waitBudget.mjs')), ...(await import('../../netlify/functions/lib/aiConfig.mjs')) };
  assert.ok(NOTE_REPAIR_DEADLINE_MS <= 50000, 'the whole handler stays well under the 60 s server limit');
  // First call took 36 s: less than MIN_MODEL_MS would remain, so no second call.
  let clock = 0;
  const late = await setup({ now: () => clock, gemini: (body, n) => { clock += 36000; return wrap(n === 1 ? noDreamCardOutput(body) : goodOutput(body)); } });
  assert.equal(late.calls.length, 1);
  assert.deepEqual(late.events.filter(e => e.event === 'note_repair').map(e => e.outcome), ['skipped_time']);
  // First call took 20 s: the repair runs with the time left before the deadline.
  clock = 0;
  const ok = await setup({ now: () => clock, gemini: (body, n) => { if (n === 1) clock += 20000; return wrap(n === 1 ? noDreamCardOutput(body) : goodOutput(body)); } });
  assert.equal(ok.calls.length, 2);
  const expected = Math.min(PROVIDER_TIMEOUT_MS, NOTE_REPAIR_DEADLINE_MS - 20000);
  assert.ok(ok.calls[1].remaining <= expected && ok.calls[1].remaining > expected - 1000, `repair bounded to ${expected} ms, got ${ok.calls[1].remaining}`);
  assert.ok(expected >= MIN_MODEL_MS);
  // The browser's own wait also bounds the repair.
  clock = 0;
  const browser = await setup({ now: () => clock, body: { wait_budget_ms: 40000 }, gemini: (body, n) => { if (n === 1) clock += 20000; return wrap(n === 1 ? noDreamCardOutput(body) : goodOutput(body)); } });
  assert.equal(browser.calls.length, 2);
  assert.ok(browser.calls[1].remaining <= 18000, 'browser wait 40 s minus 20 s used minus the 2 s margin');
});

test('modelNote: a card the Dream slot pushed out of the top three is checked strictly, then dropped', async () => {
  const { modelNote } = await import('../../netlify/functions/lib/noteTemplate.mjs');
  const ranking = ['bca', 'aiml', 'stats', 'cyber', 'coreeng'].map((id, i) => ({ id, pct: 90 - i }));
  const ratings = {};
  const base = { before: ranking, written: {}, labels: {}, dream: DREAM, dreamCourseId: 'stats', dreamSlotApplied: true, eligibleCourses: ranking.map(c => c.id) };
  const card = (id, explanation = 'You enjoy this kind of work.') => ({ course_id: id, explanation, evidence: id === 'stats' ? [{ quote: DREAM_QUOTE }] : [] });
  const overall = 'You showed a few close directions, so compare what a normal week looks like in each.';
  const kept = modelNote({ courses: [card('bca'), card('stats'), card('cyber')], overall }, ranking, ratings, { ...base, slotDisplacedId: 'cyber' });
  assert.equal(kept.accepted, true);
  assert.deepEqual(kept.note.courses.map(c => c.course_id), ['bca', 'stats']);
  const dirty = modelNote({ courses: [card('bca'), card('stats'), card('cyber', 'You could join a university for this.')], overall }, ranking, ratings, { ...base, slotDisplacedId: 'cyber' });
  assert.equal(dirty.accepted, false);
  assert.equal(dirty.rule, 'banned_word:university', 'the dropped card is still fully checked');
  const other = modelNote({ courses: [card('bca'), card('stats'), card('coreeng')], overall }, ranking, ratings, { ...base, slotDisplacedId: 'cyber' });
  assert.equal(other.rule, 'unranked_course', 'any other unranked card still rejects the note');
});

test('reason thinking level is server-set: REASON_THINKING_LEVEL env (LOW|MEDIUM|HIGH, else LOW), generate stays LOW', async () => {
  const config = await import('../../netlify/functions/lib/aiConfig.mjs');
  assert.equal(config.runtimeReasonThinkingLevel(undefined), 'LOW');
  for (const level of ['LOW', 'MEDIUM', 'HIGH']) assert.equal(config.runtimeReasonThinkingLevel(level), level);
  for (const bad of ['low', 'MINIMAL', '', 'HIGH ', 'x']) assert.equal(config.runtimeReasonThinkingLevel(bad), 'LOW');
  assert.equal(config.GENERATE_THINKING_LEVEL, 'LOW');
  const previous = process.env.REASON_THINKING_LEVEL;
  try {
    process.env.REASON_THINKING_LEVEL = 'MEDIUM';
    const run = await setup({ gemini: body => wrap(goodOutput(body)) });
    assert.equal(run.calls[0].body.generationConfig.thinkingConfig.thinkingLevel, 'MEDIUM');
    process.env.REASON_THINKING_LEVEL = 'ULTRA';
    const bad = await setup({ gemini: body => wrap(goodOutput(body)) });
    assert.equal(bad.calls[0].body.generationConfig.thinkingConfig.thinkingLevel, 'LOW');
    // A client cannot choose it.
    const client = await setup({ gemini: body => wrap(goodOutput(body)), body: { thinking_level: 'HIGH' } });
    assert.equal(client.res.status, 400);
  } finally {
    if (previous === undefined) delete process.env.REASON_THINKING_LEVEL; else process.env.REASON_THINKING_LEVEL = previous;
  }
});

test('modelNote: a one-word dream can be quoted whole on the Dream card; any shorter or other short quote still fails', async () => {
  const { modelNote } = await import('../../netlify/functions/lib/noteTemplate.mjs');
  const ranking = ['bca', 'aiml', 'stats', 'cyber'].map((id, i) => ({ id, pct: 90 - i }));
  const base = { before: ranking, written: { N7: 'I like maths' }, labels: { N7: 'genuine' }, dream: 'Statistician', dreamCourseId: 'stats', dreamSlotApplied: true, eligibleCourses: ranking.map(c => c.id) };
  const overall = 'You showed a few close directions, so compare what a normal week looks like in each.';
  const note = (quote, extra = []) => ({ courses: [{ course_id: 'stats', explanation: 'You enjoy this kind of work.', evidence: [{ quote }] }, ...extra], overall });
  assert.equal(modelNote(note('Statistician'), ranking, {}, base).accepted, true);
  assert.equal(modelNote(note('Statistic'), ranking, {}, base).rule, 'missing_dream_quote_evidence');
  const shortWritten = note('Statistician', [{ course_id: 'bca', explanation: 'You enjoy this.', evidence: [{ quote: 'like maths' }] }]);
  assert.equal(modelNote(shortWritten, ranking, {}, base).rule, 'invalid_evidence_quote');
});

// Review NOTE-FIX finding 1: the repair keeps 5 s of the browser's wait back for settlement, storage and the response.
test('the repair ends at least 5 s before the browser stops waiting, and is skipped under 15 s', async () => {
  const { repairTimeoutMs, REPAIR_WAIT_MARGIN_MS } = await import('../../netlify/functions/lib/waitBudget.mjs');
  assert.equal(REPAIR_WAIT_MARGIN_MS, 5000);
  assert.equal(repairTimeoutMs(10000, 46000), 31000, 'budget 46 s, 10 s used: 46 - 5 - 10');
  assert.equal(repairTimeoutMs(27000, 46000), 0, 'only 14 s would be left: skipped');
  assert.equal(repairTimeoutMs(5000, undefined), 40000, 'no browser budget: the per-call limit');
  assert.equal(repairTimeoutMs(30000, undefined), 20000, 'the 50 s request deadline');
});
