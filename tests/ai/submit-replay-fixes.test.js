const { randomUUID } = require('node:crypto');
const test = require('node:test');
const assert = require('node:assert/strict');
const { payload, request, fakeStore } = require('./fixtures.js');

test('sequential and concurrent submit replay admits exactly one Response per AI session', async () => {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  const { createSubmitHandler } = await import('../../netlify/functions/submit.mjs');
  for (const concurrent of [false, true]) {
    const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
    const store = { ...createMemoryStore(), ...fakeStore() }, fixed = { ...payload(), school_code: '101' };
    const generated = await (await createGenerateSectionHandler({ store })(request(fixed))).json();
    const row = await store.getAiSession(generated.ai_session_id);
    const section_answers = Object.fromEntries(row.questions.questions.filter(q => q.type === 'choice').map(q => [q.id, q.options[0].id]));
    assert.equal((await createReasonHandler({ store })(request({ ai_session_id: row.session_id, section_answers }))).status, 200);
    const body = { school_code: '101', submission_key: randomUUID(), source: 'dry_run', grade: 12, stream_group: 'math', quiz_version: '2', question_set_id: 'fixed-v2',
      answers: { activities: fixed.ratings, tie_answers: fixed.answers, field_pick: row.fixed_context.field_pick }, ai_session_id: row.session_id };
    const submit = createSubmitHandler({ store });
    const responses = concurrent ? await Promise.all([submit(request(body)), submit(request(body))]) :
      [await submit(request(body)), await submit(request(body))];
    assert.deepEqual(responses.map(r => r.status).sort(), [200, 201]);
    const ids = await Promise.all(responses.map(async response => (await response.json()).report_id));
    assert.deepEqual(ids, ['0001-101', '0001-101']);
    assert.equal((await store.listResponses()).length, 1);
    assert.equal((await store.getAiSession(row.session_id)).status, 'submitted');
  }
});

test('post-save status update conditionally changes reasoned to submitted in the database', async () => {
  const { createAiSessionStore } = await import('../../netlify/functions/lib/fallback.mjs');
  const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', calls = [];
  const store = createAiSessionStore({ url: 'https://example.supabase.co', key: 'synthetic-key',
    fetchImpl: async (url, init) => { calls.push({ url: new URL(url), init }); return Response.json(calls.length === 1 ? [{ session_id: id }] : []); } });
  assert.equal(await store.submitAiSession(id), true); assert.equal(await store.submitAiSession(id), false);
  assert.equal(calls[0].url.searchParams.get('status'), 'eq.reasoned');
  assert.deepEqual(JSON.parse(calls[0].init.body), { status: 'submitted' });
  assert.equal(calls[0].init.headers.Prefer, 'return=representation');
});

test('insert failure leaves a reasoned session retryable; failed post-save status update cannot lose its Response', async () => {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  const { createSubmitHandler } = await import('../../netlify/functions/submit.mjs');
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const store = { ...createMemoryStore(), ...fakeStore() };
  const fixed = { ...payload(), school_code: '101' };
  const generated = await (await createGenerateSectionHandler({ store })(request(fixed))).json();
  const row = await store.getAiSession(generated.ai_session_id);
  const section_answers = Object.fromEntries(row.questions.questions.filter(q => q.type === 'choice').map(q => [q.id, q.options[0].id]));
  assert.equal((await createReasonHandler({ store })(request({ ai_session_id: row.session_id, section_answers }))).status, 200);
  const body = { school_code: '101', submission_key: randomUUID(), source: 'dry_run', grade: 12,
    stream_group: 'math', quiz_version: '2', question_set_id: 'fixed-v2', ai_session_id: row.session_id,
    answers: { activities: fixed.ratings, tie_answers: fixed.answers, field_pick: row.fixed_context.field_pick } };
  const submit = createSubmitHandler({ store }), save = store.saveSchoolResponse;
  store.saveSchoolResponse = async () => { throw new Error('Synthetic insert failure'); };
  assert.equal((await submit(request(body))).status, 503);
  assert.equal((await store.getAiSession(row.session_id)).status, 'reasoned');
  assert.equal((await store.listResponses()).length, 0);
  store.saveSchoolResponse = save;
  const mark = store.submitAiSession;
  store.submitAiSession = async () => { throw new Error('Synthetic status acknowledgement failure'); };
  const saved = await submit(request(body));
  assert.equal(saved.status, 201);
  assert.equal((await saved.json()).report_id, '0001-101');
  assert.equal((await store.listResponses()).length, 1);
  assert.equal((await store.getAiSession(row.session_id)).status, 'reasoned');
  store.submitAiSession = mark;
  const retry = await submit(request(body));
  assert.equal(retry.status, 200);
  assert.equal((await retry.json()).report_id, '0001-101');
  assert.equal((await store.getAiSession(row.session_id)).status, 'submitted');
  assert.equal((await store.listResponses()).length, 1);
});
