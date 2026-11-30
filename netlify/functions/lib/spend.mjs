import { createSupabaseStore } from './db.mjs';

function validateAmount(amount) {
  const units = amount * 10000;
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0 || amount >= 1000000 ||
      Math.abs(units - Math.round(units)) > 0.000001) {
    throw new TypeError('Invalid INR amount: use a non-negative number with at most four decimal places');
  }
}

// Inject the memory store for local tests; production uses server-only SQL RPCs.
export function createSpend({ store = createSupabaseStore() } = {}) {
  return {
    async reserve(estimateInr) {
      validateAmount(estimateInr);
      return store.reserveSpend(estimateInr);
    },
    async reconcile(estimateInr, actualInr) {
      validateAmount(estimateInr);
      validateAmount(actualInr);
      return store.reconcileSpend(estimateInr, actualInr);
    }
  };
}

export async function reconcile(estimateInr, actualInr) {
  return createSpend().reconcile(estimateInr, actualInr);
}

export async function reserve(estimateInr) {
  return createSpend().reserve(estimateInr);
}
