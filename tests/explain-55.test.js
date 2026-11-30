// Ticket #55: the Scoring session says what raised each Course's score. Seam: Scoring.createSession().explain().
const test = require('node:test');
const assert = require('node:assert/strict');
const Scoring = require('../scoring.js');
const CATALOG = require('../catalog.js');

// A Maths student who loves code and maths, avoids chemistry, travel and people work, and answers the fixed questions.
function mathsSession(options = {}) {
  const s = Scoring.createSession('math', undefined, { mathsAnswer: 'yes', ...options });
  const ratings = { m_code: 3, m_maths: 3, m_security: 2, m_design: 2, m_machines: 1, m_money: 2, m_travel: 0, m_chem: 0, m_runbiz: 1, m_people: 0 };
  for (const id of s.activities()) s.rate(id, ratings[id]);
  const info = s.nextQuestions();
  if (info.needsPicker) s.pickField(info.pickerOptions[0].id);
  const fields = s.fieldPick() ? [s.fieldPick()] : s.nextQuestions().fields;
  for (const field of fields) for (const q of s.questions(field)) s.answer(q.id, [q.options[0].id]);
  return s;
}

test('explain lists the Courses in the same order as result(), and its parts add up to each raw score', () => {
  const s = mathsSession({ strongestSubjects: ['maths'] });
  const result = s.result(), explained = s.explain();
  assert.deepEqual(explained.map(e => e.id), result.map(r => r.id));
  explained.forEach((e, i) => {
    const sum = e.parts.reduce((total, p) => total + p.points, 0);
    assert.ok(Math.abs(sum - result[i].rawScore) < 1e-9, `${e.id}: parts ${sum} vs score ${result[i].rawScore}`);
  });
});

test('explain(3) returns only the top three Courses and never changes the ranking', () => {
  const s = mathsSession();
  const before = JSON.stringify(s.result());
  assert.equal(s.explain(3).length, 3);
  assert.deepEqual(s.explain(3).map(e => e.id), s.result().slice(0, 3).map(r => r.id));
  assert.equal(JSON.stringify(s.result()), before);
});

test('an activity part carries the rating, and a low rating of a heavily weighted activity shows a gap', () => {
  const s = mathsSession();
  const top = s.explain(3)[0];
  const course = CATALOG.courses[top.id];
  const heavy = Object.entries(course.activityW).filter(([id, w]) => w > 0 && s.activities().includes(id));
  for (const [id] of heavy) {
    const part = top.parts.find(p => p.kind === 'activity' && p.id === id);
    assert.ok(part, id + ' is a part of ' + top.id);
    assert.equal(part.rating, s.ratings()[id]);
    if (s.ratings()[id] === 0) { assert.equal(part.points, 0); assert.ok(part.gap > 0, id + ' rated 0 holds the Course back'); }
    if (s.ratings()[id] === 3) assert.ok(part.gap < 1e-12);
  }
});

test('a fixed choice answer is a choice part naming the option the student picked', () => {
  const s = mathsSession();
  const answers = s.answers();
  const parts = s.explain().flatMap(e => e.parts).filter(p => p.kind === 'choice');
  assert.ok(parts.length > 0);
  for (const p of parts) {
    assert.equal(p.origin, 'fixed');
    assert.deepEqual(p.optionIds, answers[p.id]);
  }
});

test('the Strongest subject nudge is a subject part only for Courses it applies to', () => {
  const s = mathsSession({ strongestSubjects: ['maths'] });
  for (const e of s.explain()) {
    const part = e.parts.find(p => p.kind === 'subject');
    const linked = Scoring.COURSE_SUBJECTS[e.id].includes('maths');
    assert.equal(Boolean(part), linked, e.id);
    if (part) { assert.deepEqual(part.subjects, ['maths']); assert.ok(part.points > 0); }
  }
  assert.ok(mathsSession().explain().every(e => !e.parts.some(p => p.kind === 'subject')));
});

test('personalised answers and checked written changes appear as their own parts, and still add up', () => {
  const s = mathsSession();
  const [first, second] = s.result();
  s.addDynamicAnswers([
    { questionId: 'N1', optionId: ['N1a'], picks: [{ w: { [second.id]: 3 } }], max: { [first.id]: 3, [second.id]: 3 } },
    { questionId: 'Nw0', optionId: 'N7', kind: 'written', w: { [second.id]: 5 }, max: { [second.id]: 5 } }
  ]);
  const result = s.result(), explained = s.explain();
  assert.deepEqual(explained.map(e => e.id), result.map(r => r.id));
  explained.forEach((e, i) => {
    const sum = e.parts.reduce((total, p) => total + p.points, 0);
    assert.ok(Math.abs(sum - result[i].rawScore) < 1e-9, e.id);
  });
  const lifted = explained.find(e => e.id === second.id).parts;
  const choice = lifted.find(p => p.kind === 'choice' && p.id === 'N1');
  assert.equal(choice.origin, 'personalised'); assert.deepEqual(choice.optionIds, ['N1a']); assert.ok(choice.points > 0);
  const written = lifted.find(p => p.kind === 'written');
  assert.equal(written.id, 'N7'); assert.ok(written.points > 0);
  // The same answer gave the other Course a gap (it could have scored 3 there and scored 0), not points.
  const other = explained.find(e => e.id === first.id).parts.find(p => p.id === 'N1');
  assert.equal(other.points, 0); assert.ok(other.gap > 0);
});
