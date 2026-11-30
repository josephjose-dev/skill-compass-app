// Storage-retry review (HIGH): only a 503 raised before any quota, spend or model call says retryable: true.
const test = require('node:test');
const assert = require('node:assert/strict');
const { payload, request, fakeStore, output, spend } = require('./fixtures.js');

test('a rate-limit storage failure before anything is spent returns a retryable 503', async () => {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  for (const failing of ['ai-generate', 'ai-new-session']) {
    const store = { ...fakeStore(), consumeSubmitLimit: async (ip, kind) => { if (kind === failing) throw new Error('down'); return true; } };
    let called = 0;
    const res = await createGenerateSectionHandler({ store, mode: 'ai', spend: spend(), gemini: async () => { called++; return { output: output(), tokensIn: 1, tokensOut: 1 }; }, log: () => {} })(request(payload()));
    assert.equal(res.status, 503, failing);
    assert.deepEqual(await res.json(), { error: 'Session storage unavailable', retryable: true });
    assert.equal(called, 0, 'no model call before this 503');
  }
});

test('a storage failure after the quota and model call returns a 503 without retryable', async () => {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  let called = 0;
  const store = { ...fakeStore(), insertAiSession: async () => { throw new Error('down'); } };
  const res = await createGenerateSectionHandler({ store, mode: 'ai', spend: spend(), gemini: async () => { called++; return { output: output(), tokensIn: 1, tokensOut: 1 }; }, log: () => {} })(request(payload()));
  assert.equal(res.status, 503);
  assert.equal((await res.json()).retryable, undefined);
  assert.equal(called, 1, 'the paid call already happened, so the browser must not repeat it');
});

// Storage-retry review (MEDIUM): time spent in storage before the model call comes off the browser's wait.
test('the first model call gets the browser wait minus the time storage already used', async () => {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  let clock = 1_000_000, seen = null;
  const store = { ...fakeStore(), consumeSchoolAiQuota: async () => { clock += 20000; return true; } };
  const handler = createGenerateSectionHandler({ store, mode: 'ai', spend: spend(), now: () => clock, log: () => {},
    gemini: async (body, opts) => { seen = opts.deadline - Date.now(); return { output: output(), tokensIn: 1, tokensOut: 1 }; } });
  await handler(request({ ...payload(), wait_budget_ms: 46000 }));
  assert.ok(seen !== null, 'model was called');
  assert.ok(seen <= 24000 + 50 && seen >= 24000 - 500, 'timeout ~ 46 s - 20 s storage - 2 s margin, got ' + seen);
});
