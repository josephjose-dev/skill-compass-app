const { test } = require('node:test');
const assert = require('node:assert/strict');
test('hosted smoke accepts only a Demo 2.0 draft permalink', async () => {
  const { smokeUrl } = await import('../scripts/smoke-trip.mjs');
  assert.throws(() => smokeUrl('https://skill-compass.netlify.app'), /draft/);
  assert.throws(() => smokeUrl('http://123456789012345678901234--skill-compass.netlify.app'), /draft/);
  assert.throws(() => smokeUrl('https://123456789012345678901234--other.netlify.app'), /draft/);
  assert.equal(smokeUrl('https://123456789012345678901234--skill-compass.netlify.app'), 'https://123456789012345678901234--skill-compass.netlify.app');
});
test('DEV smoke marks its own School 100 payload synthetic while retaining quiz answers', async () => {
  const { syntheticSubmission } = await import('../scripts/smoke-trip.mjs');
  assert.deepEqual(syntheticSubmission({ school_code: '100', source: 'real', answers: { choice: ['first'] } }), { school_code: '100', source: 'synthetic', answers: { choice: ['first'] } });
  assert.throws(() => syntheticSubmission({ school_code: '101' }), /School 100/);
});
