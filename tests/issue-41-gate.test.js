const test = require('node:test');
const assert = require('node:assert/strict');
const fixture = require('./ai/personas-2026-10-12.json');
const { replayPersonas, validatePersonas, gradeRankings, withStrongest } = require('../scripts/eval-gate.js');
const strongest = require('./ai/persona-strongest-2026-10-13.json');

const withSubjects = (index, extra) => ({ ...fixture, personas: fixture.personas.map((p, i) => i === index ? { ...p, ...extra } : p) });

test('personas without Strongest-subject answers replay exactly as before, and the gate still passes', async () => {
  assert.ok(fixture.personas.every(p => !('strongest_subjects' in p)));
  await validatePersonas(fixture);
  const result = gradeRankings(replayPersonas(fixture));
  assert.equal(result.passed, true);
});

test('persona schema accepts optional Strongest subjects, applies them in replay, and rejects invalid ones', async () => {
  const index = fixture.personas.findIndex(p => p.subject_group === 'commerce');
  const persona = fixture.personas[index];
  const subjects = ['accountancy', 'economics'];
  const plain = replayPersonas(fixture)[index];
  const boosted = replayPersonas(withSubjects(index, { strongest_subjects: subjects, enjoyed_subject: 'accountancy' }))[index];
  assert.deepEqual([...boosted.actual].sort(), [...plain.actual].sort(), 'never removes a Course');
  assert.deepEqual(boosted.actual, boosted.flipped, 'BVM-flip neutral');
  await validatePersonas(withSubjects(index, { strongest_subjects: subjects, enjoyed_subject: 'accountancy' }));
  await assert.rejects(validatePersonas(withSubjects(index, { strongest_subjects: ['physics'] })), /Invalid runtime quiz payload/);
  await assert.rejects(validatePersonas(withSubjects(index, { strongest_subjects: ['other'], enjoyed_subject: null })), /Invalid runtime quiz payload/);
  await validatePersonas(withSubjects(index, { strongest_subjects: ['other'], written: { strongest_subject: 'Statistics' } }));
  assert.throws(() => replayPersonas(withSubjects(index, { strongest_subjects: ['physics'] })), /Invalid Strongest subjects/);
  assert.ok(persona);
});

test('recorded blind Strongest-subject answers merge into every persona without touching expectations or answers', async () => {
  assert.match(strongest.author, /Haiku/);
  const merged = withStrongest(fixture, strongest);
  assert.equal(merged.personas.length, 15);
  merged.personas.forEach((p, i) => {
    const original = fixture.personas[i], recorded = strongest.answers[p.id];
    assert.ok(recorded, p.id);
    assert.deepEqual(p.strongest_subjects, recorded.strongest_subjects);
    assert.equal(p.enjoyed_subject, recorded.enjoyed_subject);
    assert.deepEqual(p.expected_top3, original.expected_top3);
    assert.deepEqual(p.answers, original.answers);
    assert.deepEqual(p.ratings, original.ratings);
    // Other text is a Written answer only; nothing else is written.
    assert.deepEqual(Object.keys(p.written || {}), recorded.strongest_subjects.includes('other') ? ['strongest_subject'] : []);
  });
  assert.equal(merged.personas.find(p => p.id === 'bio-unsure-1').written.strongest_subject, 'Drawing and poster art');
  await validatePersonas(merged);
  const rows = replayPersonas(merged);
  rows.forEach(row => assert.deepEqual(row.actual, row.flipped, row.id));
  assert.throws(() => withStrongest(fixture, { ...strongest, answers: { ...strongest.answers, 'bio-sure-1': undefined } }), /Missing Strongest-subject answers/);
});
