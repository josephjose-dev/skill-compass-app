const test = require('node:test');
const assert = require('node:assert/strict');
const Scoring = require('../scoring');
const CATALOG = require('../catalog');

test('Bio-Maths shortcut and ticked subjects create the same subject-aware session', () => {
  const subjects = ['physics', 'chemistry', 'biology', 'maths'];
  const shortcut = Scoring.createSession('bio_math', undefined, { subjects });
  const ticked = Scoring.createSession(subjects);
  assert.equal(ticked.combinationId, 'bio_math');
  assert.equal(ticked.subjectGroup, 'bio_math');
  assert.deepEqual(ticked.subjects, subjects.slice().sort());
  assert.deepEqual(ticked.eligibleCourses(), shortcut.eligibleCourses());
  assert.deepEqual(ticked.result(), shortcut.result());
});

for (const id of ['bio_math', 'cs_math', 'bio', 'commerce_maths', 'commerce_ca', 'humanities']) {
  test(id + ': shortcut and ticked subjects agree throughout a session', () => {
    const subjects = Scoring.SUBJECT_COMBINATIONS[id];
    const sessions = [Scoring.createSession(id, undefined, { subjects }), Scoring.createSession([...subjects].reverse())];
    for (const session of sessions) {
      for (const activity of session.activities()) session.rate(activity, 2);
      const info = session.nextQuestions();
      const field = info.needsPicker ? info.pickerOptions[0].id : null;
      session.pickField(field);
      for (const f of field ? [field] : info.fields) for (const q of session.questions(f)) session.answer(q.id, q.options[0].id);
    }
    const [shortcut, ticked] = sessions;
    assert.equal(ticked.combinationId, id);
    assert.deepEqual(ticked.subjects, shortcut.subjects);
    assert.deepEqual(ticked.eligibleCourses(), shortcut.eligibleCourses());
    assert.deepEqual(ticked.nextQuestions(), shortcut.nextQuestions());
    assert.deepEqual(ticked.result(), shortcut.result());
    assert.deepEqual(ticked.result().map(r => r.id).sort(), ticked.eligibleCourses().slice().sort());
  });
}

// Q-027 re-decision, 2026-10-29; checked sources in eligibility-rules.json.
const has = (combination, course) => Scoring.eligibleFromSubjects(combination).includes(course);
test('Q-027 BCA: MGU/Kerala accept CS without Maths; MGU accepts Accountancy', () => {
  for (const id of ['pc_cs', 'commerce_plain', 'commerce_ca', 'humanities_maths']) assert.equal(has(id, 'bca'), true);
  assert.equal(has('bio', 'bca'), false);
});
test('Q-027 Cyber: MGU Maths plus three science subjects, medium confidence', () => {
  for (const id of ['cs_math', 'bio_math']) assert.equal(has(id, 'cyber'), true);
  for (const id of ['bio', 'pc_cs', 'commerce_maths', 'humanities_maths']) assert.equal(has(id, 'cyber'), false);
});
test('Q-027 B.Pharm: CEE Physics/Chemistry and Biology or Maths', () => {
  for (const id of ['bio', 'bio_math', 'cs_math']) assert.equal(has(id, 'bpharm'), true);
  for (const id of ['pc_cs', 'humanities_maths', 'commerce_maths']) assert.equal(has(id, 'bpharm'), false);
});
test('Q-027 Statistics: MGU Maths or Statistics; Commerce Maths has only a partial route', () => {
  for (const id of ['commerce_maths', 'humanities_maths']) assert.equal(has(id, 'stats'), true);
  for (const id of ['commerce_ca', 'commerce_plain', 'pc_cs', 'bio']) assert.equal(has(id, 'stats'), false);
});
test('Q-027 FinTech: Sacred Heart permits other subjects; no universal Maths rule', () => {
  for (const id of Object.keys(Scoring.SUBJECT_COMBINATIONS)) assert.equal(has(id, 'fintech'), true);
});
test('Q-027 technical routes: Physics and Maths required; Humanities Maths does not unlock them', () => {
  for (const course of ['coreeng', 'barch', 'aiml', 'marine']) {
    assert.equal(has('humanities_maths', course), false);
    assert.equal(has('cs_math', course), true);
  }
  // No owner decision opens AI/ML (or Pure Sciences) to anyone new: they stay exactly as on main.
  assert.equal(has('pc_cs', 'aiml'), false);
  for (const id of ['bio', 'pc_cs', 'humanities_maths', 'commerce_maths']) assert.equal(has(id, 'puresci'), false);
  assert.equal(has('cs_math', 'puresci'), true);
});
test('mixed sets resolve correctly and Strongest subjects use actual subjects', () => {
  for (const [id, group] of [['commerce_ca', 'commerce'], ['humanities_maths', 'humanities'], ['pc_cs', 'math']]) {
    const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS[id]);
    assert.equal(session.combinationId, id);
    assert.equal(session.subjectGroup, group);
  }
  assert.doesNotThrow(() => Scoring.createSession('commerce_ca', undefined, { strongestSubjects: ['computer_applications'] }));
  assert.throws(() => Scoring.createSession('commerce_ca', undefined, { strongestSubjects: ['physics'] }));
});
// Eligibility on main, written independently: the Course's own groups, minus Maths-only Courses when the
// student has no Maths. Subject-based eligibility may differ from this ONLY for the listed Course/combination pairs.
const ALLOWED_CHANGES = {
  // Q-027 re-decision 2026-10-29 rule 2 (Cyber needs Maths and three sciences; rules file cyber)
  'bio:cyber': false, 'pc_cs:cyber': false,
  // Q-027 rule 3 (B.Pharm needs Biology or Maths; rules file bpharm)
  'pc_cs:bpharm': false,
  // Q-027 rule 4 / rules file stats (Maths or Statistics)
  'pc_cs:stats': false, 'commerce_ca:stats': false, 'commerce_plain:stats': false, 'humanities_maths:stats': true,
  // Q-027 rule 1 / rules file bca (Maths, CS, Statistics, Accountancy or Computer Applications)
  'humanities_maths:bca': true,
  // Q-027 rule 4 / rules file fintech (requiredSubjects open: Sacred Heart no-Maths route)
  'bio:fintech': true, 'humanities:fintech': true, 'humanities_maths:fintech': true
};
test('every combination keeps main eligibility for every Course except the listed Q-027 / rules-file changes', () => {
  const hit = new Set();
  for (const [id, subjects] of Object.entries(Scoring.SUBJECT_COMBINATIONS)) {
    const session = Scoring.createSession(subjects);
    const eligible = new Set(session.eligibleCourses());
    const hasMaths = subjects.includes('maths');
    for (const course of CATALOG.COURSES) {
      const key = id + ':' + course.id;
      const main = course.eligibleGroups.includes(session.subjectGroup) && (course.requiresMaths !== true || hasMaths);
      if (key in ALLOWED_CHANGES) { hit.add(key); assert.equal(eligible.has(course.id), ALLOWED_CHANGES[key], key); }
      else assert.equal(eligible.has(course.id), main, key);
    }
  }
  assert.deepEqual([...hit].sort(), Object.keys(ALLOWED_CHANGES).sort(), 'every allowlist entry must be exercised');
});
test('BVM membership never changes any combination ranking', () => {
  for (const subjects of Object.values(Scoring.SUBJECT_COMBINATIONS)) {
    const flipped = { ...CATALOG, COURSES: CATALOG.COURSES.map(c => ({ ...c, isBvm: !c.isBvm })) };
    assert.deepEqual(Scoring.createSession(subjects, flipped).result(), Scoring.createSession(subjects).result());
  }
});
test('Physics + Chemistry + Maths is Maths-with-science whether or not CS or an extra subject is ticked', () => {
  for (const extra of [[], ['computer_science'], ['geology'], ['statistics'], ['english']]) {
    const session = Scoring.createSession(['physics', 'chemistry', 'maths', ...extra]);
    assert.equal(session.combinationId, 'cs_math', extra.join());
    assert.equal(session.subjectGroup, 'math');
    const eligible = session.eligibleCourses();
    for (const course of ['coreeng', 'barch', 'marine']) assert.ok(eligible.includes(course), extra + ' ' + course);
  }
  assert.equal(Scoring.createSession(['physics', 'chemistry', 'maths', 'biology']).combinationId, 'bio_math');
});
test('Physics + Chemistry alone (no Maths, Biology or CS) stays unmatched with an honest, non-Humanities group', () => {
  const session = Scoring.createSession(['physics', 'chemistry']);
  assert.equal(session.combinationId, null);
  assert.notEqual(session.subjectGroup, 'humanities');
  assert.equal(session.subjectGroup, 'math');
  assert.equal(Scoring.subjectSelection(['biology']).subjectGroup, 'bio');
  assert.equal(Scoring.subjectSelection(['accountancy']).subjectGroup, 'commerce');
  assert.equal(Scoring.subjectSelection(['history', 'english']).subjectGroup, 'humanities');
});
test('Strongest-subject choices keep English for all, Art/Geography for Humanities and Computer Science for Commerce', () => {
  const options = id => Scoring.subjectOptions(Scoring.SUBJECT_COMBINATIONS[id]);
  for (const id of Object.keys(Scoring.SUBJECT_COMBINATIONS)) {
    assert.ok(options(id).includes('english'), id + ' english');
    assert.ok(options(id).includes('other'), id);
    for (const subject of Scoring.SUBJECT_COMBINATIONS[id]) assert.ok(options(id).includes(subject), id + ' ' + subject);
  }
  for (const id of ['humanities', 'humanities_maths']) for (const s of ['art', 'geography']) assert.ok(options(id).includes(s), id + ' ' + s);
  assert.ok(Scoring.subjectOptions(['accountancy', 'business_studies', 'economics', 'computer_science']).includes('computer_science'));
  assert.ok(options('commerce_ca').includes('computer_applications'));
  assert.ok(!options('bio').includes('art'));
  // The one-tap Humanities student can pick Art and English as Strongest subjects and be nudged.
  assert.doesNotThrow(() => Scoring.createSession('humanities', undefined, { strongestSubjects: ['art', 'english'] }));
  assert.doesNotThrow(() => Scoring.createSession(Scoring.SUBJECT_COMBINATIONS.humanities, undefined, { strongestSubjects: ['geography'] }));
});
test('unknown mixtures conservatively grant only common eligibility; invalid subject lists reject', () => {
  const session = Scoring.createSession(['biology']);
  assert.equal(session.combinationId, null);
  assert.equal(session.subjectGroup, 'bio');
  for (const id of session.eligibleCourses()) assert.equal(CATALOG.courses[id].eligibleGroups.length, 5);
  for (const bad of [[], ['physics', 'physics'], ['student name'], 'unlisted', null, {}]) assert.throws(() => Scoring.eligibleFromSubjects(bad));
});
test('the unmatched-subjects note is in a student\'s words and says they can go back and pick again', () => {
  const SchoolText = require('../school-text');
  const note = SchoolText.t('quiz.subject.unmatched');
  assert.match(note, /go back/i);
  assert.match(note, /pick again/i);
  assert.doesNotMatch(note, /combination|subject groups/i);
});
test('retired quiz keys are gone (no Maths question, no closest-group picker)', () => {
  const SchoolText = require('../school-text');
  for (const key of ['quiz.subject.pc_cs', 'quiz.subject.other', 'quiz.subject.closest', 'quiz.subject.closest.help',
    'quiz.maths.question', 'quiz.maths.yes', 'quiz.maths.no']) assert.throws(() => SchoolText.t(key), undefined, key);
});
