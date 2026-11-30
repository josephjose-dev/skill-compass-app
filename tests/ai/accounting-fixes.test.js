const test = require('node:test');
const assert = require('node:assert/strict');
const { payload, request, fakeStore } = require('./fixtures.js');

test('reservation refunds only pre-call failures; sent errors retain estimate and known costs survive validation', async () => {
  const { createWithReservation } = await import('../../netlify/functions/lib/withReservation.mjs');
  const settlements = [], events = [];
  const reserve = createWithReservation({ spend: { reserve: async () => true,
    reconcile: async (...args) => settlements.push(args) }, log: e => events.push(e) });
  await assert.rejects(reserve(4, async () => { throw Error('preflight'); }));
  await assert.rejects(reserve(4, async accounting => { accounting.started(); throw Error('sent'); }));
  await assert.rejects(reserve(4, async accounting => { accounting.started(); accounting.cost(0.2363); throw Error('invalid'); }));
  assert.equal(await reserve(4, async accounting => { accounting.started(); accounting.cost(5); return { value: 'ok', actualInr: 5 }; }), 'ok');
  assert.deepEqual(settlements, [[4, 0], [4, 4], [4, 0.2363], [4, 5]]);
  assert.deepEqual(events, [{ event: 'reservation_cost_exceeded', estimate_inr: 4, actual_inr: 5 }]);
});

test('native truncated output retains known usage; missing configuration never sends or charges', async () => {
  const { createGemini } = await import('../../netlify/functions/lib/gemini.mjs');
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  for (const kind of ['truncated', 'missing-key', 'over-estimate', 'http-error']) {
    const store = fakeStore(), settlements = [], events = [];
    const gemini = createGemini({ key: kind === 'missing-key' ? '' : 'synthetic-key', fetchImpl: async () => {
      assert.notEqual(kind, 'missing-key');
      return Response.json({ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: '{}' }] } }],
        usageMetadata: { promptTokenCount: kind === 'over-estimate' ? 100000 : 1000, candidatesTokenCount: 500 } },
        { status: kind === 'http-error' ? 500 : 200 });
    } });
    const response = await createGenerateSectionHandler({ store, mode: 'ai', gemini, now: () => Date.parse('2026-10-10'),
      spend: { reserve: async () => true, reconcile: async (...args) => settlements.push(args) }, log: e => events.push(e) })(request(payload()));
    assert.equal(response.status, 200);
    const row = await store.getAiSession((await response.json()).ai_session_id);
    const cost = ['missing-key','http-error'].includes(kind) ? 0 : kind === 'over-estimate' ? 7.6875 : 0.2625;
    assert.deepEqual(settlements, [[6, cost]]);
    assert.equal(row.cost_inr, cost);
    assert.equal(row.tokens_in, ['missing-key','http-error'].includes(kind) ? 0 : kind === 'over-estimate' ? 100000 : 1000);
    assert.equal(events.some(e => e.event === 'reservation_cost_exceeded'), kind === 'over-estimate');
  }
});
