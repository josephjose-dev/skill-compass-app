const test = require('node:test');
const assert = require('node:assert/strict');
const Scoring = require('../scoring.js');
const CATALOG = require('../catalog.js');

function sessionFor(group, field) {
  const s = Scoring.createSession(group);
  s.activities().forEach(id => s.rate(id, 0));
  if (s.nextQuestions().needsPicker) s.pickField(field);
  return s;
}

test('all visible Tie-breaker pairs split points and preserve single-pick rankings', () => {
  let pairs = 0;
  for (const { id: group } of CATALOG.SUBJECT_GROUPS) {
    for (const field of ['tech', 'health', 'creative', 'business', 'society']) {
      for (const q of Scoring.visibleTiebreakers(group, field)) {
        const options = [...q.options, { id: 'other', w: {} }];
        // Isolate each visible catalog question so even joined/hosted fields are covered.
        const host = group === 'bio' ? 'health' : 'tech';
        const cat = { ...CATALOG, courses: null, FIELD_JOINS: {}, JOIN_OPTIONS: {},
          COURSES: CATALOG.COURSES.map(c => ({ ...c, field: host })), TIEBREAKERS: { [host]: [q] } };
        const score = ids => { const s = Scoring.createSession(group, cat); s.answer(q.id, ids); return s.result(); };
        for (const option of options) assert.deepEqual(score([option.id]), score(option.id));
        for (let i = 0; i < options.length; i++) for (let j = i + 1; j < options.length; j++) {
          const first = score(options[i].id), second = score(options[j].id);
          const pair = score([options[i].id, options[j].id]);
          for (const row of pair) {
            const a = first.find(r => r.id === row.id), b = second.find(r => r.id === row.id);
            assert.equal(row.tiePts, (a.tiePts + b.tiePts) / 2);
            assert.ok(row.tiePts <= Math.max(a.tiePts, b.tiePts));
          }
          pairs++;
        }
      }
    }
  }
  assert.ok(pairs > 100);
  console.log('Catalog option pairs checked:', pairs);
});

test('dynamic picks are averaged after each bounded weight is validated', () => {
  for (let a = 0; a <= 3; a++) for (let b = 0; b <= 3; b++) {
    const s = sessionFor('math', 'tech');
    s.addDynamicAnswers([{ questionId: 'N1', optionId: ['N1a', 'N1b'],
      picks: [{ w: { aiml: a } }, { w: { aiml: b } }], max: { aiml: 3 } }]);
    const row = s.result().find(r => r.id === 'aiml');
    assert.equal(row.tiePts, (a + b) / 2);
    assert.ok(row.tiePts <= Math.max(a, b));
  }
  const s = sessionFor('math', 'tech');
  s.addDynamicAnswers([{ questionId: 'N1', optionId: ['N1a', 'other'],
    picks: [{ w: { aiml: 3 } }, { w: {} }], max: { aiml: 3 } }]);
  assert.equal(s.result().find(r => r.id === 'aiml').tiePts, 1.5);
  assert.throws(() => s.addDynamicAnswers([{ questionId: 'N1', optionId: ['N1a', 'N1b'],
    picks: [{ w: { aiml: 4 } }, { w: {} }], max: { aiml: 3 } }]));
});

test('all Fallback-bank dynamic option pairs stay within single-pick maxima, including Other and sparse Course weights', () => {
  const bank = require('../data/ai/fallback-bank.json');
  const generated = require('./ai/fixtures.js').output().questions.filter(q => q.type === 'choice');
  let pairs = 0;
  for (const { id: group } of CATALOG.SUBJECT_GROUPS) {
    const eligible = Scoring.eligibleCourses(group);
    const questions = [...bank.clusters.flatMap(c => c.choice), ...generated];
    for (const q of questions) {
      const options = [...q.options.map(o => ({ id: o.id,
        w: Object.fromEntries(Object.entries(o.w).filter(([id]) => eligible.includes(id))) })), { id: 'other', w: {} }];
      const max = {};
      for (const o of options) for (const [id, w] of Object.entries(o.w)) max[id] = Math.max(max[id] || 0, w);
      const score = picks => {
        const s = Scoring.createSession(group);
        s.addDynamicAnswers([{ questionId: 'N1', optionId: picks.map(o => o.id), picks, max }]);
        return s.result();
      };
      for (let i = 0; i < options.length; i++) for (let j = i + 1; j < options.length; j++) {
        const a = score([options[i]]), b = score([options[j]]), pair = score([options[i], options[j]]);
        for (const row of pair) {
          const first = a.find(r => r.id === row.id), second = b.find(r => r.id === row.id);
          assert.equal(row.tiePts, (first.tiePts + second.tiePts) / 2);
          assert.ok(row.tiePts <= Math.max(first.tiePts, second.tiePts));
        }
        assert.ok(pair.reduce((n, row) => n + row.tiePts, 0) <= Math.max(a.reduce((n, row) => n + row.tiePts, 0), b.reduce((n, row) => n + row.tiePts, 0)));
        pairs++;
      }
    }
  }
  console.log('Dynamic bank/generated option pairs checked:', pairs);
  assert.ok(pairs > 100);
});

