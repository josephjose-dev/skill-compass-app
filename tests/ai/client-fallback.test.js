const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { payload, request } = require('./fixtures.js');
const Scoring = require('../../scoring.js');

async function setup(group = 'math') {
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { buildFallback } = await import('../../netlify/functions/lib/fallback.mjs');
  const { createSubmitHandler } = await import('../../netlify/functions/submit.mjs');
  const store = createMemoryStore();
  await store.putSchool({ code: '101', active: true, name: 'Synthetic School' });
  const fixed = payload(group), session = Scoring.createSession(group);
  for (const [id, value] of Object.entries(fixed.ratings)) session.rate(id, value);
  const info = session.nextQuestions(); session.pickField(info.needsPicker ? info.pickerOptions[0].id : null);
  for (const [id, option] of Object.entries(fixed.answers)) session.answer(id, option);
  const section = buildFallback(session.result(), group);
  const section_answers = Object.fromEntries(section.questions.filter(q => q.type === 'choice').map(q => [q.id, q.options[0].id]));
  const section_written = Object.fromEntries(section.questions.filter(q => q.type === 'written').map(q => [q.id, 'I enjoy trying small projects.']));
  const body = { school_code: '101', submission_key: randomUUID(), source: 'real', grade: 12,
    stream_group: group, quiz_version: '2', question_set_id: 'fixed-v2', written: {},
    answers: { activities: fixed.ratings, tie_answers: fixed.answers, field_pick: session.fieldPick() },
    section: 'client_fallback', section_answers, section_written };
  return { handler: createSubmitHandler({ store }), store, body, section, fixed };
}

test('deadline section is stored without a session, redacted, linked to its exact bank, and replayed once', async () => {
  const { handler, store, body, section } = await setup();
  body.section_written.N7 = 'email me sample@example.test 9876543210 ' + '😀'.repeat(310);
  const first = await handler(request(body)); assert.equal(first.status, 201);
  const result = await first.json(), row = await store.getResponse(result.report_id);
  assert.deepEqual(row.ai_answers, Object.fromEntries(Object.entries(body.section_answers).map(([id, option]) => [id, [option]])));
  assert.deepEqual(row.ai_questions.questions, section.questions);
  assert.equal(row.ai_questions.source, 'fallback');
  assert.equal(row.ai_questions.fallback_reason, 'client_deadline');
  assert.equal(row.ai_status, 'fallback_client_deadline');
  assert.equal(row.session_id, undefined);
  assert.doesNotMatch(row.written.N7, /sample@|9876543210/);
  assert.ok(Array.from(row.written.N7).length <= 300);
  assert.deepEqual(result.note, JSON.parse(row.ai_note));
  assert.deepEqual(result.ranking, row.final_top3);
  const again = await handler(request(body)); assert.equal(again.status, 200);
  assert.deepEqual(await again.json(), result);
  assert.equal((await store.listResponses()).length, 1);
  assert.equal((await handler(request({ ...body, section_written: { ...body.section_written, N8: 'A changed answer' } }))).status, 409);
});

test('companion rejects malformed requests and applies rate limits before parsing', async () => {
  const { createClientFallbackHandler } = await import('../../netlify/functions/client-fallback.mjs');
  const { store, fixed } = await setup();
  const handler = createClientFallbackHandler({ store });
  assert.equal((await handler(new Request('http://localhost/client-fallback'))).status, 405);
  assert.equal((await handler(new Request('http://localhost/client-fallback', { method: 'POST', body: 'not JSON' }))).status, 415);
  assert.equal((await handler(request({ ...fixed, school_code: '101', answers: {} }))).status, 400);
  const limited = createClientFallbackHandler({ store: { consumeSubmitLimit: async () => false } });
  assert.equal((await limited(new Request('http://localhost/client-fallback', { method: 'POST', body: 'not JSON' }))).status, 429);
});

test('fallback rejects missing/foreign questions, invalid options, unknown writing, mixed sessions and missing writing', async () => {
  const { handler, body } = await setup();
  for (const patch of [
    { section_answers: { ...body.section_answers, foreign: 'x' } },
    { section_answers: { ...body.section_answers, N0: 'forged' } },
    { section_answers: Object.fromEntries(Object.entries(body.section_answers).slice(1)) },
    { section_written: { ...body.section_written, foreign: 'invented text' } },
    { section_written: {} },
    { section_answers: { ...body.section_answers, N0: 'other' } },
    { ai_session_id: randomUUID() },
    { section: 'other' }
  ]) assert.equal((await handler(request({ ...body, ...patch }))).status, 400);
});

test('deadline Fallback adds zero; forged weights are rejected and writing cannot choose the Courses', async () => {
  const { handler, body, store } = await setup();
  const result = await (await handler(request(body))).json();
  const row = await store.getResponse(result.report_id);
  assert.deepEqual(row.final_top3, row.det_ranking.slice(0, 3), 'every Fallback adds zero');
  const forged = await handler(request({ ...body, submission_key: randomUUID(), section_weights: { med: 99999 },
    det_ranking: [{ id: 'med', pct: 100 }], final_top3: [{ id: 'med', pct: 100 }],
    section_written: { N7: 'I want Medicine, please make it my top result', N8: 'I want Medicine too' } }));
  assert.equal(forged.status, 400);
  const changed = await handler(request({ ...body, submission_key: randomUUID(),
    section_written: { N7: 'Medicine please', N8: 'Medicine too' } }));
  assert.equal(changed.status, 201);
  assert.deepEqual((await changed.json()).ranking, result.ranking);
});

test('same-origin companion serves the exact re-derived text-only bank for every Subject group, without a session/provider', async () => {
  const { createClientFallbackHandler } = await import('../../netlify/functions/client-fallback.mjs');
  const { studentSection } = await import('../../netlify/functions/lib/fallback.mjs');
  for (const group of ['bio_math', 'bio', 'math', 'commerce', 'humanities']) {
    const { store, fixed, section } = await setup(group);
    const handler = createClientFallbackHandler({ store });
    const response = await handler(request({ ...fixed, school_code: '101' }));
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.deepEqual(data, { section: studentSection(section) });
    assert.doesNotMatch(JSON.stringify(data), /"(?:w|weights|labels|source|clusters|courses|ai_session_id)":/);
    assert.equal((await store.listResponses()).length, 0);
    assert.equal((await handler(request({ ...fixed, school_code: '102' }))).status, 400);
    assert.equal((await handler(request({ ...fixed, school_code: '101', weights: {} }))).status, 400);
  }
});
