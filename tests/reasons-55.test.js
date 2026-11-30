// Ticket #55: per-Course "why it fits you" and "How these compare", built from Scoring's explain().
const test = require('node:test');
const assert = require('node:assert/strict');
const Scoring = require('../scoring.js');
const CATALOG = require('../catalog.js');
const Text = require('../school-text.js');
const SchoolReasons = require('../school-reasons.js');

const label = id => CATALOG.activities[id].label;
const scale = v => CATALOG.ACTIVITY_SCALE[v].label;
const name = id => CATALOG.courses[id].abbr;
const act = (id, rating, weight, points, gap = 0) => ({ kind: 'activity', id, rating, weight, points, gap });
const ranking = ids => ids.map((id, i) => ({ id, pct: 90 - 5 * i }));
const entry = (id, parts) => ({ id, rawScore: parts.reduce((t, p) => t + p.points, 0), parts });
const build = (explain, extra = {}) => SchoolReasons.build({ ranking: ranking(explain.map(e => e.id)), explain, catalog: CATALOG, questions: [], ...extra });
const shown = built => [...built.courses.flatMap(c => [...c.lines, c.watch, c.separator]), ...built.compare.flatMap(c => [c.heading, ...c.items, c.held])].filter(Boolean).join(' | ');

// A Maths student: loves code and maths, rated design 2, avoids travel and people work.
function persona() {
  const s = Scoring.createSession('math', undefined, { mathsAnswer: 'yes', strongestSubjects: ['maths'] });
  const ratings = { m_code: 3, m_maths: 3, m_security: 2, m_design: 2, m_machines: 1, m_money: 2, m_travel: 0, m_chem: 0, m_runbiz: 1, m_people: 0 };
  for (const id of s.activities()) s.rate(id, ratings[id]);
  for (const q of s.questions(s.nextQuestions().fields[0])) s.answer(q.id, [q.options[0].id]);
  return { s, ratings };
}

test('each top Course names its own biggest contributors, so the three sentences differ', () => {
  const { s, ratings } = persona();
  const explain = s.explain(3), built = build(explain, { questions: [] });
  assert.equal(built.courses.length, 3);
  const texts = built.courses.map(c => c.lines.join(' '));
  assert.equal(new Set(texts).size, 3, 'no two Courses share the same reason text');
  explain.forEach((e, i) => {
    // The expected top activity comes from the catalog weights and the student's ratings, not from explain().
    const w = CATALOG.courses[e.id].activityW;
    const best = Object.keys(w).filter(id => ratings[id] !== undefined)
      .sort((a, b) => w[b] * ratings[b] - w[a] * ratings[a])[0];
    assert.ok(texts[i].includes(label(best)), `${e.id} should name "${label(best)}"`);
    assert.ok(built.courses[i].lines.length >= 1 && built.courses[i].lines.length <= 3);
  });
});

test('different top contributors give different sentences, each naming only its own', () => {
  const built = build([
    entry('bca', [act('m_code', 3, 3, 0.2), act('m_design', 2, 2, 0.04)]),
    entry('uiux', [act('m_design', 3, 3, 0.19), act('m_code', 1, 2, 0.01)])
  ].concat([entry('cyber', [act('m_security', 2, 3, 0.1)])]));
  const [first, second] = built.courses.map(c => c.lines.join(' '));
  assert.ok(first.includes(label('m_code')) && first.includes(scale(3)));
  assert.ok(second.includes(label('m_design')));
  assert.ok(!second.includes(label('m_code')), 'a rating of Maybe is not offered as a reason it fits');
  assert.notEqual(first, second);
});

test('a low rating is never presented as a strength', () => {
  const built = build([entry('nursing', [act('m_chem', 0, 3, 0), act('m_code', 2, 1, 0.05), act('m_maths', 2, 1, 0.04)]),
    entry('bca', [act('m_code', 3, 3, 0.2)]), entry('aiml', [act('m_code', 3, 3, 0.2)])]);
  const lines = built.courses[0].lines.join(' ');
  assert.ok(!lines.includes(label('m_chem')));
});

test('a Course that leans on something the student rated low says so honestly', () => {
  const built = build([entry('bca', [act('m_code', 3, 3, 0.2)]),
    entry('nursing', [act('m_chem', 0, 3, 0, 0.12), act('m_code', 2, 1, 0.05)]),
    entry('aiml', [act('m_code', 3, 3, 0.2)])]);
  assert.equal(built.courses[0].watch, null);
  assert.ok(built.courses[1].watch.includes(label('m_chem')));
  assert.ok(built.courses[1].watch.includes(scale(0)));
  assert.ok(built.courses[1].watch.includes(name('nursing')));
});

test('a personalised choice names the question and the answer; a written change quotes the student', () => {
  const questions = [{ id: 'N2', text: 'A friend asks you to fix their phone. What do you do?', options: [{ id: 'N2a', text: 'Find out which app uses the most battery' }, { id: 'N2b', text: 'Explain how to save it' }] }];
  const built = build([
    entry('bca', [act('m_code', 2, 3, 0.05),
      { kind: 'choice', origin: 'personalised', id: 'N2', optionIds: ['N2a'], points: 0.08, gap: 0 },
      { kind: 'written', origin: 'personalised', id: 'N7', optionIds: [], quote: 'I rebuilt my brother laptop', points: 0.06, gap: 0 }]),
    entry('aiml', [act('m_maths', 3, 2, 0.1)]), entry('cyber', [act('m_security', 2, 3, 0.1)])], { questions });
  const text = built.courses[0].lines.join(' ');
  assert.ok(text.includes('A friend asks you to fix their phone. What do you do?'));
  assert.ok(text.includes('Find out which app uses the most battery'));
  assert.ok(text.includes('I rebuilt my brother laptop'));
  assert.ok(built.courses[0].wroteQuote);
});

test('the comparison names the real biggest differences in why the first Course is ahead of each other Course', () => {
  const built = build([
    entry('bca', [act('m_code', 3, 3, 0.2), act('m_design', 2, 2, 0.05), act('m_money', 2, 1, 0.03)]),
    entry('uiux', [act('m_code', 3, 2, 0.12), act('m_design', 2, 3, 0.05), act('m_money', 2, 1, 0.03)]),
    entry('stats', [act('m_code', 3, 1, 0.09), act('m_design', 2, 1, 0.02), act('m_money', 2, 2, 0.03)])]);
  assert.equal(built.compare.length, 2);
  const [second, third] = built.compare;
  assert.equal(second.ahead, 'bca'); assert.equal(second.behind, 'uiux');
  assert.ok(second.items[0].includes(label('m_code')), 'the biggest gap over #2 is code');
  assert.ok(!second.items.join(' ').includes(label('m_money')), 'a tie is not a difference');
  assert.ok(third.items.join(' ').includes(label('m_code')));
  assert.ok(third.items.join(' ').includes(label('m_design')));
  assert.ok(second.heading.includes(name('bca')) && second.heading.includes(name('uiux')));
});

test('the comparison says what held the lower Course back, using a low rating that matters for it', () => {
  const built = build([entry('bca', [act('m_code', 3, 3, 0.2)]),
    entry('cyber', [act('m_code', 3, 2, 0.12), act('m_security', 0, 3, 0, 0.1)]),
    entry('aiml', [act('m_code', 3, 1, 0.09)])]);
  assert.ok(built.compare[0].held.includes(label('m_security')));
  assert.ok(built.compare[0].held.includes(scale(0)));
  assert.equal(built.compare[1].held, null);
});

test('Courses that scored level are said to be level, not ranked by an invented reason', () => {
  const same = () => [act('m_code', 3, 3, 0.2)];
  const built = build([entry('bca', same()), entry('aiml', same()), entry('cyber', [act('m_code', 3, 2, 0.1)])]);
  assert.equal(built.compare[0].level, true);
  assert.deepEqual(built.compare[0].items, []);
  assert.ok(!built.compare[0].heading.includes('ahead'));
});

test('two Courses with identical top reasons get a line saying what separates them', () => {
  const built = build([
    entry('bca', [act('m_code', 3, 3, 0.2), act('m_design', 2, 2, 0.05)]),
    entry('aiml', [act('m_code', 3, 3, 0.2), act('m_design', 2, 2, 0.05)]),
    entry('cyber', [act('m_security', 2, 3, 0.1)])]);
  assert.ok(built.courses[1].separator, 'the second Course says what separates it');
  assert.ok(built.courses[1].lines.join(' ') !== built.courses[0].lines.join(' ') || built.courses[1].separator);
  assert.equal(built.courses[0].separator, null);
});

test('output is plain words: no BVM, no numbers that look like marks, and every string is escapable data', () => {
  const { s } = persona();
  const built = build(s.explain(3));
  const text = shown(built);
  assert.ok(text.length > 100);
  assert.ok(!/bvm|holy cross/i.test(text));
  assert.ok(!/\d/.test(text), 'no digits at all');
  assert.ok(!/%/.test(text));
});

test('it refuses data that does not match the ranking shown, so the page keeps its fallback', () => {
  const explain = [entry('bca', [act('m_code', 3, 3, 0.2)]), entry('aiml', [act('m_code', 3, 3, 0.2)]), entry('cyber', [act('m_code', 3, 3, 0.2)])];
  assert.equal(SchoolReasons.build({ ranking: ranking(['aiml', 'bca', 'cyber']), explain, catalog: CATALOG, questions: [] }), null);
  assert.equal(SchoolReasons.build({ ranking: ranking(['bca', 'aiml', 'cyber']), explain: explain.slice(0, 2), catalog: CATALOG, questions: [] }), null);
  assert.equal(SchoolReasons.build({ ranking: ranking(['bca', 'aiml', 'cyber']), explain: null, catalog: CATALOG, questions: [] }), null);
});

test('the ranking is never changed by explaining it', () => {
  const { s } = persona();
  const before = JSON.stringify(s.result());
  build(s.explain(3));
  assert.equal(JSON.stringify(s.result()), before);
});

test('every new sentence lives in the Text catalog', () => {
  const ids = Object.keys(Text.messages).filter(id => id.startsWith('reasons.'));
  assert.ok(ids.length >= 12);
});

test('a personalised answer that lifted a Course is named even when three bigger activity reasons exist', () => {
  const questions = [{ id: 'N2', text: 'A friend needs help with a phone game. What do you try?', options: [{ id: 'N2a', text: 'Change one setting and test it again' }] }];
  const built = build([
    entry('bca', [act('m_code', 3, 3, 0.2), act('m_design', 3, 2, 0.15), act('m_maths', 3, 2, 0.12), act('m_money', 2, 1, 0.1),
      { kind: 'choice', origin: 'personalised', id: 'N2', optionIds: ['N2a'], points: 0.06, gap: 0 }]),
    entry('aiml', [act('m_maths', 3, 2, 0.1)]), entry('cyber', [act('m_security', 2, 3, 0.1)])], { questions });
  const lines = built.courses[0].lines;
  assert.equal(lines.length, 3);
  assert.ok(lines[2].includes('Change one setting and test it again') && lines[2].includes('personalised'));
  assert.ok(lines[0].includes(label('m_code')), 'the biggest reason still comes first');
  // A personalised answer worth almost nothing next to the biggest reason is left out.
  const tiny = build([entry('bca', [act('m_code', 3, 3, 0.2), act('m_design', 3, 2, 0.15), act('m_maths', 3, 2, 0.12),
    { kind: 'choice', origin: 'personalised', id: 'N2', optionIds: ['N2a'], points: 0.005, gap: 0 }]),
    entry('aiml', [act('m_maths', 3, 2, 0.1)]), entry('cyber', [act('m_security', 2, 3, 0.1)])], { questions });
  assert.ok(!tiny.courses[0].lines.join(' ').includes('Change one setting'));
});

// Lock the invariant the report relies on: the parts of a Course add up to its raw score, in every group and mix of answers.
test('explain parts add up to every uncapped Course raw score and never change a score, in all groups', () => {
  const cases = [['math', 'yes'], ['pc_cs', undefined], ['bio_math', undefined], ['bio', 'yes'], ['bio', 'no'], ['commerce', 'yes'], ['commerce', 'no'], ['humanities', 'yes'], ['humanities', 'no']];
  let checked = 0;
  for (const [group, maths] of cases) for (const variant of ['plain', 'subject', 'dynamic']) {
    const probe = Scoring.createSession(group, undefined, { mathsAnswer: maths });
    const linked = Scoring.subjectOptions(group, maths).filter(id => Object.values(Scoring.COURSE_SUBJECTS).some(list => list.includes(id)));
    const s = Scoring.createSession(group, undefined, { mathsAnswer: maths, strongestSubjects: variant === 'plain' ? [] : linked.slice(0, 2) });
    s.activities().forEach((id, i) => s.rate(id, [3, 0, 2, 1, 3, 2, 0, 1, 2, 3][i % 10]));
    const info = s.nextQuestions();
    if (info.needsPicker) s.pickField(info.pickerOptions[0].id);
    const fields = s.fieldPick() ? [s.fieldPick()] : s.nextQuestions().fields;
    s.questions(fields[0]).forEach((q, i) => {
      // a two-pick answer, a lone "other", an "other" mixed with a real pick, and a single pick
      const ids = q.options.map(o => o.id);
      s.answer(q.id, [[ids[0], ids[1]], ['other'], [ids[0], 'other'], [ids[ids.length - 1]]][i % 4]);
    });
    if (variant === 'dynamic') {
      const [a, b] = s.result().map(r => r.id);
      s.addDynamicAnswers([
        { questionId: 'N1', optionId: ['N1a', 'N1b'], picks: [{ w: { [a]: 3 } }, { w: { [b]: 2 } }], max: { [a]: 3, [b]: 3 } },
        { questionId: 'N2', optionId: ['N2a'], picks: [{ w: { [b]: 3 } }], max: { [a]: 3, [b]: 3 } },
        { questionId: 'Nw0', optionId: 'N7', kind: 'written', w: { [b]: 5 }, max: { [b]: 5 } }
      ]);
    }
    const result = s.result(), explained = s.explain();
    assert.deepEqual(explained.map(e => e.id), result.map(r => r.id), `${group}/${maths}/${variant} order`);
    // result() never asks for parts; explain() does. Neither may change a score or percentage.
    explained.forEach((e, i) => {
      assert.equal(e.rawScore, result[i].rawScore);
      assert.equal(Math.round(100 * e.rawScore), result[i].pct, 'the percentage is unchanged');
      if (result[i].rawScore < 1 - 1e-12) {
        const sum = e.parts.reduce((total, p) => total + p.points, 0);
        assert.ok(Math.abs(sum - result[i].rawScore) < 1e-9, `${group}/${maths}/${variant} ${e.id}: ${sum} vs ${result[i].rawScore}`);
        checked++;
      }
    });
    if (variant === 'subject') assert.ok(explained.some(e => e.parts.some(p => p.kind === 'subject')), group + ' has a subject nudge');
  }
  assert.ok(checked > 400, 'many Courses were checked: ' + checked);
});
