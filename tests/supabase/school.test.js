const test = require('node:test');
const assert = require('node:assert/strict');

test('School lookup exposes only active and makes unknown and inactive identical', async () => {
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSchoolHandler } = await import('../../netlify/functions/school.mjs');
  const store = createMemoryStore();
  const handler = createSchoolHandler({ store });
  for (const active of [true, false]) {
    await store.putSchool({ code: '101', name: 'Synthetic fixture', watermark_off: true, active,
      board: 'private metadata', is_paying: true, created_at: 'private metadata' });
    const response = await handler(new Request('https://example.invalid/school?s=101'));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { active });
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  }
  const unknown = await handler(new Request('https://example.invalid/school?s=999'));
  const inactive = await handler(new Request('https://example.invalid/school?s=101'));
  assert.equal(unknown.status, inactive.status);
  assert.deepEqual(Object.fromEntries(unknown.headers), Object.fromEntries(inactive.headers));
  assert.deepEqual(await unknown.json(), { active: false });
  assert.deepEqual(await inactive.json(), { active: false });
  for (const query of ['', '?s=WEB', '?s=000', '?s=0101', '?s=1000', '?s=x', '?s=101&s=102', '?s=101&select=*', '?s=101%26or%3D(true)', '?s=' + 'A'.repeat(17)]) {
    assert.equal((await handler(new Request('https://example.invalid/school' + query))).status, 400);
  }
  assert.equal((await handler(new Request('https://example.invalid/school?s=101', { method: 'POST' }))).status, 405);
  const failing = createSchoolHandler({ store: { consumeSubmitLimit: async () => true,
    getSchool: async () => { throw new Error('private SQL'); } } });
  const response = await failing(new Request('https://example.invalid/school?s=101'));
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'School lookup unavailable' });
});

test('School lookup limits the trusted IP to its per-minute maximum in its own bucket', async () => {
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSchoolHandler } = await import('../../netlify/functions/school.mjs');
  let now = 0;
  const store = createMemoryStore({ now: () => now });
  await store.putSchool({ code: '101', name: 'Synthetic fixture', active: true });
  const handler = createSchoolHandler({ store });
  const request = (index = 0) => new Request('https://example.invalid/school?s=101', {
    headers: { 'X-Forwarded-For': `spoof-${index}` }
  });
  const { limitFor } = await import('../../netlify/functions/lib/rateLimits.mjs');
  for (let i = 0; i < limitFor('school'); i++) assert.equal((await handler(request(i), { ip: 'trusted-ip' })).status, 200);
  const limited = await handler(request(31), { ip: 'trusted-ip' });
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), '60');
  assert.deepEqual(await limited.json(), { error: 'Too many requests' });
  assert.equal(await store.consumeSubmitLimit('trusted-ip'), true);
  assert.equal(await store.consumeSubmitLimit('trusted-ip', 'feedback'), true);
  assert.equal((await handler(request(), { ip: 'other-ip' })).status, 200);
  now = 60000;
  assert.equal((await handler(request(), { ip: 'trusted-ip' })).status, 200);
  const unavailable = createSchoolHandler({ store: { consumeSubmitLimit: async () => { throw new Error('private SQL'); } } });
  const response = await unavailable(request());
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'School lookup unavailable' });
});
