// Ticket #53: the "counsellor" mode (the default). Batch 1 = 4 questions, batch 2 = up to 6 follow-ups always
// requested after batch 1 succeeded; an unsure, timely batch 2 can add up to 5 more. Every question declares a dimension.
// Mocked provider and store only: no live Gemini call.
const test = require('node:test');
const assert = require('node:assert/strict');
const { payload, request, fakeStore, output, spend } = require('./fixtures.js');

const DIMENSIONS = ['interest', 'strength', 'values', 'work_style', 'lived_experience', 'doubt', 'admired_model'];
// A valid first batch: today's 3 choice + 1 written, each tagged with its own dimension.
const first = (dims = ['interest', 'strength', 'values', 'lived_experience'], over = {}) => {
  const out = output();
  out.questions.forEach((q, i) => { q.dimension = dims[i]; });
  return { ...out, ...over };
};
const TEXTS = [
  ['choice', 'Think of a school practical that went well. What did you do that others did not?'],
  ['choice', 'If two paths gave you the same marks, which one would feel worth the early mornings?'],
  ['choice', 'In your last group project, did you enjoy planning, doing your part or showing it?'],
  ['choice', 'Who at home has a job you have watched closely? What did you notice about their day?'],
  ['written', 'You said you do not want medicine. Is it the subject, the years of study or what others expect?'],
  ['written', 'Who do you follow online and quietly admire? What do they do that you respect?']
];
const DIMS2 = ['strength', 'values', 'work_style', 'lived_experience', 'doubt', 'admired_model'];
// Later batch (batch 2): ids Nb2c<i> / Nb2w<i>; counts choice + written; dims default to six different ones.
function second({ choice = 4, written = 2, dims = DIMS2, labels = { N7: 'genuine' }, texts = TEXTS } = {}) {
  const questions = [];
  let c = 0, w = 0;
  for (let i = 0; i < choice + written; i++) {
    const [kind, text] = i < choice ? texts.filter(t => t[0] === 'choice')[c] || ['choice', 'Spare choice question number ' + i + ' about the class trip'] : texts.filter(t => t[0] === 'written')[w] || ['written', 'Spare written question number ' + i + ' about the farewell'];
    if (i < choice) { c++; const id = `Nb2c${c}`; questions.push({ id, type: 'choice', text, dimension: dims[i],
      options: ['a', 'b', 'c'].map((l, k) => ({ id: id + l, text: `Option ${l} idea ${i} for ${['vfx', 'bcom', 'bba'][k]} fans`, w: { [['vfx', 'bcom', 'bba'][k]]: 3 } })) }); }
    else { w++; questions.push({ id: `Nb2w${w}`, type: 'written', text, dimension: dims[i] }); }
  }
  return { questions, labels, extra_courses: [], confident: true };
}
function setup({ replies, questionMode = 'counsellor', log, env } = {}) {
  const store = fakeStore(), money = spend(), seen = [], options = [];
  const queue = [...replies];
  const gemini = async (body, opt) => {
    seen.push(body); options.push(opt);
    const next = queue.shift();
    if (typeof next === 'function') return next(body, opt);
    if (next instanceof Error) throw next;
    return { output: next, tokensIn: 1000, tokensOut: 500 };
  };
  return import('../../netlify/functions/generate-section.mjs').then(({ createGenerateSectionHandler }) => ({
    store, money, seen, options, handler: createGenerateSectionHandler({ store, mode: 'ai', spend: money, gemini, ...(questionMode === 'unset' ? {} : { questionMode }), log: log || (() => {}) }) }));
}
const call = (handler, body) => handler(request(body));
const answersFor = (section) => Object.fromEntries(section.questions.filter(q => q.type === 'choice').map(q => [q.id, [q.options[0].id]]));
const writtenFor = (section) => Object.fromEntries(section.questions.filter(q => q.type === 'written').map(q => [q.id, 'I enjoyed making the school fest poster with my friends.']));
async function begin(ctx, body = payload()) { const res = await call(ctx.handler, body); assert.equal(res.status, 200); return res.json(); }
async function next(ctx, previous, extra = {}) {
  const res = await call(ctx.handler, { ai_session_id: previous.ai_session_id, section_answers: answersFor(previous.section), written: writtenFor(previous.section), ...extra });
  return { res, body: await res.json() };
}

// ---- Slice 3: the plan ----

test('the counsellor plan is 4 questions, then up to 6 follow-ups; missing confidence blocks batch 3', async () => {
  const { planFor } = await import('../../netlify/functions/lib/batches.mjs');
  const one = planFor({ mode: 'counsellor', index: 1 });
  assert.equal(one.needMore, false);
  assert.equal(one.followUp, true);
  assert.deepEqual(one.total, [4, 4]);
  assert.equal(one.legacyIds, true);
  assert.equal(one.minDistinctDimensions, 4);
  const two = planFor({ mode: 'counsellor', index: 2, asked: 4 });
  assert.deepEqual(two.total, [1, 6]);
  assert.equal(two.needMore, false);
  assert.equal(two.minDistinctDimensions, 4);
  assert.deepEqual(two.questionIds.slice(0, 2), ['Nb2c1', 'Nb2c2']);
  assert.equal(planFor({ mode: 'counsellor', index: 3, asked: 10 }), null);
  assert.equal(planFor({ mode: 'counsellor', index: 3, asked: 6 }), null, 'a third batch needs explicit uncertainty');
  assert.equal(planFor({ mode: 'counsellor', index: 2, asked: 15 }), null, 'the ceiling of 15 holds');
  assert.equal(planFor({ mode: 'adaptive', index: 1 }).minDistinctDimensions, undefined, 'older modes carry no dimensions');
});

// ---- Slice 4: the validator (dimensions and near-duplicates) ----

async function validate(output, plan, extra = {}) {
  const { validateGeneration } = await import('../../netlify/functions/lib/aiSchema.mjs');
  const fixed = fakeFallback();
  return validateGeneration(output, { candidates: [{ id: 'vfx' }, { id: 'bcom' }, { id: 'bba' }], subjectGroup: 'math', mathsAnswer: 'yes', written: plan.index === 2 ? { N7: 'I enjoyed making the school fest poster with my friends.' } : {}, prelabels: {}, fallback: fixed, plan, ...extra });
}
function fakeFallback() { return { questions: [{ id: 'N0', type: 'choice', text: 'Which of these sounds most like you?', options: [] }] }; }
const planOne = async () => (await import('../../netlify/functions/lib/batches.mjs')).planFor({ mode: 'counsellor', index: 1 });
const planTwo = async () => (await import('../../netlify/functions/lib/batches.mjs')).planFor({ mode: 'counsellor', index: 2, asked: 4 });
const rejects = async (promise, check) => { await assert.rejects(promise, e => e.name === 'InvalidOutput' && e.diagnosis?.check === check, check); };

test('every question must declare one dimension from the fixed list', async () => {
  assert.ok((await validate(first(), await planOne())).section.questions.every(q => DIMENSIONS.includes(q.dimension)), 'a valid batch keeps its dimensions');
  const missing = first(); delete missing.questions[2].dimension;
  await rejects(validate(missing, await planOne()), 'dimension');
  await rejects(validate(first(['interest', 'strength', 'values', 'career']), await planOne()), 'dimension');
  await rejects(validate(first(['interest', 'strength', 'values', 'INTEREST']), await planOne()), 'dimension');
});

test('the first batch of 4 must cover 4 different dimensions', async () => {
  await rejects(validate(first(['interest', 'interest', 'values', 'doubt']), await planOne()), 'dimension_repeat');
  assert.ok(await validate(first(['doubt', 'admired_model', 'work_style', 'interest']), await planOne()));
});

test('batch 2 of 6 must cover at least 4 different dimensions; 2 shared pairs are allowed, 3 distinct are not', async () => {
  const allowed = ['strength', 'strength', 'values', 'values', 'doubt', 'admired_model'];
  assert.ok(await validate(second({ dims: allowed }), await planTwo()), '4 distinct dimensions pass');
  await rejects(validate(second({ dims: ['strength', 'strength', 'values', 'values', 'doubt', 'doubt'] }), await planTwo()), 'dimension_repeat');
  await rejects(validate(second({ dims: ['strength', 'strength', 'strength', 'values', 'values', 'doubt'] }), await planTwo()), 'dimension_repeat');
  // A shorter follow-up batch cannot repeat at all: it needs min(4, n) distinct dimensions.
  await rejects(validate(second({ choice: 2, written: 1, dims: ['strength', 'strength', 'values'] }), await planTwo()), 'dimension_repeat');
  assert.ok(await validate(second({ choice: 2, written: 1, dims: ['strength', 'doubt', 'values'] }), await planTwo()));
});

test('a question that is a near-duplicate of an earlier one is rejected, whatever the earlier one was', async () => {
  const plan = await planTwo();
  const earlier = ['Think of a school practical that went well. What did you do that others in the group did not?'];
  await rejects(validate(second(), plan, { earlierTexts: earlier }), 'near_duplicate');
  // The same rule inside one batch: two questions that ask the same thing.
  const twice = second({ texts: [TEXTS[0], ['choice', 'Think of a practical at school that went well. What did you do that others did not?'], TEXTS[2], TEXTS[3], TEXTS[4], TEXTS[5]] });
  await rejects(validate(twice, plan), 'near_duplicate');
  // A different question set in the same scene is fine.
  assert.ok(await validate(second(), plan, { earlierTexts: ['At a school fest, which small task would you enjoy?', 'Your friend wants help with a phone game. What do you try?'] }));
});

// ---- Slice 5: the handler flow ----

test('batch 1 is today\'s 4 questions with a dimension each; batch 2 is requested without any need_more decision', async () => {
  const ctx = await setup({ replies: [first(), second()] });
  const one = await begin(ctx);
  assert.deepEqual(one.batch, { index: 1, more: true, asked: 4, max: 15 });
  assert.deepEqual(one.section.questions.map(q => q.id), ['N1', 'N2', 'N3', 'N7']);
  assert.deepEqual(one.closing.map(q => q.id), ['N0', 'N8']);
  assert.doesNotMatch(JSON.stringify(one), /dimension|need_more/, 'dimensions are for the server only');
  const schema = ctx.seen[0].generationConfig.responseJsonSchema;
  assert.equal(schema.required.includes('need_more'), false, 'no need_more gate in the counsellor mode');
  assert.deepEqual(schema.properties.questions.items.properties.dimension.enum, DIMENSIONS);
  assert.ok(schema.properties.questions.items.required.includes('dimension'));
  const row = await ctx.store.getAiSession(one.ai_session_id);
  assert.equal(row.questions.mode, 'counsellor');
  assert.equal(row.questions.closed, false);
  assert.deepEqual(row.questions.questions.filter(q => q.type).map(q => q.dimension).slice(0, 4), ['interest', 'strength', 'values', 'lived_experience'], 'the server keeps the dimensions');
  const { body, res } = await next(ctx, one);
  assert.equal(res.status, 200);
  assert.deepEqual(body.batch, { index: 2, more: false, asked: 10, max: 15 });
  assert.equal(body.section.questions.length, 6);
  const stored = await ctx.store.getAiSession(one.ai_session_id);
  assert.equal(stored.questions.closed, true);
  assert.equal(stored.questions.questions.filter(q => !['N0', 'N8'].includes(q.id)).length, 10);
  assert.equal(stored.fallback_reason, null);
  assert.deepEqual(ctx.money.settlements.length, 2, 'each batch has its own reservation');
});

test('both calls think at the maximum level, within a 40 s limit, with the pinned core untouched and the new rules separate', async () => {
  const ctx = await setup({ replies: [first(), second()] });
  const before = Date.now();
  const one = await begin(ctx);
  await next(ctx, one);
  const prompts = await import('../../netlify/functions/lib/aiPrompt.mjs');
  const config = await import('../../netlify/functions/lib/aiConfig.mjs');
  for (const [i, call] of ctx.seen.entries()) {
    assert.equal(call.generationConfig.thinkingConfig.thinkingLevel, 'LOW');
    assert.equal(call.generationConfig.maxOutputTokens, config.GENERATE_MAX_OUTPUT_TOKENS);
    const remaining = ctx.options[i].deadline - before;
    assert.ok(remaining > 39000 && remaining <= 41000, `deadline ${remaining} ms is about 40 s`);
    const parts = call.systemInstruction.parts.map(p => p.text);
    assert.ok(parts.some(p => p.startsWith(prompts.COUNSELLOR_CORE)), 'the pinned core is sent word for word');
    assert.ok(parts.includes(prompts.DIMENSION_RULE), 'the dimension rule is its own part');
    assert.doesNotMatch(parts.join('\n'), /need_more/);
  }
  const parts2 = ctx.seen[1].systemInstruction.parts.map(p => p.text);
  assert.ok(parts2.some(p => p.includes(prompts.COUNSELLOR_FOLLOWUP_TASK)), 'the batch-2 task is a separate part');
  assert.ok(!parts2.some(p => p.includes('Write exactly 3 choice')), 'batch 2 does not reuse the batch-1 task');
  // Batch 2 is written after reading the batch-1 answers.
  const seen = JSON.stringify(ctx.seen[1].contents);
  assert.match(seen, /At a school fest, which small task would you enjoy\?/);
  assert.match(seen, /I enjoyed making the school fest poster/);
  assert.equal(ctx.seen[1].generationConfig.responseJsonSchema.properties.questions.maxItems, 6);
  assert.equal(ctx.seen[1].generationConfig.responseJsonSchema.properties.questions.items.required.includes('dimension'), true);
});

test('the new prompt parts stay neutral: they never mention colleges, and they cite the dimensions and the follow-up rules', async () => {
  const prompts = await import('../../netlify/functions/lib/aiPrompt.mjs');
  for (const part of [prompts.DIMENSION_RULE, prompts.COUNSELLOR_FOLLOWUP_TASK, prompts.COUNSELLOR_QUESTION_RULES]) {
    assert.doesNotMatch(part, /\b(college|university|BVM|IIT|IIM|salary|fees|rank)\b/i);
  }
  for (const d of DIMENSIONS) assert.match(prompts.DIMENSION_RULE, new RegExp('\\b' + d + '\\b'));
  assert.match(prompts.DIMENSION_RULE, /at least 4 different|4 different/);
  assert.match(prompts.COUNSELLOR_FOLLOWUP_TASK, /earlier answers|answered/i);
  assert.match(prompts.COUNSELLOR_FOLLOWUP_TASK, /exactly 6|up to 6/);
  assert.notEqual(prompts.PROMPT_VERSION, 'handoff20-partB-2026-10-13.6', 'the prompt version moved');
  assert.match(prompts.PROMPT_VERSION_COUNSELLOR, /counsellor/);
});

test('the default is the counsellor mode when no mode is set', async () => {
  const saved = process.env.PERSONALISED_QUESTIONS_MODE;
  delete process.env.PERSONALISED_QUESTIONS_MODE;
  try {
    const ctx = await setup({ replies: [first()], questionMode: 'unset' });
    const one = await begin(ctx);
    assert.equal(one.batch.more, true, 'a follow-up batch is expected without any model decision');
    assert.equal((await ctx.store.getAiSession(one.ai_session_id)).questions.mode, 'counsellor');
  } finally { process.env.PERSONALISED_QUESTIONS_MODE = saved; }
});

test('the older modes are still selectable and unchanged: no dimension is asked for', async () => {
  for (const [questionMode, reply] of [['four', output()], ['adaptive', { ...output(), need_more: false, need_more_reason: '' }]]) {
    const ctx = await setup({ replies: [reply], questionMode });
    const one = await begin(ctx);
    assert.equal(one.section.questions.length, questionMode === 'four' ? 6 : 4, questionMode + ' keeps its own shape (four: the whole section; adaptive: batch 1 only)');
    assert.equal(JSON.stringify(ctx.seen[0]).includes('dimension'), false, questionMode + ' sends no dimension');
    assert.equal(ctx.seen[0].generationConfig.thinkingConfig.thinkingLevel, 'LOW', 'the thinking level is one setting for every mode');
  }
});

// ---- Slice 6: fallbacks, mid-sequence ----

test('an invalid batch 2 keeps batch 1: repeated dimensions, a near-duplicate, a timeout, a safety block and an error each close the section', async () => {
  const { ProviderTimeout, SafetyBlock } = await import('../../netlify/functions/lib/gemini.mjs');
  const repeated = second({ dims: ['strength', 'strength', 'values', 'values', 'doubt', 'doubt'] });
  const copy = second(); copy.questions[0].text = 'At a school fest, which small task would you enjoy most?';
  const cases = [['invalid_output', repeated], ['invalid_output', copy], ['timeout', new ProviderTimeout()], ['safety_block', new SafetyBlock()], ['error', new Error('provider detail')]];
  for (const [reason, reply] of cases) {
    const ctx = await setup({ replies: [first(), reply] });
    const one = await begin(ctx);
    const { res, body } = await next(ctx, one);
    assert.equal(res.status, 200, reason);
    assert.equal(body.batch.stopped, true, reason);
    assert.deepEqual(body.section.questions, []);
    const row = await ctx.store.getAiSession(one.ai_session_id);
    assert.equal(row.source, 'ai');
    assert.equal(row.fallback_reason, 'batch_stopped_' + reason);
    assert.equal(row.questions.questions.length, 6, 'batch 1 and the closing questions stay');
    assert.equal(row.questions.closed, true);
  }
  const cap = await setup({ replies: [first(), second()] });
  const one = await begin(cap);
  cap.money.reserve = async () => false;
  assert.equal((await next(cap, one)).body.batch.stopped, true);
  assert.equal(cap.seen.length, 1, 'the cap refuses before any call');
});

test('a hung first call falls back to the static bank after 40 s, and a hung second call closes the section after 40 s', async (t) => {
  const hang = () => new Promise(() => {});
  const tick = async (ctx, ms) => { for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r)); t.mock.timers.tick(ms); };
  t.mock.timers.enable({ apis: ['setTimeout'] });
  // First call hangs.
  const a = await setup({ replies: [hang] });
  const pending = call(a.handler, payload());
  await tick(a, 39000);
  let settled = false; pending.then(() => { settled = true; });
  for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r));
  assert.equal(settled, false, 'still waiting at 39 s');
  await tick(a, 1500);
  const res = await pending;
  const body = await res.json();
  assert.equal(body.batch, undefined, 'no batch state: the static bank');
  const row = await a.store.getAiSession(body.ai_session_id);
  assert.equal(row.source, 'fallback');
  assert.equal(row.fallback_reason, 'timeout');
  t.mock.timers.reset();
  // Second call hangs.
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const b = await setup({ replies: [first(), hang] });
  const one = await begin(b);
  const pendingNext = next(b, one);
  await tick(b, 41000);
  const { body: stopped } = await pendingNext;
  assert.equal(stopped.batch.stopped, true);
  assert.equal((await b.store.getAiSession(one.ai_session_id)).fallback_reason, 'batch_stopped_timeout');
  t.mock.timers.reset();
});

test('the continuation accepts the longer client wait budget and cuts the second call to what is left', async () => {
  const ctx = await setup({ replies: [first(), second()] });
  const one = await begin(ctx);
  const before = Date.now();
  const { res } = await next(ctx, one, { wait_budget_ms: 92000 });
  assert.equal(res.status, 200);
  assert.ok(ctx.options[1].deadline - before <= 40500, 'never longer than 40 s');
  const short = await setup({ replies: [first(), second()] });
  const s = await begin(short);
  const t0 = Date.now();
  await next(short, s, { wait_budget_ms: 12000 });
  assert.ok(short.options[1].deadline - t0 <= 10500, 'cut to the wait that is left minus the margin');
  const over = await setup({ replies: [first()] });
  const o = await begin(over);
  assert.equal((await next(over, o, { wait_budget_ms: 92001 })).res.status, 400);
});
