import { createSpend } from './spend.mjs';

export class CapReached extends Error {
  constructor() { super('AI spend cap reached'); this.name = 'CapReached'; }
}

// fn marks send and reports known usage independently of output validation.
// The SQL-backed spend adapter owns atomic admission. A failed settlement is surfaced,
// never retried here: a lost response could already have committed its reconciliation.
export function createWithReservation({ spend = createSpend(), log = (event) => console.warn(JSON.stringify(event)) } = {}) {
  return async function withReservation(estimate, fn) {
    if (!await spend.reserve(estimate)) throw new CapReached();
    let actual = 0, previous = 0, sends = 0, reserved = estimate, settled = false;
    const accounting = {
      started() { if (!settled) { if (sends++) previous = actual; actual = previous + estimate; } return actual; },
      async retry() {
        if (settled || !await spend.reserve(estimate)) return false;
        if (settled) { await spend.reconcile(estimate, 0); return false; }
        reserved += estimate; return true;
      },
      get total() { return actual; },
      unbilled() { if (!settled) actual = previous; return actual; },
      cost(cost) {
        if (settled) return; // Late responses after timeout cannot change a settled reservation.
        if (typeof cost !== 'number' || !Number.isFinite(cost) || cost < 0 ||
            Math.abs(cost * 10000 - Math.round(cost * 10000)) > 0.000001) throw new Error('Invalid reserved call cost');
        actual = previous + cost;
        return actual;
      }
    };
    try {
      const result = await fn(accounting);
      if (sends <= 1) accounting.cost(result?.actualInr);
      return result.value;
    } finally {
      settled = true;
      try { await spend.reconcile(reserved, actual); }
      finally {
        if (actual > reserved) log({ event: 'reservation_cost_exceeded', estimate_inr: reserved, actual_inr: actual });
      }
    }
  };
}

export async function withReservation(estimate, fn) {
  return createWithReservation()(estimate, fn);
}
