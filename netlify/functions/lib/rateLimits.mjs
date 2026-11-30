// Requests per minute per IP, per endpoint: the one place these numbers live (supabase/migrations/0023).
// Owner requirement (2026-10-31): a class of 40 shares one school IP, and no inequality is allowed: every
// student gets the same AI treatment. 600 leaves room for more than one class, several calls each, plus
// retries. The AI spend cap, not this limiter, is the real cost bound.
const PER_CLASS = 600;
export const DEFAULT_LIMIT_PER_MINUTE = 30;
export const LIMITS_PER_MINUTE = Object.freeze({
  'ai-generate': PER_CLASS,
  'ai-reason': PER_CLASS,
  school: PER_CLASS,
  '': PER_CLASS, // submit (the Response save)
  // Starting a NEW paid AI session is the expensive act (one reservation each). 120 a minute is three classes of 40
  // starting together. It only bounds how fast ONE IP can start sessions; it does not stop a determined abuser, who
  // can still drain the spend cap over a few minutes. The real limits are the daily quota per School code
  // (lib/schoolQuota.mjs), the spend cap and the provider's own spend limit. Later batches, reason and save keep 600.
  'ai-new-session': 120,
  feedback: 120
});
export function limitFor(namespace = '') {
  return Object.hasOwn(LIMITS_PER_MINUTE, namespace) ? LIMITS_PER_MINUTE[namespace] : DEFAULT_LIMIT_PER_MINUTE;
}

// A fixed one-minute counter resets at the next minute boundary: tell the client exactly how long to wait (1 to 60 s).
export function secondsToNextMinute(nowMs = Date.now()) {
  return 60 - Math.floor((nowMs % 60000) / 1000);
}
