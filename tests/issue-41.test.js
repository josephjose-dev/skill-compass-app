const test = require('node:test');
const assert = require('node:assert/strict');
const Scoring = require('../scoring');
const CATALOG = require('../catalog');

test('Strongest subjects give the same capped bonus to every matching Course without changing eligibility', () => {
  const catalog = structuredClone(CATALOG);
  catalog.COURSES.forEach(c => { c.eligibleGroups = ['bio_math']; });
  catalog.courses = Object.fromEntries(catalog.COURSES.map(c => [c.id, c]));
  const baseline = Scoring.createSession('bio_math', catalog);
  const strongest = Scoring.createSession('bio_math', catalog, { strongestSubjects: ['maths', 'physics'] });
  baseline.activities().forEach(id => { baseline.rate(id, 1); strongest.rate(id, 1); });
  baseline.pickField('tech'); strongest.pickField('tech');
  const before = baseline.result();
  const after = strongest.result();
  assert.deepEqual(after.map(c => c.id).sort(), before.map(c => c.id).sort());
  assert.equal(Object.keys(Scoring.COURSE_SUBJECTS).length, CATALOG.COURSES.length);
  const boosts = [];
  for (const course of after) {
    const delta = course.rawScore - before.find(c => c.id === course.id).rawScore;
    if (Scoring.COURSE_SUBJECTS[course.id].some(s => ['maths', 'physics'].includes(s))) {
      assert.ok(delta > 0); boosts.push(delta);
    } else assert.equal(delta, 0);
  }
  assert.ok(boosts.every(b => Math.abs(b - boosts[0]) < 1e-9));
  // The catalog's smallest fixed tick is 1 point, with at most 9 possible points.
  assert.ok(boosts[0] < 0.4 / 9);
  const flipped = structuredClone(catalog);
  flipped.COURSES.forEach(c => { c.isBvm = !c.isBvm; });
  flipped.courses = Object.fromEntries(flipped.COURSES.map(c => [c.id, c]));
  const neutral = Scoring.createSession('bio_math', flipped, { strongestSubjects: ['maths', 'physics'] });
  baseline.activities().forEach(id => neutral.rate(id, 1)); neutral.pickField('tech');
  assert.deepEqual(neutral.result(), after);
});

test('anonymous Strongest subjects survive Response storage and reject subjects outside the group', async () => {
  const { createMemoryStore } = await import('../netlify/functions/lib/db.mjs');
  const { createSubmitHandler } = await import('../netlify/functions/submit.mjs');
  const store = createMemoryStore(); await store.putSchool({ code: '101', active: true });
  const s = Scoring.createSession('math', undefined, { mathsAnswer: 'no', strongestSubjects: ['computer_science'], enjoyedSubject: 'other' });
  s.activities().forEach(id => s.rate(id, 2));
  const info = s.nextQuestions(); if (info.needsPicker) s.pickField(info.pickerOptions[0].id);
  (s.fieldPick() ? [s.fieldPick()] : info.fields).forEach(f => s.questions(f).forEach(q => s.answer(q.id, q.options[0].id)));
  const body = { school_code: '101', submission_key: require('node:crypto').randomUUID(), source: 'real', grade: 12,
    stream_group: 'math', maths_answer: 'no', strongest_subjects: ['computer_science'], enjoyed_subject: 'other',
    written: { enjoyed_subject: 'I am John Smith and I enjoy languages. Email me at john@example.invalid or 9876543210.' },
    quiz_version: '2', question_set_id: 'fixed-v2', answers: { activities: s.ratings(), tie_answers: s.answers(), field_pick: s.fieldPick() } };
  const submit = createSubmitHandler({ store });
  const { request } = require('./ai/fixtures');
  const reply = await submit(request(body)); assert.equal(reply.status, 201);
  const row = await store.getResponse((await reply.json()).report_id);
  assert.deepEqual(row.strongest_subjects, ['computer_science']); assert.equal(row.enjoyed_subject, 'other');
  assert.ok(!/John Smith|john@example|9876543210/.test(row.written.enjoyed_subject));
  assert.deepEqual(row.det_ranking, s.result().map(({ id, pct }) => ({ id, pct })));
  for (const patch of [{ strongest_subjects: ['maths'] }, { strongest_subjects: ['name'] }, { strongest_subjects: ['physics','chemistry','computer_science'] }, { written: { enjoyed_subject: 'x'.repeat(301) } }, { written: {} }]) {
    assert.equal((await submit(request({ ...body, ...patch }))).status, 400);
  }
});
