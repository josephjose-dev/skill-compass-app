// Ticket #54: "I'm not sure yet" is saved as skipped (never as text), and Stream thinking answers are saved on the Response.
// In-memory stores and a mocked provider only.
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { payload, request, fakeStore, output, spend, note } = require('./fixtures.js');
const Scoring = require('../../scoring.js');
const { buildThinking } = require('./thinking-fixture.js');

async function setup() {
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSubmitHandler } = await import('../../netlify/functions/submit.mjs');
  const { createThinking } = await import('../../netlify/functions/lib/thinking.mjs');
  const store = { ...createMemoryStore(), ...fakeStore() };
  await store.putSchool({ code: '101', active: true, name: 'Synthetic School' });
  const thinking = createThinking(buildThinking());
  return { store, thinking, handler: createSubmitHandler({ store, thinking }) };
}
function plainBody(extra = {}) {
  const fixed = payload('math'), session = Scoring.createSession('math');
  for (const [id, value] of Object.entries(fixed.ratings)) session.rate(id, value);
  const info = session.nextQuestions(); session.pickField(info.needsPicker ? info.pickerOptions[0].id : null);
  return { school_code: '101', submission_key: randomUUID(), source: 'real', grade: 12, stream_group: 'math', quiz_version: '2', question_set_id: 'fixed-v2',
    answers: { activities: fixed.ratings, tie_answers: fixed.answers, field_pick: session.fieldPick() }, ...extra };
}
const plans = (over = {}) => ({ years: 'other', where: 'near_home', district: 'kottayam', ...over });

test('skipped ids are saved with the Response, and an Other box can never be skipped', async () => {
  const { handler, store } = await setup();
  const ok = await handler(request(plainBody({ skipped: ['activity_extra'] })));
  assert.equal(ok.status, 201);
  const row = await store.getResponse((await ok.json()).report_id);
  assert.deepEqual(row.skipped_boxes, ['activity_extra']);
  assert.equal(Object.hasOwn(row.written || {}, 'activity_extra'), false);
  // An Other box needs the student's words, whatever else is sent.
  assert.equal((await handler(request(plainBody({ plans: plans() })))).status, 400);
  assert.equal((await handler(request(plainBody({ plans: plans(), skipped: ['plan_years'] })))).status, 400, 'Other plan with no words');
  const body = plainBody(), id = Object.keys(body.answers.tie_answers)[0];
  body.answers.tie_answers[id] = 'other';
  assert.equal((await handler(request({ ...body, skipped: [id] }))).status, 400, 'Other choice with no words');
  assert.equal((await handler(request({ ...plainBody({ skipped: ['activity_extra'], written: { activity_extra: 'text too' } }) }))).status, 400, 'skipped and written');
});

test('skipped must be a short list of plain box ids', async () => {
  const { handler } = await setup();
  for (const bad of ['plan_years', [1], ['has space'], ['a', 'a'], Array.from({ length: 41 }, (_, i) => 'box' + i), [{}], null]) {
    assert.equal((await handler(request(plainBody({ skipped: bad })))).status, 400, JSON.stringify(bad));
  }
  assert.equal((await handler(request(plainBody({ skipped: [] })))).status, 201);
});

test('the Response without any skip stores no skipped boxes', async () => {
  const { handler, store } = await setup();
  const res = await handler(request(plainBody()));
  assert.equal(res.status, 201);
  assert.equal((await store.getResponse((await res.json()).report_id)).skipped_boxes ?? null, null);
});

async function reasoned(thinking) {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  const { store, handler } = await setup();
  const fixed = { ...payload('math'), school_code: '101' };
  const gen = await (await createGenerateSectionHandler({ store, mode: 'ai', spend: spend(), thinking, questionMode: 'four', log() {},
    gemini: async () => ({ output: output(), tokensIn: 1000, tokensOut: 500 }) })(request(fixed))).json();
  const row = await store.getAiSession(gen.ai_session_id);
  const section_answers = Object.fromEntries(row.questions.questions.filter(q => q.type === 'choice').map(q => [q.id, q.options[0].id]));
  const answers = Object.fromEntries(gen.thinking.map((q, i) => [q.id, i === 1 ? { picks: ['other'], other: 'I would ask my cousin 9876543210 first' } : { picks: [q.options[0].id] }]));
  const reply = await createReasonHandler({ store, mode: 'ai', thinking, spend: spend(), log() {},
    gemini: async () => ({ output: { labels: { N7: 'genuine' }, adjustments: [], note }, tokensIn: 1000, tokensOut: 500 }) })(request({ ai_session_id: row.session_id, section_answers, written: { N7: 'I built an app and enjoyed testing it.' }, thinking: answers }));
  assert.equal(reply.status, 200);
  const body = plainBody({ ai_session_id: row.session_id, answers: { activities: fixed.ratings, tie_answers: fixed.answers, field_pick: row.fixed_context.field_pick } });
  return { handler, store, gen, answers, body };
}

test('Stream thinking answers are saved on the Response as the question, the chosen words and any Other words (redacted)', async () => {
  const { thinking } = await setup();
  const { handler, store, gen, answers, body } = await reasoned(thinking);
  const res = await handler(request({ ...body, thinking_answers: answers }));
  assert.equal(res.status, 201);
  const saved = (await store.getResponse((await res.json()).report_id)).thinking_answers;
  assert.equal(saved.length, 4);
  assert.deepEqual(saved[0], { question_id: gen.thinking[0].id, dimension: 'values', question: gen.thinking[0].question, picks: [gen.thinking[0].options[0].id], answers: [gen.thinking[0].options[0].text], other: null });
  assert.deepEqual(saved[1].picks, ['other']);
  assert.deepEqual(saved[1].answers, []);
  assert.match(saved[1].other, /ask my cousin/);
  assert.doesNotMatch(saved[1].other, /9876543210/);
});

test('thinking answers on a Response are checked against the server list and need a session', async () => {
  const { thinking } = await setup();
  const { handler, answers, body } = await reasoned(thinking);
  assert.equal((await handler(request({ ...body, thinking_answers: { ...answers, [Object.keys(answers)[0]]: { picks: ['zzz'] } } }))).status, 400);
  assert.equal((await handler(request({ ...plainBody(), thinking_answers: answers }))).status, 400, 'no session, no thinking answers');
  assert.equal((await handler(request({ ...body, thinking_answers: [] }))).status, 400);
});

test('a skipped answer from the AI section is saved with the Response', async () => {
  const { thinking } = await setup();
  const { handler, store, body } = await reasoned(thinking);
  const res = await handler(request({ ...body, skipped: ['Nb2w1', 'activity_extra'] }));
  assert.equal(res.status, 201);
  assert.deepEqual((await store.getResponse((await res.json()).report_id)).skipped_boxes, ['Nb2w1', 'activity_extra']);
});

test('the deadline path accepts a skipped bank writing box, sends nothing for it, and still needs words for Other', async () => {
  const { handler, store } = await setup();
  const { buildFallback } = await import('../../netlify/functions/lib/fallback.mjs');
  const fixed = payload('math'), session = Scoring.createSession('math');
  for (const [id, value] of Object.entries(fixed.ratings)) session.rate(id, value);
  const info = session.nextQuestions(); session.pickField(info.needsPicker ? info.pickerOptions[0].id : null);
  for (const [id, option] of Object.entries(fixed.answers)) session.answer(id, option);
  const section = buildFallback(session.result(), 'math');
  const section_answers = Object.fromEntries(section.questions.filter(q => q.type === 'choice').map(q => [q.id, q.options[0].id]));
  const writtenIds = section.questions.filter(q => q.type === 'written').map(q => q.id);
  const body = plainBody({ section: 'client_fallback', section_answers, section_written: {}, written: {} });
  assert.equal((await handler(request({ ...body, submission_key: randomUUID() }))).status, 400, 'missing writing with no skip');
  const res = await handler(request({ ...body, submission_key: randomUUID(), skipped: writtenIds }));
  assert.equal(res.status, 201);
  const row = await store.getResponse((await res.json()).report_id);
  assert.deepEqual(row.skipped_boxes, writtenIds);
});
