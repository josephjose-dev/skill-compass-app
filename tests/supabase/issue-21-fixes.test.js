const test = require('node:test');
const assert = require('node:assert/strict');
const { payload, request, setup } = require('./school-submit.test.js');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');

test('submit accepts Written answers only for served questions answered Other', async () => {
  const { store, submit } = await setup();
  const body = payload();
  const [id, fixedId] = Object.keys(body.answers.tie_answers);
  body.answers.tie_answers[id] = 'other';
  for (const written of [
    { [id]: 'I like building things', notes: 'Unasked prose' },
    { [id]: 'I like building things', telephone: 'Unasked prose' },
    { [id]: 'I like building things', [fixedId]: 'I did not choose Other here' },
    { [id]: 'I like building things', H1: 'A question not served to me' },
    { [id]: 'x'.repeat(4001) }, { [id]: 'text\0text' }, { [id]: '\ud800' }
  ]) assert.equal((await submit(request({ ...body, written }))).status, 400);
  assert.deepEqual(await store.listResponses(), []);
  const valid = await submit(request({ ...body, written: { [id]: 'I like building things' } }));
  assert.equal(valid.status, 201);
  assert.deepEqual((await store.getResponse((await valid.json()).report_id)).written, { [id]: 'I like building things' });
});

test('coverage evidence flags the actual Biology-and-Maths picked-Field reach to the owner', () => {
  const output = execFileSync(process.execPath, ['scripts/coverage-issue-21.cjs'], { encoding: 'utf8' });
  assert.match(output, /Per-student picked-Field reach/);
  assert.match(output, /\| Biology and Maths \| tech \| 28 \| 7 \| 21 \| FLAG/);
  assert.match(output, /\| Biology and Maths \| health \| 28 \| 6 \| 22 \| FLAG/);
  assert.match(output, /Q-022/);
});

test('draft plans migration constrains the JSON object to the three required keys', () => {
  const sql = fs.readFileSync('supabase/migrations/0014_response_plans.sql', 'utf8');
  assert.match(sql, /add constraint submissions_plans_shape check/i);
  assert.match(sql, /plans is null/i);
  assert.match(sql, /case when jsonb_typeof\(plans\) = 'object'/i);
  assert.match(sql, /plans \?& array\['years', 'where', 'district'\]/i);
  assert.match(sql, /plans - array\['years', 'where', 'district'\] = '\{\}'::jsonb/i);
  assert.match(sql, /else false end/i);
  assert.match(sql, /0012.*#24.*0013.*#20/i);
  assert.doesNotMatch(sql, /create policy|grant |disable row level security/i);
});

test('Other requires nonempty writing after redaction and its bounded code-point cap', async () => {
  const { store, submit } = await setup();
  const body = payload();
  const id = Object.keys(body.answers.tie_answers)[0];
  body.answers.tie_answers[id] = 'other';
  const emptyAfterBound = ' '.repeat(1000) + 'I like building things';
  assert.equal((await submit(request({ ...body, written: { [id]: emptyAfterBound } }))).status, 400);
  assert.deepEqual(await store.listResponses(), []);
  const response = await submit(request({ ...body, written: { [id]: ' '.repeat(999) + 'x' } }));
  assert.equal(response.status, 201);
  assert.deepEqual((await store.getResponse((await response.json()).report_id)).written, { [id]: 'x' });
});
