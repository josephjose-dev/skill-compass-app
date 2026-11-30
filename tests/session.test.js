const test = require('node:test');
const assert = require('node:assert');
const Scoring = require('../scoring.js');
const CATALOG = require('../catalog.js');

function rateAll(session, value) {
  session.activities().forEach((id) => session.rate(id, value));
}

test('session exposes eligibility and the stream activities', () => {
  const s = Scoring.createSession('bio_math');
  assert.deepStrictEqual(s.eligibleCourses(), Scoring.eligibleCourses('bio_math'));
  assert.deepStrictEqual(s.activities(), Scoring.activitySet('bio_math'));
});

test('session ratings are copied out, so callers cannot mutate state', () => {
  const s = Scoring.createSession('bio_math');
  const first = s.activities()[0];
  s.rate(first, 4);
  const copy = s.ratings();
  copy[first] = 0;
  assert.strictEqual(s.ratings()[first], 4);
  assert.strictEqual(s.answeredActivityCount(), 1);
});

test('session result equals the low-level score for the same inputs', () => {
  const s = Scoring.createSession('bio_math');
  rateAll(s, 3);
  const info = s.nextQuestions();
  const field = info.needsPicker ? info.pickerOptions[0].id : info.fields[0];
  if (info.needsPicker) s.pickField(field);
  s.questions(field).forEach((q) => s.answer(q.id, q.options[0].id));

  const expected = Scoring.score('bio_math', s.ratings(), s.answers(), info.needsPicker ? field : null, CATALOG);
  assert.deepStrictEqual(s.result(), expected);
  assert.strictEqual(s.isAmbiguous(), Scoring.isAmbiguous(expected.slice(0, 3)));
});

test('session tracks answers and requirements', () => {
  const s = Scoring.createSession('bio_math');
  rateAll(s, 3);
  const info = s.nextQuestions();
  const field = info.needsPicker ? info.pickerOptions[0].id : info.fields[0];
  if (info.needsPicker) s.pickField(field);

  const qs = s.questions(field);
  assert.ok(qs.length > 0);
  assert.strictEqual(s.requiredAnswers(), info.needsPicker ? qs.length : info.fields.reduce((n, f) => n + s.questions(f).length, 0));
  assert.strictEqual(s.answeredCount(), 0);
  s.answer(qs[0].id, qs[0].options[0].id);
  assert.strictEqual(s.answerFor(qs[0].id), qs[0].options[0].id);
  assert.strictEqual(s.answeredCount(), 1);
  assert.deepStrictEqual(s.answerIds(), [qs[0].options[0].id]);
  s.clearAnswers();
  assert.strictEqual(s.answeredCount(), 0);
  assert.strictEqual(s.answerFor(qs[0].id), undefined);
});

test('requiredAnswers is null while a field must still be picked', () => {
  const s = Scoring.createSession('bio_math');
  rateAll(s, 3);
  const info = s.nextQuestions();
  if (info.needsPicker) {
    assert.strictEqual(s.fieldPick(), null);
    assert.strictEqual(s.requiredAnswers(), null);
  }
});

test('pickField(null) clears the pick', () => {
  const s = Scoring.createSession('bio_math');
  s.pickField('tech');
  assert.strictEqual(s.fieldPick(), 'tech');
  s.pickField(null);
  assert.strictEqual(s.fieldPick(), null);
});
