const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const Scoring = require('../../scoring.js');

function payload(school_code = '101', submission_key = randomUUID()) {
  const session = Scoring.createSession('math');
  const activities = Object.fromEntries(session.activities().map(id => [id, 2]));
  for (const [id, value] of Object.entries(activities)) session.rate(id, value);
  const info = session.nextQuestions();
  const field_pick = info.needsPicker ? info.pickerOptions[0].id : null;
  session.pickField(field_pick);
  const tie_answers = Object.fromEntries((field_pick ? [field_pick] : info.fields).flatMap(field =>
    session.questions(field).map(q => [q.id, q.options[0].id])));
  return { school_code, submission_key, source: 'real', grade: 12, stream_group: 'math',
    quiz_version: '2', question_set_id: 'fixed-v2', answers: { activities, tie_answers, field_pick } };
}
const request = body => new Request('http://localhost/submit', { method: 'POST',
  headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
async function setup() {
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSubmitHandler } = await import('../../netlify/functions/submit.mjs');
  const store = createMemoryStore();
  await store.putSchool({ code: '101', active: true });
  await store.putSchool({ code: '900', active: true });
  return { store, submit: createSubmitHandler({ store }) };
}
test('50 concurrent school saves receive consecutive unique Student numbers; retries reuse the Report ID', async () => {
  const { store, submit } = await setup();
  const bodies = Array.from({ length: 50 }, () => payload());
  const replies = await Promise.all(bodies.map((body, i) => submit(request(body), { ip: `synthetic-${i}` })));
  assert.ok(replies.every(r => r.status === 201), replies.map(r => r.status).join(','));
  const ids = await Promise.all(replies.map(async r => (await r.json()).report_id));
  assert.equal(new Set(ids).size, 50);
  assert.equal(ids.sort()[0], '0001-101');
  assert.equal(ids.at(-1), '0050-101');
  const retry = await submit(request(bodies[0]));
  assert.equal(retry.status, 200);
  assert.equal((await retry.json()).report_id, '0001-101');
  assert.equal((await store.listResponses()).length, 50);
});

module.exports = { payload, request, setup };

test('Response stores bounded question-count and elapsed milliseconds, rejects malformed metrics', async () => {
  const { store, submit } = await setup();
  for (const extra of [{ ai_questions_asked: 16 }, { ai_questions_asked: -1 }, { ai_questions_asked: 1.5 },
    { ai_questions_asked: '4' }, { elapsed_ms: -1 }, { elapsed_ms: 1200001 }, { elapsed_ms: null }]) {
    assert.equal((await submit(request({ ...payload(), ...extra }))).status, 400);
  }
  assert.equal((await submit(request({ ...payload(), ai_questions_asked: 15, elapsed_ms: 1200000 }))).status, 201);
  const row = (await store.listResponses())[0];
  assert.equal(row.ai_questions_asked, 15); assert.equal(row.elapsed_ms, 1200000);
});

test('every new save requires a submission key and an active numeric School; no WEB or legacy-code writes', async () => {
  const { store, submit } = await setup();
  await store.putSchool({ code: 'WEB', active: true });
  await store.putSchool({ code: 'ABC', active: true });
  const valid = payload();
  for (const body of [
    { ...valid, school_code: undefined, submission_key: undefined },
    { ...valid, school_code: 'WEB', submission_key: undefined },
    { ...valid, school_code: 'ABC', submission_key: undefined },
    { ...valid, school_code: 'WEB' }, { ...valid, school_code: 'ABC' },
    { ...valid, submission_key: undefined }, { ...valid, submission_key: null },
    { ...valid, school_code: 101 }, { ...valid, school_code: '0101' }
  ]) assert.equal((await submit(request(body))).status, 400);
  assert.equal((await store.listResponses()).length, 0);
});

test('feedback accepts the new Report ID and legacy rows remain readable', async () => {
  const { store, submit } = await setup();
  const { createFeedbackHandler } = await import('../../netlify/functions/feedback.mjs');
  const { report_id } = await (await submit(request(payload()))).json();
  await store.insertResponse({ report_id: 'SC-WEB-7K4Q', school_code: 'WEB' });
  for (const id of [report_id, 'SC-WEB-7K4Q']) {
    const response = await createFeedbackHandler({ store })(request({ report_id: id, felt_right: 4,
      learned_new: true, recommend: 8, wanted_course_id: 'aiml', wanted_other: '', why: 'Useful' }));
    assert.equal(response.status, 200);
    assert.equal((await store.getFeedback(id)).report_id, id);
    assert.equal((await store.getResponse(id)).report_id, id);
  }
});

test('replays bind the key to a canonical payload and never overwrite different answers', async () => {
  const { store, submit } = await setup();
  const body = payload();
  const writtenId = Object.keys(body.answers.tie_answers)[0];
  body.answers.tie_answers[writtenId] = 'other';
  body.written = { [writtenId]: 'I like solving puzzles' };
  assert.equal((await submit(request(body))).status, 201);
  const original = await store.getResponse('0001-101');
  assert.match(original.payload_hash, /^[a-f0-9]{64}$/);
  const reordered = Object.fromEntries(Object.entries(body).reverse());
  reordered.answers = Object.fromEntries(Object.entries(body.answers).reverse());
  assert.equal((await submit(request(reordered))).status, 200);
  const choices = Scoring.createSession('math');
  for (const [id, rating] of Object.entries(body.answers.activities)) choices.rate(id, rating);
  choices.pickField(body.answers.field_pick);
  const question = choices.questions(body.answers.field_pick)[0];
  const changedAnswers = { ...body.answers, tie_answers: { ...body.answers.tie_answers, [question.id]: question.options[1].id } };
  for (const change of [{ grade: 11 }, { written: { [writtenId]: 'I prefer drawing' } }, { answers: changedAnswers, written: {} }]) {
    const conflict = await submit(request({ ...body, ...change }));
    assert.equal(conflict.status, 409);
    assert.deepEqual(await conflict.json(), { error: 'Submission claim conflicts with this quiz' });
  }
  assert.deepEqual(await store.getResponse('0001-101'), original);
  const next = await submit(request(payload()));
  assert.equal((await next.json()).report_id, '0002-101');
});



test('900–999 Schools are staff test data; invalid claims never create a Response', async () => {
  const { store, submit } = await setup();
  const result = await submit(request(payload('900')));
  assert.equal(result.status, 201);
  assert.equal((await store.getResponse((await result.json()).report_id)).source, 'staff_test');
  const body = payload();
  for (const invalid of [{ ...body, submission_key: undefined }, { ...body, submission_key: 'bad' },
    { ...body, school_code: '102' }, { ...body, school_code: '000' }]) {
    assert.equal((await submit(request(invalid))).status, 400);
  }
  const duplicates = await Promise.all(Array.from({ length: 10 }, () => submit(request(body))));
  assert.equal(duplicates.filter(r => r.status === 201).length, 1);
  assert.equal(duplicates.filter(r => r.status === 200).length, 9);
  assert.equal((await store.listResponses()).length, 2);
});

test('a submitted AI session with no Response can save; insert failure and lost acknowledgement can retry', async () => {
  const { store, submit } = await setup();
  const body = payload();
  body.ai_session_id = randomUUID();
  const session = { session_id: body.ai_session_id, status: 'submitted', school_code: '101', grade: 12,
    stream_group: 'math', fixed_context: { ratings: body.answers.activities, answers: body.answers.tie_answers,
      field_pick: body.answers.field_pick }, questions: { questions: [] }, section_answers: {}, source: 'fallback' };
  store.getAiSession = async () => structuredClone(session);
  store.submitAiSession = async () => false;
  const save = store.saveSchoolResponse;
  let failure = 'before';
  store.saveSchoolResponse = async row => {
    if (failure === 'before') throw new Error('Synthetic insert failure');
    const result = await save(row);
    if (failure === 'after') throw new Error('Synthetic lost acknowledgement');
    return result;
  };
  assert.equal((await submit(request(body))).status, 503);
  assert.equal((await store.listResponses()).length, 0);
  failure = 'after';
  assert.equal((await submit(request(body))).status, 503);
  assert.equal((await store.listResponses()).length, 1);
  failure = null;
  const retry = await submit(request(body));
  assert.equal(retry.status, 200);
  assert.equal((await retry.json()).report_id, '0001-101');
  const anotherKey = await submit(request({ ...body, submission_key: randomUUID() }));
  assert.equal(anotherKey.status, 200);
  assert.equal((await anotherKey.json()).report_id, '0001-101');
  assert.equal((await store.listResponses()).length, 1);
});
