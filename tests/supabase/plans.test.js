const test = require('node:test');
const assert = require('node:assert/strict');
const { payload, request, setup } = require('./school-submit.test.js');
const { randomUUID } = require('node:crypto');
const Scoring = require('../../scoring.js');
const CATALOG = require('../../catalog.js');

test('About your plans is saved with the Response and never changes either ranking', async () => {
  const { store, submit } = await setup();
  const baseline = await (await submit(request(payload()))).json();
  const plans = { years: '5plus', where: 'near_home', district: 'prefer_not' };
  const response = await submit(request({ ...payload(), plans }));
  assert.equal(response.status, 201);
  const saved = await store.getResponse((await response.json()).report_id);
  assert.deepEqual(saved.plans, plans);
  const original = await store.getResponse(baseline.report_id);
  assert.equal(JSON.stringify(saved.det_ranking), JSON.stringify(original.det_ranking));
  assert.equal(JSON.stringify(saved.final_top3), JSON.stringify(original.final_top3));
});

test('plans and Written-answer text are unscored for all five Subject groups', async () => {
  for (const group of CATALOG.SUBJECT_GROUPS) {
    const { store, submit } = await setup();
    const session = Scoring.createSession(group.id);
    for (const id of session.activities()) session.rate(id, 2);
    const info = session.nextQuestions();
    const field_pick = info.needsPicker ? info.pickerOptions[0].id : null;
    session.pickField(field_pick);
    const questions = (field_pick ? [field_pick] : info.fields).flatMap(field => session.questions(field));
    const body = { ...payload(), stream_group: group.id,
      answers: { activities: session.ratings(), field_pick,
        tie_answers: Object.fromEntries(questions.map(q => [q.id, 'other'])) },
      written: Object.fromEntries(questions.map(q => [q.id, 'I enjoy building things'])) };
    const baseline = await submit(request(body));
    assert.equal(baseline.status, 201, group.id);
    const first = await store.getResponse((await baseline.json()).report_id);
    assert.equal(first.plans, null, 'Older callers may omit plans');
    for (const plans of [
      { years: '3', where: 'near_home', district: 'prefer_not' },
      { years: 'not_sure', where: 'outside_ok', district: 'outside_kerala' }
    ]) {
      const response = await submit(request({ ...body, submission_key: randomUUID(), plans,
        written: Object.fromEntries(questions.map(q => [q.id, 'I prefer caring for people'])) }));
      assert.equal(response.status, 201, group.id);
      const row = await store.getResponse((await response.json()).report_id);
      assert.equal(JSON.stringify(row.det_ranking), JSON.stringify(first.det_ranking), group.id);
      assert.equal(JSON.stringify(row.final_top3), JSON.stringify(first.final_top3), group.id);
      assert.deepEqual(row.plans, plans);
    }
  }
});

test('submit rejects unknown, missing or wrongly typed plans keys and values without saving', async () => {
  const { store, submit } = await setup();
  const plans = { years: '3', where: 'kerala', district: 'kottayam' };
  const invalid = [null, [], '3', {}, { ...plans, name: 'Student' },
    { years: '3', where: 'kerala' }, { ...plans, years: 3 }, { ...plans, years: '6' },
    { ...plans, where: 'abroad' }, { ...plans, district: 'unknown' },
    { ...plans, district: { value: 'kottayam' } }, { ...plans, constructor: '3' }];
  for (const value of invalid) assert.equal((await submit(request({ ...payload(), plans: value }))).status, 400);
  assert.equal((await store.listResponses()).length, 0);
});

test('every allowed plans value is stored and plans changes conflict on a saved submission key', async () => {
  const SchoolPlans = require('../../school-plans.js');
  for (const [key, options] of Object.entries(SchoolPlans.options)) for (const [value] of options) {
    const { store, submit } = await setup();
    const plans = { years: '4', where: 'outside_ok', district: 'outside_kerala', [key]: value };
    const body = { ...payload(), plans };
    if (value === 'other') {
      assert.equal((await submit(request(body))).status, 400, 'Other needs a Written answer');
      body.written = { ['plan_' + key]: 'I want time and space for creative projects.' };
    }
    const response = await submit(request(body));
    assert.equal(response.status, 201, `${key}=${value}`);
    const id = (await response.json()).report_id;
    assert.deepEqual((await store.getResponse(id)).plans, plans);
    assert.equal((await submit(request(body))).status, 200);
    const different = { ...plans, district: plans.district === 'kottayam' ? 'ernakulam' : 'kottayam' };
    assert.equal((await submit(request({ ...body, plans: different }))).status, 409);
  }
});

test('fixed Other choices save question-keyed redacted Written answers with no score from their text', async () => {
  const { store, submit } = await setup();
  const body = payload();
  const questionIds = Object.keys(body.answers.tie_answers);
  body.answers.tie_answers = Object.fromEntries(questionIds.map(id => [id, 'other']));
  body.written = Object.fromEntries(questionIds.map(id => [id,
    'My name is Test Person; contact sample@example.test or 9876543210. ' + '😀'.repeat(310)]));
  const response = await submit(request(body));
  assert.equal(response.status, 201);
  const saved = await store.getResponse((await response.json()).report_id);
  for (const id of questionIds) {
    assert.deepEqual(saved.answers.tie_answers[id], ['other']);
    assert.equal(Array.from(saved.written[id]).length, 300);
    assert.doesNotMatch(saved.written[id], /Test Person|sample@|9876543210/);
    assert.match(saved.written[id], /\[removed\]/);
  }
  const session = Scoring.createSession('math');
  for (const [id, rating] of Object.entries(body.answers.activities)) session.rate(id, rating);
  session.pickField(body.answers.field_pick);
  assert.deepEqual(saved.det_ranking, session.result().map(({ id, pct }) => ({ id, pct })));
  const second = await submit(request({ ...body, submission_key: randomUUID(),
    written: Object.fromEntries(questionIds.map(id => [id, 'I want to study medicine'])) }));
  assert.equal(second.status, 201);
  const other = await store.getResponse((await second.json()).report_id);
  assert.equal(JSON.stringify(other.final_top3), JSON.stringify(saved.final_top3));
  for (const written of [undefined, {}, { [questionIds[0]]: '' }, { [questionIds[0]]: '   ' }]) {
    assert.equal((await submit(request({ ...body, submission_key: randomUUID(), written }))).status, 400);
  }
});
