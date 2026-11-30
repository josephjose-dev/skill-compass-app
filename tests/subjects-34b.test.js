// HANDOFF-34b: English joins every combination; eligibility must be exactly what main gave before.
const test = require('node:test');
const assert = require('node:assert/strict');
const Scoring = require('../scoring');
const before = require('./fixtures/eligibility-by-combination-main-2026-10-31.json');

test('every combination includes English', () => {
  for (const [id, subjects] of Object.entries(Scoring.SUBJECT_COMBINATIONS)) assert.ok(subjects.includes('english'), id);
});

test('eligibility for every combination is identical to main before English was added', () => {
  assert.deepEqual(Object.keys(Scoring.SUBJECT_COMBINATIONS).sort(), Object.keys(before).sort());
  for (const id of Object.keys(before)) assert.deepEqual(Scoring.eligibleFromSubjects(id), before[id], id);
});

test('each combination still resolves to its own ID and the same session as ticking its subjects', () => {
  for (const id of Object.keys(before)) {
    const s = Scoring.SUBJECT_COMBINATIONS[id];
    assert.equal(Scoring.subjectSelection(s).combinationId, id, id);
    assert.deepEqual(Scoring.createSession(s).eligibleCourses(), before[id], id);
  }
});
