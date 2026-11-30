const test = require('node:test');
const assert = require('node:assert/strict');
const Scoring = require('../../scoring.js');
const { randomUUID, randomInt } = require('node:crypto');

function handlerContract(name, createStore, options = {}) {
  test(name, options, async (t) => {
  const school = String(randomInt(900, 999));
  const inactive = String(Number(school) + 1);
  const putFixtureSchool = async (store, row) => {
    assert.equal(await store.getSchool(row.code), null, 'Never overwrite an existing DEV School fixture');
    await store.putSchool(row);
  };

  const payload = () => ({
    school_code: school, submission_key: randomUUID(), source: 'dry_run', grade: 12, stream_group: 'math',
    quiz_version: '2', question_set_id: 'fixed-v2',
    answers: {
      activities: { m_code: 3, m_security: 0, m_machines: 0, m_maths: 3, m_travel: 0, m_design: 0, m_chem: 0, m_money: 0, m_runbiz: 0, m_people: 0 },
      tie_answers: { T1: 'T1_aiml', T2: 'T2_data' }, field_pick: null
    }
  });

  const request = (body) => new Request('http://localhost/submit', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
  });

  await t.test('stored ranking is the shared server re-score, ignoring client rankings', async (t) => {
    const { createSubmitHandler } = await import('../../netlify/functions/submit.mjs');
    const store = await createStore(t);
    await putFixtureSchool(store, { code: school, name: 'Synthetic fixture', active: true });
    const body = { ...payload(), det_ranking: [{ id: 'medicine', pct: 100 }], final_top3: [{ id: 'medicine', pct: 100 }] };
    const response = await createSubmitHandler({ store })(request(body));
    const { report_id } = await response.json();
    const row = await store.getResponse(report_id);
    // The shared module is the independent oracle; the handler must not use client output.
    const session = Scoring.createSession('math');
    for (const [id, value] of Object.entries(body.answers.activities)) session.rate(id, value);
    for (const [id, value] of Object.entries(body.answers.tie_answers)) session.answer(id, value);
    const expected = session.result().map(({ id, pct }) => ({ id, pct }));
    assert.equal(expected[0].id, 'aiml'); // Existing known-good persona.
    assert.deepEqual(row.det_ranking, expected);
    assert.deepEqual(row.final_top3, expected.slice(0, 3));
  });

  await t.test('a same-key retry returns the original Report ID without overwriting the Response', async (t) => {
    const { createSubmitHandler } = await import('../../netlify/functions/submit.mjs');
    const store = await createStore(t);
    const beforeCount = (await store.listResponses()).length;
    await putFixtureSchool(store, { code: school, name: 'Synthetic fixture', active: true });
    const handler = createSubmitHandler({ store });
    const body = payload();
    const initial = await handler(request(body));
    assert.equal(initial.status, 201);
    const { report_id } = await initial.json();
    const original = await store.getResponse(report_id);
    const retry = await handler(request(body));
    assert.equal(retry.status, 200);
    assert.equal((await retry.json()).report_id, report_id);
    assert.deepEqual(await store.getResponse(report_id), original);
    assert.equal((await store.listResponses()).length, beforeCount + 1);
    const next = await handler(request(payload()));
    assert.equal(next.status, 201);
    assert.notEqual((await next.json()).report_id, report_id);
    assert.equal((await store.listResponses()).length, beforeCount + 2);
  });

  await t.test('a student receives a Report ID and exactly one retrievable Response', async (t) => {
    const { createSubmitHandler } = await import('../../netlify/functions/submit.mjs');
    const store = await createStore(t);
    const beforeCount = (await store.listResponses()).length;
    await putFixtureSchool(store, { code: school, name: 'Synthetic fixture', active: true });
    const response = await createSubmitHandler({ store })(request(payload()));
    assert.equal(response.status, 201);
    const { report_id } = await response.json();
    assert.match(report_id, new RegExp(`^[0-9]{4}-${school}$`));
    assert.equal((await store.listResponses()).length, beforeCount + 1);
    assert.equal((await store.getResponse(report_id)).school_code, school);
  });

  await t.test('unknown/inactive Schools and missing/non-numeric School links are rejected', async (t) => {
    const { createSubmitHandler } = await import('../../netlify/functions/submit.mjs');
    const store = await createStore(t);
    const beforeCount = (await store.listResponses()).length;
    await putFixtureSchool(store, { code: inactive, name: 'Synthetic fixture', active: false });
    const handler = createSubmitHandler({ store });
    for (const school_code of ['898', 'UNKNOWN', inactive]) {
      assert.equal((await handler(request({ ...payload(), school_code }))).status, 400);
    }
    assert.equal((await store.listResponses()).length, beforeCount);
    for (const school_code of [undefined, 'WEB', 'ABC']) {
      assert.equal((await handler(request({ ...payload(), school_code }))).status, 400);
    }
    assert.equal((await store.listResponses()).length, beforeCount);
  });

  await t.test('invalid or identifying payloads are rejected before saving a Response', async (t) => {
    const { createSubmitHandler } = await import('../../netlify/functions/submit.mjs');
    const store = await createStore(t);
    const beforeCount = (await store.listResponses()).length;
    await putFixtureSchool(store, { code: school, name: 'Synthetic fixture', active: true });
    const handler = createSubmitHandler({ store });
    const invalid = [null, [], {}, { ...payload(), grade: 10 }, { ...payload(), stream_group: 'unknown' },
      { ...payload(), school_code: 'invalid code' }, { ...payload(), source: 'unknown' },
      { ...payload(), name: 'Student' }, { ...payload(), phone: '9999999999' },
      { ...payload(), answers: { ...payload().answers, activities: { code: 4 } } },
      { ...payload(), answers: { ...payload().answers, tie_answers: { T1: 'invalid' } } },
      { ...payload(), answers: { ...payload().answers, note: 'personal information' } },
      { ...payload(), written: { W1: { phone: 'personal information' } } }];
    for (const body of invalid) assert.equal((await handler(request(body))).status, 400);
    assert.equal((await handler(new Request('http://localhost', { method: 'GET' }))).status, 405);
    assert.equal((await handler(new Request('http://localhost', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' }))).status, 400);
    assert.equal((await handler(request({ ...payload(), padding: 'x'.repeat(65536) }))).status, 413);
    assert.equal((await handler(request({ ...payload(), padding: 'മ'.repeat(24000) }))).status, 413);
    assert.equal((await store.listResponses()).length, beforeCount);
  });
  });
}

handlerContract('memory handler contract', async () => {
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  return createMemoryStore();
});

const hasDev = !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
handlerContract('Supabase DEV handler contract', async (t) => {
  assert.equal(process.env.SUPABASE_ENV, 'DEV', 'Set SUPABASE_ENV=DEV only for the owner-provisioned DEV project');
  const { createSupabaseStore } = await import('../../netlify/functions/lib/db.mjs');
  const store = createSupabaseStore();
  const reports = [];
  const schools = [];
  const save = store.saveSchoolResponse;
  const put = store.putSchool;
  store.saveSchoolResponse = async (row) => { const result = await save(row); if (result.created) reports.push(result.report_id); return result; };
  store.putSchool = async (row) => { await put(row); schools.push(row.code); };
  t.after(async () => {
    for (const id of reports) await store.deleteResponse(id);
    for (const code of schools) await store.deleteSchool(code);
  });
  return store;
}, { skip: hasDev ? false : 'DEV Supabase credentials absent; no live storage or RLS claim' });
