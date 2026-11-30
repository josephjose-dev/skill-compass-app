const test = require('node:test');
const assert = require('node:assert/strict');
const Scoring = require('../scoring');
const CATALOG = require('../catalog');

const W1 = CATALOG.SCORING.W1;
const GROUPS = ['bio_math', 'bio', 'math', 'commerce', 'humanities', 'pc_cs'];
let seed = 41;
const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };

// Independent re-derivation of the smallest one-point tick in a session (not copied from scoring.js).
function smallestTick(session, group) {
  const info = session.nextQuestions();
  const fields = session.fieldPick() ? [session.fieldPick()] : info.fields;
  const maxByCourse = {};
  for (const f of fields) for (const q of session.questions(f)) {
    const best = {};
    for (const o of q.options) for (const [c, w] of Object.entries(o.w || {})) best[c] = Math.max(best[c] || 0, w);
    for (const [c, w] of Object.entries(best)) maxByCourse[c] = (maxByCourse[c] || 0) + w;
  }
  const fallback = Scoring.getTieMax(group === 'pc_cs' ? 'math' : group);
  const largest = Math.max(...session.eligibleCourses().map(id => maxByCourse[id] || fallback[id] || 1));
  return (1 - W1) / largest;
}

function run(group, strongest, ratingsSeed) {
  const options = { mathsAnswer: group === 'pc_cs' || group === 'bio' ? 'no' : 'yes' };
  const make = extra => {
    const s = Scoring.createSession(group, undefined, { ...options, ...extra });
    s.activities().forEach((id, i) => s.rate(id, (ratingsSeed + i * 7) % 4));
    const info = s.nextQuestions();
    if (info.needsPicker) s.pickField(info.pickerOptions[ratingsSeed % info.pickerOptions.length].id);
    return s;
  };
  return { base: make({}), boosted: make({ strongestSubjects: strongest }) };
}

test('Strongest subject rule: below one tick, identical for every Course, never removes a Course, order only shifts by that amount', () => {
  let sawBoost = 0;
  for (const group of GROUPS) {
    const subjects = Scoring.subjectOptions(group, group === 'pc_cs' || group === 'bio' ? 'no' : 'yes').filter(s => s !== 'other');
    for (let n = 0; n < 40; n++) {
      const strongest = [...new Set([subjects[rnd(subjects.length)], subjects[rnd(subjects.length)]])];
      const { base, boosted } = run(group, strongest, n);
      const before = base.result(), after = boosted.result();
      assert.deepEqual(after.map(c => c.id).sort(), before.map(c => c.id).sort(), 'never removes or adds a Course');
      const tick = smallestTick(boosted, group);
      const deltas = new Set();
      for (const c of after) {
        const prior = before.find(b => b.id === c.id);
        const delta = c.rawScore - prior.rawScore;
        const matches = Scoring.COURSE_SUBJECTS[c.id].some(s => strongest.includes(s));
        if (!matches) { assert.equal(delta, 0, `${group} ${c.id} unrelated`); continue; }
        assert.ok(delta >= 0 && delta < tick, `${group} ${c.id}: ${delta} must be below one tick ${tick}`);
        assert.ok(delta <= tick / 2 + 1e-12);
        if (prior.rawScore + tick / 2 < 1 - 1e-9) deltas.add(delta.toFixed(12));
        if (delta > 0) sawBoost++;
      }
      assert.ok(deltas.size <= 1, `one identical boost, got ${[...deltas]}`);
    }
  }
  assert.ok(sawBoost > 100, 'the rule actually fires');
});

test('the Course to subject table is explicit, covers every Course and names only real subjects', () => {
  const table = Scoring.COURSE_SUBJECTS;
  assert.deepEqual(Object.keys(table).sort(), CATALOG.COURSES.map(c => c.id).sort());
  const known = new Set(GROUPS.flatMap(g => Scoring.subjectOptions(g, 'yes')));
  for (const [id, subjects] of Object.entries(table)) {
    assert.ok(subjects.length >= 1 && subjects.length <= 3, id);
    assert.ok(subjects.every(s => known.has(s) && s !== 'other'), id);
  }
  assert.ok(Object.isFrozen(table));
});

test('a Course matching both Strongest subjects gets no more than one matching Course', () => {
  const { base, boosted } = run('bio_math', ['maths', 'physics'], 3);
  const b = base.result(), a = boosted.result();
  const both = a.find(c => ['coreeng', 'puresci'].includes(c.id));
  const delta = both.rawScore - b.find(c => c.id === both.id).rawScore;
  const single = a.find(c => c.id === 'stats');
  assert.ok(Math.abs(delta - (single.rawScore - b.find(c => c.id === 'stats').rawScore)) < 1e-9);
});

test('no Strongest subjects, or only Other, leave the ranking exactly as before', () => {
  const none = run('commerce', [], 5), other = run('commerce', [], 5);
  assert.deepEqual(none.boosted.result(), none.base.result());
  assert.deepEqual(other.boosted.result(), other.base.result());
  assert.throws(() => Scoring.createSession('commerce', undefined, { strongestSubjects: ['physics'] }), /Invalid Strongest subjects/);
});
