const test = require('node:test');
const assert = require('node:assert/strict');
const Scoring = require('../scoring');
test('Maths=no removes only sourced Maths requirements throughout the session', () => {
  const yes = Scoring.createSession('math', undefined, { mathsAnswer: 'yes' });
  const no = Scoring.createSession('math', undefined, { mathsAnswer: 'no' });
  assert.deepEqual(yes.eligibleCourses(), Scoring.createSession('math').eligibleCourses());
  assert.deepEqual(yes.eligibleCourses().filter(id => !no.eligibleCourses().includes(id)), ['aiml', 'barch', 'coreeng', 'puresci', 'marine']);
  assert.ok(yes.eligibleCourses().includes('barch'));
  assert.ok(!no.eligibleCourses().includes('barch'));
  assert.ok(no.eligibleCourses().includes('bca'));
  assert.ok(no.eligibleCourses().includes('fintech'));
  no.activities().forEach(id => no.rate(id, 3));
  assert.ok(!no.result().some(c => c.id === 'barch'));
  assert.deepEqual(Scoring.createSession('pc_cs').eligibleCourses(), no.eligibleCourses());
});

test('anonymous Response saves Maths answer and server ranking uses the same eligibility', async () => {
  const { createMemoryStore } = await import('../netlify/functions/lib/db.mjs');
  const { createSubmitHandler } = await import('../netlify/functions/submit.mjs');
  const store = createMemoryStore(); await store.putSchool({ code: '101', active: true });
  const s = Scoring.createSession('math', undefined, { mathsAnswer: 'no' });
  s.activities().forEach(id => s.rate(id, 2));
  const info = s.nextQuestions(); if (info.needsPicker) s.pickField(info.pickerOptions[0].id);
  (s.fieldPick() ? [s.fieldPick()] : info.fields).forEach(f => s.questions(f).forEach(q => s.answer(q.id, q.options[0].id)));
  const body = { school_code: '101', submission_key: require('node:crypto').randomUUID(), source: 'real', grade: 12,
    stream_group: 'math', maths_answer: 'no', quiz_version: '2', question_set_id: 'fixed-v2',
    answers: { activities: s.ratings(), tie_answers: s.answers(), field_pick: s.fieldPick() } };
  const submit = createSubmitHandler({ store });
  const request = data => new Request('http://localhost/submit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  const reply = await submit(request(body)); assert.equal(reply.status, 201);
  const row = await store.getResponse((await reply.json()).report_id);
  assert.equal(row.maths_answer, 'no'); assert.ok(!row.det_ranking.some(c => c.id === 'barch'));
  assert.equal((await submit(request({ ...body, maths_answer: 'maybe' }))).status, 400);
});

test('Commerce and Humanities Maths answers retain Courses without a sourced requirement', () => {
  for (const group of ['commerce', 'humanities']) {
    const yes = Scoring.createSession(group, undefined, { mathsAnswer: 'yes' });
    const no = Scoring.createSession(group, undefined, { mathsAnswer: 'no' });
    assert.ok(yes.eligibleCourses().includes('bcom'));
    assert.ok(no.eligibleCourses().includes('bcom'));
    assert.ok(no.eligibleCourses().includes('law'));
  }
});

test('fixed context and fallback section honour Maths=no on server restore', async () => {
  const { fixedContext, buildFallback, scoreSection } = await import('../netlify/functions/lib/fallback.mjs');
  const s = Scoring.createSession('math', undefined, { mathsAnswer: 'no' });
  s.activities().forEach(id => s.rate(id, 2));
  const info = s.nextQuestions(); if (info.needsPicker) s.pickField(info.pickerOptions[0].id);
  (s.fieldPick() ? [s.fieldPick()] : info.fields).forEach(f => s.questions(f).forEach(q => s.answer(q.id, q.options[0].id)));
  const fixed = fixedContext({ grade: 12, subject_group: 'math', maths_answer: 'no', ratings: s.ratings(), answers: s.answers() });
  assert.ok(fixed); assert.equal(fixed.context.maths_answer, 'no');
  const section = buildFallback(fixed.session.result(), 'math', 'no');
  const answers = Object.fromEntries(section.questions.filter(q => q.type === 'choice').map(q => [q.id, q.options[0].id]));
  const restored = scoreSection({ stream_group: 'math', fixed_context: fixed.context, source: 'fallback', questions: section }, answers);
  assert.ok(!restored.some(c => ['aiml', 'coreeng', 'barch', 'puresci', 'marine'].includes(c.id)));
  assert.ok(restored.some(c => c.id === 'bca'));
  assert.equal(fixedContext({ grade: 12, subject_group: 'math', maths_answer: 'maybe', ratings: s.ratings(), answers: s.answers() }), null);
});
