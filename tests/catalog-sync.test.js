const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

test('Catalog.gs is identical to catalog.js', () => {
  const root = path.join(__dirname, '..');
  const catalogJs = fs.readFileSync(path.join(root, 'catalog.js'), 'utf8');
  const catalogGs = fs.readFileSync(path.join(root, 'backend', 'src', 'Catalog.gs'), 'utf8');

  assert.strictEqual(catalogJs, catalogGs, 'backend/src/Catalog.gs must match catalog.js byte-for-byte. Run `npm run sync`');
});

test('Scoring.gs is identical to scoring.js', () => {
  const root = path.join(__dirname, '..');
  const scoringJs = fs.readFileSync(path.join(root, 'scoring.js'), 'utf8');
  const scoringGs = fs.readFileSync(path.join(root, 'backend', 'src', 'Scoring.gs'), 'utf8');

  assert.strictEqual(scoringJs, scoringGs, 'backend/src/Scoring.gs must match scoring.js byte-for-byte. Run `npm run sync`');
});

test('CATALOG structure and data integrity', () => {
  const root = path.join(__dirname, '..');
  const CATALOG = require(path.join(root, 'catalog.js'));

  assert.ok(CATALOG.version, 'CATALOG.version should be defined');
  assert.strictEqual(CATALOG.QUIZ_VERSION, 2, 'QUIZ_VERSION should be 2');
  assert.strictEqual(CATALOG.COURSES.length, 28, 'Should have 28 courses');
  assert.strictEqual(CATALOG.ACTIVITIES.length, 50, 'Should have 50 activities in pool');
  assert.strictEqual(CATALOG.SUBJECT_GROUPS.length, 5, 'Should have 5 subject groups');
  assert.ok(CATALOG.ACTIVITY_SETS, 'ACTIVITY_SETS should be defined');
  CATALOG.SUBJECT_GROUPS.forEach(g => {
    assert.strictEqual(CATALOG.ACTIVITY_SETS[g.id].length, 10, `${g.id} should have exactly 10 activities`);
  });
  assert.ok(CATALOG.FIELD_PICKER, 'FIELD_PICKER should be defined');
  assert.ok(CATALOG.TIEBREAKERS, 'TIEBREAKERS should be defined');

  // Verify v1 fields removed from active catalog
  assert.strictEqual(CATALOG.INTERESTS, undefined, 'v1 INTERESTS should be removed');
  assert.strictEqual(CATALOG.SKILLS, undefined, 'v1 SKILLS should be removed');
  assert.strictEqual(CATALOG.SCENARIOS, undefined, 'v1 SCENARIOS should be removed');

  assert.ok(CATALOG.PATHWAYS, 'PATHWAYS should be defined');
  assert.ok(Array.isArray(CATALOG.PATHWAYS) && CATALOG.PATHWAYS.length >= 5, 'Should have at least 5 verified pathways');
  const validCourseIds = CATALOG.COURSES.map(c => c.id);
  CATALOG.PATHWAYS.forEach(p => {
    assert.ok(p.id, 'Pathway must have id');
    assert.ok(['mgu_kerala', 'national'].includes(p.scope), 'Pathway scope must be mgu_kerala or national');
    assert.ok(p.title, 'Pathway must have title');
    assert.ok(Array.isArray(p.fromStreams) && p.fromStreams.length > 0, 'Pathway must have fromStreams array');
    assert.ok(validCourseIds.includes(p.targetCourse), `Pathway targetCourse ${p.targetCourse} must exist in CATALOG.COURSES`);
    assert.ok(p.timing, 'Pathway must have timing');
    assert.ok(p.summary, 'Pathway must have summary');
    assert.ok(p.prerequisite, 'Pathway must have prerequisite');
    assert.ok(p.authorityUrl, 'Pathway must have authorityUrl');
  });

  // Verify frozen v1 catalog preserves v1 structures
  const frozen = require(path.join(root, 'docs', 'quiz-v2', 'catalog-v1.frozen.js'));
  assert.strictEqual(frozen.INTERESTS.length, 12, 'Frozen catalog should preserve 12 interests');
  assert.strictEqual(frozen.SKILLS.length, 9, 'Frozen catalog should preserve 9 skills');
  assert.strictEqual(frozen.SCENARIOS.length, 6, 'Frozen catalog should preserve 6 scenarios');
});
