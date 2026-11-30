import { randomUUID } from 'node:crypto';
import Scoring from '../../scoring.js';
import CATALOG from '../../catalog.js';
import { runtimeAiMode, runtimePersonalisedMode, MODEL_ID, GENERATE_RESERVATION_INR, GENERATE_MAX_OUTPUT_TOKENS, GENERATE_THINKING_LEVEL, PROVIDER_TIMEOUT_MS, MAX_PERSONALISED_QUESTIONS, usageCost, SAFETY_SETTINGS } from './lib/aiConfig.mjs';
import { json, object, uuid, buildFallback, studentSection, fixedContext, fixedWrittenQuestions, validWritten, cleanWritten, cleanStudentText, readBody, createAiSessionStore, oneliners, choiceAnswer, choiceWeights, answerLists } from './lib/fallback.mjs';
import { generateInstruction, ID_FORMAT_RULE, LIMITS_RULE, STUDENT_WORLD_RULE, WRITTEN_BEATS_TICKS_GENERATE_RULE, PROMPT_VERSION, PROMPT_VERSION_BATCHED, PROMPT_VERSION_COUNSELLOR,
  COUNSELLOR_CORE, TEN_TASK, TEN_ID_RULE, DECISION_RULE, CONTINUE_TASK, batchIdRule, DIMENSION_RULE, COUNSELLOR_QUESTION_RULES, COUNSELLOR_FOLLOWUP_TASK, DREAM_MAPPING_RULE, clashQuestionsRule, CLASH_FLAG_RULE, EARLIER_QUESTIONS_RULE, batchRepairRule } from './lib/aiPrompt.mjs';
import { GENERATE_SCHEMA, generateSchemaFor, validateGeneration, InvalidOutput } from './lib/aiSchema.mjs';
import { prefilter, studentData } from './lib/honesty.mjs';
import { createWithReservation, CapReached } from './lib/withReservation.mjs';
import { WAIT_MARGIN_MS, MIN_BATCH_MS, validWaitBudget, modelTimeoutMs, modelTooLate, batchRepairTimeoutMs } from './lib/waitBudget.mjs';
import { createGemini, boundedProvider, ProviderTimeout, SafetyBlock, createResponseAudit } from './lib/gemini.mjs';
import { createSpend } from './lib/spend.mjs';
import { sharedThinking } from './lib/thinking.mjs';
import { quotaFor } from './lib/schoolQuota.mjs';
import { planFor, wantsMore, batchState, askedCount, currentBatchQuestions, CLOSING_IDS } from './lib/batches.mjs';

// batch (ticket #42) is null for today's single call; the prompt, schema and data below are then unchanged.
// repairRule (batch repair 2026-11-02): the fixed BATCH REPAIR part for the one repair call, appended last.
export function providerBody(body, fixed, ranking, written, prelabels, batch = null, schoolName = null, repairRule = null) {
  const line = ({ id }) => ({ id, description: oneliners[id] });
  const label = (q) => q.question ?? q.text;
  const data = { grade: body.grade, subject_group: body.subject_group,
    ...(fixed.context.strongest_subjects?.length || fixed.context.enjoyed_subject ? { strongest_subjects: fixed.context.strongest_subjects || [], enjoyed_subject: fixed.context.enjoyed_subject } : {}),
    ratings: fixed.context.ratings, answers: fixed.questions.filter(q => q.type !== 'written').map((q) => {
      if (q.tree) {
        const item = (fixed.context.tree_answers || []).find(t => t.nodeId === q.id);
        const opt = item?.optionId ? (q.options || []).find(o => o.id === item.optionId) : null;
        return { id: q.id, question: label(q), option: item?.optionId ? [item.optionId] : item?.written ? ['other'] : [], scores: opt?.evidence || {} };
      }
      return { id: q.id, question: label(q),
        option: choiceAnswer(q, body.answers[q.id]), scores: choiceWeights(q, body.answers[q.id]) };
    }),
    allowed_courses: ranking.slice(0, 8).map(line),
    open_courses: fixed.session.result().filter(c => !ranking.slice(0, 8).some(r => r.id === c.id)).map(line),
    written: Object.entries(written).filter(([id]) => !Object.hasOwn(prelabels, id)).map(([id, text]) => ({
      id, question: label(fixed.questions.find((q) => q.id === id)), text
    })) };
  if (fixed.context.dream) {
    const cleanDream = cleanStudentText(fixed.context.dream, schoolName);
    if (cleanDream) data.dream = cleanDream;
  }
  if (fixed.context.matters_most?.length) {
    const ids = fixed.context.matters_most.map(item => typeof item === 'string' ? item : 'other').filter(Boolean);
    if (ids.length) data.matters_most = ids;
  }
  if (batch?.earlierWritten?.length) data.earlier_written = batch.earlierWritten;
  const isBatch1 = !batch || batch.plan?.index === 1;
  // HANDOFF-49: on a follow-up batch the model must see the questions it already asked, as delimited
  // data, so it can obey the do-not-repeat rules the validator enforces against these same texts.
  const earlier = isBatch1 ? [] : [...new Set(fixed.questions.map((q) => label(q)).filter((t) => typeof t === 'string' && t))];
  const earlierBlock = earlier.length ? `<earlier_questions>${JSON.stringify(earlier).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e')}</earlier_questions>\n` : '';
  const rules = batch ? batchInstruction(batch.plan) : [generateInstruction, ID_FORMAT_RULE, LIMITS_RULE, STUDENT_WORLD_RULE, WRITTEN_BEATS_TICKS_GENERATE_RULE];
  let candidatesBlock = '';
  let clashBlock = '';
  let noClash = false;
  if (isBatch1 && data.dream) {
    const dreamCandidates = (CATALOG.COURSES || []).map(c => ({ id: c.id, name: c.abbr || c.name }));
    candidatesBlock = `<dream_candidates>${JSON.stringify(dreamCandidates)}</dream_candidates>\n`;
    rules.push(DREAM_MAPPING_RULE);
  } else if (!isBatch1) {
    // Batch repair 2026-11-02 (live: clash_not_allowed / clash_count): the validator allows clash questions on a later
    // batch only for a Dream clash, and at most 2 in total. The model is told exactly how many are left; with none
    // allowed it gets the CLASH FLAG rule and a schema without the clash field.
    const clashLeft = batch?.dreamClash ? Math.max(0, batch.clashLeft ?? 2) : 0;
    if (clashLeft > 0) {
      clashBlock = `<dream_clash>${JSON.stringify({ course_id: batch.dreamCourseId })}</dream_clash>\n`;
      rules.push(clashQuestionsRule(clashLeft));
    } else {
      rules.push(CLASH_FLAG_RULE);
      noClash = true;
    }
  }
  if (repairRule) rules.push(repairRule);
  const schema = batch ? generateSchemaFor(batch.plan) : GENERATE_SCHEMA;
  if (noClash) delete schema.properties.questions.items.properties.clash;
  return { safetySettings: SAFETY_SETTINGS, systemInstruction: { parts: rules.map((text) => ({ text })) },
    contents: [{ role: 'user', parts: [{ text: `<allowed_courses>${JSON.stringify(data.allowed_courses)}</allowed_courses>\n<open_courses>${JSON.stringify(data.open_courses)}</open_courses>\n${earlierBlock}${candidatesBlock}${clashBlock}<student_text>${studentData(data)}</student_text>` }] }],
    generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema,
      maxOutputTokens: GENERATE_MAX_OUTPUT_TOKENS, thinkingConfig: { thinkingLevel: GENERATE_THINKING_LEVEL } } };
}
// The wording and validators stay the same in every mode; only the task, ID and count rules differ.
// HANDOFF-49: a later batch also carries the earlier-questions rule (the earlier questions travel
// as delimited data, see providerBody), so the model can keep them apart from the new ones.
function batchInstruction(plan) {
  const later = plan.index > 1;
  const tail = [LIMITS_RULE, STUDENT_WORLD_RULE, WRITTEN_BEATS_TICKS_GENERATE_RULE,
    ...(plan.confidence ? ['Return required boolean confident: true only when the earlier answers give you confidence about the top Courses; otherwise false. This decision only gates another batch and never changes scores.'] : [])];
  // Ticket #53: the pinned task for batch 1, the follow-up task for batch 2; dimension and craft rules are their own parts.
  if (plan.mode === 'counsellor') {
    const craft = [DIMENSION_RULE, COUNSELLOR_QUESTION_RULES, ...tail];
    return plan.index === 1 ? [generateInstruction, ID_FORMAT_RULE, ...craft]
      : [COUNSELLOR_CORE + '\n\n' + COUNSELLOR_FOLLOWUP_TASK, batchIdRule(plan, plan.total[1]), EARLIER_QUESTIONS_RULE, ...craft];
  }
  if (plan.mode === 'ten') return [COUNSELLOR_CORE + '\n\n' + TEN_TASK, TEN_ID_RULE, ...tail];
  if (plan.index === 1) return [generateInstruction, ID_FORMAT_RULE, DECISION_RULE, ...tail];
  return [COUNSELLOR_CORE + '\n\n' + CONTINUE_TASK, batchIdRule(plan, plan.total[1]), EARLIER_QUESTIONS_RULE, ...tail];
}

// Same failure vocabulary as before; stored in fallback_reason and logged.
function failureReason(error, audit, log, event) {
  if (!error.audited) audit.rejected(error);
  if (error instanceof InvalidOutput && !error.audited) log({event:'invalid_output_diagnosis',stage:error.diagnosis?.stage || 'application_validator',finishReason:error.diagnosis?.finishReason || null,...(error.diagnosis?.check ? {check:error.diagnosis.check,path:error.diagnosis.path,...(error.diagnosis.rule ? {rule:error.diagnosis.rule} : {})} : {})});
  const reason = errorKind(error);
  log({ event, reason });
  return reason;
}

// One reserved, time-bounded provider call. Spend is reserved before the call and settled after it,
// whatever happens, so every batch is accounted on its own. usage is updated in place so a failed call
// still reports what it cost.
async function reservedCall({ reserve, gemini, now, audit, usage, timeoutMs, build, validate }) {
  const response = await reserve(GENERATE_RESERVATION_INR, async (accounting) => {
    const onStarted = () => { audit.started(); usage.cost_inr = accounting.started(); };
    const onUsage = (input, output) => {
      audit.usage(input,output);
      usage.cost_inr = accounting.cost(usageCost(input, output, new Date(now())));
      usage.tokens_in = input; usage.tokens_out = output;
    };
    const result = await boundedProvider(gemini || createGemini(), build(), timeoutMs, { onStarted, onUsage, onMetadata: value => audit.metadata(value), onResponse: status => audit.response(status), onRetry: () => accounting.retry(), onUnbilled: () => { usage.cost_inr = accounting.unbilled(); } });
    onUsage(result.tokensIn, result.tokensOut);
    const validated = validate(result.output);
    const actualInr = usage.cost_inr;
    return { value: { ...validated, tokensIn: result.tokensIn, tokensOut: result.tokensOut, actualInr }, actualInr };
  });
  usage.tokens_in = response.tokensIn; usage.tokens_out = response.tokensOut; usage.cost_inr = response.actualInr;
  return response;
}

// Batch repair 2026-11-02 (live: 1/30 batch 1 and 5-7/30 later batches rejected by the validator). A batch whose
// output fails validateGeneration only (never a provider envelope problem, safety block, cap, timeout or provider
// error) is asked once more with the same request plus a fixed BATCH REPAIR part naming only the check code. Both
// answers are fully validated; each call is reserved and settled on its own and usage adds up. The repair is bounded by
// batchRepairTimeoutMs (waitBudget.mjs). If it cannot run or also fails, the first error stands (today's behaviour),
// except a safety block on the repair, which is passed on so the session never repeats the student's words.
const errorKind = (error) => error instanceof SafetyBlock ? 'safety_block' : error instanceof CapReached ? 'cap' : error instanceof InvalidOutput ? 'invalid_output' : error instanceof ProviderTimeout ? 'timeout' : 'error';
async function repairedCall({ build, usage, log, batch, repairTimeout, audit, ...call }) {
  const first = { tokens_in: 0, tokens_out: 0, cost_inr: 0 }, second = { tokens_in: 0, tokens_out: 0, cost_inr: 0 };
  try {
    try { return await reservedCall({ ...call, audit, usage: first, build: () => build(null) }); }
    catch (error) {
      if (!(error instanceof InvalidOutput) || error.diagnosis?.stage !== 'application_validator') throw error;
      const check = error.diagnosis.check;
      audit.rejected(error); error.audited = true;
      log({ event: 'invalid_output_diagnosis', stage: 'application_validator', finishReason: null, check, path: error.diagnosis.path, ...(error.diagnosis.rule ? { rule: error.diagnosis.rule } : {}) });
      const timeoutMs = repairTimeout();
      if (!timeoutMs) { log({ event: 'batch_repair', outcome: 'skipped_time', check, batch }); throw error; }
      log({ event: 'batch_repair', outcome: 'attempted', check, batch });
      try {
        const repaired = await reservedCall({ ...call, audit, usage: second, timeoutMs, build: () => build(batchRepairRule(check, error.diagnosis.rule)) });
        log({ event: 'batch_repair', outcome: 'accepted', check, batch });
        return repaired;
      } catch (repairError) {
        const repairCheck = repairError instanceof InvalidOutput && repairError.diagnosis?.check ? repairError.diagnosis.check : null;
        log({ event: 'batch_repair', outcome: 'failed', check, batch, ...(repairCheck ? { repair_check: repairCheck } : { error: errorKind(repairError) }) });
        if (repairError instanceof SafetyBlock || repairCheck) throw repairError;
        audit.rejected(repairError);
        throw error;
      }
    }
  } finally {
    usage.tokens_in = first.tokens_in + second.tokens_in; usage.tokens_out = first.tokens_out + second.tokens_out;
    usage.cost_inr = sumCost(first.cost_inr, second.cost_inr);
  }
}

// Rebuild the fixed quiz from a stored session, as the reason call does.
function fixedFromRow(row) {
  const ctx = row.fixed_context;
  const session = Scoring.createSession(row.stream_group, undefined, {
    subjects: ctx.subjects,
    mathsAnswer: ctx.maths_answer,
    strongestSubjects: ctx.strongest_subjects,
    enjoyedSubject: ctx.enjoyed_subject,
    streamFit: ctx.stream_fit
  });
  for (const [id, value] of Object.entries(ctx.ratings)) session.rate(id, value);
  // Tree routes (stored by fixedContext): replay the tree answers and send them as tree questions, never the
  // field questions, which tree students do not see (hotfix 2026-11-02: Explore batches 2+ failed on them).
  if (Array.isArray(ctx.tree_answers)) {
    const tree = [];
    for (const answer of ctx.tree_answers) {
      const q = session.nextTreeQuestion();
      if (!q || q.id !== answer.nodeId) throw new Error('Invalid stored tree answers');
      tree.push({ id: q.id, question: q.text, text: q.text, type: 'choice', allowOther: true, options: q.options, tree: true });
      session.answerTree(answer.nodeId, answer.written !== undefined ? { written: answer.written } : answer.optionId);
    }
    return { session, context: ctx, questions: [...tree, ...fixedWrittenQuestions(ctx)] };
  }
  session.pickField(ctx.field_pick === 'other' ? null : ctx.field_pick);
  const info = session.nextQuestions();
  const fields = ctx.field_pick === 'other' ? [] : ctx.field_pick ? [ctx.field_pick] : info.fields;
  return { session, context: ctx, questions: [...fields.flatMap((id) => session.questions(id)), ...fixedWrittenQuestions(ctx)] };
}
const sumCost = (a, b) => (Math.round(Number(a || 0) * 10000) + Math.round(Number(b || 0) * 10000)) / 10000;
// HANDOFF-49: stops that make a batched session deterministic (see continueSection). When batch 1 is already
// valid, any other batch 2+ failure only closes the section with what is valid; the reason call still runs.
const DETERMINISTIC_STOPS = new Set(['safety_block', 'cap']);
const CONTINUE_KEYS = ['ai_session_id', 'section_answers', 'written', 'wait_budget_ms', 'elapsed_ms'];
const validElapsed = body => !Object.hasOwn(body, 'elapsed_ms') || (Number.isSafeInteger(body.elapsed_ms) && body.elapsed_ms >= 0 && body.elapsed_ms <= 86400000);
// Session timestamps are server-owned; the larger of client and server time is used (it only gates batch 3).
const elapsedFor = (body, row, now) => (Math.max(body.elapsed_ms || 0,
  Number.isFinite(Date.parse(row?.created_at)) ? now - Date.parse(row.created_at) : 0,
  Number.isFinite(row?.fixed_context?.quiz_started_at) ? now - row.fixed_context.quiz_started_at : 0, 0));
// Of the client's wait for the whole section (two calls of up to 46 s), keep this much for storage and the network.

export function createGenerateSectionHandler({ store, now = Date.now, generateId = randomUUID, gemini,
  mode = runtimeAiMode(), questionMode = runtimePersonalisedMode(), spend, thinking = sharedThinking(), log = (event) => console.warn(JSON.stringify(event)) } = {}) {
  // Next batch of an adaptive section (ticket #42). The previous batch's answers arrive with the request;
  // every batch is validated exactly like the first, and any failure closes the section with what is already valid.
  async function continueSection(body, started) {
    if (!object(body) || !validElapsed(body) || Object.keys(body).some((key) => !CONTINUE_KEYS.includes(key)) || !uuid(body.ai_session_id) || !object(body.section_answers) ||
        (body.written !== undefined && !object(body.written)) ||
        (body.wait_budget_ms !== undefined && !validWaitBudget(body.wait_budget_ms))) return json(400, { error: 'Invalid section answers' });
    let claim = null;
    try {
      const row = await store.getAiSession(body.ai_session_id);
      if (!row) return json(404, { error: 'Unknown session' });
      const stored = batchState(row);
      if (!stored || row.source !== 'ai' || stored.closed || !object(row.fixed_context)) return json(409, { error: 'Session unavailable' });
      if (row.status !== 'generated') return json(409, { error: String(row.status).startsWith('batching:') ? 'Session busy' : 'Session already answered' });
      const shown = currentBatchQuestions(stored), choices = shown.filter((q) => q.type === 'choice');
      if (Object.keys(body.section_answers).length !== choices.length || choices.some((q) => !choiceAnswer(q, body.section_answers[q.id])) ||
          !validWritten(body.written ?? {}, shown, body.section_answers)) return json(400, { error: 'Invalid section answers' });
      claim = `batching:${randomUUID()}`;
      if (!await store.claimAiSession(row.session_id, claim)) { claim = null; return json(409, { error: 'Session busy' }); }
      const school = row.school_code !== 'WEB' ? await store.getSchool(row.school_code) : null;
      const newWritten = cleanWritten(body.written || {}, school?.name);
      const prelabels = Object.fromEntries(Object.entries(body.written || {}).map(([id, text]) => [id, prefilter(text)]).filter(([, label]) => label));
      const keep = { section_answers: { ...row.section_answers, ...answerLists(body.section_answers) }, written: { ...row.written, ...newWritten } };
      const index = stored.batches.length + 1, asked = askedCount(stored);
      const elapsedMs = elapsedFor(body, row, now());
      const plan = planFor({ mode: stored.mode, index, asked, elapsedMs, confident: stored.batches.at(-1).confident });
      const budget = Math.min(PROVIDER_TIMEOUT_MS, (body.wait_budget_ms === undefined ? PROVIDER_TIMEOUT_MS + WAIT_MARGIN_MS : body.wait_budget_ms - (now() - started)) - WAIT_MARGIN_MS);
      const usage = { tokens_in: 0, tokens_out: 0, cost_inr: 0 };
      let stopped = !plan ? 'limit' : budget < MIN_BATCH_MS ? 'budget' : mode !== 'ai' ? 'ai_off' : null;
      let next = null, labels = { ...row.labels, ...prelabels };
      if (!stopped) {
        const audit = createResponseAudit({ phase: 'generate', log });
        const reserve = createWithReservation({ spend: spend || createSpend({ store }), log });
        try {
          const fixed = fixedFromRow(row);
          const answered = stored.questions.filter((q) => !CLOSING_IDS.includes(q.id));
          fixed.questions.push(...answered);
          const text = (id) => { const q = fixed.questions.find((item) => item.id === id); return q && (q.question ?? q.text); };
          const earlierWritten = Object.entries(keep.written).filter(([id]) => !Object.hasOwn(newWritten, id) && row.labels?.[id] === 'genuine')
            .map(([id, answer]) => ({ id, question: text(id), text: answer }));
          const candidates = [...row.candidates, ...(row.extra_courses || []).map((e) => ({ id: e.course_id }))];
          const earlierClashCount = (stored?.questions || []).filter(q => q.clash === true).length;
          next = await repairedCall({ reserve, gemini, now, audit, usage, timeoutMs: budget, log, batch: index,
            repairTimeout: () => batchRepairTimeoutMs(now() - started, body.wait_budget_ms),
            build: (repairRule) => providerBody({ grade: row.grade, subject_group: row.stream_group, answers: { ...row.fixed_context.answers, ...keep.section_answers } },
              fixed, row.ranking, newWritten, prelabels, { plan, earlierWritten, dreamClash: row.dream_clash, dreamCourseId: row.dream_course_id, clashLeft: 2 - earlierClashCount }, school?.name, repairRule),
            validate: (output) => validateGeneration(output, { candidates, allowedIds: [...new Set([...candidates.map((c) => c.id), ...(row.ranking || []).map((c) => c.id), ...fixed.session.result().map((c) => c.id)])], subjectGroup: row.stream_group, subjects: row.fixed_context.subjects, mathsAnswer: row.fixed_context.maths_answer,
              written: newWritten, prelabels, plan, earlierTexts: fixed.questions.map((q) => q.question ?? q.text).filter(Boolean), usedIds: stored.questions.flatMap((q) => [q.id, ...(q.options || []).map((o) => o.id)]), log, dream: row.fixed_context.dream, dreamClash: row.dream_clash,
              earlierClashCount }) });
          labels = { ...row.labels, ...next.labels };
        } catch (error) { stopped = failureReason(error, audit, log, 'batch_stopped'); }
        finally { audit.flush(); }
      }
      const base = { ...keep, labels, tokens_in: (row.tokens_in || 0) + usage.tokens_in, tokens_out: (row.tokens_out || 0) + usage.tokens_out,
        cost_inr: sumCost(row.cost_inr, usage.cost_inr), generate_latency_ms: (row.generate_latency_ms || 0) + (now() - started), status: 'generated',
        dream_mapping: row.dream_mapping, dream_course_id: row.dream_course_id, dream_clash: row.dream_clash };
      let patch, result;
      if (stopped) {
        // Questions already answered stay (they were validated); no further batch is asked.
        // HANDOFF-49: batch 1 was already validated at this point, so only a safety block, the spend
        // cap or the quiz time limit makes the whole session deterministic; other batch 2+ failures
        // keep the session AI for the reason call.
        patch = { ...base, fixed_context: { ...row.fixed_context, ...(DETERMINISTIC_STOPS.has(stopped) ? { deterministic: true } : {}) },
          fallback_reason: stopped === 'limit' ? row.fallback_reason : `batch_stopped_${stopped}`, questions: { ...stored, closed: true } };
        result = { ai_session_id: row.session_id, deterministic: DETERMINISTIC_STOPS.has(stopped), section: { id: 'personalised', questions: [] }, batch: { index: stored.batches.length, more: false, asked, max: MAX_PERSONALISED_QUESTIONS, stopped: true } };
      } else {
        const ids = next.section.questions.map((q) => q.id);
        const total = asked + ids.length, more = wantsMore(plan, next.need_more, planFor({ mode: stored.mode, index: index + 1, asked: total, confident: next.confident, elapsedMs: elapsedFor(body, row, now()) }));
        const batches = [...stored.batches, { index, question_ids: ids, confident: next.confident, need_more: next.need_more, reason: next.need_more_reason }];
        patch = { ...base, questions: { ...stored, closed: !more, batches, questions: [...stored.questions.filter((q) => !CLOSING_IDS.includes(q.id)),
          ...next.section.questions, ...stored.questions.filter((q) => CLOSING_IDS.includes(q.id))] } };
        result = { ai_session_id: row.session_id, section: studentSection(next.section), batch: { index, more, asked: total, max: MAX_PERSONALISED_QUESTIONS } };
      }
      if (!await store.completeAiSession(row.session_id, patch, claim)) return json(409, { error: 'Session busy' });
      claim = null;
      return json(200, result);
    } catch (error) {
      log({ event: 'generation_storage_error', name: error.name });
      return json(503, { error: 'Session storage unavailable' });
    } finally {
      if (claim) {
        try { await store.releaseAiSession(body.ai_session_id, claim); }
        catch (error) { log({ event: 'batch_claim_release_error', name: error.name }); }
      }
    }
  }

  // Storage-retry review (MEDIUM): the browser's wait shrinks while storage calls run, so the model call gets what is
  // really left, not the wait the browser sent.
  const leftOf = (budget, since) => budget === undefined ? undefined : Math.max(0, budget - (now() - since));
  // Storage-retry review (HIGH): only the two rate-limit checks below run before any quota, spend or model call, so
  // only their 503 carries retryable: true. Every later 503 may follow a paid call and must not be repeated.
  return async (request, runtimeContext = {}) => {
    const started = now();
    if (request.method !== 'POST') return json(405, { error: 'POST required' });
    try {
      if (!await store.consumeSubmitLimit(runtimeContext.ip || 'unknown', 'ai-generate')) return json(429, { error: 'Too many requests' });
    } catch (error) {
      log({ event: 'generation_storage_error', name: error.name });
      return json(503, { error: 'Session storage unavailable', retryable: true });
    }
    let body;
    try { body = await readBody(request); }
    catch (error) { return json(error.status || 400, { error: 'Invalid JSON request or body too large' }); }
    if (object(body) && Object.hasOwn(body, 'ai_session_id')) return continueSection(body, started);
    // The browser's real remaining wait (every request, retries included). It is not part of the quiz payload.
    let waitBudget;
    if (object(body) && Object.hasOwn(body, 'wait_budget_ms')) {
      waitBudget = body.wait_budget_ms;
      if (!validWaitBudget(waitBudget)) return json(400, { error: 'Invalid anonymous quiz payload' });
      body = { ...body }; delete body.wait_budget_ms;
    }
    const fixed = object(body) && validElapsed(body) ? fixedContext(body) : null;
    if (!fixed) return json(400, { error: 'Invalid anonymous quiz payload' });
    // A new session is the paid act: its own lower per-IP limit, so one abuser cannot drain the spend cap for a class.
    try {
      if (mode === 'ai' && !await store.consumeSubmitLimit(runtimeContext.ip || 'unknown', 'ai-new-session')) return json(429, { error: 'Too many requests' });
    } catch (error) {
      log({ event: 'generation_storage_error', name: error.name });
      return json(503, { error: 'Session storage unavailable', retryable: true });
    }
    try {
      const school = body.school_code ? await store.getSchool(body.school_code) : null;
      if (body.school_code && !school?.active) return json(400, { error: 'Unknown or inactive School code' });
      // Same cleaning as the submissions copy: the school's own name goes too, before the session row is saved.
      if (fixed.context.dream) fixed.context.dream = cleanStudentText(fixed.context.dream, school?.name);
      const ranking = fixed.session.result().map(({ id, pct, filledFrom }) => {
        const item = { id, pct };
        if (filledFrom) item.filled_from = filledFrom;
        return item;
      });
      let section = buildFallback(ranking, body.subject_group, body.maths_answer, body.subjects);
      const written = cleanWritten(body.written || {}, school?.name);
      const prelabels = Object.fromEntries(Object.entries(body.written || {}).map(([id, text]) => [id, prefilter(text)])
        .filter(([, label]) => label));
      let source = 'fallback', fallback_reason = 'ai_off', labels = prelabels, extra_courses = [];
      let dreamCourseId = null, dreamMapping = [], dreamClash = false;
      const usage = { tokens_in: 0, tokens_out: 0, cost_inr: 0 };
      let model = null, stored = null, closing = null;
      const elapsedMs = elapsedFor(body, null, now());
      fixed.context.quiz_started_at = started - elapsedMs;
      if (mode === 'ai' && !school) fallback_reason = 'no_school_code';
      // Too little of the browser's wait is left for a model call: no reservation, no call, no quota use.
      const tooLate = modelTooLate(leftOf(waitBudget, started));
      if (mode === 'ai' && school?.active && tooLate) fallback_reason = 'budget';
      // No active School code, no paid model call: the student gets the deterministic result, with no error shown.
      // Owner decision 2026-10-31: a School code that used its daily quota of new AI sessions also gets the deterministic result.
      const withinQuota = mode === 'ai' && school?.active && !tooLate
        ? await store.consumeSchoolAiQuota(body.school_code, quotaFor(body.school_code, school)) : null;
      if (withinQuota === false) fallback_reason = 'school_quota';
      if (withinQuota === true) {
        model = MODEL_ID;
        // null in the default "four" mode: the call, prompt, schema and stored section are then exactly today's.
        const plan = planFor({ mode: questionMode, index: 1 });
        const audit = createResponseAudit({phase:'generate',log});
        const reserve = createWithReservation({ spend: spend || createSpend({ store }), log });
        try {
          const response = await repairedCall({ reserve, gemini, now, audit, usage, timeoutMs: modelTimeoutMs(leftOf(waitBudget, started)), log, batch: 1,
            repairTimeout: () => batchRepairTimeoutMs(now() - started, waitBudget),
            build: (repairRule) => providerBody(body, fixed, ranking, written, prelabels, plan && { plan }, school?.name, repairRule),
            validate: (output) => validateGeneration(output, { candidates: ranking.slice(0, 8), allowedIds: fixed.session.result().map((c) => c.id),
              subjectGroup: body.subject_group, subjects: body.subjects, mathsAnswer: body.maths_answer, written, prelabels, fallback: section, log, plan,
              earlierTexts: fixed.questions.map((q) => q.question ?? q.text).filter(Boolean), dream: fixed.context.dream, dreamClash: false }) });
          labels = response.labels; extra_courses = response.extra_courses; section = response.section;
          dreamMapping = response.dream_mapping || [];
          if (dreamMapping.length > 0) {
            const allowed = fixed.session.allowedCourses();
            const firstAllowed = dreamMapping.find(m => allowed.includes(m.course_id));
            if (firstAllowed) {
              dreamCourseId = firstAllowed.course_id;
              dreamClash = false;
            } else {
              dreamCourseId = dreamMapping[0].course_id;
              dreamClash = true;
            }
          }
          source = 'ai'; fallback_reason = null; model = MODEL_ID;
          if (plan) {
            closing = response.closing;
            stored = { id: 'personalised', mode: plan.mode, closed: !wantsMore(plan, response.need_more, planFor({ mode: plan.mode, index: 2, asked: section.questions.length })), questions: [...section.questions, ...closing],
              batches: [{ index: 1, question_ids: section.questions.map((q) => q.id), need_more: response.need_more, reason: response.need_more_reason }] };
          }
        } catch (error) {
          fallback_reason = failureReason(error, audit, log, 'generation_fallback');
        } finally { audit.flush(); }
      }
      const session_id = generateId();
      if (mode === 'ai' && source === 'fallback') fixed.context.deterministic = true;
      await store.insertAiSession({ session_id, school_code: body.school_code || 'WEB', grade: body.grade,
        stream_group: body.subject_group, candidates: ranking.slice(0, 8), questions: stored || section,
        fixed_context: fixed.context, ranking, written, labels, extra_courses,
        dream_course_id: dreamCourseId, dream_mapping: dreamMapping, dream_clash: dreamClash,
        source, fallback_reason, status: 'generated', model, tokens_in: usage.tokens_in, tokens_out: usage.tokens_out, cost_inr: usage.cost_inr,
        prompt_version: stored ? (stored.mode === 'counsellor' ? PROMPT_VERSION_COUNSELLOR : PROMPT_VERSION_BATCHED) : PROMPT_VERSION, generate_latency_ms: now() - started });
      // Ticket #54: the four Stream thinking questions travel with the first section of an AI-written session only.
      const shown = source === 'ai' ? thinking.questionsFor(body.subject_group, body.maths_answer) : null;
      const extra = shown ? { thinking: shown } : {};
      if (!stored) return json(200, { ai_session_id: session_id, section: studentSection(section), ...(mode === 'ai' && source !== 'ai' ? { deterministic: true } : {}), ...extra });
      return json(200, { ai_session_id: session_id, section: studentSection(section), ...extra,
        batch: { index: 1, more: !stored.closed, asked: stored.batches[0].question_ids.length, max: MAX_PERSONALISED_QUESTIONS },
        closing: studentSection({ id: 'closing', questions: closing }).questions });
    } catch (error) {
      log({ event: 'generation_storage_error', name: error.name });
      return json(503, { error: 'Session storage unavailable' });
    }
  };
}

export default async function handler(request, context) {
  try { return await createGenerateSectionHandler({ store: createAiSessionStore() })(request, context); }
  catch (error) {
    console.warn(JSON.stringify({ event: 'generation_storage_error', name: error.name }));
    return json(503, { error: 'Session storage unavailable' });
  }
}
