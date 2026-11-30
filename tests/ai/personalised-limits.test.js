const test = require('node:test');
const assert = require('node:assert/strict');
const { payload, request, fakeStore, output, spend, note } = require('./fixtures.js');
const first = () => { const o = output(); o.questions.forEach((q, i) => { q.dimension = ['interest', 'strength', 'values', 'doubt'][i]; }); return o; };
const answers = section => Object.fromEntries(section.questions.filter(q => q.type === 'choice').map(q => [q.id, [q.options[0].id]]));
async function context(replies) {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const store = fakeStore(), money = spend(); let clock = Date.parse('2026-10-31T00:00:00Z'), calls = 0;
  const ctx = { store, money, tick: ms => { clock += ms; }, calls: () => calls };
  ctx.handler = createGenerateSectionHandler({ store, mode: 'ai', questionMode: 'counsellor', spend: money, now: () => clock,
    log: () => {}, gemini: async () => { calls++; const value = replies ? replies.shift() : first(); if (value instanceof Error) throw value; return { output: value, tokensIn: 100, tokensOut: 100 }; } });
  ctx.begin = async (extra = {}) => (await ctx.handler(request({ ...payload(), ...extra }))).json();
  return ctx;
}

test('counsellor batch 3 needs uncertainty, room and less than fourteen minutes', async () => {
  const { planFor } = await import('../../netlify/functions/lib/batches.mjs');
  const base = { mode: 'counsellor', index: 3, asked: 10, confident: false, elapsedMs: 839999 };
  assert.deepEqual(planFor(base)?.total, [1, 5]);
  for (const change of [{ confident: true }, { confident: undefined }, { asked: 15 }, { elapsedMs: 840000 }]) {
    assert.equal(planFor({ ...base, ...change }), null);
  }
  assert.deepEqual(planFor({ ...base, asked: 14 })?.total, [1, 1]);
});

test('fake-provider failures give a deterministic result without another batch or call', async () => {
  const { ProviderTimeout } = await import('../../netlify/functions/lib/gemini.mjs');
  // Batch repair 2026-11-02: invalid output gets exactly one repair (here just as invalid); a timeout gets none.
  for (const replies of [[new ProviderTimeout()], [{ invalid: true }, { invalid: true }]]) {
    const expected = replies.length, ctx = await context(replies);
    assert.equal((await ctx.begin()).deterministic, true);
    assert.equal(ctx.calls(), expected);
  }
  const cap = await context(); cap.money.reserve = async () => false;
  assert.equal((await cap.begin()).deterministic, true);
  assert.equal(cap.calls(), 0);
});

test('an unsure second batch permits a third; confident or late decisions close after batch 2', async () => {
  const later = (index, confident) => ({ questions: [{ id: `Nb${index}w1`, type: 'written', dimension: 'values',
    text: index === 2 ? 'What would make you proud of your work at the end of a week?' : 'Whose daily work feels closest to the life you want?' }],
    labels: {}, extra_courses: [], ...(index === 2 ? { confident } : {}) });
  for (const [confident, elapsed_ms, more] of [[false, 839999, true], [true, 1, false], [false, 840000, false]]) {
    const ctx = await context([first(), later(2, confident), later(3)]), one = await ctx.begin();
    const two = await (await ctx.handler(request({ ai_session_id: one.ai_session_id, section_answers: answers(one.section), elapsed_ms }))).json();
    assert.equal(two.batch.more, more);
    if (more) {
      const three = await (await ctx.handler(request({ ai_session_id: one.ai_session_id, section_answers: {}, elapsed_ms }))).json();
      assert.equal(three.batch.index, 3); assert.equal(three.batch.more, false); assert.equal(ctx.calls(), 3);
    }
  }
});

const batchTwo = () => ({ questions: [{ id: 'Nb2w1', type: 'written', dimension: 'values', text: 'What would make you proud of your work at the end of a week?' }], labels: {}, extra_courses: [], confident: true });
test('no time limit: a first batch after an hour and a session an hour old still get AI questions', async () => {
  const initial = await context();
  const late = await initial.begin({ elapsed_ms: 3600000 });
  assert.notEqual(late.deterministic, true);
  assert.equal(initial.calls(), 1);
  const ctx = await context([first(), batchTwo()]), one = await ctx.begin({ elapsed_ms: 0 });
  ctx.tick(3600000);
  const response = await ctx.handler(request({ ai_session_id: one.ai_session_id, section_answers: answers(one.section), elapsed_ms: 0 }));
  assert.equal(response.status, 200);
  const two = await response.json();
  assert.notEqual(two.deterministic, true);
  assert.equal(two.batch.index, 2);
  assert.equal(ctx.calls(), 2);
});

test('elapsed milliseconds reject malformed values; a day-long elapsed time still gets batch 2', async () => {
  for (const elapsed_ms of [-1, 1.5, '1200000', null, 9007199254740992]) {
    const ctx = await context();
    assert.equal((await ctx.handler(request({ ...payload(), elapsed_ms }))).status, 400);
    assert.equal(ctx.calls(), 0);
  }
  const ctx = await context([first(), batchTwo()]), one = await ctx.begin({ elapsed_ms: 0 });
  const response = await ctx.handler(request({ ai_session_id: one.ai_session_id, section_answers: answers(one.section), elapsed_ms: 86400000 }));
  const two = await response.json();
  assert.notEqual(two.deterministic, true);
  assert.equal(two.batch.more, false, 'only batch 3 is time-gated (fourteen minutes)');
  assert.equal(ctx.calls(), 2);
});

test('batch 2 requires a boolean confidence decision, without changing question weights', async () => {
  const { planFor } = await import('../../netlify/functions/lib/batches.mjs');
  const { generateSchemaFor, validateGeneration } = await import('../../netlify/functions/lib/aiSchema.mjs');
  const plan = planFor({ mode: 'counsellor', index: 2, asked: 4 });
  assert.ok(generateSchemaFor(plan).required.includes('confident'));
  const q = { id: 'Nb2w1', type: 'written', text: 'What kind of task makes you lose track of time?', dimension: 'interest' };
  const context = { plan, candidates: [], subjectGroup: 'math', written: {}, prelabels: {} };
  for (const confident of [false, true]) {
    const result = validateGeneration({ questions: [q], labels: {}, extra_courses: [], confident }, context);
    assert.equal(result.confident, confident);
    assert.deepEqual(result.section.questions[0], { ...q, allowOther: true });
  }
  for (const confident of [undefined, null, 'false', 0]) {
    assert.throws(() => validateGeneration({ questions: [q], labels: {}, extra_courses: [], confident }, context), { name: 'InvalidOutput' });
  }
});

// HANDOFF-49 (#82): a rejected batch 2 no longer switches the whole session off. Only a safety
// block, the spend cap or the quiz time limit make it deterministic (see tests/ai/handoff49-fixes.test.js).
test('a failed other-reason continuation keeps the session AI: the reason call still runs', async () => {
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  const ctx = await context([first(), { invalid: true }]), one = await ctx.begin();
  const stopped = await ctx.handler(request({ ai_session_id: one.ai_session_id, section_answers: answers(one.section) }));
  assert.equal((await stopped.json()).deterministic, false, 'the result flag matches the session: not deterministic');
  const row = await ctx.store.getAiSession(one.ai_session_id);
  assert.equal(row.fallback_reason, 'batch_stopped_invalid_output', 'the section still closes with what is valid');
  const reason = createReasonHandler({ store: ctx.store, mode: 'ai', spend: ctx.money,
    gemini: async () => ({ output: { labels: {}, adjustments: [], note }, tokensIn: 100, tokensOut: 100 }), log: () => {} });
  const response = await reason(request({ ai_session_id: one.ai_session_id, section_answers: answers(row.questions) }));
  assert.equal(response.status, 200);
  const saved = await ctx.store.getAiSession(one.ai_session_id);
  assert.equal(saved.reason_source, 'ai', 'the reason call still reaches the provider after failed batch 2');
});

test('a failed continuation whose failure kind closes the AI path cannot trigger another provider call', async () => {
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  const { SafetyBlock } = await import('../../netlify/functions/lib/gemini.mjs');
  const ctx = await context([first(), new SafetyBlock()]), one = await ctx.begin();
  await ctx.handler(request({ ai_session_id: one.ai_session_id, section_answers: answers(one.section) }));
  const row = await ctx.store.getAiSession(one.ai_session_id);
  const reason = createReasonHandler({ store: ctx.store, mode: 'ai', spend: ctx.money,
    gemini: () => { throw new Error('Must not call the provider after failure'); }, log: () => {} });
  const response = await reason(request({ ai_session_id: one.ai_session_id, section_answers: answers(row.questions) }));
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).ranking, row.ranking);
});

test('all selectable batch paths remain within fifteen AI questions', async () => {
  const { planFor } = await import('../../netlify/functions/lib/batches.mjs');
  for (const mode of ['counsellor', 'adaptive', 'ten', 'four']) {
    const walk = (index, asked) => {
      const plan = planFor({ mode, index, asked, confident: false, elapsedMs: 0 });
      if (!plan) return;
      for (let n = plan.total[0]; n <= plan.total[1]; n++) {
        assert.ok(asked + n <= 15, `${mode} batch ${index}: ${asked} + ${n}`);
        walk(index + 1, asked + n);
      }
    };
    walk(1, 0);
  }
});
