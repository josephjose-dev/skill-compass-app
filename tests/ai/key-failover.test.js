// Owner decision 2026-11-02: two prepaid Gemini keys; switch when one runs out.
// Fake fetch only. Every test uses its own key strings because a 402 marks a key
// depleted for the life of the module (one warm Function instance).
const { test } = require('node:test');
const assert = require('node:assert/strict');

const ok = () => Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{"ok":true}' }] } }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 } });
const depleted = key => Response.json({ error: { code: 402, status: 'RESOURCE_EXHAUSTED', message: `Your prepayment credits are depleted for ${key}` } }, { status: 402 });
const rateLimited = key => Response.json({ error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: `Quota exceeded key=${key}` } }, { status: 429 });
const keyOf = init => init.headers['x-goog-api-key'];
const recorder = (respond) => {
  const sends = [];
  const fetchImpl = async (url, init) => { sends.push({ url, key: keyOf(init), body: init.body }); return respond(keyOf(init), sends.length); };
  return { sends, fetchImpl };
};
const events = () => {
  const log = [];
  return { log, options: { onStarted: () => log.push('started'), onResponse: s => log.push(`response:${s}`), onUnbilled: () => log.push('unbilled'),
    onRetry: s => { log.push(`retry:${s}`); return true; }, onUsage: () => log.push('usage') } };
};
const noSecret = (value, ...keys) => { const text = JSON.stringify(value) + String(value?.message) + String(value?.stack); for (const k of keys) assert.equal(text.includes(k), false, 'key leaked'); };

test('402 on the primary key resends the same request once on the fallback key, reserved as a retry', async () => {
  const { createGemini } = await import('../../netlify/functions/lib/gemini.mjs');
  const A = 'synthetic-primary-402-a', B = 'synthetic-fallback-402-b';
  const { sends, fetchImpl } = recorder(key => key === A ? depleted(A) : ok());
  const sleeps = [];
  const gemini = createGemini({ key: A, fallbackKey: B, fetchImpl, sleep: async ms => sleeps.push(ms) });
  const { log, options } = events();
  const result = await gemini({ contents: [{ parts: [{ text: 'q' }] }] }, options);
  assert.equal(result.output, '{"ok":true}');
  assert.deepEqual(sends.map(s => s.key), [A, B]);
  assert.equal(sends[0].body, sends[1].body, 'identical request body');
  assert.equal(sends[0].url, sends[1].url);
  for (const s of sends) assert.equal(s.url.includes(A) || s.url.includes(B), false, 'key never in URL');
  assert.deepEqual(log, ['started', 'response:402', 'unbilled', 'retry:402', 'started', 'response:200', 'usage']);
  assert.deepEqual(sleeps, [], 'a different prepaid project needs no backoff');

  // Second call in the same instance goes straight to B.
  const again = await createGemini({ key: A, fallbackKey: B, fetchImpl })({ contents: [] }, events().options);
  assert.equal(again.output, '{"ok":true}');
  assert.deepEqual(sends.map(s => s.key), [A, B, B]);
});

test('429 RESOURCE_EXHAUSTED on the primary fails over to the fallback without marking the primary depleted', async () => {
  const { createGemini } = await import('../../netlify/functions/lib/gemini.mjs');
  const A = 'synthetic-primary-429-a', B = 'synthetic-fallback-429-b';
  let first = true;
  const { sends, fetchImpl } = recorder(key => key === A && first ? (first = false, rateLimited(A)) : ok());
  const gemini = createGemini({ key: A, fallbackKey: B, fetchImpl, sleep: async () => {} });
  const { log, options } = events();
  await gemini({ contents: [] }, options);
  assert.deepEqual(sends.map(s => s.key), [A, B]);
  assert.deepEqual(log, ['started', 'response:429', 'unbilled', 'retry:429', 'started', 'response:200', 'usage']);
  await gemini({ contents: [] }, events().options);
  assert.deepEqual(sends.map(s => s.key), [A, B, A], 'primary is still preferred after a 429');
});

test('429 on both keys throws a 429 ProviderError after exactly two sends, with neither key in it', async () => {
  const { createGemini, ProviderError } = await import('../../netlify/functions/lib/gemini.mjs');
  const A = 'synthetic-primary-both-a', B = 'synthetic-fallback-both-b';
  const { sends, fetchImpl } = recorder(key => rateLimited(key));
  const gemini = createGemini({ key: A, fallbackKey: B, fetchImpl, sleep: async () => {} });
  const { log, options } = events();
  const error = await gemini({ contents: [] }, options).catch(e => e);
  assert.ok(error instanceof ProviderError);
  assert.equal(error.status, 429);
  assert.equal(sends.length, 2, 'failover uses the one extra send; no third send');
  assert.equal(log.filter(e => e.startsWith('retry')).length, 1);
  noSecret(error, A, B); noSecret(error.detail, A, B);
});

test('402 on both keys throws, marks both depleted, and never leaks either key', async () => {
  const { createGemini } = await import('../../netlify/functions/lib/gemini.mjs');
  const A = 'synthetic-primary-dead-a', B = 'synthetic-fallback-dead-b';
  const { sends, fetchImpl } = recorder(key => depleted(key));
  const warnings = []; const original = console.warn; const errors = []; const originalError = console.error;
  console.warn = (...args) => warnings.push(args.join(' ')); console.error = (...args) => errors.push(args.join(' '));
  try {
    const gemini = createGemini({ key: A, fallbackKey: B, fetchImpl, sleep: async () => {} });
    const error = await gemini({ contents: [] }, events().options).catch(e => e);
    assert.equal(error.status, 402);
    noSecret(error, A, B); noSecret(error.detail, A, B);
    assert.deepEqual(sends.map(s => s.key), [A, B]);
    // Both depleted: one send on the primary, no failover to a depleted key.
    await gemini({ contents: [] }, events().options).catch(e => e);
    assert.deepEqual(sends.map(s => s.key), [A, B, A]);
  } finally { console.warn = original; console.error = originalError; }
  for (const line of [...warnings, ...errors]) { assert.equal(line.includes(A), false); assert.equal(line.includes(B), false); }
});

test('a refused retry reservation stops the failover send', async () => {
  const { createGemini } = await import('../../netlify/functions/lib/gemini.mjs');
  const A = 'synthetic-primary-cap-a', B = 'synthetic-fallback-cap-b';
  const { sends, fetchImpl } = recorder(key => key === A ? depleted(A) : ok());
  const gemini = createGemini({ key: A, fallbackKey: B, fetchImpl });
  const error = await gemini({ contents: [] }, { onRetry: async () => false }).catch(e => e);
  assert.equal(error.status, 402);
  assert.deepEqual(sends.map(s => s.key), [A], 'no unreserved paid send');
});

test('no failover send when aborted or too close to the deadline', async () => {
  const { createGemini } = await import('../../netlify/functions/lib/gemini.mjs');
  const A = 'synthetic-primary-late-a', B = 'synthetic-fallback-late-b';
  const { sends, fetchImpl } = recorder(key => rateLimited(key));
  const gemini = createGemini({ key: A, fallbackKey: B, fetchImpl, now: () => 0 });
  await gemini({ contents: [] }, { deadline: 4000 }).catch(e => e);
  const controller = new AbortController(); controller.abort();
  await gemini({ contents: [] }, { deadline: 60000, signal: controller.signal }).catch(e => e);
  assert.deepEqual(sends.map(s => s.key), [A, A]);
});

test('without a fallback key a 402 is a single send and a 429 keeps the existing one retry on the same key', async () => {
  const { createGemini } = await import('../../netlify/functions/lib/gemini.mjs');
  const A = 'synthetic-primary-solo-a';
  const saved = process.env.GEMINI_API_KEY_FALLBACK; delete process.env.GEMINI_API_KEY_FALLBACK;
  try {
    let r = recorder(() => depleted(A));
    let error = await createGemini({ key: A, fetchImpl: r.fetchImpl, sleep: async () => {} })({ contents: [] }, events().options).catch(e => e);
    assert.equal(error.status, 402); assert.deepEqual(r.sends.map(s => s.key), [A]); noSecret(error, A);
    r = recorder(() => rateLimited(A));
    const sleeps = [];
    error = await createGemini({ key: A, fetchImpl: r.fetchImpl, random: () => 0, now: () => 0, sleep: async ms => sleeps.push(ms) })({ contents: [] }, events().options).catch(e => e);
    assert.equal(error.status, 429); assert.deepEqual(r.sends.map(s => s.key), [A, A]); assert.deepEqual(sleeps, [750]);
  } finally { if (saved !== undefined) process.env.GEMINI_API_KEY_FALLBACK = saved; }
});

test('fallback key defaults from GEMINI_API_KEY_FALLBACK', async () => {
  const { createGemini } = await import('../../netlify/functions/lib/gemini.mjs');
  const A = 'synthetic-primary-env-a', B = 'synthetic-fallback-env-b';
  const saved = process.env.GEMINI_API_KEY_FALLBACK; process.env.GEMINI_API_KEY_FALLBACK = B;
  try {
    const { sends, fetchImpl } = recorder(key => key === A ? depleted(A) : ok());
    await createGemini({ key: A, fetchImpl })({ contents: [] }, events().options);
    assert.deepEqual(sends.map(s => s.key), [A, B]);
  } finally { if (saved === undefined) delete process.env.GEMINI_API_KEY_FALLBACK; else process.env.GEMINI_API_KEY_FALLBACK = saved; }
});

test('402 is unbilled and sanitiseProviderError scrubs both keys', async () => {
  const { isUnbilledStatus, sanitiseProviderError } = await import('../../netlify/functions/lib/gemini.mjs');
  assert.equal(isUnbilledStatus(402), true);
  const A = 'synthetic-scrub-a-123', B = 'synthetic-scrub-b-456';
  const out = sanitiseProviderError({ error: { status: 'RESOURCE_EXHAUSTED', message: `keys ${A} and ${B}` } }, { key: [A, B], status: 402 });
  noSecret(out, A, B);
});

test('failover through withReservation reserves a second estimate and settles the unbilled 402 at zero', async () => {
  const { createGemini, boundedProvider } = await import('../../netlify/functions/lib/gemini.mjs');
  const { createWithReservation } = await import('../../netlify/functions/lib/withReservation.mjs');
  const A = 'synthetic-primary-res-a', B = 'synthetic-fallback-res-b';
  const calls = [];
  const spend = { reserve: async e => { calls.push(['reserve', e]); return true; }, reconcile: async (r, a) => { calls.push(['reconcile', r, a]); } };
  const { fetchImpl } = recorder(key => key === A ? depleted(A) : ok());
  const gemini = createGemini({ key: A, fallbackKey: B, fetchImpl });
  await createWithReservation({ spend, log: () => {} })(1, async accounting => {
    const result = await boundedProvider(gemini, { contents: [] }, 30000, { onStarted: () => accounting.started(), onRetry: () => accounting.retry(), onUnbilled: () => accounting.unbilled(), onUsage: () => accounting.cost(0.5) });
    return { value: result, actualInr: accounting.total };
  });
  assert.deepEqual(calls, [['reserve', 1], ['reserve', 1], ['reconcile', 2, 0.5]]);
});
