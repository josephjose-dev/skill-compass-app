const test = require('node:test');
const assert = require('node:assert/strict');

test('token usage uses the exported INR 100/USD rate and doubles at the 2027 boundary', async () => {
  const { INR_PER_USD, usageCost } = await import('../../netlify/functions/lib/aiConfig.mjs');
  assert.equal(INR_PER_USD, 100);
  // 1,000 input + 500 output: USD 0.002625 in 2026, USD 0.00525 in 2027.
  assert.equal(usageCost(1000, 500, new Date('2026-12-31T23:59:59.999Z')), 0.2625);
  assert.equal(usageCost(1000, 500, new Date('2027-01-01T00:00:00.000Z')), 0.525);
  assert.equal(usageCost(0, 0, new Date('2026-10-12')), 0);
  assert.equal(usageCost(1, 0, new Date('2026-10-12')), 0.0001);
});
