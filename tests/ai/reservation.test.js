const test = require('node:test');
const assert = require('node:assert/strict');

test('a reservation settles success once, releases failures once, and cap refusal never starts paid work', async () => {
  const { createWithReservation, CapReached } = await import('../../netlify/functions/lib/withReservation.mjs');
  const settlements = [];
  const spend = { async reserve() { return true; }, async reconcile(...args) { settlements.push(args); } };
  const withReservation = createWithReservation({ spend });
  assert.equal(await withReservation(4, async () => ({ value: 'section', actualInr: 1.2345 })), 'section');
  await assert.rejects(withReservation(3, async () => { throw new Error('abort'); }), /abort/);
  assert.equal(await withReservation(4, async () => ({ value: 'over', actualInr: 5 })), 'over');
  await assert.rejects(withReservation(4, async accounting => { accounting.started(); return { value: 'bad', actualInr: -1 }; }), /cost/i);
  assert.deepEqual(settlements, [[4, 1.2345], [3, 0], [4, 5], [4, 4]]);
  const refused = createWithReservation({ spend: { async reserve() { return false; },
    async reconcile() { throw new Error('No settlement without reservation'); } } });
  await assert.rejects(refused(4, () => { throw new Error('Must not run'); }), CapReached);
  let reconciliations = 0;
  const failedSettlement = createWithReservation({ spend: { async reserve() { return true; },
    async reconcile() { reconciliations++; throw new Error('storage down'); } } });
  await assert.rejects(failedSettlement(4, async () => ({ value: 'ok', actualInr: 1 })), /storage down/);
  assert.equal(reconciliations, 1);
});

test('200 concurrent fake students cannot reserve over the atomic cap', async () => {
  const { createWithReservation, CapReached } = await import('../../netlify/functions/lib/withReservation.mjs');
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSpend } = await import('../../netlify/functions/lib/spend.mjs');
  const store = createMemoryStore({ capInr: 100 });
  const spend = createSpend({ store });
  const withReservation = createWithReservation({ spend });
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  let paidCalls = 0;
  const students = Array.from({ length: 200 }, () => withReservation(4, async () => {
    paidCalls++; await gate; return { value: 'ok', actualInr: 4 };
  }));
  // Attach rejection handlers before releasing concurrent work.
  const settled = Promise.allSettled(students);
  await new Promise(setImmediate);
  assert.equal(paidCalls, 25);
  assert.equal(await store.reconcileSpend(0, 0), 100);
  release();
  const results = await settled;
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 25);
  assert.ok(results.filter((r) => r.status === 'rejected').every((r) => r.reason instanceof CapReached));
  assert.equal(await store.reconcileSpend(0, 0), 100);
});
