// The browser's remaining wait, shared by generate-section and reason so the numbers cannot drift apart.
import { PROVIDER_TIMEOUT_MS } from './aiConfig.mjs';

export const WAIT_MARGIN_MS = 2000;   // kept back for the response to travel to the browser
export const MIN_BATCH_MS = 3000;     // least time worth starting a later batch
export const MIN_MODEL_MS = 15000;    // least time a first-section or reason generation realistically needs
export const MAX_WAIT_BUDGET_MS = 92000;

export const validWaitBudget = (value) => Number.isInteger(value) && value >= 0 && value <= MAX_WAIT_BUDGET_MS;

// Provider timeout for a first or reason call; budget is undefined when the browser sent none.
export const modelTimeoutMs = (budget) => budget === undefined ? PROVIDER_TIMEOUT_MS : Math.min(PROVIDER_TIMEOUT_MS, budget - WAIT_MARGIN_MS);
export const modelTooLate = (budget) => budget !== undefined && modelTimeoutMs(budget) < MIN_MODEL_MS;

// Note fix 2026-11-02: one repair call for a note that failed a server check. Netlify stops a request at 60 s; the
// repair must end by this point of the request so the storage write and response still fit with about 10 s spare.
// The repair runs only if at least MIN_MODEL_MS is left (so the first call must end by about 35 s), and is bounded by
// the per-call limit, this deadline and the browser's own wait (when sent). Returns 0 when there is no time.
// Review NOTE-FIX finding 1: the repair keeps 5 s (not 2 s) of the browser's wait back, because the spend settlement
// and storage write run after it and the school client aborts the reason request at about 46 s.
export const REPAIR_WAIT_MARGIN_MS = 5000;
export const NOTE_REPAIR_DEADLINE_MS = 50000;
export function repairTimeoutMs(elapsedMs, budget) {
  const left = Math.min(PROVIDER_TIMEOUT_MS, NOTE_REPAIR_DEADLINE_MS - elapsedMs,
    budget === undefined ? Infinity : budget - REPAIR_WAIT_MARGIN_MS - elapsedMs);
  return left >= MIN_MODEL_MS ? left : 0;
}
// Batch repair 2026-11-02: one repair call for a question batch that failed validateGeneration uses the same rule.
// The repair ends by REPAIR_DEADLINE_MS (50 s) of the request and REPAIR_WAIT_MARGIN_MS (5 s) before the browser's own
// wait (school-section.js aborts each generate-section request at about 46 s), and runs only if at least MIN_MODEL_MS
// (15 s) is left. With a 46 s browser wait the first call must end by about 26 s (LOW calls take 7-17 s).
export const REPAIR_DEADLINE_MS = NOTE_REPAIR_DEADLINE_MS;
export const batchRepairTimeoutMs = repairTimeoutMs;
