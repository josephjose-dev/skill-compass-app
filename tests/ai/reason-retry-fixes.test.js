const test = require('node:test');
const assert = require('node:assert/strict');
const { payload, request, fakeStore } = require('./fixtures.js');

test('reason failures before scoring or final persistence leave the session retryable', async () => {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  for (const stage of ['school', 'persistence']) {
    const memory = fakeStore(), fixed = payload(); fixed.school_code = 'TEST-SCH';
    const generated = await (await createGenerateSectionHandler({ store: memory })(request(fixed))).json();
    const row = await memory.getAiSession(generated.ai_session_id);
    const body = { ai_session_id: row.session_id,
      section_answers: Object.fromEntries(row.questions.questions.filter(q => q.type === 'choice').map(q => [q.id, q.options[0].id])) };
    const broken = { ...memory, ...(stage === 'school' ? { getSchool: async () => { throw Error('unavailable'); } } : {
      updateAiSession: async () => { throw Error('unavailable'); },
      completeAiSession: async () => { throw Error('unavailable'); }
    }) };
    assert.equal((await createReasonHandler({ store: broken })(request(body))).status, 503);
    assert.equal((await memory.getAiSession(row.session_id)).status, 'generated', stage);
    assert.equal((await createReasonHandler({ store: memory })(request(body))).status, 200);
  }
});

test('final reason persistence atomically completes reasoning and stores the full result', async () => {
  const { createAiSessionStore } = await import('../../netlify/functions/lib/fallback.mjs');
  const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', calls = [];
  const store = createAiSessionStore({ url: 'https://example.supabase.co', key: 'synthetic-key',
    fetchImpl: async (url, init) => { calls.push({ url: new URL(url), init }); return Response.json(calls.length === 1 ? [{ session_id: id }] : []); } });
  const result = { status: 'reasoned', note: 'synthetic note', ranking: [{ id: 'bca', pct: 60 }] };
  assert.equal(await store.completeAiSession(id, result), true);
  assert.equal(await store.completeAiSession(id, result), false);
  assert.equal(calls[0].url.searchParams.get('status'), 'eq.reasoning');
  assert.deepEqual(JSON.parse(calls[0].init.body), result);
});
