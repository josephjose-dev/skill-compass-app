import { isTestSchool } from '../../assets/admin/admin-policy.mjs';
import Scoring from '../../scoring.js';
import CATALOG from '../../catalog.js';
import SchoolContract from '../../school-contract.js';
import SchoolPlans from '../../school-plans.js';
import Submission from '../../submission.js';
import { createHash } from 'node:crypto';
import { createAiSessionStore, uuid, scoreSection, object, validWritten, fixedWrittenQuestions, cleanWritten, cleanStudentText, clientDeadlineResponse, choiceAnswer, answerLists, subjectQuestions, validSubjectWriting } from './lib/fallback.mjs';
import { redact } from './lib/redact.mjs';
import { sharedThinking, cleanThinkingWords } from './lib/thinking.mjs';
import { secondsToNextMinute } from './lib/rateLimits.mjs';

const json = (status, body) => Response.json(body, { status });
const codePattern = SchoolContract.schoolCodePattern;
// Property order does not change a replay. Hash the validated request (excluding
// its key), rather than mutable AI status or server-derived totals.
const canonical = value => Array.isArray(value) ? value.map(canonical) :
  object(value) ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value;
const token = (value) => typeof value === 'string' && /^[A-Za-z0-9._-]{1,80}$/.test(value);
const MAX_SKIPPED = 40;
// Ticket #54: four tick-only questions about the quiz itself, every one optional. Never sent to the AI.
const QUIZ_FEEDBACK = Object.freeze({ personal: ['very', 'somewhat', 'not_really', 'not_sure'], easy_to_understand: ['yes', 'mostly', 'confusing', 'not_sure'],
  say_what_you_think: ['yes', 'mostly', 'not_really', 'not_sure'], length: ['too_long', 'just_right', 'too_short', 'not_sure'] });
const validQuizFeedback = value => object(value) && Object.keys(value).length > 0 &&
  Object.entries(value).every(([key, choice]) => Object.hasOwn(QUIZ_FEEDBACK, key) && QUIZ_FEEDBACK[key].includes(choice));

function cleanMattersMost(items, schoolName) {
  return items.map(item => {
    if (typeof item === 'string') return item;
    return { other: cleanStudentText(item.other, schoolName) };
  });
}

// Fixed-choice IDs are validated; optional written answers are redacted before storage.
function validate(body, catalog = CATALOG) {
  const accepted = ['school_code', 'source', 'grade', 'stream_group', 'quiz_version', 'question_set_id',
    'catalog_version', 'answers', 'det_ranking', 'final_top3', 'written', 'ai_session_id', 'submission_key', 'plans',
    'section', 'section_answers', 'section_written', 'subjects', 'maths_answer', 'strongest_subjects', 'enjoyed_subject', 'skipped', 'thinking_answers', 'quiz_feedback', 'ai_questions_asked', 'elapsed_ms', 'dream', 'matters_most', 'stream_fit', 'tree_answers'];
  if (!object(body) || Object.keys(body).some((key) => !accepted.includes(key))) return null;
  for (const [key, max] of [['ai_questions_asked', 15], ['elapsed_ms', 1200000]]) {
    if (Object.hasOwn(body, key) && (!Number.isSafeInteger(body[key]) || body[key] < 0 || body[key] > max)) return null;
  }
  if (body.section !== undefined && (body.section !== 'client_fallback' || body.ai_session_id !== undefined)) return null;
  if (body.section === undefined && ['section_answers', 'section_written', 'section_weights'].some(key => Object.hasOwn(body, key))) return null;
  if (!object(body) || ![11, 12].includes(body.grade) ||
      !(catalog || CATALOG).SUBJECT_GROUPS.some(({ id }) => id === body.stream_group) ||
      !['real', 'synthetic', 'staff_test', 'dry_run'].includes(body.source) ||
      !token(body.quiz_version) || !token(body.question_set_id) ||
      typeof body.school_code !== 'string' || !codePattern.test(body.school_code) || !uuid(body.submission_key)) return null;
  if (body.ai_session_id !== undefined && !uuid(body.ai_session_id)) return null;
  if (body.plans !== undefined && !SchoolPlans.valid(body.plans)) return null;
  // Ticket #54: boxes the student answered "I'm not sure yet". Ids only, never text, and never also written.
  if (body.skipped !== undefined && (!Array.isArray(body.skipped) || body.skipped.length > MAX_SKIPPED || new Set(body.skipped).size !== body.skipped.length ||
      body.skipped.some(id => !token(id) || Object.hasOwn(body.written ?? {}, id)))) return null;
  if (body.quiz_feedback !== undefined && !validQuizFeedback(body.quiz_feedback)) return null;
  if (body.thinking_answers !== undefined && (!body.ai_session_id || !object(body.thinking_answers))) return null;
  if (body.dream !== undefined && (typeof body.dream !== 'string' || body.dream.length > 4000 || body.dream.includes('\0') || !body.dream.isWellFormed())) return null;
  if (body.matters_most !== undefined && !SchoolContract.validateMattersMost(body.matters_most)) return null;
  if (body.tree_answers !== undefined) {
    if (!Array.isArray(body.tree_answers) || body.tree_answers.length < 5 || body.tree_answers.length > 8) return null;
    if (body.answers !== undefined) {
      if (!object(body.answers)) return null;
      for (const k of Object.keys(body.answers)) {
        if (k !== 'activities' && k !== 'tie_answers') return null;
        if (k === 'activities' && body.stream_fit === 'no') {
          // Explore route: activities allowed, validated below
        } else if (!object(body.answers[k]) || Object.keys(body.answers[k]).length > 0) return null;
      }
    }
  }

  const answers = body.answers;
  if (body.written !== undefined && (!object(body.written) || Object.entries(body.written).some(
    ([key, value]) => !token(key) || ['name', 'phone', 'email', 'school_name', 'contact', '__proto__', 'constructor', 'prototype'].includes(key.toLowerCase()) || typeof value !== 'string'))) return null;
  if (body.maths_answer != null && !['yes', 'no'].includes(body.maths_answer)) return null;
  if (body.stream_fit != null && !['yes', 'partly', 'no'].includes(body.stream_fit)) return null;
  let session;
  try { session = Scoring.createSession(body.stream_group, catalog, { subjects: body.subjects, mathsAnswer: body.maths_answer,
    strongestSubjects: body.strongest_subjects, enjoyedSubject: body.enjoyed_subject, streamFit: body.stream_fit }); } catch { return null; }
  if (body.subjects !== undefined && (session.subjectGroup !== body.stream_group ||
      (body.maths_answer != null && session.mathsAnswer !== body.maths_answer))) return null;
  if (!validSubjectWriting(body)) return null;

  if (body.tree_answers !== undefined) {
    if (!session.hasTree()) return null;
    if (body.stream_fit === 'no') {
      const activityIds = session.activities();
      const userRatings = (body.answers && body.answers.activities) || body.ratings || {};
      if (Object.keys(userRatings).length !== activityIds.length) return null;
      for (const id of activityIds) {
        const val = userRatings[id];
        if (!Number.isInteger(val) || val < 0 || val > 3) return null;
        session.rate(id, val);
      }
    }
    const treeQuestions = [];
    for (const item of body.tree_answers) {
      if (!item || typeof item !== 'object') return null;
      const currentQ = session.nextTreeQuestion();
      if (!currentQ || item.nodeId !== currentQ.id) return null;
      treeQuestions.push({ id: currentQ.id, question: currentQ.text, text: currentQ.text, type: 'choice', allowOther: true, options: currentQ.options, tree: true });
      if (item.written !== undefined) {
        if (typeof item.written !== 'string' || !item.written.trim() || item.written.length > 4000 || item.written.includes('\0') || !item.written.isWellFormed()) return null;
        const clean = cleanStudentText(item.written).slice(0, 300);
        try { session.answerTree(item.nodeId, { written: clean }); } catch { return null; }
      } else if (typeof item.optionId === 'string') {
        const opt = (currentQ.options || []).find(o => o.id === item.optionId);
        if (!opt) return null;
        try { session.answerTree(item.nodeId, item.optionId); } catch { return null; }
      } else {
        return null;
      }
    }
    if (!session.treeDone()) return null;
    const allQuestions = [...subjectQuestions(body), ...treeQuestions, ...fixedWrittenQuestions({ field_pick: null, plans: body.plans })];
    if (!validWritten(body.written ?? {}, allQuestions, {}, body.tree_answers)) return null;
    return session;
  }

  if (!object(answers) || Object.keys(answers).some((key) => !['activities', 'tie_answers', 'field_pick'].includes(key)) ||
      !object(answers.activities) || !object(answers.tie_answers)) return null;
  const activityIds = session.activities();
  if (Object.keys(answers.activities).length !== activityIds.length) return null;
  for (const id of activityIds) {
    const value = answers.activities[id];
    if (!Number.isInteger(value) || value < 0 || value > 3) return null;
    session.rate(id, value);
  }
  const info = session.nextQuestions();
  const pick = answers.field_pick;
  const pickable = info.needsPicker ? info.pickerOptions.map(({ id }) => id) : info.fields;
  if (pick === 'other' ? !info.needsPicker : pick != null && !pickable.includes(pick)) return null;
  if (info.needsPicker && !pick) return null;
  session.pickField(pick === 'other' ? null : pick);
  const fields = pick === 'other' ? [] : info.needsPicker ? [pick] : info.fields;
  const questions = fields.flatMap((field) => session.questions(field));
  if (!validWritten(body.written ?? {}, [...questions, ...fixedWrittenQuestions({ field_pick: pick, plans: body.plans }), ...subjectQuestions(body)], answers.tie_answers)) return null;
  if (!body.ai_session_id && [ ...(pick === 'other' ? ['field_pick'] : []),
    ...['years', 'where'].filter(key => body.plans?.[key] === 'other').map(key => 'plan_' + key)
  ].some(id => !body.written?.[id]?.trim())) return null;
  if (Object.keys(answers.tie_answers).length !== questions.length) return null;
  for (const question of questions) {
    const option = answers.tie_answers[question.id];
    const ids = choiceAnswer(question, option);
    if (!ids) return null;
    if (ids.includes('other')) {
      // Linked sessions carry their authoritative redacted writing server-side.
      if (!body.ai_session_id && (!Object.hasOwn(body.written || {}, question.id) || !redact(body.written[question.id]))) return null;
    }
    session.answer(question.id, ids);
  }
  return session;
}

export default async function handler(request, runtimeContext) {
  try { return await createSubmitHandler({ store: createAiSessionStore({ storageTimeoutMs: 10000 }) })(request, runtimeContext); }
  catch { return json(503, { error: 'Response storage unavailable' }); }
}

async function readJson(request) {
  if (Number(request.headers.get('content-length')) > 65536) throw { status: 413 };
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw { status: 415 };
  const reader = request.body?.getReader();
  if (!reader) throw { status: 400 };
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 65536) { await reader.cancel(); throw { status: 413 }; }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } finally { reader.releaseLock(); }
}

export function createSubmitHandler({ store, thinking = sharedThinking(), catalog = CATALOG } = {}) {
  return async function handler(request, runtimeContext = {}) {
    if (request.method !== 'POST') return json(405, { error: 'POST required' });
    // Netlify supplies this IP; request headers cannot choose the rate bucket.
    try {
      if (!await store.consumeSubmitLimit(runtimeContext.ip || 'unknown')) {
        return Response.json({ error: 'Too many requests' }, { status: 429, headers: { 'Retry-After': String(secondsToNextMinute()) } });
      }
    } catch { return json(503, { error: 'Response storage unavailable' }); }
    let body;
    try { body = await readJson(request); }
    catch (error) { return json(error.status || 400, { error: 'Invalid JSON request or body too large' }); }
    const session = validate(body, catalog);
    if (!session) return json(400, { error: 'Invalid anonymous quiz payload' });
    if (session.subjects) {
      body.subjects = session.subjects;
      body.maths_answer = session.mathsAnswer;
    }
    if (!body.answers) body.answers = { activities: {}, tie_answers: {} };
    body.answers.tie_answers = session.answers();
    if (process.env.SUPABASE_ENV !== 'DEV' && !['real', 'dry_run'].includes(body.source)) {
      return json(400, { error: 'Source is not allowed in production' });
    }
    const school_code = body.school_code;
    let school;
    try { school = await store.getSchool(school_code); }
    catch { return json(503, { error: 'Response storage unavailable' }); }
    if (!school || !school.active) return json(400, { error: 'Unknown or inactive School code' });
    const det_ranking = session.result().map(({ id, pct, filledFrom }) => {
      const item = { id, pct };
      if (filledFrom) item.filled_from = filledFrom;
      return item;
    });
    const filled_places = det_ranking.filter(r => r.filled_from).map(r => ({ id: r.id, filled_from: r.filled_from }));
    const row = {
      school_code, source: isTestSchool(school_code) ? 'staff_test' : body.source, grade: body.grade,
      stream_group: body.stream_group, maths_answer: body.maths_answer || null, quiz_version: body.quiz_version,
      strongest_subjects: body.strongest_subjects || null, enjoyed_subject: body.enjoyed_subject || null,
      subjects: session.subjects || null,
      stream_fit: body.stream_fit != null ? (body.subjects === undefined ? 'no' : session.streamFit()) : null,
      question_set_id: body.question_set_id, catalog_version: (catalog || CATALOG).version,
      answers: body.answers || {}, det_ranking, final_top3: det_ranking.slice(0, 3),
      filled_places: filled_places.length ? filled_places : null,
      tree_answers: session.hasTree() && session.treeAnswers().length ? session.treeAnswers() : (body.tree_answers || null),
      plans: body.plans || null,
      dream_course_id: null, dream_slot_applied: false, clash_answers: null,
      ai_questions_asked: body.ai_questions_asked ?? 0, elapsed_ms: body.elapsed_ms ?? 0
    };
    let fallbackResult = null;
    if (body.section === 'client_fallback') {
      const deadline = clientDeadlineResponse(body, det_ranking, school.name, new Set(body.skipped || []));
      if (!deadline) return json(400, { error: 'Invalid section answers' });
      Object.assign(row, deadline.row);
      fallbackResult = deadline.result;
    }
    if (body.skipped?.length) row.skipped_boxes = body.skipped;
    if (body.quiz_feedback) row.quiz_feedback = body.quiz_feedback;
    if (body.dream !== undefined && typeof body.dream === 'string' && body.dream.trim()) {
      row.dream = cleanStudentText(body.dream, school.name);
    }
    if (body.matters_most !== undefined && Array.isArray(body.matters_most) && body.matters_most.length > 0) {
      row.matters_most = cleanMattersMost(body.matters_most, school.name);
    }
    if (body.ai_session_id) {
      let ai;
      try { ai = await store.getAiSession(body.ai_session_id); }
      catch { return json(503, { error: 'Response storage unavailable' }); }
      if (!ai) return json(404, { error: 'Unknown session' });
      const same = (a, b) => object(a) && object(b) && Object.keys(a).length === Object.keys(b).length &&
        Object.entries(a).every(([key, value]) => Object.hasOwn(b, key) &&
          JSON.stringify(canonical(value)) === JSON.stringify(canonical(b[key])));
      const sameChoices = (a, b) => {
        try { return same(answerLists(a), answerLists(b)); } catch { return false; }
      };
      if (!['reasoned', 'submitted'].includes(ai.status) || ai.school_code !== school_code || ai.grade !== body.grade ||
          ai.stream_group !== body.stream_group || !ai.fixed_context ||
          (ai.fixed_context.maths_answer || null) !== (body.maths_answer || null) ||
          JSON.stringify(ai.fixed_context.subjects || null) !== JSON.stringify(body.subjects || null) ||
          JSON.stringify(ai.fixed_context.strongest_subjects || []) !== JSON.stringify(body.strongest_subjects || []) ||
          (ai.fixed_context.enjoyed_subject || null) !== (body.enjoyed_subject || null) ||
          (ai.fixed_context.stream_fit || null) !== (body.stream_fit || null) ||
          ((body.tree_answers && ai.fixed_context.tree_answers)
            ? (JSON.stringify(ai.fixed_context.tree_answers) !== JSON.stringify(session.treeAnswers()) ||
               (body.stream_fit === 'no' && !same(ai.fixed_context.ratings, (body.answers && body.answers.activities) || body.ratings)))
            : (!same(ai.fixed_context.ratings, body.answers?.activities) || !sameChoices(ai.fixed_context.answers, body.answers?.tie_answers) || (ai.fixed_context.field_pick || null) !== (body.answers?.field_pick || null)))) return json(409, { error: 'Session does not match this quiz' });
      let ranking;
      try { ranking = scoreSection(ai, ai.section_answers, ai.adjustments || [], catalog); }
      catch { return json(409, { error: 'Session cannot be scored' }); }

      const allowed = session.allowedCourses();
      let dreamSlotApplied = false;
      let dreamCourseId = null;
      if (ai.reason_source === 'ai' && ai.dream_course_id && allowed.includes(ai.dream_course_id)) {
        const beforeSlot = ranking.slice();
        ranking = Scoring.applyDreamSlot(ranking, ai.dream_course_id, allowed);
        dreamSlotApplied = ranking.some((c, i) => c.id !== beforeSlot[i]?.id);
        dreamCourseId = ai.dream_course_id;
      }

      const fallbackReason = ai.reason_source === 'fallback' ? ai.reason_fallback_reason || 'error' :
        ai.source === 'fallback' ? ai.fallback_reason || 'error' : null;
      const final_top3 = ranking.slice(0, 3);
      const aiFilled = final_top3.filter(r => r.filled_from).map(r => ({ id: r.id, filled_from: r.filled_from }));
      Object.assign(row, { session_id: ai.session_id, ai_questions: ai.questions, ai_answers: answerLists(ai.section_answers),
        final_top3, ...(aiFilled.length ? { filled_places: aiFilled } : {}), written: ai.written, ai_note: typeof ai.note === 'object' && ai.note !== null ? JSON.stringify(ai.note) : ai.note, ai_status: fallbackReason ? `fallback_${fallbackReason}` : ai.reason_source || ai.source,
        dream_course_id: dreamCourseId, dream_slot_applied: dreamSlotApplied, clash_answers: ai.clash_answers || null,
        model: ai.reason_model || ai.model, tokens_in: (ai.tokens_in || 0) + (ai.reason_tokens_in || 0),
        tokens_out: (ai.tokens_out || 0) + (ai.reason_tokens_out || 0),
        cost_inr: (Math.round(Number(ai.cost_inr || 0) * 10000) + Math.round(Number(ai.reason_cost_inr || 0) * 10000)) / 10000 });
      if (body.thinking_answers !== undefined) {
        const valid = thinking.validAnswers(ai.stream_group, ai.fixed_context.maths_answer, body.thinking_answers);
        if (!valid) return json(400, { error: 'Invalid thinking answers' });
        row.thinking_answers = thinking.recordFor(ai.stream_group, ai.fixed_context.maths_answer, valid, cleanThinkingWords(school.name));
      }
    }
    if (!body.ai_session_id && !fallbackResult && body.written !== undefined) row.written = cleanWritten(body.written, school.name);
    try {
      const { submission_key, ...payload } = body;
      const payload_hash = createHash('sha256').update(JSON.stringify(canonical(payload))).digest('hex');
      const saved = await store.saveSchoolResponse({ ...row, submission_key, payload_hash });
      // The insert is the claim. A failed acknowledgement/status update cannot
      // strand a Response: the same key/session returns its original Report ID.
      if (body.ai_session_id) {
        try { await store.submitAiSession(body.ai_session_id); } catch { /* Insert has committed. */ }
      }
      return json(saved.created ? 201 : 200, { report_id: saved.report_id, ...(fallbackResult || {}) });
    } catch (error) {
      if (error.code === '23505') return json(409, { error: 'Submission claim conflicts with this quiz' });
      if (error.code === '22023') return json(400, { error: 'Unknown or inactive School code' });
      return json(503, { error: 'Response storage unavailable' });
    }
  };
}
