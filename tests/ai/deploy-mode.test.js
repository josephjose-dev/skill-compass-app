const test = require('node:test');
const assert = require('node:assert/strict');
const { payload, request, fakeStore } = require('./fixtures.js');

test('environment AI_MODE drives both runtime handlers; fallback sends nothing and ai must pass the spend breaker', async t => {
  const previous = process.env.AI_MODE;
  t.after(() => { if (previous === undefined) delete process.env.AI_MODE; else process.env.AI_MODE = previous; });
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  for (const mode of ['fallback', 'ai', 'invalid', undefined]) {
    if (mode === undefined) delete process.env.AI_MODE; else process.env.AI_MODE = mode;
    let calls = 0, reservations = 0;
    const store = fakeStore();
    const deps = { store, gemini: async () => { calls++; throw new Error('Provider must not be reached'); },
      spend: { async reserve() { reservations++; return false; }, async reconcile() { throw new Error('Denied'); } }, log() {} };
    const generated = await createGenerateSectionHandler(deps)(request(payload()));
    assert.equal(generated.status, 200);
    const { ai_session_id, section } = await generated.json();
    const section_answers = Object.fromEntries(section.questions.filter(q => q.type === 'choice').map(q => [q.id, q.options[0].id]));
    const reasoned = await createReasonHandler(deps)(request({ ai_session_id, section_answers }));
    assert.equal(reasoned.status, 200);
    assert.equal(calls, 0, mode + ': no unreserved provider calls');
    // Since HANDOFF-35 a capped generation sends the student to the deterministic result, so reason makes no reservation of its own.
    // That the reason handler still cannot bypass the breaker in ai mode is proved in tests/ai/rate-limit-per-endpoint.test.js.
    assert.equal(reservations, mode === 'ai' ? 1 : 0, mode + ': no further reservation after the generation cap');
    const saved = await store.getAiSession(ai_session_id);
    assert.equal(saved.fallback_reason, mode === 'ai' ? 'cap' : 'ai_off');
    assert.equal(saved.reason_fallback_reason, mode === 'ai' ? 'cap' : 'ai_off');
  }
});

test('every shipped Function sends zero Gemini requests in fallback and cannot bypass the spend breaker in ai mode', async t => {
  const path = require('node:path');
  const { tripFunctionNames } = await import('../../scripts/deploy-trip.mjs');
  const names = tripFunctionNames(path.resolve(__dirname, '../..'));
  assert.deepEqual(names, ['admin-api', 'admin-page', 'client-fallback', 'feedback', 'generate-section', 'keep-awake', 'reason', 'school', 'submit']);
  const originalFetch = global.fetch, originalEnv = { ...process.env };
  t.after(() => { global.fetch = originalFetch; process.env = originalEnv; });
  process.env.SUPABASE_URL = 'https://your-project-ref.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'synthetic-not-a-real-secret';
  process.env.GEMINI_API_KEY = 'synthetic-not-a-real-key';
  let providerCalls = 0, reservations = 0;
  global.fetch = async (url) => {
    const target = String(url);
    if (/googleapis|gemini/i.test(target)) { providerCalls++; throw new Error('Unexpected provider call'); }
    if (target.includes('reserve_spend')) { reservations++; return Response.json(false); }
    if (target.includes('consume_submit_limit') || target.includes('consume_school_ai_quota')) return Response.json(true);
    if (target.includes('/rest/v1/schools')) return Response.json([{ code: '100', name: 'Synthetic School', active: true }]);
    return Response.json([]);
  };
  for (const mode of ['fallback', 'ai']) {
    process.env.AI_MODE = mode;
    for (const name of names) {
      const { default: handler } = await import('../../netlify/functions/' + name + '.mjs');
      for (const method of ['GET', 'OPTIONS', 'POST']) {
        const body = name === 'generate-section' || name === 'client-fallback' ? payload() : { action: 'reason' };
        const response = await handler(new Request('https://example.test/.netlify/functions/' + name,
          { method, ...(method === 'POST' ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}) }), { ip: 'synthetic' });
        assert.ok(response instanceof Response, name + ' ' + method);
      }
    }
    assert.equal(providerCalls, 0, mode + ': every Function refuses unreserved provider access');
  }
  assert.ok(reservations > 0, 'ai environment reaches the breaker');
});
