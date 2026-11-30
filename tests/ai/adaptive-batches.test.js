// Ticket #42: batched, adaptive personalised section. Mocked provider and store only.
const test = require('node:test');
const assert = require('node:assert/strict');
const { payload, request, fakeStore, output, spend } = require('./fixtures.js');

const MORE = 'Two close Courses are still hard to tell apart.';
// A first batch for the adaptive mode: today's 3 + 1, plus the decision.
const first = (over = {}) => ({ ...output(), need_more: true, need_more_reason: MORE, ...over });
const topics = ['a poster for the school fest', 'a scoreboard for sports day', 'a map for the class trip', 'a quiz for the science club',
  'a budget for the farewell', 'a playlist for the annual day', 'a photo wall for the library', 'a phone guide for a grandparent'];
// Later batch: ids Nb<batch>c<i> / Nb<batch>w<i>; options add a letter.
function later(batch, { choice = 2, written = 0, need_more = false, reason = MORE, labels = batch === 2 ? { N7: 'genuine' } : {} } = {}) {
  const questions = [];
  for (let i = 1; i <= choice; i++) questions.push({ id: `Nb${batch}c${i}`, type: 'choice',
    text: `For ${topics[(batch * 3 + i) % topics.length]}, which job would you take first?`,
    options: ['a', 'b', 'c'].map((l, k) => ({ id: `Nb${batch}c${i}${l}`, text: `Option ${l} about ${topics[(batch + i + k) % topics.length]}`, w: { [['vfx', 'bcom', 'bba'][k]]: 3 } })) });
  for (let i = 1; i <= written; i++) questions.push({ id: `Nb${batch}w${i}`, type: 'written',
    text: `Tell us about a time you helped with ${topics[(batch + i + 4) % topics.length]}.` });
  return { questions, labels, extra_courses: [], need_more, need_more_reason: reason, ...(batch === 2 ? { confident: !need_more } : {}) };
}
const call = (handler, body) => handler(request(body));
function setup({ replies, questionMode = 'adaptive', spendOverrides = {}, log } = {}) {
  const store = fakeStore(), money = spend(), seen = [];
  Object.assign(money, spendOverrides);
  const queue = [...replies];
  const gemini = async (body, options) => {
    seen.push(body);
    const next = queue.shift();
    if (typeof next === 'function') return next(body, options);
    if (next instanceof Error) throw next;
    return { output: next, tokensIn: 1000, tokensOut: 500 };
  };
  return import('../../netlify/functions/generate-section.mjs').then(({ createGenerateSectionHandler }) => ({
    store, money, seen, handler: createGenerateSectionHandler({ store, mode: 'ai', spend: money, gemini, ...(questionMode === 'unset' ? {} : { questionMode }), log: log || (() => {}) }) }));
}
const answersFor = (section) => Object.fromEntries(section.questions.filter(q => q.type === 'choice').map(q => [q.id, [q.options[0].id]]));
const writtenFor = (section) => Object.fromEntries(section.questions.filter(q => q.type === 'written').map(q => [q.id, 'I enjoyed making the school fest poster with my friends.']));
async function begin(ctx, body = payload()) {
  const res = await call(ctx.handler, body);
  assert.equal(res.status, 200);
  return res.json();
}
async function next(ctx, previous, extra = {}) {
  const res = await call(ctx.handler, { ai_session_id: previous.ai_session_id, section_answers: answersFor(previous.section),
    written: writtenFor(previous.section), ...extra });
  return { res, body: await res.json() };
}

test('adaptive mode asks the first batch with a need_more decision and keeps the closing questions apart', async () => {
  const ctx = await setup({ replies: [first()] });
  const body = await begin(ctx);
  assert.deepEqual(body.batch, { index: 1, more: true, asked: 4, max: 15 });
  assert.deepEqual(body.section.questions.map(q => q.type), ['choice', 'choice', 'choice', 'written']);
  assert.deepEqual(body.closing.map(q => q.id), ['N0', 'N8']);
  const row = await ctx.store.getAiSession(body.ai_session_id);
  assert.equal(row.source, 'ai');
  assert.equal(row.status, 'generated');
  assert.deepEqual(row.questions.questions.map(q => q.id), ['N1', 'N2', 'N3', 'N7', 'N0', 'N8']);
  assert.equal(row.questions.batches.length, 1);
  assert.equal(row.questions.closed, false);
  assert.equal(ctx.seen[0].generationConfig.responseJsonSchema.required.includes('need_more'), true);
  assert.doesNotMatch(JSON.stringify(body), /need_more|"w":/);
});

test('need_more without a reason is rejected, and the static bank is served', async () => {
  for (const bad of [first({ need_more_reason: '' }), first({ need_more_reason: '   ' }), (() => { const o = first(); delete o.need_more_reason; return o; })(),
    first({ need_more: 'yes' })]) {
    const ctx = await setup({ replies: [bad] });
    const body = await begin(ctx);
    const row = await ctx.store.getAiSession(body.ai_session_id);
    assert.equal(row.source, 'fallback');
    assert.equal(row.fallback_reason, 'invalid_output');
    assert.equal(body.batch, undefined);
  }
});

test('need_more false needs no reason text and closes the section at once', async () => {
  const ctx = await setup({ replies: [first({ need_more: false, need_more_reason: '' })] });
  const body = await begin(ctx);
  assert.deepEqual(body.batch, { index: 1, more: false, asked: 4, max: 15 });
  const row = await ctx.store.getAiSession(body.ai_session_id);
  assert.equal(row.questions.closed, true);
});

// ---- Slice 2: the next batch ----

test('the next batch is validated, appended before the closing questions, and spent on its own reservation', async () => {
  const ctx = await setup({ replies: [first(), later(2, { choice: 2, written: 1 })] });
  const one = await begin(ctx);
  const { res, body } = await next(ctx, one);
  assert.equal(res.status, 200);
  assert.deepEqual(body.batch, { index: 2, more: false, asked: 7, max: 15 });
  assert.deepEqual(body.section.questions.map(q => q.id), ['Nb2c1', 'Nb2c2', 'Nb2w1']);
  assert.equal(body.closing, undefined);
  const row = await ctx.store.getAiSession(one.ai_session_id);
  assert.deepEqual(row.questions.questions.map(q => q.id), ['N1', 'N2', 'N3', 'N7', 'Nb2c1', 'Nb2c2', 'Nb2w1', 'N0', 'N8']);
  assert.equal(row.questions.closed, true);
  assert.equal(row.status, 'generated');
  assert.equal(row.tokens_in, 2000);
  assert.equal(row.cost_inr, 0.525);
  assert.deepEqual(ctx.money.settlements, [[6, 0.2625], [6, 0.2625]]);
  // The model sees what the student answered in the first batch, not only the fixed quiz.
  const seen = JSON.stringify(ctx.seen[1].contents);
  assert.match(seen, /At a school fest, which small task would you enjoy\?/);
  assert.match(seen, /I enjoyed making the school fest poster/);
  assert.equal(ctx.seen[1].generationConfig.responseJsonSchema.properties.questions.maxItems, 6);
  assert.doesNotMatch(JSON.stringify(ctx.seen[1].systemInstruction), /exactly 3 choice/);
});

test('an invalid second batch is rejected without discarding the valid first batch', async () => {
  const bad = later(2, { choice: 2 });
  bad.questions[0].text = 'See https://example.com and pick one';
  const events = [];
  // Batch repair 2026-11-02: the bad batch gets one repair, which is just as bad.
  const ctx = await setup({ replies: [first(), bad, bad], log: e => events.push(e) });
  const one = await begin(ctx);
  const { res, body } = await next(ctx, one);
  assert.equal(res.status, 200);
  assert.deepEqual(body.section.questions, []);
  assert.deepEqual(body.batch, { index: 1, more: false, asked: 4, max: 15, stopped: true });
  const row = await ctx.store.getAiSession(one.ai_session_id);
  assert.equal(row.source, 'ai');
  assert.equal(row.fallback_reason, 'batch_stopped_invalid_output');
  assert.deepEqual(row.questions.questions.map(q => q.id), ['N1', 'N2', 'N3', 'N7', 'N0', 'N8']);
  assert.equal(row.questions.closed, true);
  assert.deepEqual(row.section_answers, answersFor(one.section));
  assert.deepEqual(ctx.money.settlements, [[6, 0.2625], [6, 0.2625], [6, 0.2625]], 'the rejected batch and its repair are each billed on their own reservation');
  assert.equal(ctx.seen.length, 3, 'exactly one repair');
  assert.doesNotMatch(JSON.stringify(events), /example.com/);
  const again = await next(ctx, one);
  assert.equal(again.res.status, 409);
});

test('every batch is checked with the existing rules: ids, weights, text limits, banned words, student world', async () => {
  const cases = {
    'unknown course': b => { b.questions[0].options[0].w = { invented: 3 }; },
    'three courses': b => { b.questions[0].options[0].w = { vfx: 3, bcom: 2, bba: 1 }; },
    'reused id': b => { b.questions[1].id = 'Nb2c1'; },
    'first batch id': b => { b.questions[0].id = 'N2'; b.questions[0].options.forEach((o, i) => { o.id = 'N2' + 'abc'[i]; }); },
    'other batch id': b => { b.questions[0].id = 'Nb3c1'; },
    'banned word': b => { b.questions[0].options[0].text = 'Study at a college of your choice'; },
    'too long': b => { b.questions[0].text = 'x '.repeat(100); },
    'non-latin': b => { b.questions[0].text = 'ഏത് ജോലി ഇഷ്ടം'; },
    'markup': b => { b.questions[0].text = '<b>Pick</b> one'; },
    'extra courses in a later batch': b => { b.extra_courses = [{ course_id: 'bca', answer_id: 'N7', quote: 'x y z' }]; },
    'unknown key': b => { b.pick = {}; },
    'too many questions': b => { Object.assign(b, later(2, { choice: 6, written: 1 })); },
    'two options only': b => { b.questions[0].options.length = 2; },
    'too many written': b => { Object.assign(b, later(2, { choice: 1, written: 3 })); }
  };
  const control = await setup({ replies: [first(), later(2, { choice: 2 })] });
  const started = await begin(control);
  assert.equal((await next(control, started)).body.batch.stopped, undefined, 'the unchanged batch is accepted');
  for (const [name, change] of Object.entries(cases)) {
    const batch = later(2, { choice: 2 });
    change(batch);
    const ctx = await setup({ replies: [first(), batch] });
    const one = await begin(ctx);
    const { body } = await next(ctx, one);
    assert.equal(body.batch.stopped, true, name);
    const row = await ctx.store.getAiSession(one.ai_session_id);
    assert.equal(row.fallback_reason, 'batch_stopped_invalid_output', name);
    assert.equal(row.questions.questions.length, 6, name);
  }
});

test('need_more without a reason is rejected in a later batch too, and an empty batch cannot ask for more', async () => {
  for (const bad of [later(2, { need_more: true, reason: '' }), later(2, { choice: 0, need_more: true }), { ...later(2), need_more_reason: undefined }]) {
    const ctx = await setup({ replies: [first(), bad] });
    const one = await begin(ctx);
    const { body } = await next(ctx, one);
    assert.equal(body.batch.stopped, true);
  }
});

test('"sure now" ends the section: no questions and need_more false is accepted', async () => {
  const ctx = await setup({ replies: [first(), later(2, { choice: 0, need_more: false, reason: '' })] });
  const one = await begin(ctx);
  const { body } = await next(ctx, one);
  assert.deepEqual(body.batch, { index: 2, more: false, asked: 4, max: 15 });
  assert.deepEqual(body.section.questions, []);
  const row = await ctx.store.getAiSession(one.ai_session_id);
  assert.equal(row.questions.closed, true);
  assert.equal(row.fallback_reason, null);
});

// ---- Slice 3: the 10-question ceiling, batch limit, mid-sequence failures ----

test('never more than 15 questions: oversized batch is refused, 4 + 6 + 5 closes the section', async () => {
  const over = await setup({ replies: [first(), later(2, { choice: 6, written: 1 })] });
  const a = await begin(over);
  assert.equal((await next(over, a)).body.batch.stopped, true, '4 + 7 is refused');
  const exact = await setup({ replies: [first(), later(2, { choice: 5, written: 1, need_more: true }), later(3, { choice: 5, labels: { Nb2w1: 'genuine' }, need_more: true })] });
  const b = await begin(exact);
  const second = await next(exact, b);
  assert.deepEqual(second.body.batch, { index: 2, more: true, asked: 10, max: 15 });
  const third = await next(exact, second.body);
  assert.deepEqual(third.body.batch, { index: 3, more: false, asked: 15, max: 15 }, 'need_more is ignored at the ceiling');
  const row = await exact.store.getAiSession(b.ai_session_id);
  assert.equal(row.questions.questions.filter(q => !['N0', 'N8'].includes(q.id)).length, 15);
  assert.equal(row.questions.closed, true);
  assert.equal((await next(exact, third.body)).res.status, 409, 'no sixteenth question can be requested');
  assert.equal(exact.seen.length, 3, 'the provider is not called again');
  assert.equal(exact.money.settlements.length, 3);
});

test('at most 3 batches: 4, then 3, then 3 reaches 10; a 4th batch is never requested', async () => {
  const ctx = await setup({ replies: [first(), later(2, { choice: 3, need_more: true, labels: { N7: 'genuine' } }), later(3, { choice: 2, written: 1, need_more: true })] });
  const a = await begin(ctx);
  const b = await next(ctx, a);
  assert.deepEqual(b.body.batch, { index: 2, more: true, asked: 7, max: 15 });
  const c = await next(ctx, b.body);
  assert.deepEqual(c.body.batch, { index: 3, more: false, asked: 10, max: 15 });
  assert.equal(c.body.section.questions.length, 3);
  const row = await ctx.store.getAiSession(a.ai_session_id);
  assert.equal(row.questions.batches.length, 3);
  assert.equal((await next(ctx, c.body)).res.status, 409);
  // Three single-question batches also stop at the batch limit, well under 10 questions.
  const small = await setup({ replies: [first(), later(2, { choice: 1, need_more: true }), later(3, { choice: 1, need_more: true })] });
  const s1 = await begin(small), s2 = await next(small, s1), s3 = await next(small, s2.body);
  assert.deepEqual(s3.body.batch, { index: 3, more: false, asked: 6, max: 15 });
});

test('mid-sequence failures close the section and keep the validated batch: timeout, safety block, error, cap, short wait', async () => {
  const { ProviderTimeout, SafetyBlock } = await import('../../netlify/functions/lib/gemini.mjs');
  const cases = [['timeout', () => new ProviderTimeout()], ['safety_block', () => new SafetyBlock()], ['error', () => new Error('secret-provider-message')]];
  for (const [reason, make] of cases) {
    const events = [];
    const ctx = await setup({ replies: [first(), make()], log: e => events.push(e) });
    const a = await begin(ctx);
    const { res, body } = await next(ctx, a);
    assert.equal(res.status, 200, reason);
    assert.equal(body.batch.stopped, true, reason);
    const row = await ctx.store.getAiSession(a.ai_session_id);
    assert.equal(row.source, 'ai', reason);
    assert.equal(row.fallback_reason, 'batch_stopped_' + reason);
    assert.equal(row.questions.closed, true);
    assert.equal(row.questions.questions.length, 6);
    assert.equal(row.status, 'generated');
    assert.doesNotMatch(JSON.stringify(events), /secret-provider-message/);
  }
  const cap = await setup({ replies: [first(), later(2)] });
  const a = await begin(cap);
  cap.money.reserve = async () => false;
  const { body } = await next(cap, a);
  assert.equal(body.batch.stopped, true);
  assert.equal(cap.seen.length, 1, 'no provider call when the cap refuses the reservation');
  assert.equal(cap.money.settlements.length, 1, 'nothing is reserved or settled for the refused batch');
  assert.equal((await cap.store.getAiSession(a.ai_session_id)).fallback_reason, 'batch_stopped_cap');
  const short = await setup({ replies: [first(), later(2)] });
  const s = await begin(short);
  const res = await next(short, s, { wait_budget_ms: 4000 });
  assert.equal(res.body.batch.stopped, true);
  assert.equal(short.seen.length, 1, 'too little of the 20 s wait left: no second call');
  assert.equal((await short.store.getAiSession(s.ai_session_id)).fallback_reason, 'batch_stopped_budget');
});

test('each batch gets its own 40-second budget, cut by what is left of the client wait', async (t) => {
  const budgets = [];
  const ctx = await setup({ replies: [first(), (body, options) => { budgets.push(options.deadline - Date.now()); return { output: later(2), tokensIn: 100, tokensOut: 100 }; }] });
  const a = await begin(ctx);
  const res = await next(ctx, a, { wait_budget_ms: 9000 });
  assert.equal(res.body.batch.stopped, undefined);
  assert.ok(budgets[0] <= 7000 && budgets[0] > 6000, 'wait 9 s minus the 2 s margin: ' + budgets[0]);
  const full = await setup({ replies: [first(), (body, options) => { budgets.push(options.deadline - Date.now()); return { output: later(2), tokensIn: 100, tokensOut: 100 }; }] });
  await next(full, await begin(full));
  assert.ok(budgets[1] <= 40000 && budgets[1] > 39000, 'full wait: 40 s: ' + budgets[1]);
});

test('a slow second batch is aborted at its own 40 seconds and the first batch survives', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: new Date('2026-10-13T00:00:00Z') });
  const ctx = await setup({ replies: [first(), (body, options) => new Promise(resolve => setTimeout(() => resolve({ output: later(2), tokensIn: 100, tokensOut: 100 }), 60000))] });
  const a = await begin(ctx);
  const pending = next(ctx, a);
  for (let i = 0; i < 80; i++) await Promise.resolve();
  t.mock.timers.tick(40000);
  const { body } = await pending;
  assert.equal(body.batch.stopped, true);
  assert.equal((await ctx.store.getAiSession(a.ai_session_id)).fallback_reason, 'batch_stopped_timeout');
  assert.deepEqual(ctx.money.settlements, [[6, 0.2625], [6, 6]], 'the full estimate is kept once for the aborted call');
});

// ---- Slice 4: "all 10 at once" and the unchanged default ----

function ten({ choice = 7, written = 3 } = {}) {
  const questions = [];
  for (let i = 1; i <= choice; i++) questions.push({ id: `Nb1c${i}`, type: 'choice', text: `For ${topics[i % topics.length]}, which job would you take first?`,
    options: ['a', 'b', 'c'].map((l, k) => ({ id: `Nb1c${i}${l}`, text: `Option ${l} about ${topics[(i + k + 2) % topics.length]}`, w: { [['vfx', 'bcom', 'bba'][k]]: 3 } })) });
  for (let i = 1; i <= written; i++) questions.push({ id: `Nb1w${i}`, type: 'written', text: `Tell us about a time you helped with ${topics[(i + 4) % topics.length]}.` });
  return { questions, labels: {}, extra_courses: [] };
}

test('ten mode asks 7 choice + 3 written in one call and nothing more can be requested', async () => {
  const ctx = await setup({ questionMode: 'ten', replies: [ten(), later(2)] });
  const body = await begin(ctx);
  assert.deepEqual(body.batch, { index: 1, more: false, asked: 10, max: 15 });
  assert.equal(body.section.questions.length, 10);
  assert.deepEqual(body.closing.map(q => q.id), ['N0', 'N8']);
  assert.equal(ctx.seen.length, 1);
  const schema = ctx.seen[0].generationConfig.responseJsonSchema;
  assert.equal(schema.properties.questions.maxItems, 10);
  assert.equal(schema.required.includes('need_more'), false);
  assert.match(JSON.stringify(ctx.seen[0].systemInstruction), /exactly 7 choice/);
  const row = await ctx.store.getAiSession(body.ai_session_id);
  assert.equal(row.questions.closed, true);
  assert.equal((await next(ctx, body)).res.status, 409);
  assert.equal(ctx.seen.length, 1);
  assert.deepEqual(ctx.money.settlements, [[6, 0.2625]]);
});

test('ten mode: 11 questions, 6 choice + 4 written, or a need_more field are all refused, and the bank is served', async () => {
  for (const bad of [ten({ choice: 8, written: 3 }), ten({ choice: 6, written: 4 }), ten({ choice: 7, written: 2 }), { ...ten(), need_more: false, need_more_reason: '' }]) {
    const ctx = await setup({ questionMode: 'ten', replies: [bad] });
    const body = await begin(ctx);
    const row = await ctx.store.getAiSession(body.ai_session_id);
    assert.equal(row.source, 'fallback');
    assert.equal(row.fallback_reason, 'invalid_output');
    assert.equal(body.batch, undefined);
  }
});

test('the four mode is exactly the old single call: no batch fields, today\'s schema and prompt version, and continuation is refused', async () => {
  const { runtimePersonalisedMode } = await import('../../netlify/functions/lib/aiConfig.mjs');
  assert.equal(runtimePersonalisedMode(null), 'counsellor', '#53 made counsellor the default (null: not the env, which the fixtures set to four)');
  assert.equal(runtimePersonalisedMode('bogus'), 'counsellor');
  assert.equal(runtimePersonalisedMode('four'), 'four');
  assert.equal(runtimePersonalisedMode('adaptive'), 'adaptive');
  assert.equal(runtimePersonalisedMode('ten'), 'ten');
  const { GENERATE_SCHEMA } = await import('../../netlify/functions/lib/aiSchema.mjs');
  const { PROMPT_VERSION, generateInstruction, ID_FORMAT_RULE } = await import('../../netlify/functions/lib/aiPrompt.mjs');
  for (const questionMode of ['unset', 'four']) {
    const ctx = await setup({ questionMode, replies: [output()] });
    const body = await begin(ctx);
    assert.deepEqual(Object.keys(body).filter(key => key !== 'thinking').sort(), ['ai_session_id', 'section'], 'ticket #54 adds only the optional thinking list');
    assert.deepEqual(body.section.questions.map(q => q.type), ['choice', 'choice', 'choice', 'choice', 'written', 'written']);
    assert.deepEqual(ctx.seen[0].generationConfig.responseJsonSchema, GENERATE_SCHEMA);
    assert.deepEqual(ctx.seen[0].systemInstruction.parts.slice(0, 2).map(p => p.text), [generateInstruction, ID_FORMAT_RULE]);
    const row = await ctx.store.getAiSession(body.ai_session_id);
    assert.equal(row.prompt_version, PROMPT_VERSION);
    assert.equal(row.questions.batches, undefined);
    assert.equal((await next(ctx, body)).res.status, 409);
    assert.equal(ctx.seen.length, 1);
  }
  // The default still refuses model replies that carry the batch fields.
  const ctx = await setup({ questionMode: 'unset', replies: [first()] });
  const body = await begin(ctx);
  assert.equal((await ctx.store.getAiSession(body.ai_session_id)).fallback_reason, 'invalid_output');
});

test('a client cannot pick the mode or skip ahead: unknown keys, wrong answers and other sessions are refused', async () => {
  const ctx = await setup({ replies: [first(), later(2)] });
  const a = await begin(ctx);
  const post = (extra) => call(ctx.handler, { ai_session_id: a.ai_session_id, section_answers: answersFor(a.section), written: writtenFor(a.section), ...extra });
  assert.equal((await post({ question_mode: 'ten' })).status, 400);
  assert.equal((await post({ wait_budget_ms: 99999 })).status, 400);
  assert.equal((await post({ section_answers: {} })).status, 400);
  assert.equal((await post({ section_answers: { ...answersFor(a.section), N1: ['nope'] } })).status, 400);
  assert.equal((await call(ctx.handler, { ai_session_id: 'f'.repeat(8) + '-aaaa-4aaa-8aaa-' + 'a'.repeat(12), section_answers: {} })).status, 404);
  assert.equal(ctx.seen.length, 1);
  assert.equal((await ctx.store.getAiSession(a.ai_session_id)).status, 'generated');
});

// ---- Slice 5: scoring the finished section ----

async function reasonWith(ctx, id, extra, mode = 'off') {
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  const handler = createReasonHandler({ store: ctx.store, mode, spend: ctx.money, gemini: ctx.reasonGemini, log: () => {} });
  const res = await handler(new Request('http://localhost/reason', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ai_session_id: id, ...extra }) }));
  return { res, body: await res.json() };
}
const allAnswers = (...sections) => Object.assign({}, ...sections.map(answersFor));

test('reason accepts the answers to every batch plus the closing questions, and scores them', async () => {
  const ctx = await setup({ replies: [first(), later(2, { choice: 2, written: 1 })] });
  const a = await begin(ctx), b = await next(ctx, a);
  const closingChoice = a.closing.filter(q => q.type === 'choice');
  const section_answers = { ...allAnswers(a.section, b.body.section), ...Object.fromEntries(closingChoice.map(q => [q.id, [q.options[0].id]])) };
  const written = { ...writtenFor(a.section), ...writtenFor(b.body.section), N8: 'My cousin thinks I should study this.' };
  const { res, body } = await reasonWith(ctx, a.ai_session_id, { section_answers, written });
  assert.equal(res.status, 200, JSON.stringify(body));
  assert.equal(body.ranking.length >= 3, true);
  const row = await ctx.store.getAiSession(a.ai_session_id);
  assert.equal(row.status, 'reasoned');
  assert.deepEqual(Object.keys(row.section_answers).sort(), Object.keys(section_answers).sort());
  // A missing batch answer is refused, as a missing answer always was.
  const ctx2 = await setup({ replies: [first(), later(2, { choice: 2, written: 1 })] });
  const a2 = await begin(ctx2), b2 = await next(ctx2, a2);
  const partial = { ...answersFor(a2.section), ...Object.fromEntries(closingChoice.map(q => [q.id, [q.options[0].id]])) };
  assert.equal((await reasonWith(ctx2, a2.ai_session_id, { section_answers: partial, written: writtenFor(a2.section) })).res.status, 400);
});

test('a student who stops early reports batches_seen; later batches are dropped and the closing questions still count', async () => {
  const ctx = await setup({ replies: [first(), later(2, { choice: 2, need_more: true })] });
  const a = await begin(ctx), b = await next(ctx, a);
  assert.equal(b.body.batch.more, true);
  const closingChoice = a.closing.filter(q => q.type === 'choice');
  const section_answers = { ...answersFor(a.section), ...Object.fromEntries(closingChoice.map(q => [q.id, [q.options[0].id]])) };
  const bad = await reasonWith(ctx, a.ai_session_id, { section_answers, written: writtenFor(a.section), batches_seen: 3 });
  assert.equal(bad.res.status, 400);
  const { res } = await reasonWith(ctx, a.ai_session_id, { section_answers, written: writtenFor(a.section), batches_seen: 1 });
  assert.equal(res.status, 200);
  const row = await ctx.store.getAiSession(a.ai_session_id);
  assert.deepEqual(row.questions.questions.map(q => q.id), ['N1', 'N2', 'N3', 'N7', 'N0', 'N8']);
  assert.equal(row.questions.batches.length, 1);
  // batches_seen means nothing for a section that was never batched.
  const plain = await setup({ questionMode: 'unset', replies: [output()] });
  const p = await begin(plain);
  assert.equal((await reasonWith(plain, p.ai_session_id, { section_answers: {}, batches_seen: 1 })).res.status, 400);
});

test('reason waits out a batch that is still being prepared instead of discarding the student\'s answers', async () => {
  const ctx = await setup({ replies: [first()] });
  const a = await begin(ctx);
  ctx.store.claimAiSession(a.ai_session_id, 'batching:other');
  await new Promise(r => setTimeout(r, 0));
  const { res, body } = await reasonWith(ctx, a.ai_session_id, { section_answers: answersFor(a.section) });
  assert.equal(res.status, 409);
  assert.equal(body.error, 'Session busy');
});

test('the AI reason call sees every batch\'s questions and answers, and labels only the answers it has not seen', async () => {
  const ctx = await setup({ replies: [first(), later(2, { choice: 1, written: 1 })] });
  const a = await begin(ctx), b = await next(ctx, a);
  let received;
  ctx.reasonGemini = async (body) => { received = JSON.stringify(body.contents); return { output: { labels: { Nb2w1: 'genuine', N8: 'vague' }, adjustments: [], note: 'You like making things for school events.' }, tokensIn: 10, tokensOut: 10 }; };
  const closingChoice = a.closing.filter(q => q.type === 'choice');
  const section_answers = { ...allAnswers(a.section, b.body.section), ...Object.fromEntries(closingChoice.map(q => [q.id, [q.options[0].id]])) };
  const written = { ...writtenFor(a.section), ...writtenFor(b.body.section), N8: 'No one.' };
  const { res } = await reasonWith(ctx, a.ai_session_id, { section_answers, written }, 'ai');
  assert.equal(res.status, 200);
  const row = await ctx.store.getAiSession(a.ai_session_id);
  assert.equal(row.reason_source, 'ai');
  assert.equal(row.labels.Nb2w1, 'genuine');
  assert.match(received, /Nb2c1/);
  assert.match(received, /Tell us about a time you helped with/);
});

test('the batch path carries the Strongest subjects, like the first call', async () => {
  const body = payload();
  body.strongest_subjects = ['physics'];
  body.enjoyed_subject = 'physics';
  const ctx = await setup({ replies: [first(), later(2, { choice: 1 })] });
  const one = await begin(ctx, body);
  await next(ctx, one);
  for (const seen of ctx.seen) assert.match(JSON.stringify(seen.contents), /strongest_subjects.*physics/);
});
