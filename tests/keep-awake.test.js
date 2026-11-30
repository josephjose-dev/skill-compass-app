// Owner 2026-11-30: a daily read keeps the free Supabase project from pausing (the resume link must always work).
const test = require('node:test');
const assert = require('node:assert/strict');

test('keep-awake runs daily, reads one row, and reports a failure without its error text', async () => {
  const { config, createKeepAwake } = await import('../netlify/functions/keep-awake.mjs');
  assert.equal(config.schedule, '@daily');
  const reads = [];
  const ok = await createKeepAwake({ store: { getSchool: async (code) => { reads.push(code); return { active: true }; } } })();
  assert.equal(ok.status, 204); assert.deepEqual(reads, ['100']);
  const logs = [];
  const down = await createKeepAwake({ store: { getSchool: async () => { throw new Error('secret host and key'); } }, log: (e) => logs.push(e) })();
  assert.equal(down.status, 503);
  assert.deepEqual(logs, [{ event: 'keep_awake_failed' }]);
});
