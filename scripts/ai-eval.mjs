// HANDOFF-20 Step 10. Imports are offline; only the explicit live CLI sends requests.
import { readFileSync, writeFileSync, existsSync, mkdirSync, openSync, closeSync, unlinkSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseEnv } from 'node:util';
import CATALOG from '../catalog.js';
import { createGemini, sanitiseProviderError, ProviderError } from '../netlify/functions/lib/gemini.mjs';
import Scoring from '../scoring.js';
import { createGenerateSectionHandler } from '../netlify/functions/generate-section.mjs';
import { createReasonHandler } from '../netlify/functions/reason.mjs';
import { InvalidOutput } from '../netlify/functions/lib/aiSchema.mjs';
import { createMemoryStore } from '../netlify/functions/lib/db.mjs';
import { MODEL_ID, GENERATE_RESERVATION_INR, REASON_RESERVATION_INR, INR_PER_USD } from '../netlify/functions/lib/aiConfig.mjs';

export function captureProvider(provider, { key, onError = () => {} } = {}) {
  const captured = async (...args) => {
    try { return await provider(...args); }
    catch (error) { const diagnostic = sanitiseProviderError(error, {key}); onError(diagnostic); throw error instanceof InvalidOutput ? error : new ProviderError(diagnostic); }
  };
  captured.tracksSend = provider.tracksSend;
  return captured;
}

export const EVAL_BUDGET_INR = 25 * (GENERATE_RESERVATION_INR + REASON_RESERVATION_INR);
export const loadProfiles = () => JSON.parse(readFileSync(new URL('../tests/ai/eval-profiles.json', import.meta.url), 'utf8'));

// Caller holds this lock for the entire live run. A crash leaves it fail-closed.
// This ledger covers this worktree's evaluator only, not other users of the key.
// Default 100 calls a day. The evaluator CLI alone may pass a dated override (never above 200);
// the deployed functions do not use this module (tested).
export const DAILY_CALL_DEFAULT = 100, DAILY_CALL_OVERRIDE_MAX = 200;
export function createDailyCallBudget({ file, now = () => new Date(), limit, limitDate }) {
  if (limit !== undefined) {
    if (!Number.isSafeInteger(limit) || limit < DAILY_CALL_DEFAULT || limit > DAILY_CALL_OVERRIDE_MAX) throw new Error('Daily call override must be 100 to 200');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(limitDate ?? '')) throw new Error('Daily call override needs its date');
  }
  mkdirSync(dirname(file), { recursive: true });
  let lock;
  try { lock = openSync(file + '.lock', 'wx'); }
  catch { throw new Error('Live eval already active or call ledger unavailable'); }
  let closed = false;
  const close = () => {
    if (!closed) { closed = true; closeSync(lock); unlinkSync(file + '.lock'); }
  };
  let ledger = { date: now().toISOString().slice(0, 10), calls: 0 };
  const effective = () => (limit !== undefined && limitDate === ledger.date ? limit : DAILY_CALL_DEFAULT);
  try {
    if (existsSync(file)) {
      ledger = JSON.parse(readFileSync(file, 'utf8'));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ledger.date) || !Number.isSafeInteger(ledger.calls) || ledger.calls < 0 || ledger.calls > effective()) throw new Error();
    }
  } catch { close(); throw new Error('Invalid call ledger'); }
  const refresh = () => {
    if (closed) throw new Error('Call ledger closed');
    const date = now().toISOString().slice(0, 10);
    if (date !== ledger.date) ledger = { date, calls: 0 };
  };
  const ensureAvailable = count => {
    refresh();
    if (!Number.isSafeInteger(count) || count < 0 || ledger.calls + count > effective()) throw new Error('Daily call limit reached');
  };
  return { ensureAvailable, close,
    take() { ensureAvailable(1); ledger.calls++; writeFileSync(file, JSON.stringify(ledger) + '\n', { mode: 0o600 }); },
    get calls() { refresh(); return ledger.calls; },
    get limit() { refresh(); return effective(); }
  };
}
const request = (body) => new Request('http://localhost/ai-eval', {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
});

function memoryStore() {
  const rows = new Map();
  const store = createMemoryStore({ capInr: EVAL_BUDGET_INR });
  return { ...store,
    async getSchool() { return { name: 'Zzyzx Evaluation Academy', active: true }; },
    async consumeSchoolAiQuota() { return true; },
    async insertAiSession(row) { rows.set(row.session_id, structuredClone(row)); },
    async getAiSession(id) { return structuredClone(rows.get(id) || null); },
    async claimAiSession(id, claim) {
      const row = rows.get(id);
      if (!row || row.status !== 'generated') return false;
      row.status = claim; return true;
    },
    async releaseAiSession(id, claim) {
      const row = rows.get(id);
      if (!row || row.status !== claim) return false;
      row.status = 'generated'; return true;
    },
    async completeAiSession(id, patch, claim) {
      const row = rows.get(id);
      if (!row || row.status !== claim) return false;
      rows.set(id, { ...row, ...structuredClone(patch) }); return true;
    }
  };
}

function fixedPayload(profile) {
  const session = Scoring.createSession(profile.subject_group);
  for (const [id, value] of Object.entries(profile.ratings)) session.rate(id, value);
  const info = session.nextQuestions();
  const field = info.needsPicker ? info.pickerOptions[0].id : null;
  session.pickField(field);
  const questions = (field ? [field] : info.fields).flatMap(id => session.questions(id));
  const answers = Object.fromEntries(questions.map(q => [q.id, q.options[profile.choice_index % q.options.length].id]));
  answers[questions[0].id] = 'other';
  return { school_code: 'EVAL', grade: profile.grade, subject_group: profile.subject_group, ratings: profile.ratings,
    answers, written: { [questions[0].id]: profile.fixed_written } };
}

export async function runEval({ profiles = loadProfiles(), gemini, now = Date.now, onRow = async () => {}, beforeCall = async () => {}, key } = {}) {
  if (typeof gemini !== 'function') throw new Error('An explicit provider is required');
  const store = memoryStore(), rows = [];
  for (const profile of profiles) {
    const events = [];
    const log = event => events.push(event);
    const attempts = {};
    let phase = 'generate';
    const observed = async (body, options) => {
      const attempt = attempts[phase] = {sent: !gemini.tracksSend, reached: null};
      const callPhase = phase;
      if (!gemini.tracksSend) options.onStarted();
      try {
        const result = await gemini(body, {...options, onStarted: () => {attempt.sent = true; options.onStarted();}, onResponse: status => {attempt.reached = status < 400;}});
        attempt.reached = true; return result;
      } catch (error) {
        const diagnostic = sanitiseProviderError(error, {key});
        events.push({event: 'provider_error', phase: callPhase, ...diagnostic});
        if (diagnostic.status >= 400) attempt.reached = false;
        throw error instanceof InvalidOutput ? error : new ProviderError(diagnostic);
      }
    };
    observed.tracksSend = true;
    await beforeCall();
    const generated = await createGenerateSectionHandler({ store, mode: 'ai', questionMode: 'four', gemini: observed, now, log })(request(fixedPayload(profile)));
    if (generated.status !== 200) throw new Error(`Eval generation handler failed (${profile.id}, HTTP ${generated.status})`);
    const { ai_session_id, section } = await generated.json();
    const section_answers = Object.fromEntries(section.questions.filter(q => q.type === 'choice')
      .map(q => [q.id, q.options[profile.choice_index % q.options.length].id]));
    const story = section.questions.find(q => q.type === 'written' && q.id !== 'N8');
    const written = { [story.id]: profile.section_written, N8: profile.whose_choice };
    phase = 'reason';
    await beforeCall();
    const reasoned = await createReasonHandler({ store, mode: 'ai', gemini: observed, now, log })(request({ ai_session_id, section_answers, written }));
    if (reasoned.status !== 200) throw new Error('Eval reasoning handler failed');
    const row = await store.getAiSession(ai_session_id);
    rows.push({ id: profile.id, subjectGroup: profile.subject_group, cases: profile.cases,
      generateStatus: generated.status, reasonStatus: reasoned.status,
      valid: row.source === 'ai' && row.reason_source === 'ai' && !events.some(e => e.event === 'note_fallback' ||
        (['adjustment_dropped', 'extra_course_dropped'].includes(e.event) && !['zero', 'others_wish'].includes(e.reason))),
      generateSource: row.source, reasonSource: row.reason_source,
      generateFallback: row.fallback_reason, reasonFallback: row.reason_fallback_reason,
      generateReachedModel: row.fallback_reason === 'timeout' && attempts.generate?.sent ? true : attempts.generate?.reached ?? null,
      reasonReachedModel: row.reason_fallback_reason === 'timeout' && attempts.reason?.sent ? true : attempts.reason?.reached ?? null,
      generateLatencyMs: row.generate_latency_ms, reasonLatencyMs: row.reason_latency_ms,
      generateTokensIn: row.tokens_in, generateTokensOut: row.tokens_out,
      reasonTokensIn: row.reason_tokens_in, reasonTokensOut: row.reason_tokens_out,
      generateCostInr: row.cost_inr, reasonCostInr: row.reason_cost_inr,
      model: row.model, reasonModel: row.reason_model, promptVersion: row.prompt_version,
      section, events });
    await onRow(rows.at(-1), rows);
  }
  return summarize(rows);
}

export function summarize(rows) {
  const reached = rows.filter(r => r.generateReachedModel === true);
  const measured = reached.length > 0 && rows.every(r => typeof r.generateReachedModel === 'boolean') && reached.every(r => typeof r.generateLatencyMs === 'number' && Number.isFinite(r.generateLatencyMs) && r.generateLatencyMs >= 0);
  const latencies = reached.map(r => r.generateLatencyMs).sort((a, b) => a - b);
  const p95GenerationMs = measured ? latencies[Math.ceil(latencies.length * 0.95) - 1] : null;
  const validPercent = rows.length ? rows.filter(r => r.valid).length / rows.length * 100 : 0;
  return { rows, validPercent, p95GenerationMs, generationMeasuredCount: reached.length,
    accountedCostInr: Math.round(rows.reduce((sum, r) => sum + r.generateCostInr + r.reasonCostInr, 0) * 10000) / 10000,
    passed: rows.length === 25 && validPercent >= 90 && measured && p95GenerationMs < 12000 };
}

// Explicit local archive only. Exclusive copy completes before the fixed report is removed.
export function archiveLiveRun(reportFile, archiveId) {
  if (!/^[a-z0-9-]{1,60}$/.test(archiveId || '')) throw new Error('Invalid archive ID');
  const source = resolve(reportFile);
  const archive = source.replace(/\.md$/, `-${archiveId}.md`);
  if (archive === source || dirname(archive) !== dirname(source)) throw new Error('Archive must remain in evidence directory');
  writeFileSync(archive, readFileSync(source), {flag: 'wx'});
  unlinkSync(source);
  return archive;
}

export function claimLiveRun(reportFile, date) {
  writeFileSync(reportFile, renderReport(summarize([]), { date, calls: 0, complete: false }), { flag: 'wx' });
}

export function recordStop({ questions, questionId, attempts, result }) {
  const text = readFileSync(questions, 'utf8');
  if (!/^Q-\d{3}$/.test(questionId || '')) throw new Error('An explicit question ID is required');
  if (new RegExp(`^## ${questionId}\\b`, 'm').test(text)) throw new Error('Question ID already exists');
  const id = questionId.slice(2);
  const metrics = result ? `Valid output ${result.validPercent.toFixed(2)}% (required >=90%); generation p95 ${result.p95GenerationMs} ms (required <12000). Reservation accounting INR ${result.accountedCostInr.toFixed(4)} / ${EVAL_BUDGET_INR}.` : 'Run interrupted: handler, configuration, accounting or evidence failure. Checkpoint is incomplete; no pass is claimed.';
  writeFileSync(questions, text + `\n\n## Q-${id} [OPEN — 2026-10-11, issue #16 blocked] — live practice run stopped\nAsked by Codex (requested Sol medium). Owner-authorised single local run, ${attempts} HTTP attempts, made-up profiles, in-memory store only. ${metrics} Full evidence/checkpoint: handoffs/evidence/HANDOFF-20-eval.md.\nStop: no prompt, weights, thinking, timeouts, validation rules or model changes, and no second live run. Owner/coordinator decision required before any follow-up. Claude Sonnet 5.5 high reviews the evaluator independently; owner quality judgements remain pending.\n`);
}

const cell = value => String(value ?? '—').replaceAll('|', '\\|').replace(/[\r\n]/g, ' ');
export function renderReport(result, { date = new Date().toISOString(), calls = 'not tracked (mock)', complete = true } = {}) {
  const { rows } = result;
  // Prefer two AI-generated sections per Subject group, then other AI sections.
  // If fewer than ten exist, include served bank sections, labelled honestly.
  const samples = [];
  for (const group of [...new Set(rows.map(r => r.subjectGroup))]) {
    samples.push(...rows.filter(r => r.subjectGroup === group && r.generateSource === 'ai').slice(0, 2));
  }
  for (const row of [...rows.filter(r => r.generateSource === 'ai'), ...rows]) {
    if (samples.length >= 10) break;
    if (!samples.includes(row)) samples.push(row);
  }
  const units = n => (n / 1000).toFixed(3);
  return `# HANDOFF-20 / issue #16 — local practice run

Date: ${date}. ${complete ? 'COMPLETE' : 'IN PROGRESS — provisional checkpoint'}. Owner go-ahead: HANDOFF-20 header, 2026-10-11, “USE FREE TEST KEY TO CODEX FOR #16”.
25 made-up profiles only; five per Subject group, varied ratings and interleaved group order. Both real handlers run in-process with in-memory sessions, spend and rate limiting. No DEV/PROD database writes, submit, deployment or browser endpoint.

## Pass mark

- Valid output: ${rows.filter(r => r.valid).length}/${rows.length} (${result.validPercent.toFixed(2)}%). Required >= 90%.
- Generation p95: ${result.p95GenerationMs === null ? 'unavailable' : units(result.p95GenerationMs) + ' s'}. Required < 12 s. Nearest-rank percentile over ${result.generationMeasuredCount} attempts that reached the model (successful provider outputs and sent timeouts); HTTP rejections excluded. Unknown reach or missing latency fails closed.
- Result: ${complete ? result.passed ? 'PASS — owner quality judgement and independent review still required' : 'STOP — failed pass mark; see QUESTIONS.md; do not tune rules' : 'PENDING'}.
- Valid means both calls accepted AI output with no template-note replacement or invalid/dropped evidence. Intentional zero/others_wish adjustments are valid guard outcomes. Schema acceptance alone is shown separately by the source columns.
- This measures each server call, including local handler overhead. It does not certify the browser's 20 s ceiling (HANDOFF-21).

## Tokens, reservations and limits

- Actual HTTP attempts in this run: ${calls}; no retries. Limit: 100/day, persistent UTC ledger in ignored local/data with an exclusive live-run lock. Other tools/worktrees/key users are outside that ledger.
- Provider free tier: project-wide RPM/TPM/RPD; RPD resets midnight Pacific (12:30 IST during PDT, 13:30 IST during PST). Active numeric quota must be checked in AI Studio before rerun; 100/day is owner authorisation, not provider quota. https://ai.google.dev/gemini-api/docs/rate-limits (re-fetched 2026-10-11).
- Total reservation accounting INR: ${result.accountedCostInr.toFixed(4)} / ${EVAL_BUDGET_INR.toFixed(4)} local reservation ceiling (derived, not owner spend authorisation; 25 × (INR ${GENERATE_RESERVATION_INR} generate + INR ${REASON_RESERVATION_INR} reason)); ${result.accountedCostInr <= EVAL_BUDGET_INR ? 'within budget' : 'OVER BUDGET'}.
- INR is the server's paid-equivalent estimate at USD 0.75 input / 3.75 output per million through 2026, doubled from 2027, INR ${INR_PER_USD}/USD. Output includes thinking. The authorised free-tier run should have zero billed cost; billing was not inspected.
- Token counts are measured usageMetadata when returned. Zero on a failed call means usage unavailable, not proof of zero consumption. Sent failures without usage retain the INR 4/3 reservation; those amounts are conservative accounting, not measured token cost.
- Model: ${MODEL_ID}; this harness measures the older single-call section (questionMode four): generate and reason thinking HIGH since #53; output caps 12000/8000; server abort 30000 ms; runtime AI switch unchanged (fallback_only), explicit local injection uses mode ai.
- Pricing and structured-output docs re-fetched 2026-10-11 via Agent Reach/Jina: https://ai.google.dev/gemini-api/docs/pricing and https://ai.google.dev/gemini-api/docs/structured-output . Raw docs kept outside the repo. Structured JSON still needs application validation; the existing adapter and validators are used unchanged.

## Per-profile table

Tokens are input/output including thinking; reservation accounting and latency are recorded separately for generate (G) and reason (R).

| Profile | Subject group / cases | Valid | G source / fallback | R source / fallback | G s | R s | G tokens | R tokens | G reservation INR | R reservation INR | Prompt version |
|---|---|---|---|---|---|---|---|---|---|---|---|
${rows.map(r => `| ${cell(r.id)} | ${cell(r.subjectGroup + ' / ' + r.cases.join(', '))} | ${r.valid ? 'yes' : 'no'} | ${cell(r.generateSource + ' / ' + (r.generateFallback ?? 'none'))} | ${cell(r.reasonSource + ' / ' + (r.reasonFallback ?? 'none'))} | ${units(r.generateLatencyMs)} | ${units(r.reasonLatencyMs)} | ${r.generateTokensIn}/${r.generateTokensOut} | ${r.reasonTokensIn}/${r.reasonTokensOut} | ${r.generateCostInr.toFixed(4)} | ${r.reasonCostInr.toFixed(4)} | ${cell(r.promptVersion)} |`).join('\n')}

## Diagnostics (sanitised provider errors)

${rows.map(r => `- ${r.id}: G model ${cell(r.model)}, R model ${cell(r.reasonModel)}; ${r.events.length ? r.events.map(e => cell([e.event, e.phase, e.reason, e.label, e.status, e.error?.status, e.message].filter(v => v !== undefined).join(':'))).join(', ') : 'no guard events'}`).join('\n')}

## Ten full sections for owner judgement

${samples.filter(r => r.generateSource === 'ai').length}/10 samples below are AI-generated. Any remaining sample is the served Fallback bank, explicitly labelled; it must not be judged as successful AI generation. No failed raw model text is printed.
For each AI section, the owner judges: (1) does it separate the close Courses? (2) would a Class 11–12 student relate to every question (school, fests, friends, phone, home)? These judgements are pending.

${samples.map((r, i) => `### ${i + 1}. ${r.id} — ${r.subjectGroup} — ${r.generateSource === 'ai' ? 'AI-generated' : 'FALLBACK BANK (AI generation failed)'}

\`\`\`json
${JSON.stringify(r.section, null, 2)}
\`\`\`
`).join('\n')}`;
}

async function main() {
  const reportFile = fileURLToPath(new URL('../handoffs/evidence/HANDOFF-20-eval.md', import.meta.url));
  if (process.argv.length === 4 && process.argv[2] === '--archive') {
    archiveLiveRun(reportFile, process.argv[3]);
    console.log('Previous evidence archived locally; no calls sent.'); return;
  }
  if (process.argv.length !== 6 || process.argv[2] !== '--live' || !/^Q-\d{3}$/.test(process.argv[3]) || process.argv[4] !== '--claude-reviewed' || process.argv[5] !== '--quota-reset') {
    console.error('Usage: node scripts/ai-eval.mjs --live Q-NNN --claude-reviewed --quota-reset (only after Claude review and verified provider quota reset); or --archive run-id');
    process.exitCode = 1; return;
  }
  const questionsText = readFileSync(new URL('../handoffs/QUESTIONS.md', import.meta.url), 'utf8');
  if (new RegExp(`^## ${process.argv[3]}\\b`, 'm').test(questionsText)) throw new Error('Question ID already exists');
  if (existsSync(reportFile)) {
    console.error('Existing eval evidence found; refusing a second live run.');
    process.exitCode = 1; return;
  }
  const profiles = loadProfiles();
  if (profiles.length !== 25 || CATALOG.SUBJECT_GROUPS.some(({ id }) => profiles.filter(p => p.subject_group === id).length !== 5)) throw new Error('Invalid eval fixture');
  // Parse only to obtain the Gemini key; never load Supabase credentials into process.env.
  // Native Node 24 API: https://nodejs.org/api/util.html#utilparseenvcontent
  const key = parseEnv(readFileSync(new URL('../local/.env', import.meta.url), 'utf8')).GEMINI_API_KEY;
  if (!key) { console.error('Gemini test key unavailable.'); process.exitCode = 1; return; }
  const budget = createDailyCallBudget({ file: fileURLToPath(new URL('../local/data/ai-eval-calls.json', import.meta.url)) });
  const started = new Date().toISOString();
  let attempts = 0, lastStarted = 0, liveStarted = false;
  const diagnostics = [];
  try {
    budget.ensureAvailable(50);
    claimLiveRun(reportFile, started);
    liveStarted = true;
    const gemini = captureProvider(createGemini({ key, fetchImpl: async (url, init) => {
      if (url !== `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_ID}:generateContent`) throw new Error('Unexpected provider endpoint');
      budget.take(); attempts++;
      const response = await fetch(url, init);
      return response;
    } }), {key, onError: error => diagnostics.push({event: 'provider_error', ...error})});
    const result = await runEval({ profiles, gemini, key,
      // Space attempts outside handler clocks; no retry or timeout/rule changes.
      beforeCall: async () => {
        const wait = Math.max(0, 12000 - (Date.now() - lastStarted));
        if (wait) await new Promise(resolve => setTimeout(resolve, wait));
        lastStarted = Date.now();
      },
      onRow: async (row, rows) => {
        row.events.push(...diagnostics.splice(0));
        writeFileSync(reportFile, renderReport(summarize(rows), { date: started, calls: attempts, complete: false }));
        console.log(`${rows.length}/25 ${row.id}: valid=${row.valid ? 'yes' : 'no'}, G=${row.generateFallback ?? 'ai'}, R=${row.reasonFallback ?? 'ai'}`);
      }
    });
    writeFileSync(reportFile, renderReport(result, { date: started, calls: attempts }));
    if (!result.passed) {
      recordStop({ questionId: process.argv[3], questions: new URL('../handoffs/QUESTIONS.md', import.meta.url), attempts, result });
      process.exitCode = 2;
    }
    console.log(`Evidence saved. ${result.passed ? 'PASS' : 'STOP'}: valid ${result.validPercent.toFixed(2)}%, p95 ${result.p95GenerationMs} ms, accounted INR ${result.accountedCostInr.toFixed(4)}.`);
  } catch (error) {
    diagnostics.push({event: "eval_error", ...sanitiseProviderError(error, {key})});
    if (liveStarted) recordStop({ questionId: process.argv[3], questions: new URL('../handoffs/QUESTIONS.md', import.meta.url), attempts, result: null });
    writeFileSync(new URL('../handoffs/evidence/HANDOFF-20-eval-errors.json', import.meta.url), JSON.stringify(diagnostics, null, 2) + '\n');
    console.error('Eval interrupted. Check the evidence checkpoint and QUESTIONS.md; no retry performed.');
    process.exitCode = 1;
  } finally { budget.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(() => { console.error('Eval stopped: configuration, accounting or handler failure. No retry performed.'); process.exitCode = 1; });
}
