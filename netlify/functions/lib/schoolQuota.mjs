// Daily quota of NEW AI sessions per School code: the one place these numbers live (supabase/migrations/0024).
// Owner decision 2026-10-31: one school per day, and the first visit is 30 students in one lab. A School code that
// has used its quota gets the deterministic result for further new sessions (no error shown, no model call).
export const DEFAULT_AI_DAILY_QUOTA = 60; // per School code per day: twice the first visit, room for a second class
export const CODE_AI_DAILY_QUOTA = Object.freeze({
  '100': 30, // the open demo code is public, so it gets the size of the first visit only
  WEB: 0 // the web sentinel is never a school: no AI
});
// A stored schools.ai_daily_quota wins; null means the per-code default above, then the general default.
export function quotaFor(code, school) {
  const stored = school?.ai_daily_quota;
  if (Number.isInteger(stored)) return stored;
  return Object.hasOwn(CODE_AI_DAILY_QUOTA, code) ? CODE_AI_DAILY_QUOTA[code] : DEFAULT_AI_DAILY_QUOTA;
}
