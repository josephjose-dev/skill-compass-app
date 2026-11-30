const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const Scoring = require('../scoring');
const Submission = require('../submission');
const { fakeStore, request } = require('./ai/fixtures');

function quiz(id) {
  const subjects = Scoring.SUBJECT_COMBINATIONS[id];
  const strongest = id === 'commerce_ca' ? ['computer_applications'] : [];
  const session = Scoring.createSession(subjects, undefined, { strongestSubjects: strongest });
  const ratings = Object.fromEntries(session.activities().map(id => [id, 2]));
  for (const [id, value] of Object.entries(ratings)) session.rate(id, value);
  const info = session.nextQuestions();
  const field = info.needsPicker ? info.pickerOptions[0].id : null;
  session.pickField(field);
  const answers = Object.fromEntries((field ? [field] : info.fields).flatMap(f =>
    session.questions(f).map(q => [q.id, [q.options[0].id]])));
  for (const [id, value] of Object.entries(answers)) session.answer(id, value);
  const fixed = { grade: 12, school_code: '101', subject_group: session.subjectGroup, subjects,
    maths_answer: session.mathsAnswer, strongest_subjects: strongest, ratings, answers, written: {}, field_pick: field };
  const body = { school_code: '101', submission_key: randomUUID(), source: 'real', grade: 12,
    stream_group: session.subjectGroup, subjects, maths_answer: session.mathsAnswer, strongest_subjects: strongest,
    quiz_version: '2', question_set_id: 'fixed-v2', answers: { activities: ratings, tie_answers: answers, field_pick: field } };
  return { session, fixed, body };
}

test('Submission.build derives compatibility fields from validated anonymous subjects', () => {
  const input = { subjects: ['accountancy', 'business_studies', 'economics', 'computer_applications'],
    subjectGroup: 'math', results: [{ c: { id: 'bca', name: 'BCA' }, pct: 80 }], ratings: {} };
  const result = Submission.build(input);
  assert.equal(result.subject_group, 'commerce');
  assert.equal(result.stream, 'commerce');
  assert.equal(result.maths_answer, 'no');
  assert.deepEqual(result.subjects, input.subjects.slice().sort());
  assert.throws(() => Submission.build({ ...input, subjects: ['a student name'] }));
});

for (const id of Object.keys(Scoring.SUBJECT_COMBINATIONS)) {
  test(id + ': real Fallback handlers and subject-aware save agree with the browser session', async () => {
    const { createMemoryStore } = await import('../netlify/functions/lib/db.mjs');
    const { fixedContext } = await import('../netlify/functions/lib/fallback.mjs');
    const { createClientFallbackHandler } = await import('../netlify/functions/client-fallback.mjs');
    const { createSubmitHandler } = await import('../netlify/functions/submit.mjs');
    const { session, fixed, body } = quiz(id);
    const store = { ...createMemoryStore(), ...fakeStore() };
    assert.deepEqual(fixedContext(fixed)?.session.eligibleCourses(), session.eligibleCourses());
    const bankResponse = await createClientFallbackHandler({ store })(request(fixed));
    assert.equal(bankResponse.status, 200);
    const { section } = await bankResponse.json();
    const section_answers = Object.fromEntries(section.questions.filter(q => q.type === 'choice').map(q => [q.id, [q.options[0].id]]));
    const section_written = Object.fromEntries(section.questions.filter(q => q.type === 'written').map(q => [q.id, 'I enjoy trying small projects.']));
    const response = await createSubmitHandler({ store })(request({ ...body, section: 'client_fallback', section_answers, section_written }));
    assert.equal(response.status, 201);
    const saved = await store.getResponse((await response.json()).report_id);
    assert.deepEqual(saved.subjects, fixed.subjects.slice().sort());
    assert.equal(saved.stream_group, session.subjectGroup);
    assert.deepEqual(saved.final_top3, session.result().slice(0, 3).map(({ id, pct }) => ({ id, pct })));
    const replay = await createSubmitHandler({ store })(request({ ...body, subjects: [...body.subjects].reverse(), section: 'client_fallback', section_answers, section_written }));
    assert.equal(replay.status, 200, 'same subject set in another order replays');
  });
}

test('linked Fallback sessions restore subjects and reject a changed subject set', async () => {
  const { createMemoryStore } = await import('../netlify/functions/lib/db.mjs');
  const { createGenerateSectionHandler } = await import('../netlify/functions/generate-section.mjs');
  const { createReasonHandler } = await import('../netlify/functions/reason.mjs');
  const { createSubmitHandler } = await import('../netlify/functions/submit.mjs');
  for (const id of ['commerce_ca', 'pc_cs', 'humanities_maths']) {
    const { session, fixed, body } = quiz(id);
    const store = { ...createMemoryStore(), ...fakeStore() };
    const generatedResponse = await createGenerateSectionHandler({ store, mode: 'fallback', gemini: () => { throw new Error('Provider must not run'); } })(request(fixed));
    assert.equal(generatedResponse.status, 200);
    const generated = await generatedResponse.json();
    const section_answers = Object.fromEntries(generated.section.questions.filter(q => q.type === 'choice').map(q => [q.id, q.options[0].id]));
    const written = Object.fromEntries(generated.section.questions.filter(q => q.type === 'written').map(q => [q.id, 'I enjoy trying small projects.']));
    const reason = await createReasonHandler({ store, mode: 'fallback' })(request({ ai_session_id: generated.ai_session_id, section_answers, written }));
    assert.equal(reason.status, 200);
    assert.deepEqual((await reason.json()).ranking.slice(0, 3), session.result().slice(0, 3).map(({ id, pct }) => ({ id, pct })));
    const submit = createSubmitHandler({ store });
    assert.equal((await submit(request({ ...body, ai_session_id: generated.ai_session_id }))).status, 201);
    const changed = [...body.subjects, ['art', 'statistics'].find(s => !body.subjects.includes(s))];
    assert.equal((await submit(request({ ...body, subjects: changed, submission_key: randomUUID(), ai_session_id: generated.ai_session_id }))).status, 409);
  }
});

test('subject HTTP contracts reject malformed IDs, duplicates and contradictory legacy fields', async () => {
  const { fixedContext } = await import('../netlify/functions/lib/fallback.mjs');
  const { createSubmitHandler } = await import('../netlify/functions/submit.mjs');
  const { fixed, body } = quiz('cs_math');
  const store = fakeStore();
  for (const subjects of [null, [], ['maths', 'maths'], ['a student name'], 'cs_math', [5]]) {
    assert.equal(fixedContext({ ...fixed, subjects }), null);
    assert.equal((await createSubmitHandler({ store })(request({ ...body, subjects }))).status, 400);
  }
  assert.equal(fixedContext({ ...fixed, subject_group: 'humanities' }), null);
  assert.equal(fixedContext({ ...fixed, maths_answer: 'no' }), null);
  assert.equal((await createSubmitHandler({ store })(request({ ...body, stream_group: 'humanities' }))).status, 400);
  assert.equal((await createSubmitHandler({ store })(request({ ...body, maths_answer: 'no' }))).status, 400);
});

test('Gemini request bodies (generate-section and reason) never contain the subjects', async () => {
  const { createGenerateSectionHandler } = await import('../netlify/functions/generate-section.mjs');
  const { createReasonHandler } = await import('../netlify/functions/reason.mjs');
  const { attempt } = require('./ai/fixtures');
  const spend = { async reserve() { return true; }, async reconcile() {} };
  // Subject IDs with an underscore never occur in Course one-liners, so a hit means the subjects leaked.
  for (const id of ['cs_math', 'commerce_ca', 'humanities_maths']) {
    // Strongest subjects are sent by design (ADR-0010); strip them so only the ticked subjects are under test.
    const fixed = { ...quiz(id).fixed, strongest_subjects: [] };
    const subjects = fixed.subjects;
    let generateBody = null;
    const generated = await createGenerateSectionHandler({ store: fakeStore(), mode: 'ai', spend, log: () => {},
      gemini: async body => { generateBody = body; throw new Error('stop after capture'); } })(request(fixed));
    assert.equal(generated.status, 200);
    assert.ok(generateBody, id + ': provider was called');
    const reasoned = await attempt({ fixed, written: {} });
    assert.ok(reasoned.received, id + ': reason provider was called');
    for (const body of [generateBody, reasoned.received]) {
      const text = JSON.stringify(body);
      assert.ok(!/"subjects"/.test(text), id + ': no subjects key');
      for (const subject of subjects.filter(s => s.includes('_'))) assert.ok(!text.includes(subject), id + ': ' + subject);
    }
  }
});

module.exports = { quiz };
