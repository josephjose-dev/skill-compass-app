// Issue #43: "4 then up to 6" (counsellor) against "all 10 at once" (ten) on the 15 personas, through the real handlers.
// Imports are offline. Paid work happens only when the CLI (ai-experiment-cli.mjs) is run with --live.
// The run is in rounds because counsellor needs the student's answers between batches; every phase stops at an answer point.
import CATALOG from '../catalog.js';
import gate from './eval-gate.js';
import { createGenerateSectionHandler } from '../netlify/functions/generate-section.mjs';
import { createReasonHandler } from '../netlify/functions/reason.mjs';
import { scoreSection, validWritten, choiceAnswer } from '../netlify/functions/lib/fallback.mjs';
import { CLOSING_IDS } from '../netlify/functions/lib/batches.mjs';
import { usageCost } from '../netlify/functions/lib/aiConfig.mjs';
import { EVAL_SCHOOL_CODE, hashOutputs, observedProvider, responseLog, sessionStore, publicPersona, request, randomSeed, shuffle } from './ai-gate.mjs';

export const MODES = ['counsellor', 'ten'];
export const SECTION_WAIT_MS = 92000; // two model calls of up to 46 s each, as in the student page
const OUTAGE_RUN = 3;
const round4 = (n) => Math.round(n * 10000) / 10000;
const keyOf = (mode, id) => `${mode}/${id}`;
const hex8 = (value) => hashOutputs(value).slice(0, 8);

export function newState({ fixture, seed }) {
  return { version: 1, seed, fixtureHash: hashOutputs(fixture), round: 0, entries: Object.fromEntries(MODES.map((m) => [m, {}])), packets: {}, events: [], rows: [], budget: null };
}

const fixedPublic = (p) => ({ ...publicPersona(p), ...(p.strongest_subjects ? { strongest_subjects: p.strongest_subjects, enjoyed_subject: p.enjoyed_subject ?? null } : {}) });
export const generateBody = (p) => ({ school_code: EVAL_SCHOOL_CODE, grade: p.grade, subject_group: p.subject_group, ratings: p.ratings, answers: p.answers, written: p.written || {},
  ...(p.strongest_subjects ? { strongest_subjects: p.strongest_subjects } : {}), ...(p.enjoyed_subject ? { enjoyed_subject: p.enjoyed_subject } : {}) });

// Answers for one shown batch: exactly its choice questions, every written question and every "other" pick has text.
function answerProblem(answer, awaiting) {
  const choices = awaiting.filter((q) => q.type === 'choice');
  if (!answer || typeof answer.section_answers !== 'object' || !answer.section_answers || Array.isArray(answer.section_answers)) return 'section_answers';
  if (Object.keys(answer.section_answers).length !== choices.length || choices.some((q) => !choiceAnswer(q, answer.section_answers[q.id]))) return 'section_answers';
  const written = answer.written ?? {};
  if (!validWritten(written, awaiting, answer.section_answers)) return 'written';
  for (const q of awaiting) {
    const needsText = q.type === 'written' || choiceAnswer(q, answer.section_answers[q.id])?.includes('other');
    if (needsText && (typeof written[q.id] !== 'string' || !written[q.id].trim() || written[q.id].length > 300)) return 'written_text';
  }
  return Object.keys(written).some((id) => !awaiting.some((q) => q.id === id)) ? 'written_extra' : null;
}

export function createExperiment({ fixture, state, gemini, budget, pace = async () => {}, now = Date.now, onCheckpoint = () => {}, log = () => {} }) {
  if (state.fixtureHash !== hashOutputs(fixture)) throw new Error('Stale experiment state: fixture changed');
  const store = sessionStore(state.rows), events = state.events;
  const persona = (id) => fixture.personas.find((p) => p.id === id);

  const checkpoint = async () => { state.rows = store.snapshot(); state.budget = budget.state; await onCheckpoint(state); };
  const headroom = () => {
    // A native retry can add a send, so keep room for two; refusing here keeps a silent fallback from hiding an exhausted cap.
    if (budget.cost + 4 > budget.state.limit || budget.state.sends.length + 2 > 100) throw new Error(`Run budget exhausted: INR ${budget.cost} of ${budget.state.limit}, ${budget.state.sends.length} sends`);
  };
  const lastSend = (phase, key) => budget.state.sends.findLast((s) => s.phase === phase && s.id === key);
  // An outage is HTTP errors (429, 503, auth). A provider timeout has no status and is a finding about the settings, so it never stops the round.
const providerFailed = (phase, key) => { const s = lastSend(phase, key); return !!s && s.status !== null && s.status >= 400; };

  async function callGenerate(mode, body, phase, key) {
    headroom();
    await pace();
    const handler = createGenerateSectionHandler({ store, mode: 'ai', questionMode: mode, gemini: observedProvider(gemini, budget, phase, key, events), log: responseLog(budget, events, phase, key) });
    const t0 = now();
    const response = await handler(request(body));
    return { response, ms: now() - t0 };
  }

  function entryFromGenerate(mode, p, data, row, ms) {
    const ai = row.source === 'ai';
    const batched = !!data.batch;
    const closing = batched ? data.closing : [];
    const more = batched ? data.batch.more : false;
    return { mode, id: p.id, sessionId: data.ai_session_id, source: row.source, fallbackReason: row.fallback_reason ?? null, step: 'awaiting', packet: null,
      batchIndex: 1, awaiting: [...data.section.questions, ...(more ? [] : closing)], final: !more, closing, stopped: null,
      answers: { section_answers: {}, written: {} }, waitedMs: ms, calls: [{ phase: 'generate', ms, http: 200 }], ai };
  }

  async function generate() {
    state.round += 1;
    const recent = [];
    for (const mode of MODES) {
      for (const p of fixture.personas) {
        if (state.entries[mode][p.id]) continue;
        const key = keyOf(mode, p.id);
        const { response, ms } = await callGenerate(mode, generateBody(p), 'generate', key);
        if (response.status !== 200) throw new Error(`Generate handler HTTP ${response.status} for ${key}`);
        const data = await response.json();
        const row = await store.getAiSession(data.ai_session_id);
        state.entries[mode][p.id] = entryFromGenerate(mode, p, data, row, ms);
        if (providerFailed('generate', key)) {
          recent.push([mode, p.id]);
          if (recent.length >= OUTAGE_RUN) {
            // Roll the failed personas back so a later invocation tries them again; the ledger keeps what was spent.
            for (const [m, id] of recent) delete state.entries[m][id];
            await checkpoint();
            throw new Error(`Provider outage: ${OUTAGE_RUN} consecutive generate calls failed (HTTP ${budget.state.sends.at(-1)?.status ?? 'none'}); stopped, resumable`);
          }
        } else recent.length = 0;
        await checkpoint();
      }
    }
    return { packets: await issuePackets() };
  }

  // One packet per mode that has personas waiting for answers. The mode is kept only in the state.
  async function issuePackets() {
    const packets = [];
    for (const mode of MODES) {
      const waiting = fixture.personas.filter((p) => { const e = state.entries[mode][p.id]; return e && e.step === 'awaiting' && !e.packet; });
      if (!waiting.length) continue;
      const packetId = 'P-' + hex8({ seed: state.seed, mode, round: state.round, ids: waiting.map((p) => p.id) });
      const content = { packetId, instructions: 'Answer as each student, in character, using only the profile and the fixed answers shown. For every choice question return one or two option ids from that question; every written question, and every question where you pick Other, needs your own words in under 300 characters. Return {packetHash, personas:[{id, section_answers:{questionId:[optionId,...]}, written:{questionId:text}}]}. Do not open any other file.',
        personas: waiting.map((p) => ({ ...fixedPublic(p), questions: state.entries[mode][p.id].awaiting })) };
      const packetHash = hashOutputs(content);
      state.packets[packetHash] = { packetId, mode, round: state.round, ids: waiting.map((p) => p.id), status: 'open' };
      for (const p of waiting) state.entries[mode][p.id].packet = packetHash;
      packets.push({ packetId, mode, content: { packetHash, ...content } });
    }
    if (packets.length) await checkpoint();
    return packets;
  }

  function validateFiles(files) {
    if (!Array.isArray(files) || !files.length) throw new Error('Answer files required');
    const seen = new Set();
    for (const file of files) {
      const packet = state.packets[file?.packetHash];
      if (!packet || packet.status !== 'open' || seen.has(file.packetHash)) throw new Error('Unknown or already used packet');
      seen.add(file.packetHash);
      if (!Array.isArray(file.personas) || file.personas.length !== packet.ids.length || new Set(file.personas.map((a) => a.id)).size !== packet.ids.length ||
          file.personas.some((a) => !packet.ids.includes(a.id))) throw new Error('Invalid committed answers: persona set differs from the packet');
      for (const a of file.personas) {
        const entry = state.entries[packet.mode][a.id];
        if (entry.packet !== file.packetHash || entry.step !== 'awaiting') continue; // already applied by an interrupted earlier run
        const problem = answerProblem(a, entry.awaiting);
        if (problem) throw new Error(`Invalid committed answers: ${a.id} (${problem})`);
      }
    }
  }

  async function applyAnswers(files) {
    validateFiles(files);
    state.round += 1;
    const recent = [];
    for (const file of files) {
      const packet = state.packets[file.packetHash];
      for (const a of file.personas) {
        const entry = state.entries[packet.mode][a.id];
        if (entry.packet !== file.packetHash || entry.step !== 'awaiting') continue;
        Object.assign(entry.answers.section_answers, a.section_answers);
        Object.assign(entry.answers.written, a.written ?? {});
        const shown = { section_answers: a.section_answers, written: a.written ?? {} };
        entry.packet = null;
        if (entry.final) entry.step = 'ready';
        else {
          const key = keyOf(packet.mode, a.id);
          const waitLeft = Math.max(0, SECTION_WAIT_MS - Math.round(entry.waitedMs));
          const { response, ms } = await callGenerate(packet.mode, { ai_session_id: entry.sessionId, section_answers: shown.section_answers,
            ...(Object.keys(shown.written).length ? { written: shown.written } : {}), wait_budget_ms: waitLeft }, 'continue', key);
          entry.waitedMs += ms; entry.calls.push({ phase: 'continue', ms, http: response.status });
          const data = await response.json();
          if (response.status !== 200 || data.batch?.stopped) {
            const row = await store.getAiSession(entry.sessionId);
            entry.stopped = response.status !== 200 ? `http_${response.status}` : row.fallback_reason;
            entry.awaiting = entry.closing; entry.final = true;
          } else {
            entry.batchIndex = data.batch.index;
            entry.final = !data.batch.more;
            entry.awaiting = [...data.section.questions, ...(entry.final ? entry.closing : [])];
          }
          if (providerFailed('continue', key)) recent.push(key); else recent.length = 0;
          await checkpoint();
          if (recent.length >= OUTAGE_RUN) throw new Error(`Provider outage: ${OUTAGE_RUN} consecutive continue calls failed; stopped, the rest of this packet is still pending`);
          continue;
        }
        await checkpoint();
      }
      if (file.personas.every((a) => state.entries[packet.mode][a.id].packet !== file.packetHash)) packet.status = 'applied';
    }
    await checkpoint();
    return { packets: await issuePackets() };
  }

  async function reason() {
    const waiting = MODES.flatMap((m) => fixture.personas.filter((p) => !['ready', 'reasoned'].includes(state.entries[m][p.id]?.step)).map((p) => keyOf(m, p.id)));
    if (waiting.length) throw new Error(`Not ready: ${waiting.length} persona runs still wait for generation or answers`);
    for (const mode of MODES) {
      for (const p of fixture.personas) {
        const entry = state.entries[mode][p.id];
        if (entry.step === 'reasoned') continue;
        const key = keyOf(mode, p.id);
        headroom();
        await pace();
        const handler = createReasonHandler({ store, mode: 'ai', gemini: observedProvider(gemini, budget, 'reason', key, events), log: responseLog(budget, events, 'reason', key) });
        const t0 = now();
        const response = await handler(request({ ai_session_id: entry.sessionId, section_answers: entry.answers.section_answers, written: entry.answers.written }));
        const ms = now() - t0;
        if (response.status !== 200) throw new Error(`Reason handler HTTP ${response.status} for ${key}`);
        entry.calls.push({ phase: 'reason', ms, http: 200 }); entry.step = 'reasoned';
        await checkpoint();
      }
    }
    return buildOutputs({ fixture, state, budget });
  }

  return { state, store, generate, applyAnswers, reason, issuePackets };
}

// ---- Results and packets ----

function costOf(entries) {
  const known = entries.filter((s) => s.usageKnown && !s.unbilled), unknown = entries.filter((s) => !s.usageKnown && !s.unbilled);
  const at = (date) => unknown.length ? null : round4(known.reduce((n, s) => n + usageCost(s.tokensIn, s.tokensOut, new Date(date)), 0));
  return { sends: entries.length, retries: Math.max(0, entries.length - new Set(entries.map((s) => s.phase)).size), tokensIn: known.reduce((n, s) => n + s.tokensIn, 0),
    tokensOut: known.reduce((n, s) => n + s.tokensOut, 0), unknownOutcomes: unknown.length, actual2026Inr: at('2026-10-13'), actual2027Inr: at('2027-01-01'),
    usageKnownInr: round4(known.reduce((n, s) => n + usageCost(s.tokensIn, s.tokensOut, new Date('2026-10-13')), 0)),
    accountedInr: round4(entries.reduce((n, s) => n + s.cost, 0)) };
}
const mean = (values) => values.length ? round4(values.reduce((a, b) => a + b, 0) / values.length) : null;
const pct = (values, q) => values.length ? [...values].sort((a, b) => a - b)[Math.ceil(values.length * q) - 1] : null;
const p95 = (values) => values.length ? [...values].sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1] : null;
const aiQuestions = (row) => row.source === 'ai' ? row.questions.questions.filter((q) => !CLOSING_IDS.includes(q.id)) : [];

export function buildOutputs({ fixture, state, budget }) {
  const baseline = gate.replayPersonas(fixture);
  const rowsById = new Map(state.rows.map((r) => [r.session_id, r]));
  const modes = {};
  for (const mode of MODES) {
    const gateRows = [], personas = [];
    for (const p of fixture.personas) {
      const entry = state.entries[mode][p.id], row = rowsById.get(entry.sessionId), key = keyOf(mode, p.id);
      const base = baseline.find((b) => b.id === p.id), aiOn = row.ranking.map((c) => c.id);
      const relevant = state.events.filter((e) => e.id === key && e.phase === 'reason');
      const reasonValid = row.reason_source === 'ai' && !relevant.some((e) => e.event === 'note_fallback' || (['adjustment_dropped', 'extra_course_dropped'].includes(e.event) && !['zero', 'others_wish'].includes(e.reason)));
      gateRows.push({ id: p.id, expected: base.expected, actual: aiOn,
        real: scoreSection(row, row.section_answers, row.adjustments, gate.membershipCatalog(CATALOG)).map((c) => c.id),
        flipped: scoreSection(row, row.section_answers, row.adjustments, gate.flippedCatalog(CATALOG)).map((c) => c.id) });
      const mine = budget.state.sends.filter((s) => s.id === key);
      const generateWaitMs = Math.round(entry.waitedMs), reasonWaitMs = entry.calls.filter((c) => c.phase === 'reason').reduce((n, c) => n + c.ms, 0);
      const questions = aiQuestions(row);
      personas.push({ id: p.id, source: row.source, fallbackReason: row.fallback_reason ?? null, stopped: entry.stopped, generateValid: row.source === 'ai', reasonValid, reasonSource: row.reason_source, reasonFallbackReason: row.reason_fallback_reason ?? null,
        questionsAsked: questions.length, batches: (row.questions.batches ?? []).map((b) => b.question_ids.length),
        questionsUsed: questions.map((q) => ({ id: q.id, type: q.type, text: q.text })),
        hit: aiOn.slice(0, 3).includes(base.expected[0]), aiOffHit: base.actual.slice(0, 3).includes(base.expected[0]), expectedFirst: base.expected[0],
        finalTop3: aiOn.slice(0, 3), aiOffTop3: base.actual.slice(0, 3),
        wait: { generateAndContinueMs: generateWaitMs, reasonMs: reasonWaitMs, totalMs: generateWaitMs + reasonWaitMs, calls: entry.calls },
        cost: { ...costOf(mine), generate: costOf(mine.filter((s) => s.phase === 'generate')), continue: costOf(mine.filter((s) => s.phase === 'continue')), reason: costOf(mine.filter((s) => s.phase === 'reason')) } });
    }
    const graded = gate.gradeRankings(gateRows);
    const asked = personas.map((q) => q.questionsAsked), totals = personas.map((q) => q.wait.totalMs);
    const distribution = {}; for (const n of asked) distribution[n] = (distribution[n] || 0) + 1;
    const actual26 = personas.map((q) => q.cost.actual2026Inr), actual27 = personas.map((q) => q.cost.actual2027Inr);
    modes[mode] = { mode, hits: graded.hits, hitRate: round4(graded.hits / 15), aiOffHits: personas.filter((q) => q.aiOffHit).length,
      concentrated: graded.concentrated, neutralityChanged: graded.changed,
      generateValid: personas.filter((q) => q.generateValid).length, reasonValid: personas.filter((q) => q.reasonValid).length,
      continuationsStopped: personas.filter((q) => q.stopped).length,
      timeouts: personas.filter((q) => /timeout/.test(q.fallbackReason ?? '')).length + personas.filter((q) => q.reasonFallbackReason === 'timeout').length,
      timeoutsBy: { generate: personas.filter((q) => /timeout/.test(q.fallbackReason ?? '')).length, reason: personas.filter((q) => q.reasonFallbackReason === 'timeout').length },
      questions: { mean: mean(asked), min: Math.min(...asked), max: Math.max(...asked), distribution },
      cost: { meanAccountedInr: mean(personas.map((q) => q.cost.accountedInr)), maxAccountedInr: Math.max(...personas.map((q) => q.cost.accountedInr)),
        meanUsageKnownInr: mean(personas.map((q) => q.cost.usageKnownInr)), maxUsageKnownInr: Math.max(...personas.map((q) => q.cost.usageKnownInr)), unknownOutcomes: personas.reduce((n, q) => n + q.cost.unknownOutcomes, 0),
        meanActual2026Inr: actual26.includes(null) ? null : mean(actual26), maxActual2026Inr: actual26.includes(null) ? null : Math.max(...actual26),
        meanActual2027Inr: actual27.includes(null) ? null : mean(actual27), totalAccountedInr: round4(personas.reduce((n, q) => n + q.cost.accountedInr, 0)) },
      wait: { p50TotalMs: pct(totals, 0.5), p50GenerateAndContinueMs: pct(personas.map((q) => q.wait.generateAndContinueMs), 0.5), p50ReasonMs: pct(personas.map((q) => q.wait.reasonMs), 0.5), meanTotalMs: Math.round(mean(totals)), p95TotalMs: p95(totals), maxTotalMs: Math.max(...totals),
        meanGenerateAndContinueMs: Math.round(mean(personas.map((q) => q.wait.generateAndContinueMs))), p95GenerateAndContinueMs: p95(personas.map((q) => q.wait.generateAndContinueMs)),
        meanReasonMs: Math.round(mean(personas.map((q) => q.wait.reasonMs))), p95ReasonMs: p95(personas.map((q) => q.wait.reasonMs)) },
      personas };
  }
  const http = {}; for (const s of budget.state.sends) http[String(s.status)] = (http[String(s.status)] || 0) + 1;
  const results = { generated: 'see state', limitInr: budget.state.limit, ledgerInr: budget.cost, sends: budget.state.sends.length, http,
    providerErrors: budget.state.sends.filter((s) => s.providerError).map((s) => ({ id: s.id, phase: s.phase, status: s.status, detail: s.providerError })),
    modelVersions: [...new Set(budget.state.sends.map((s) => s.modelVersion).filter(Boolean))], modes };

  // ---- Judge packet: AI-written questions only, opaque ids, no mode ----
  const judgeRandom = randomSeed(state.seed + ':judge');
  const sectionsRaw = [], judgeSections = {};
  for (const mode of MODES) for (const p of fixture.personas) {
    const entry = state.entries[mode][p.id], row = rowsById.get(entry.sessionId);
    if (row.source !== 'ai') continue;
    const id = 'J-' + hex8({ seed: state.seed, mode, persona: p.id, kind: 'judge' });
    judgeSections[id] = { mode, id: p.id };
    sectionsRaw.push({ id, persona: p.id, profile: p.profile,
      courses: shuffle(row.candidates.map((c) => ({ id: c.id, description: CATALOG.courses[c.id].name })), judgeRandom),
      questions: aiQuestions(row).map((q, i) => ({ id: 'q' + (i + 1), type: q.type, text: q.text,
        ...(q.options ? { options: q.options.map((o) => ({ text: o.text, w: o.w })) } : {}) })) });
  }
  const judgeContent = { instructions: 'Claude Haiku 5.5: for each section reason first, then give a binary pass for separation (at least one question distinguishes close Courses, using the weights shown) and relatability (every question fits the life of a Class 11-12 student). Judge each criterion separately. Return {packetHash, grades:[{id, separation:{reason,pass}, relatability:{reason,pass}}]}. Do not read expectations or any key.',
    sections: shuffle(sectionsRaw, judgeRandom) };
  const judge = { packetHash: hashOutputs(judgeContent), ...judgeContent };
  const judgeKey = { packetHash: judge.packetHash, sections: judgeSections };

  // ---- Blind A/B packet on the final top 3, key separate ----
  const abRandom = randomSeed(state.seed + ':ab'), mapping = [];
  const courseNames = (ids) => ids.map((id) => ({ id, name: CATALOG.courses[id].name }));
  const abContent = { instructions: 'For each persona decide which top-3 list (A or B) better fits the student, or tie. Write a reason first, then the verdict, before opening the separate key. Return {packetHash, verdicts:[{id, reason, verdict}]} with verdict A, B or tie. Report only; no gate.',
    personas: fixture.personas.map((p) => {
      const first = abRandom() < 0.5, ad = results.modes.counsellor.personas.find((q) => q.id === p.id), tn = results.modes.ten.personas.find((q) => q.id === p.id);
      mapping.push({ id: p.id, A: first ? 'counsellor' : 'ten', B: first ? 'ten' : 'counsellor' });
      return { ...fixedPublic(p), A: courseNames(first ? ad.finalTop3 : tn.finalTop3), B: courseNames(first ? tn.finalTop3 : ad.finalTop3) };
    }) };
  const ab = { packetHash: hashOutputs(abContent), ...abContent };
  const abKey = { packetHash: ab.packetHash, seed: state.seed, mapping };

  // The public results leave out which Course list each mode produced, so reading them cannot unblind the A/B verdicts.
  const publicResults = structuredClone(results);
  const detail = {};
  for (const mode of MODES) {
    detail[mode] = results.modes[mode].personas.map((q) => ({ id: q.id, hit: q.hit, aiOffHit: q.aiOffHit, expectedFirst: q.expectedFirst, finalTop3: q.finalTop3, aiOffTop3: q.aiOffTop3 }));
    for (const q of publicResults.modes[mode].personas) for (const k of ['hit', 'aiOffHit', 'expectedFirst', 'finalTop3', 'aiOffTop3']) delete q[k];
  }
  return { results, publicResults, detail, judge, judgeKey, ab, abKey, table: renderTable(publicResults) };
}

const s = (ms) => ms == null ? 'n/a' : (ms / 1000).toFixed(1) + ' s';
const inr = (n) => n == null ? 'unknown' : 'INR ' + n.toFixed(4);
export function renderTable(results) {
  const a = results.modes.counsellor, t = results.modes.ten;
  const row = (label, f) => `| ${label} | ${f(a)} | ${f(t)} |`;
  return ['# Issue #43 evidence table (both modes, 15 personas, live)', '',
    '| Measure | counsellor (4 then 6) | ten (all 10 at once) |', '|---|---|---|',
    row('Expected Course in top 3 (hit rate)', (m) => `${m.hits}/15 (AI-off baseline ${m.aiOffHits}/15)`),
    row('AI section valid at generation', (m) => `${m.generateValid}/15`),
    row('Continuations that stopped early (failure mid-sequence)', (m) => `${m.continuationsStopped}`),
    row('Reasoning note accepted', (m) => `${m.reasonValid}/15`),
    row('AI questions asked (mean / min-max)', (m) => `${m.questions.mean} / ${m.questions.min}-${m.questions.max} ${JSON.stringify(m.questions.distribution)}`),
    row('Timeouts (12 s provider deadline): generation / reasoning', (m) => `${m.timeoutsBy.generate} / ${m.timeoutsBy.reason}`),
    row('Cost per student, ledger incl. INR 4 charge per timeout (mean / max)', (m) => `${inr(m.cost.meanAccountedInr)} / ${inr(m.cost.maxAccountedInr)}`),
    row('Cost per student, usage-known calls only (mean / max)', (m) => `${inr(m.cost.meanUsageKnownInr)} / ${inr(m.cost.maxUsageKnownInr)} (${m.cost.unknownOutcomes} calls with unknown usage excluded)`),
    row('Cost per student, all calls usage-derived, 2026 price (mean)', (m) => inr(m.cost.meanActual2026Inr)),
    row('Cost per student, usage-derived 2027 price (mean)', (m) => inr(m.cost.meanActual2027Inr)),
    row('Wait generate + continuations (p50 / p95)', (m) => `${s(m.wait.p50GenerateAndContinueMs)} / ${s(m.wait.p95GenerateAndContinueMs)}`),
    row('Wait reasoning (p50 / p95)', (m) => `${s(m.wait.p50ReasonMs)} / ${s(m.wait.p95ReasonMs)}`),
    row('Total wait per student (p50 / p95 / max; mean)', (m) => `${s(m.wait.p50TotalMs)} / ${s(m.wait.p95TotalMs)} / ${s(m.wait.maxTotalMs)}; mean ${s(m.wait.meanTotalMs)}`),
    row('Concentration > 3/15 (top-1 Courses)', (m) => m.concentrated.length ? JSON.stringify(m.concentrated) : 'none'),
    row('BVM-neutrality changes', (m) => m.neutralityChanged.length ? m.neutralityChanged.join(',') : 'none'),
    '', `Ledger: INR ${results.ledgerInr.toFixed(4)} of ${results.limitInr}; sends ${results.sends}; HTTP ${JSON.stringify(results.http)}.`,
    'Cost is reservation accounting and usage-derived token charges, not an inspected invoice. Judge scores and blind A/B verdicts are added separately.', ''].join('\n');
}

// Answers that every written/other question and every choice question of a packet is complete; used by the CLI preflight.
export { answerProblem };
