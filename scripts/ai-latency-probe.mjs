// Issue #43 latency probe. Harness-only overrides: the product constants (thinking level, 40 s call timeout) are never
// touched. The thinking level is set on the request body just before it is sent; the 40 s call timer inside the real
// generate handler is stretched for the duration of one call by mapping that single timer delay.
import { createGenerateSectionHandler } from '../netlify/functions/generate-section.mjs';
import { observedProvider, responseLog, sessionStore, request } from './ai-gate.mjs';
import { generateBody } from './ai-experiment.mjs';

export const PROBE_PERSONAS = ['biomath-sure-1', 'math-sure-1', 'commerce-unsure-1'];
export const PROBE_VARIANTS = [{ label: 'medium-30s', thinkingLevel: 'MEDIUM', timeoutMs: 30000 }, { label: 'high-60s', thinkingLevel: 'HIGH', timeoutMs: 60000 }];
export const MAX_PROBE_CALLS = 6;

export async function withTimerOverride(fromMs, toMs, fn, target = globalThis) {
  const original = target.setTimeout;
  target.setTimeout = (callback, ms, ...rest) => original.call(target, callback, ms === fromMs ? toMs : ms, ...rest);
  try { return await fn(); } finally { target.setTimeout = original; }
}

export async function runLatencyProbe({ fixture, personaIds = PROBE_PERSONAS, variants = PROBE_VARIANTS, budget, gemini, pace = async () => {},
  now = Date.now, timerBaseMs = 40000, onCall = () => {} }) {
  if (personaIds.length * variants.length > MAX_PROBE_CALLS) throw new Error(`The probe sends at most ${MAX_PROBE_CALLS} calls`);
  const personas = personaIds.map((id) => { const p = fixture.personas.find((x) => x.id === id); if (!p) throw new Error('Unknown persona: ' + id); return p; });
  const calls = [], events = [];
  for (const v of variants) {
    for (const p of personas) {
      if (budget.cost + 4 > budget.state.limit || budget.state.sends.length + 2 > 100) throw new Error('Run budget exhausted');
      const key = `probe/${v.label}/${p.id}`, store = sessionStore();
      const wrapped = Object.assign((body, options) => gemini({ ...body, generationConfig: { ...body.generationConfig,
        thinkingConfig: { ...body.generationConfig.thinkingConfig, thinkingLevel: v.thinkingLevel } } }, options), { tracksSend: gemini.tracksSend });
      const handler = createGenerateSectionHandler({ store, mode: 'ai', questionMode: 'counsellor', gemini: observedProvider(wrapped, budget, 'probe', key, events), log: responseLog(budget, events, 'probe', key) });
      await pace();
      const t0 = now();
      const response = await withTimerOverride(timerBaseMs, v.timeoutMs, () => handler(request(generateBody(p))));
      const latencyMs = now() - t0;
      if (response.status !== 200) throw new Error(`Generate handler HTTP ${response.status} for ${key}`);
      const row = await store.getAiSession((await response.json()).ai_session_id);
      const sends = budget.state.sends.filter((s) => s.id === key), last = sends.at(-1);
      const known = last?.usageKnown && !last.unbilled;
      const call = { persona: p.id, subject_group: p.subject_group, variant: v.label, thinkingLevel: v.thinkingLevel, timeoutMs: v.timeoutMs, latencyMs,
        timedOut: row.fallback_reason === 'timeout', valid: row.source === 'ai', fallbackReason: row.fallback_reason ?? null, validatorCheck: last?.validatorCheck ?? null,
        status: last?.status ?? null, sends: sends.length, tokensIn: known ? last.tokensIn : null, tokensOut: known ? last.tokensOut : null,
        usageKnownInr: known ? last.cost : null, ledgerInr: Math.round(sends.reduce((n, s) => n + s.cost, 0) * 10000) / 10000 };
      calls.push(call); await onCall(call);
    }
  }
  return { calls, events };
}

const s = (ms) => (ms / 1000).toFixed(1) + ' s';
export function renderProbeTable(calls) {
  return ['# Issue #43 run 2 latency probe (counsellor batch 1 only, real generate handler, harness-only overrides)', '',
    '| Variant | Persona | Latency | Timed out | Valid | Tokens out (incl. thinking) | Usage-known cost | Ledger charge | Note |', '|---|---|---|---|---|---|---|---|---|',
    ...calls.map((c) => `| ${c.thinkingLevel} / ${c.timeoutMs / 1000} s | ${c.persona} | ${s(c.latencyMs)} | ${c.timedOut ? 'yes' : 'no'} | ${c.valid ? 'yes' : 'no'} | ${c.tokensOut ?? 'unknown'} | ${c.usageKnownInr === null ? 'unknown' : 'INR ' + c.usageKnownInr.toFixed(4)} | INR ${c.ledgerInr.toFixed(4)} | ${c.valid ? '' : (c.fallbackReason ?? '') + (c.validatorCheck ? ' / ' + c.validatorCheck : '')} |`), ''].join('\n');
}
