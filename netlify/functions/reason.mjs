import { randomUUID } from 'node:crypto';
import Scoring from '../../scoring.js';
import CATALOG from '../../catalog.js';
import { json, object, uuid, validWritten, fixedWrittenQuestions, cleanWritten, cleanStudentText, readBody, createAiSessionStore, scoreSection, explainSection, oneliners, choiceAnswer, choiceWeights, answerLists } from './lib/fallback.mjs';
import { templateNote, modelNote } from './lib/noteTemplate.mjs';
import { COUNSELLOR_CORE, REASON_TASK, NOTE_LIMITS_RULE, WRITTEN_BEATS_TICKS_REASON_RULE, EXPLAIN_ORDER_RULE, THINKING_EVIDENCE_RULE, TREE_CHOICES_RULE, REASON_CLASH_RULE, DREAM_CARD_RULE, noteRepairRule } from './lib/aiPrompt.mjs';
import { sharedThinking, cleanThinkingWords } from './lib/thinking.mjs';
import { REASON_SCHEMA, validateReason, InvalidOutput } from './lib/aiSchema.mjs';
import { prefilter, checkedAdjustments, studentData } from './lib/honesty.mjs';
import { runtimeAiMode, MODEL_ID, REASON_RESERVATION_INR, REASON_MAX_OUTPUT_TOKENS, runtimeReasonThinkingLevel, PROVIDER_TIMEOUT_MS, usageCost, SAFETY_SETTINGS } from './lib/aiConfig.mjs';
import { createWithReservation, CapReached } from './lib/withReservation.mjs';
import { validWaitBudget, modelTimeoutMs, modelTooLate, repairTimeoutMs } from './lib/waitBudget.mjs';
import { createGemini, boundedProvider, ProviderTimeout, SafetyBlock, createResponseAudit } from './lib/gemini.mjs';
import { createSpend } from './lib/spend.mjs';
import { batchState, truncateTo } from './lib/batches.mjs';
import { treeChoices, treeWritten, treeNodeText } from './lib/treeNote.mjs';

// Note fix 2026-11-02 (ADR-0012): which Course the student's Dream points to, worked out before the model call so the
// model is shown the same top three the server checks. A mapped Course outside the allowed list is a clash (no slot).
function dreamPlanFor(row, allowed) {
  const mapping = Array.isArray(row.dream_mapping) ? row.dream_mapping : [];
  if (mapping.length) {
    const first = mapping.find(m => allowed.includes(m.course_id));
    return first ? { courseId: first.course_id, clash: false } : { courseId: mapping[0].course_id, clash: true };
  }
  if (row.dream_course_id) return { courseId: row.dream_course_id, clash: !allowed.includes(row.dream_course_id) };
  return { courseId: null, clash: false };
}
// The Dream slot on one ranking: the slotted order, whether it changed anything, and the Course it moved to place 4.
function slotted(ranking, plan, allowed) {
  if (!plan.courseId || plan.clash) return { ranking, applied: false, displacedId: null };
  const next = Scoring.applyDreamSlot(ranking, plan.courseId, allowed);
  const applied = next.some((c, i) => c.id !== ranking[i]?.id);
  return { ranking: next, applied, displacedId: applied ? ranking[2]?.id ?? null : null };
}

// thinkingEvidence (ticket #54): the student's Stream thinking answers as delimited data; empty when none.
// dreamCourseId: the allowed Dream Course that will sit in the top three (sent as <dream_course>); repairRule: the
// fixed NOTE REPAIR part for the one repair call.
function providerBody(row, answers, written, labels, prelabels, newIds, ranking, thinkingEvidence = [], schoolName = null, { dreamCourseId = null, repairRule = null } = {}) {
  const fixed = Scoring.createSession(row.stream_group, undefined, {
    subjects: row.fixed_context.subjects,
    mathsAnswer: row.fixed_context.maths_answer,
    streamFit: row.fixed_context.stream_fit
  });
  for (const [id, value] of Object.entries(row.fixed_context.ratings)) fixed.rate(id, value);
  fixed.pickField(row.fixed_context.field_pick === 'other' ? null : row.fixed_context.field_pick);
  const info = fixed.nextQuestions();
  // Tree students never see field questions; their tree choices travel separately (treeChoices). Hotfix 2026-11-02:
  // rebuilding field questions for Explore tree students made every one of their notes fall back.
  const treeRoute = Array.isArray(row.fixed_context.tree_answers);
  const fixedQuestions = treeRoute ? [] : (row.fixed_context.field_pick === 'other' ? [] : row.fixed_context.field_pick ? [row.fixed_context.field_pick] : info.fields).flatMap((id) => fixed.questions(id));
  const questions = [...fixedQuestions.map((q) => ({ id: q.id, text: q.question, options: q.options })),
    ...fixedWrittenQuestions(row.fixed_context).map(q => ({ ...q, text: q.question })), ...row.questions.questions];
  const choices = { ...row.fixed_context.answers, ...answers };
  const tree = treeChoices(row.fixed_context);
  const data = { grade: row.grade, subject_group: row.stream_group,
    ...(row.fixed_context.strongest_subjects?.length || row.fixed_context.enjoyed_subject ? {
      strongest_subjects: row.fixed_context.strongest_subjects || [], enjoyed_subject: row.fixed_context.enjoyed_subject || null } : {}),
    ratings: row.fixed_context.ratings,
    answers: questions.filter((q) => q.options).map((q) => ({ id: q.id, question: q.text, option: choiceAnswer(q, choices[q.id]),
      scores: choiceWeights(q, choices[q.id]) })),
    ranking, allowed_courses: ranking.map((c) => ({ id: c.id, description: oneliners[c.id] })),
    written: Object.entries(written).filter(([id]) => !prelabels[id] && (!labels[id] || labels[id] === 'genuine')).map(([id, text]) => ({
      id, question: questions.find((q) => q.id === id)?.text ?? treeNodeText(id), text, ...(labels[id] ? { label: labels[id] } : {}) })),
    ...(tree.length ? { tree_choices: tree.map(({ option_id, label }) => ({ option_id, label })) } : {}),
    ...(thinkingEvidence.length ? { thinking: thinkingEvidence } : {}),
    label_answer_ids: newIds.filter((id) => !prelabels[id]) };
  if (row.fixed_context.dream) {
    const cleanDream = cleanStudentText(row.fixed_context.dream, schoolName);
    if (cleanDream) data.dream = cleanDream;
  }
  if (row.fixed_context.matters_most?.length) {
    const ids = row.fixed_context.matters_most.map(item => typeof item === 'string' ? item : 'other').filter(Boolean);
    if (ids.length) data.matters_most = ids;
  }
  const clashBlock = row.dream_clash === true ? `<dream_clash>${JSON.stringify({ course_id: row.dream_course_id })}</dream_clash>\n` : '';
  const dreamCard = dreamCourseId && data.dream ? dreamCourseId : null;
  const dreamBlock = dreamCard ? `<dream_course>${JSON.stringify({ course_id: dreamCard })}</dream_course>\n` : '';
  const reasonRules = [
    { text: COUNSELLOR_CORE + '\n\n' + REASON_TASK },
    { text: NOTE_LIMITS_RULE },
    { text: WRITTEN_BEATS_TICKS_REASON_RULE },
    { text: EXPLAIN_ORDER_RULE },
    ...(tree.length ? [{ text: TREE_CHOICES_RULE }] : []),
    ...(thinkingEvidence.length ? [{ text: THINKING_EVIDENCE_RULE }] : []),
    ...(row.dream_clash === true ? [{ text: REASON_CLASH_RULE }] : []),
    ...(dreamCard ? [{ text: DREAM_CARD_RULE }] : []),
    ...(repairRule ? [{ text: repairRule }] : [])
  ];
  // Source: https://ai.google.dev/gemini-api/docs/structured-output
  return { safetySettings: SAFETY_SETTINGS, systemInstruction: { parts: reasonRules },
    contents: [{ role: 'user', parts: [{ text: `<allowed_courses>${JSON.stringify(data.allowed_courses)}</allowed_courses>\n${clashBlock}${dreamBlock}<student_text>${studentData(data)}</student_text>` }] }],
    generationConfig: { responseMimeType: 'application/json', responseJsonSchema: REASON_SCHEMA,
      maxOutputTokens: REASON_MAX_OUTPUT_TOKENS, thinkingConfig: { thinkingLevel: runtimeReasonThinkingLevel() } } };
}

export function collectChosenOptions(fixedContext = {}, sectionAnswers = {}) {
  const chosen = new Set();
  const addVal = (v) => {
    if (typeof v === 'string' && v) chosen.add(v);
    else if (Array.isArray(v)) v.forEach(addVal);
  };
  if (fixedContext.answers) Object.values(fixedContext.answers).forEach(addVal);
  if (sectionAnswers) Object.values(sectionAnswers).forEach(addVal);
  if (fixedContext.field_pick && fixedContext.field_pick !== 'other') chosen.add(fixedContext.field_pick);
  if (Array.isArray(fixedContext.strongest_subjects)) fixedContext.strongest_subjects.forEach(addVal);
  if (fixedContext.enjoyed_subject) chosen.add(fixedContext.enjoyed_subject);
  if (Array.isArray(fixedContext.matters_most)) {
    fixedContext.matters_most.forEach(m => {
      if (typeof m === 'string') chosen.add(m);
      else if (m && typeof m.id === 'string') chosen.add(m.id);
    });
  }
  for (const choice of treeChoices(fixedContext)) chosen.add(choice.option_id);
  if (fixedContext.ratings) {
    for (const [id, val] of Object.entries(fixedContext.ratings)) {
      if (val >= 2) chosen.add(id);
    }
  }
  return chosen;
}

export function createReasonHandler({ store, now = Date.now, gemini, mode = runtimeAiMode(), spend, thinking = sharedThinking(),
  log = (event) => console.warn(JSON.stringify(event)), catalog = CATALOG } = {}) {
  return async (request, runtimeContext = {}) => {
    const started = now();
    if (request.method !== 'POST') return json(405, { error: 'POST required' });
    try {
      if (!await store.consumeSubmitLimit(runtimeContext.ip || 'unknown', 'ai-reason')) return json(429, { error: 'Too many requests' });
    } catch { return json(503, { error: 'Session storage unavailable' }); }
    let body;
    try { body = await readBody(request); }
    catch (error) { return json(error.status || 400, { error: 'Invalid JSON request or body too large' }); }
    if (!object(body) || Object.keys(body).some((key) => !['ai_session_id', 'section_answers', 'written', 'batches_seen', 'thinking', 'wait_budget_ms'].includes(key)) ||
        (body.wait_budget_ms !== undefined && !validWaitBudget(body.wait_budget_ms)) ||
        !uuid(body.ai_session_id) || !object(body.section_answers)) return json(400, { error: 'Invalid section answers' });
    let claim = null;
    try {
      let row = await store.getAiSession(body.ai_session_id);
      if (!row) return json(404, { error: 'Unknown session' });
      // A next batch for this session is still being prepared; the client may ask again in a moment.
      if (String(row.status).startsWith('batching:')) return json(409, { error: 'Session busy' });
      if (row.status !== 'generated') return json(409, { error: 'Session already answered' });
      if (!object(row.fixed_context) || !Array.isArray(row.questions?.questions)) return json(409, { error: 'Session unavailable' });
      // Ticket #42: a batched section holds every validated batch. The student may have stopped early
      // (a late batch was never shown), so batches_seen says how many they actually saw.
      const stored = batchState(row);
      if (body.batches_seen !== undefined && (!stored || !Number.isInteger(body.batches_seen) || body.batches_seen < 1 || body.batches_seen > stored.batches.length)) return json(400, { error: 'Invalid section answers' });
      const truncated = stored && body.batches_seen !== undefined && body.batches_seen < stored.batches.length ? truncateTo(stored, body.batches_seen) : null;
      if (truncated) row = { ...row, questions: truncated };
      const questions = row.questions.questions;
      const choice = questions.filter((q) => q.type === 'choice');
      if (Object.keys(body.section_answers).length !== choice.length || choice.some((q) => {
        return !choiceAnswer(q, body.section_answers[q.id]);
      }) || !validWritten(body.written ?? {}, questions, body.section_answers)) return json(400, { error: 'Invalid section answers' });
      body.section_answers = answerLists(body.section_answers);
      const school = row.school_code !== 'WEB' ? await store.getSchool(row.school_code) : null;
      const newWritten = cleanWritten(body.written || {}, school?.name);
      // Ticket #54: all four Stream thinking questions answered from the server's own list, or none sent at all.
      // Their words get the same redaction and first-seen filter as any Written answer, and are never scored.
      let thinkingEvidence = [];
      if (body.thinking !== undefined) {
        const valid = thinking.validAnswers(row.stream_group, row.fixed_context.maths_answer, body.thinking);
        if (!valid) return json(400, { error: 'Invalid section answers' });
        thinkingEvidence = thinking.evidenceFor(row.stream_group, row.fixed_context.maths_answer, valid, cleanThinkingWords(school?.name));
      }
      // Tree written answers are read from the stored session; one the client left out is added, with the same filter.
      const storedTree = treeWritten(row.fixed_context, school?.name);
      const treeOnly = Object.fromEntries(Object.entries(storedTree).filter(([id]) => !Object.hasOwn(row.written || {}, id) && !Object.hasOwn(newWritten, id)));
      const written = { ...treeOnly, ...row.written, ...newWritten };
      const prelabels = Object.fromEntries([...Object.entries(body.written || {}), ...Object.entries(treeOnly)].map(([id, text]) => [id, prefilter(text)]).filter(([, label]) => label));
      const newIds = Object.keys(written).filter((id) => !Object.hasOwn(row.labels || {}, id));
      let labels = { ...row.labels, ...prelabels }, adjustments = [], reason_source = 'fallback',
        reason_fallback_reason = row.fixed_context.deterministic === true ? row.fallback_reason || 'deterministic' : 'ai_off';
      let tokensIn = 0, tokensOut = 0, cost = 0, model = null;
      let dreamSlotApplied = false, dreamCourseId = null, clashAnswers = null;
      const before = scoreSection({ ...row, adjustments: [] }, body.section_answers, [], catalog);
      const chosenOptions = collectChosenOptions(row.fixed_context, body.section_answers);
      // A safety-blocked section never repeats the student's words back (generation or reasoning).
      // A batch-2+ stop stores the reason as batch_stopped_<reason>; the safety-blocked batch keeps the same rule.
      const safetyBlocked = row.fallback_reason === 'safety_block' || row.fallback_reason === 'batch_stopped_safety_block';
      const fallbackContext = {
        answers: { ...row.fixed_context.answers, ...body.section_answers },
        written: safetyBlocked ? {} : written,
        labels: { ...row.labels, ...prelabels },
        dream: safetyBlocked ? '' : row.fixed_context.dream,
        matters_most: row.fixed_context.matters_most,
        tree_choices: treeChoices(row.fixed_context)
      };
      let ranking = before, { note, links } = templateNote(ranking, row.fixed_context.ratings, fallbackContext), pick = null;
      claim = `reasoning:${randomUUID()}`;
      if (!await store.claimAiSession(row.session_id, claim)) {
        claim = null;
        return json(409, { error: 'Session already answered' });
      }
      // Too little of the browser's wait is left: no reservation and no model call.
      const tooLate = modelTooLate(body.wait_budget_ms === undefined ? undefined : Math.max(0, body.wait_budget_ms - (now() - started)));
      if (mode === 'ai' && row.fixed_context.deterministic !== true && tooLate) reason_fallback_reason = 'budget';
      else if (mode === 'ai' && row.fixed_context.deterministic !== true) {
        model = MODEL_ID;
        const audit = createResponseAudit({phase:'reason',log});
        const reserve = createWithReservation({ spend: spend || createSpend({ store }), log });
        const allowed = Scoring.createSession(row.stream_group, catalog, {
          subjects: row.fixed_context.subjects,
          mathsAnswer: row.fixed_context.maths_answer,
          streamFit: row.fixed_context.stream_fit
        }).allowedCourses();
        const plan = dreamPlanFor(row, allowed);
        // The model sees the ranking with the Dream slot already applied, so its top three match what is shown.
        const shown = slotted(before, plan, allowed).ranking;
        const cardCourse = plan.courseId && !plan.clash ? plan.courseId : null;
        // One reserved, validated model call. Each call has its own reservation and settlement; cost and tokens add up.
        const callModel = (repairRule, timeoutMs) => reserve(REASON_RESERVATION_INR, async (accounting) => {
          const baseCost = cost, baseIn = tokensIn, baseOut = tokensOut;
          const setCost = (value) => { if (typeof value === 'number') cost = baseCost + value; };
          const onStarted = () => { audit.started(); setCost(accounting.started()); };
          const onUsage = (input, out) => { audit.usage(input,out); setCost(accounting.cost(usageCost(input, out, new Date(now())))); tokensIn = baseIn + input; tokensOut = baseOut + out; };
          const response = await boundedProvider(gemini || createGemini(), providerBody(row, body.section_answers, written, labels, prelabels, newIds, shown, thinkingEvidence, school?.name, { dreamCourseId: cardCourse, repairRule }), timeoutMs, { onStarted, onUsage, onMetadata: value => audit.metadata(value), onResponse: status => audit.response(status), onRetry: () => accounting.retry(), onUnbilled: () => { setCost(accounting.unbilled()); } });
          onUsage(response.tokensIn, response.tokensOut);
          const value = validateReason(response.output, { written, savedLabels: row.labels || {}, newIds, prelabels, dream: row.fixed_context.dream });
          return { value, actualInr: cost - baseCost };
        });
        // Scores, Dream slot, pick and note check for one validated output.
        const evaluate = (output) => {
          const adj = checkedAdjustments(output.adjustments, { written, labels: output.labels, eligible: before.map((c) => c.id), log });
          const scored = scoreSection({ ...row, reason_source: 'ai', written, labels: output.labels }, body.section_answers, adj, catalog);
          const slot = slotted(scored, plan, allowed);
          const clashOutcome = plan.clash ? output.clash_outcome || 'keep_dream' : null;
          const baseline = new Set(before.slice(0, 3).map((c) => c.id));
          const promoted = slot.ranking.slice(0, 3).find((c) => !baseline.has(c.id) && adj.some((a) => a.course_id === c.id));
          let promotedPick = null;
          if (promoted) {
            const evidence = adj.filter((a) => a.course_id === promoted.id).sort((a, b) => b.delta - a.delta)[0];
            promotedPick = { course_id: promoted.id, quote: evidence.quote };
          }
          const checked = modelNote(output.note, slot.ranking, row.fixed_context.ratings, {
            adjustments: adj,
            before,
            written,
            labels: output.labels,
            chosenOptions,
            dream: row.fixed_context.dream,
            mattersMost: row.fixed_context.matters_most,
            treeChoices: treeChoices(row.fixed_context),
            clashCourseId: plan.clash ? plan.courseId : null,
            clashOutcome,
            dreamCourseId: slot.applied ? plan.courseId : null,
            dreamSlotApplied: slot.applied,
            slotDisplacedId: slot.displacedId,
            eligibleCourses: allowed
          });
          return { labels: output.labels, adjustments: adj, ranking: slot.ranking, dreamSlotApplied: slot.applied, pick: promotedPick, checked };
        };
        try {
          let attempt = evaluate(await callModel(null, modelTimeoutMs(body.wait_budget_ms === undefined ? undefined : Math.max(0, body.wait_budget_ms - (now() - started)))));
          // One repair, only for a note that failed a server check and only while enough request time is left.
          if (!attempt.checked.accepted) {
            const rule = attempt.checked.rule;
            audit.rejected({ diagnosis: { check: 'invalid_note', path: 'note', rule } });
            const timeLeft = repairTimeoutMs(now() - started, body.wait_budget_ms);
            if (!timeLeft) log({ event: 'note_repair', outcome: 'skipped_time', rule });
            else {
              log({ event: 'note_repair', outcome: 'attempted', rule });
              try {
                const repaired = evaluate(await callModel(noteRepairRule(rule), timeLeft));
                if (repaired.checked.accepted) { attempt = repaired; log({ event: 'note_repair', outcome: 'accepted', rule }); }
                else {
                  audit.rejected({ diagnosis: { check: 'invalid_note', path: 'note', rule: repaired.checked.rule } });
                  log({ event: 'note_repair', outcome: 'failed', rule, repair_rule: repaired.checked.rule });
                }
              } catch (error) {
                // The first, fully validated answer stands with the template note.
                audit.rejected(error);
                log({ event: 'note_repair', outcome: 'failed', rule, error: error instanceof SafetyBlock ? 'safety_block' : error instanceof CapReached ? 'cap' : error instanceof InvalidOutput ? 'invalid_output' : error instanceof ProviderTimeout ? 'timeout' : 'error' });
              }
            }
          }
          labels = attempt.labels;
          adjustments = attempt.adjustments;
          ranking = attempt.ranking;
          pick = attempt.pick;
          dreamCourseId = plan.courseId;
          dreamSlotApplied = attempt.dreamSlotApplied;

          const clashQuestions = (row.questions?.questions || []).filter(q => q.clash === true);
          clashAnswers = clashQuestions.length ? clashQuestions.map(q => {
            if (q.type === 'choice') {
              return { id: q.id, option_id: body.section_answers[q.id] };
            }
            return { id: q.id, written: cleanWritten({ [q.id]: written[q.id] || '' }, school?.name)[q.id] || null };
          }) : null;

          ({ note, links } = attempt.checked);
          if (!attempt.checked.accepted) log({ event: 'note_fallback', reason: 'invalid_note', rule: attempt.checked.rule });
          reason_source = 'ai'; reason_fallback_reason = null;
        } catch (error) {
          audit.rejected(error);
          if (error instanceof InvalidOutput) log({event:'invalid_output_diagnosis',stage:error.diagnosis?.stage || 'application_validator',finishReason:error.diagnosis?.finishReason || null,...(error.diagnosis?.check ? {check:error.diagnosis.check,path:error.diagnosis.path} : {})});
          reason_fallback_reason = error instanceof SafetyBlock ? 'safety_block' : error instanceof CapReached ? 'cap' : error instanceof InvalidOutput ? 'invalid_output' : error instanceof ProviderTimeout ? 'timeout' : 'error';
          log({ event: 'reason_fallback', reason: reason_fallback_reason });
          // No partially validated deltas survive a failed call.
          adjustments = []; ranking = before; pick = null;
          dreamSlotApplied = false; dreamCourseId = null; clashAnswers = null;
          // A safety-blocked answer is never repeated back to the student.
          ({ note, links } = templateNote(ranking, row.fixed_context.ratings, error instanceof SafetyBlock ? { ...fallbackContext, written: {}, dream: '' } : fallbackContext));
        } finally { audit.flush(); }
      }
      for (const label of Object.values(labels)) if (label !== 'genuine') log({ event: 'honesty_zero', label });
      // Ticket #55: why each Course scored as it did. Optional for the student; it never blocks the result.
      let explain = null;
      try {
        explain = explainSection({ ...row, reason_source: reason_source === 'ai' ? 'ai' : 'fallback', written, labels, adjustments: [] }, body.section_answers, adjustments, catalog);
        if (explain.map((e) => e.id).join() !== ranking.slice(0, 3).map((c) => c.id).join()) explain = null;
      } catch { explain = null; }
      const result = { ranking, note, pick, links, ...(explain ? { explain } : {}) };
      const storedNote = typeof note === 'object' && note !== null ? JSON.stringify(note) : note;
      if (!await store.completeAiSession(row.session_id, { section_answers: body.section_answers, written, labels, adjustments, pick,
        status: 'reasoned', ranking, note: storedNote, links, reason_source, reason_fallback_reason,
        dream_course_id: dreamCourseId, dream_slot_applied: dreamSlotApplied, clash_answers: clashAnswers,
        reason_tokens_in: tokensIn, reason_tokens_out: tokensOut, reason_cost_inr: cost, reason_model: model,
        reason_latency_ms: now() - started, ...(truncated ? { questions: truncated } : {}) }, claim)) return json(409, { error: 'Session already answered' });
      claim = null;
      return json(200, result);
    } catch (error) {
      log({ event: 'reason_storage_error', name: error.name });
      return json(503, { error: 'Session storage unavailable' });
    } finally {
      if (claim) {
        try { await store.releaseAiSession(body.ai_session_id, claim); }
        catch (error) { log({ event: 'reason_claim_release_error', name: error.name }); }
      }
    }
  };
}

export default async function handler(request, context) {
  try { return await createReasonHandler({ store: createAiSessionStore() })(request, context); }
  catch { return json(503, { error: 'Session storage unavailable' }); }
}
