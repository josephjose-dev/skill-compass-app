// Ticket #54: the Stream thinking questions file and the pure rules around it. No provider, store or network.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildThinking, DIMENSIONS } = require('./thinking-fixture.js');
const COURSE_IDS = require('../../catalog.js').COURSES.map(course => course.id);
const load = () => import('../../netlify/functions/lib/thinking.mjs');
const check = async data => (await load()).validateThinkingQuestions(data, { courseIds: COURSE_IDS, dimensions: DIMENSIONS });
const mutate = (edit) => { const data = buildThinking(); edit(data); return data; };

test('a well-formed file has no errors', async () => assert.deepEqual(await check(buildThinking()), []));

test('every rule of the file is enforced', async () => {
  const cases = [
    ['a group with 3 questions', d => d.groups.bio.pop(), /bio.*4 questions/],
    ['a group with 5 questions', d => d.groups.bio.push({ ...d.groups.bio[0], id: 'X5' }), /bio.*4 questions/],
    ['a missing group', d => delete d.groups.commerce, /commerce/],
    ['an unknown group', d => { d.groups.extra = d.groups.bio; }, /extra/],
    ['a repeated question id', d => { d.groups.bio[1].id = d.groups.bio[0].id; }, /duplicate.*id/i],
    ['a question id used in two groups', d => { d.groups.math[0].id = d.groups.bio[0].id; }, /duplicate.*id/i],
    ['2 options', d => d.groups.bio[0].options.pop(), /3.4 options/],
    ['5 options', d => d.groups.bio[0].options.push({ id: 'y', text: 'More', relates_to: { bca: 1 } }, { id: 'zz', text: 'More', relates_to: { bca: 1 } }), /3.4 options/],
    ['a repeated option id', d => { d.groups.bio[0].options[1].id = d.groups.bio[0].options[0].id; }, /duplicate.*option/i],
    ['an unknown Course id', d => { d.groups.bio[0].options[0].relates_to = { notacourse: 2 }; }, /notacourse/],
    ['weight 4', d => { d.groups.bio[0].options[0].relates_to = { bca: 4 }; }, /weight/],
    ['weight -1', d => { d.groups.bio[0].options[0].relates_to = { bca: -1 }; }, /weight/],
    ['3 Courses on one option', d => { d.groups.bio[0].options[0].relates_to = { bca: 1, aiml: 1, cyber: 1 }; }, /at most 2/],
    ['an unknown dimension', d => { d.groups.bio[0].dimension = 'vibes'; }, /dimension/],
    ['a repeated dimension in a group', d => { d.groups.bio[1].dimension = d.groups.bio[0].dimension; }, /4 different dimensions/],
    ['an Other option (the page adds it)', d => { d.groups.bio[0].options[0].id = 'other'; }, /added by the page/],
    ['an empty question', d => { d.groups.bio[0].question = '  '; }, /question/],
    ['no source note', d => { d.source = ''; }, /source/],
    ['a bad id shape', d => { d.groups.bio[0].id = 'has space'; }, /id/]
  ];
  for (const [name, edit, expected] of cases) assert.match((await check(mutate(edit))).join('\n'), expected, name);
});

test('the real file, once the research lands, passes the same rules', async () => {
  const file = path.join(__dirname, '../../data/stream-thinking-questions.json');
  if (!fs.existsSync(file)) return;
  assert.deepEqual(await check(JSON.parse(fs.readFileSync(file, 'utf8'))), []);
});

test('the Subject group a student sees is derived from group and Maths answer', async () => {
  const { thinkingGroup } = await load();
  assert.equal(thinkingGroup('bio_math', 'yes'), 'bio_math');
  assert.equal(thinkingGroup('bio', 'no'), 'bio');
  assert.equal(thinkingGroup('math', 'yes'), 'math');
  assert.equal(thinkingGroup('math', 'no'), 'pc_cs');
  assert.equal(thinkingGroup('commerce', 'yes'), 'commerce');
  assert.equal(thinkingGroup('humanities', 'no'), 'humanities');
});

test('students see the questions without the Course hints; answers are 1-2 picks, Other needs their own words', async () => {
  const { createThinking } = await load();
  const thinking = createThinking(buildThinking());
  const shown = thinking.questionsFor('bio_math', 'yes');
  assert.equal(shown.length, 4);
  assert.deepEqual(Object.keys(shown[0]).sort(), ['id', 'options', 'question']);
  assert.deepEqual(Object.keys(shown[0].options[0]).sort(), ['id', 'text']);
  const answers = Object.fromEntries(shown.map(q => [q.id, { picks: [q.options[0].id] }]));
  assert.deepEqual(thinking.validAnswers('bio_math', 'yes', answers), answers);
  const two = { ...answers, [shown[0].id]: { picks: [shown[0].options[0].id, shown[0].options[1].id] } };
  assert.ok(thinking.validAnswers('bio_math', 'yes', two), 'two picks are allowed');
  const three = { ...answers, [shown[0].id]: { picks: shown[0].options.map(o => o.id) } };
  assert.equal(thinking.validAnswers('bio_math', 'yes', three), null, 'three picks are not');
  const other = { ...answers, [shown[0].id]: { picks: ['other'], other: 'I would ask my cousin first' } };
  assert.equal(thinking.validAnswers('bio_math', 'yes', other)[shown[0].id].other, 'I would ask my cousin first');
  assert.equal(thinking.validAnswers('bio_math', 'yes', { ...answers, [shown[0].id]: { picks: ['other'] } }), null, 'Other needs words');
  assert.equal(thinking.validAnswers('bio_math', 'yes', { ...answers, [shown[0].id]: { picks: ['other'], other: '   ' } }), null);
  assert.equal(thinking.validAnswers('bio_math', 'yes', { ...answers, [shown[0].id]: { picks: ['other'], other: 'x'.repeat(301) } }), null, '300 characters at most');
  assert.equal(thinking.validAnswers('bio_math', 'yes', { ...answers, [shown[0].id]: { picks: [shown[0].options[0].id], other: 'stray words' } }), null, 'words only with Other');
  assert.equal(thinking.validAnswers('bio_math', 'yes', { ...answers, [shown[0].id]: { picks: [] } }), null);
  assert.equal(thinking.validAnswers('bio_math', 'yes', { ...answers, [shown[0].id]: { picks: ['zzz'] } }), null, 'unknown option');
  assert.equal(thinking.validAnswers('bio_math', 'yes', { ...answers, [shown[0].id]: { picks: [shown[0].options[0].id, shown[0].options[0].id] } }), null, 'repeat');
  assert.equal(thinking.validAnswers('bio_math', 'yes', { ...answers, extra: { picks: ['a'] } }), null, 'unknown question');
  const short = { ...answers }; delete short[shown[3].id];
  assert.equal(thinking.validAnswers('bio_math', 'yes', short), null, 'all four must be answered');
  const evidence = thinking.evidenceFor('bio_math', 'yes', other, text => text.toUpperCase());
  assert.equal(evidence.length, 4);
  assert.deepEqual(Object.keys(evidence[0]).sort(), ['answers', 'dimension', 'question', 'related_courses']);
  assert.deepEqual(evidence[0].answers, ['Other: I WOULD ASK MY COUSIN FIRST']);
  assert.deepEqual(evidence[0].related_courses, {}, 'Other carries no Course hint');
  assert.deepEqual(evidence[1].related_courses, { bca: 3 });
  assert.deepEqual(evidence[1].answers, [shown[1].options[0].text]);
  const dropped = thinking.evidenceFor('bio_math', 'yes', other, () => null);
  assert.equal(dropped.length, 3, 'Other text the server will not pass on sends nothing');
});

test('without the file there are no thinking questions and nothing breaks', async () => {
  const { createThinking } = await load();
  const none = createThinking(null);
  assert.equal(none.questionsFor('bio', 'no'), null);
  assert.deepEqual(none.evidenceFor('bio', 'no', {}), []);
  assert.equal(none.validAnswers('bio', 'no', {}), null);
});
