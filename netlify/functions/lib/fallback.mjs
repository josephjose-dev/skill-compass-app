import { readFileSync } from 'node:fs';
import SchoolContract from '../../../school-contract.js';
import SchoolText from '../../../school-text.js';
import SchoolPlans from '../../../school-plans.js';
import Scoring from '../../../scoring.js';
import CATALOG from '../../../catalog.js';
import { createSupabaseStore } from './db.mjs';
import { redact } from './redact.mjs';
import { checkedAdjustments, writtenRecords, object, prefilter } from './honesty.mjs';
import { templateNote } from './noteTemplate.mjs';
import { STORAGE_TIMEOUT_MS } from './aiConfig.mjs';
import { secondsToNextMinute } from './rateLimits.mjs';

// Literal URLs also let function packagers trace these local data assets.
export const bank = JSON.parse(readFileSync(new URL('../../../data/ai/fallback-bank.json', import.meta.url), 'utf8'));
export const oneliners = JSON.parse(readFileSync(new URL('../../../data/ai/course-oneliners.json', import.meta.url), 'utf8')).oneliners;
export { object };
export const json = (status, body) => Response.json(body, { status, headers: {
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains', 'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer', ...(status === 429 ? { 'Retry-After': String(secondsToNextMinute()) } : {})
} });
const own = (obj, key) => Object.hasOwn(obj, key);
export const uuid = (value) => typeof value === 'string' && SchoolContract.uuidPattern.test(value);

// These are Written answers, never fixed scoring options.
export function fixedWrittenQuestions({ field_pick, plans } = {}) {
  return [
    { id: 'activity_extra', type: 'written', question: SchoolText.t('written.activity.extra') },
    ...(field_pick === 'other' ? [{ id: 'field_pick', type: 'written', question: SchoolText.t('quiz.which.field.would.you.like.to') }] : []),
    ...['years', 'where'].filter(key => plans?.[key] === 'other').map(key => ({
      id: 'plan_' + key, type: 'written', question: SchoolText.t(key === 'years' ? 'plan-screen.how.many.years.of.study.after' : 'plan-screen.where.would.you.like.to.study')
    }))
  ];
}

export function choiceAnswer(question, value) {
  try {
    const ids = Scoring.choiceIds(value);
    return ids.every(id => id === 'other' || question.options.some(o => o.id === id)) ? ids : null;
  } catch { return null; }
}

export const answerLists = answers => Object.fromEntries(Object.entries(answers).map(([id, value]) => [id, Scoring.choiceIds(value)]));

// Other subjects use the same Written-answer pipeline as quiz Other choices.
export function subjectQuestions(body) {
  return [
    ...((body.strongest_subjects || []).includes('other') ? [{ id: 'strongest_subject', type: 'written', question: 'Which subject feels strongest?', text: 'Which subject feels strongest?' }] : []),
    ...(body.enjoyed_subject === 'other' ? [{ id: 'enjoyed_subject', type: 'written', question: 'Which subject would you enjoy studying more?', text: 'Which subject would you enjoy studying more?' }] : [])
  ];
}
export function validSubjectWriting(body) {
  return subjectQuestions(body).every(q => typeof body.written?.[q.id] === 'string' &&
    body.written[q.id].trim().length > 0 && body.written[q.id].length <= 300);
}

export function choiceWeights(question, value) {
  const ids = choiceAnswer(question, value);
  if (!ids) throw new Error('Invalid section answer');
  const weights = {};
  for (const id of ids) for (const [course, weight] of Object.entries(question.options.find(o => o.id === id)?.w || {})) {
    weights[course] = (weights[course] || 0) + weight / ids.length;
  }
  return weights;
}

export function buildFallback(ranking, subjectGroup, mathsAnswer, subjects) {
  const eligible = new Set(Scoring.createSession(subjectGroup, undefined, { mathsAnswer, subjects }).eligibleCourses());
  const ranked = ranking.filter(({ id }) => eligible.has(id));
  const close = ranked.filter((c, i) => i < 3 || ranked[0].pct - c.pct <= CATALOG.SCORING.AMBIGUITY_SPREAD);
  const clusters = bank.clusters.map((cluster, index) => ({ cluster, index,
    count: close.filter(({ id }) => cluster.courses.includes(id)).length,
    leader: cluster.courses.includes(ranked[0]?.id) ? 1 : 0
  })).sort((a, b) => b.count - a.count || b.leader - a.leader || a.index - b.index);
  for (const { cluster } of clusters) {
    const usable = cluster.choice.map((q) => ({ ...q, allowOther: true,
      options: q.options.map((o) => ({ ...o, w: Object.fromEntries(Object.entries(o.w).filter(([id]) => eligible.has(id))) }))
    })).filter((q) => q.options.filter((o) => Object.values(o.w).some((w) => w > 0)).length >= 2);
    if (usable.length < 3) continue;
    const outside = ranked.filter(({ id }) => !cluster.courses.includes(id)).slice(0, 2);
    const selectedIds = new Set(outside.map(({ id }) => id));
    for (const course of ranked) {
      if (selectedIds.size >= 4) break;
      selectedIds.add(course.id);
    }
    const selected = ranked.filter(({ id }) => selectedIds.has(id));
    const open = { id: bank.open_question.id, type: 'choice', text: bank.open_question.text, allowOther: true,
      options: [...selected.map(({ id }, i) => ({ id: `N0${i + 1}`, text: oneliners[id], w: { [id]: 3 } })),
        ...structuredClone(bank.open_question.fixed_options)] };
    return { id: 'personalised', questions: [...usable.slice(0, 3), open,
      { ...cluster.written.find((q) => q.id === 'N7'), allowOther: true },
      { ...bank.whose_choice, allowOther: true }] };
  }
  throw new Error('No usable Fallback cluster');
}

export function studentSection(section) {
  return { id: section.id, questions: section.questions.map(({ id, type, text, allowOther, options }) => ({
    id, type, text, allowOther, ...(options ? { options: options.map(({ id, text }) => ({ id, text })) } : {})
  })) };
}

// Complete fixed-quiz payload only. Rankings/candidates/weights are never accepted.
export function fixedContext(body) {
  const keys = ['grade', 'subject_group', 'subjects', 'school_code', 'answers', 'ratings', 'written', 'field_pick', 'plans', 'maths_answer', 'strongest_subjects', 'enjoyed_subject', 'elapsed_ms', 'dream', 'matters_most', 'stream_fit', 'tree_answers'];
  if (!object(body) || Object.keys(body).some((key) => !keys.includes(key)) || ![11, 12].includes(body.grade) ||
      !CATALOG.SUBJECT_GROUPS.some(({ id }) => id === body.subject_group) ||
      (body.school_code !== undefined && (typeof body.school_code !== 'string' || !/^[A-Z0-9-]{3,16}$/.test(body.school_code))) ||
      (body.plans !== undefined && !SchoolPlans.valid(body.plans))) return null;
  if (body.tree_answers === undefined && (!object(body.ratings) || !object(body.answers))) return null;
  if (body.dream !== undefined && (typeof body.dream !== 'string' || body.dream.length > 4000 || body.dream.includes('\0') || !body.dream.isWellFormed())) return null;
  if (body.matters_most !== undefined && !SchoolContract.validateMattersMost(body.matters_most)) return null;
  if (body.maths_answer != null && !['yes', 'no'].includes(body.maths_answer)) return null;
  if (body.stream_fit != null && !['yes', 'partly', 'no'].includes(body.stream_fit)) return null;
  let session;
  try { session = Scoring.createSession(body.subject_group, undefined, { subjects: body.subjects, mathsAnswer: body.maths_answer,
    strongestSubjects: body.strongest_subjects, enjoyedSubject: body.enjoyed_subject, streamFit: body.stream_fit }); } catch { return null; }
  if (body.subjects !== undefined && (session.subjectGroup !== body.subject_group ||
      (body.maths_answer != null && session.mathsAnswer !== body.maths_answer))) return null;
  if (!validSubjectWriting(body)) return null;

  if (body.tree_answers !== undefined) {
    if (!Array.isArray(body.tree_answers) || body.tree_answers.length < 5 || body.tree_answers.length > 8) return null;
    if (!session.hasTree()) return null;
    if (session.streamFit() === 'no') {
      const activityIds = session.activities();
      const userRatings = body.ratings || (body.answers && body.answers.activities) || {};
      if (Object.keys(userRatings).length !== activityIds.length) return null;
      for (const id of activityIds) {
        const value = userRatings[id];
        if (!Number.isInteger(value) || value < 0 || value > 3) return null;
        session.rate(id, value);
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
    const allQuestions = [...subjectQuestions(body), ...treeQuestions];
    if (!validWritten(body.written ?? {}, allQuestions, {}, body.tree_answers)) return null;
    return { session, questions: allQuestions, context: { maths_answer: session.mathsAnswer || null,
      ...(session.subjects ? { subjects: session.subjects } : {}),
      stream_fit: body.stream_fit != null ? session.streamFit() : null,
      strongest_subjects: body.strongest_subjects || [], enjoyed_subject: body.enjoyed_subject || null,
      ratings: body.ratings || (body.answers && body.answers.activities) || {}, answers: body.answers || {}, field_pick: null, ...(body.plans ? { plans: body.plans } : {}),
      ...(body.dream ? { dream: cleanStudentText(body.dream) } : {}),
      ...(body.matters_most ? { matters_most: body.matters_most.map(item => typeof item === 'string' ? item : 'other') } : {}),
      tree_answers: session.treeAnswers() } };
  }

  const activities = session.activities();
  if (Object.keys(body.ratings).length !== activities.length) return null;
  for (const id of activities) {
    const value = body.ratings[id];
    if (!own(body.ratings, id) || !Number.isInteger(value) || value < 0 || value > 3) return null;
    session.rate(id, value);
  }
  const info = session.nextQuestions();
  let fields = info.fields;
  if (body.field_pick === 'other') {
    if (!info.needsPicker) return null;
    fields = [];
  } else if (info.needsPicker) {
    const possible = info.pickerOptions.filter(({ id }) => {
      const questions = session.questions(id);
      return questions.length && questions.every((q) => own(body.answers, q.id));
    });
    if (possible.length !== 1) return null;
    session.pickField(possible[0].id);
    fields = [possible[0].id];
  }
  const choices = fields.flatMap((field) => session.questions(field));
  if (body.field_pick !== undefined && body.field_pick !== 'other' && body.field_pick !== session.fieldPick()) return null;
  const questions = [...choices, ...fixedWrittenQuestions(body)];
  if (Object.keys(body.answers).length !== choices.length) return null;
  for (const q of choices) {
    const option = body.answers[q.id];
    if (!choiceAnswer(q, option)) return null;
    session.answer(q.id, choiceAnswer(q, option));
  }
  const allQuestions = [...questions, ...subjectQuestions(body)];
  if (!validWritten(body.written ?? {}, allQuestions, body.answers)) return null;
  return { session, questions: allQuestions, context: { maths_answer: session.mathsAnswer || null,
    ...(session.subjects ? { subjects: session.subjects } : {}),
    stream_fit: body.stream_fit != null ? session.streamFit() : null,
    strongest_subjects: body.strongest_subjects || [], enjoyed_subject: body.enjoyed_subject || null,
    ratings: body.ratings, answers: session.answers(), field_pick: body.field_pick === 'other' ? 'other' : session.fieldPick(), ...(body.plans ? { plans: body.plans } : {}),
    ...(body.dream ? { dream: cleanStudentText(body.dream) } : {}),
    ...(body.matters_most ? { matters_most: body.matters_most.map(item => typeof item === 'string' ? item : 'other') } : {}) } };
}

export function validWritten(written, questions, answers, treeAnswers = []) {
  return object(written) && Object.entries(written).every(([id, text]) => {
    const q = questions.find((q) => q.id === id);
    if (!q) return false;
    const isTreeWritten = treeAnswers.some(t => t.nodeId === id && t.written !== undefined);
    return (q.type === 'written' || isTreeWritten || (q.allowOther === true && /^N/.test(q.id) && choiceAnswer(q, answers[id])) || choiceAnswer(q, answers[id])?.includes('other')) && typeof text === 'string' &&
      text.length <= 4000 && !text.includes('\0') && text.isWellFormed();
  });
}

export function cleanStudentText(text, schoolName) {
  let clean = text;
  if (schoolName) clean = clean.replaceAll(new RegExp(schoolName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '[removed]');
  // Supplement the shared contact/introduction patterns with named schools and bare two-part names.
  clean = clean.replace(/\b(?:my school is|school:)\s+[^.!?\n]+/gi, '[removed]')
    .replace(/\b\p{Lu}\p{Ll}+[ \t]+\p{Lu}\p{Ll}+\b/gu, (span) =>
      CATALOG.COURSES.some((c) => c.name.includes(span) || c.abbr.includes(span)) ? span : '[removed]');
  return redact(clean);
}

export function cleanWritten(written, schoolName) {
  return Object.fromEntries(Object.entries(written).map(([id, text]) => [id, cleanStudentText(text, schoolName)]));
}

export async function readBody(request) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw { status: 415 };
  if (Number(request.headers.get('content-length')) > 65536) throw { status: 413 };
  const reader = request.body?.getReader();
  if (!reader) throw { status: 400 };
  let size = 0;
  const chunks = [];
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => { reject({ status: 408 }); reader.cancel().catch(() => {}); }, 1000);
  });
  try {
    while (true) {
      const { done, value } = await Promise.race([reader.read(), deadline]);
      if (done) break;
      size += value.byteLength;
      if (size > 65536) { reader.cancel().catch(() => {}); throw { status: 413 }; }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } finally { clearTimeout(timer); reader.releaseLock(); }
}

// Kept here to stay within the handoff's new-module scope; reuses the existing School/rate-limit store.
export function createAiSessionStore({ url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY,
  fetchImpl = fetch, storageTimeoutMs = STORAGE_TIMEOUT_MS } = {}) {
  // Generation: bucket + School + reserve + reconcile + insert, each bounded to
  // one second, plus the 12-second provider and one-second request-body budget.
  const boundedFetch = (url, init) => fetchImpl(url, { ...init, redirect: 'error',
    signal: init.signal ? AbortSignal.any([init.signal, AbortSignal.timeout(storageTimeoutMs)]) : AbortSignal.timeout(storageTimeoutMs) });
  const store = createSupabaseStore({ url, key, fetchImpl: boundedFetch });
  const endpoint = new URL('/rest/v1/ai_sessions', url);
  async function query(method, id, body, expectedStatus = null) {
    const target = new URL(endpoint);
    if (id) target.searchParams.set('session_id', `eq.${id}`);
    // PostgREST filters PATCH rows atomically; return the changed row to prove admission.
    // Source: https://docs.postgrest.org/en/stable/references/api/tables_views.html#update
    if (expectedStatus) target.searchParams.set('status', `eq.${expectedStatus}`);
    const response = await boundedFetch(target, { method,
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: expectedStatus ? 'return=representation' : 'return=minimal' },
      ...(body ? { body: JSON.stringify(body) } : {}) });
    if (!response.ok) throw new Error('Session storage unavailable');
    if (expectedStatus) return (await response.json()).length === 1;
    return method === 'GET' ? (await response.json())[0] || null : undefined;
  }
  return { ...store, insertAiSession: (row) => query('POST', null, row),
    getAiSession: (id) => query('GET', id),
    claimAiSession: (id, claim) => query('PATCH', id, { status: claim }, 'generated'),
    releaseAiSession: (id, claim) => query('PATCH', id, { status: 'generated' }, claim),
    completeAiSession: (id, row, claim = 'reasoning') => query('PATCH', id, row, claim),
    submitAiSession: (id) => query('PATCH', id, { status: 'submitted' }, 'reasoned'),
    updateAiSession: (id, row) => query('PATCH', id, row) };
}

// Restore the fixed attempt and derive every dynamic weight/maximum from the server copy.
export function sectionSession(row, answers, adjustments, catalog) {
  // A failed personalised path contributes nothing, including any earlier AI batches.
  const deterministic = row.fixed_context?.deterministic === true;
  const ctx = row.fixed_context || {};
  const session = Scoring.createSession(row.stream_group, catalog, {
    subjects: ctx.subjects,
    mathsAnswer: ctx.maths_answer,
    strongestSubjects: ctx.strongest_subjects,
    enjoyedSubject: ctx.enjoyed_subject,
    streamFit: ctx.stream_fit
  });
  if (ctx.ratings) {
    for (const [id, rating] of Object.entries(ctx.ratings)) session.rate(id, rating);
  }
  if (Array.isArray(ctx.tree_answers)) {
    for (const ans of ctx.tree_answers) {
      if (ans.written !== undefined) {
        session.answerTree(ans.nodeId, { written: ans.written });
      } else {
        session.answerTree(ans.nodeId, ans.optionId);
      }
    }
  } else {
    session.pickField(ctx.field_pick === 'other' ? null : ctx.field_pick);
    if (ctx.answers) {
      for (const [id, option] of Object.entries(ctx.answers)) {
        session.answer(id, option);
      }
    }
  }
  const qList = row.questions?.questions || (Array.isArray(row.questions) ? row.questions : []);
  const choices = qList.filter((q) => q.type === 'choice');
  if (!object(answers) || Object.keys(answers).length !== choices.length) throw new Error('Invalid section answers');
  const records = choices.map((q) => {
    const selected = choiceAnswer(q, answers[q.id]);
    if (!selected) throw new Error('Invalid section answer');
    const max = {};
    for (const o of q.options) for (const [id, value] of Object.entries(o.w)) max[id] = Math.max(max[id] || 0, value);
    // Bank weights select usable questions, but Fallback contributes no score.
    return { questionId: q.id, optionId: selected,
      picks: selected.map(id => ({ w: !deterministic && row.source === 'ai' ? q.options.find(o => o.id === id)?.w || {} : {} })),
      max: !deterministic && row.source === 'ai' ? max : {} };
  });
  const checked = !deterministic && row.reason_source === 'ai' ? checkedAdjustments(adjustments, { written: row.written || {},
    labels: row.labels || {}, eligible: session.eligibleCourses() }) : [];
  session.addDynamicAnswers([...records, ...writtenRecords(checked, choices.map(q => q.id))]);
  return { session, checked };
}
export function scoreSection(row, answers, adjustments = row.adjustments || [], catalog) {
  return sectionSession(row, answers, adjustments, catalog).session.result().map(({ id, pct, filledFrom }) => {
    const item = { id, pct };
    if (filledFrom) item.filled_from = filledFrom;
    return item;
  });
}
// Ticket #55: what raised each top Course, from the same stored session that produced the ranking. A written change
// carries the student's own quote (they wrote it and it was checked); weights of unchosen options never leave.
export function explainSection(row, answers, adjustments = row.adjustments || [], catalog) {
  const { session, checked } = sectionSession(row, answers, adjustments, catalog);
  return session.explain(3).map(({ id, parts }) => ({ id, parts: parts.map(part => part.kind === 'written'
    ? { ...part, quote: checked.find(a => a.answer_id === part.id && a.course_id === id)?.quote } : part) }));
}

// One privacy/validation seam for the no-session deadline path. Every Fallback
// contributes zero: neither bank choice weights nor writing changes the Courses.
export function clientDeadlineResponse(body, detRanking, schoolName, skipped = new Set()) {
  const section = buildFallback(detRanking, body.stream_group, body.maths_answer, body.subjects);
  const choices = section.questions.filter(q => q.type === 'choice');
  const answers = body.section_answers;
  if (!object(answers) || Object.keys(answers).length !== choices.length ||
      choices.some(q => !Object.hasOwn(answers, q.id) ||
        !choiceAnswer(q, answers[q.id])) ||
      !validWritten(body.section_written ?? {}, section.questions, answers)) return null;
  const written = cleanWritten(body.section_written || {}, schoolName);
  if (section.questions.some(q => (choiceAnswer(q, answers[q.id])?.includes('other') || (q.type === 'written' && !skipped.has(q.id))) && !written[q.id]?.trim())) return null;
  const ranking = detRanking.slice(0, 3);
  const allWritten = { ...cleanWritten(body.written || {}, schoolName), ...written };
  const context = {
    written: allWritten,
    labels: Object.fromEntries(Object.entries(allWritten).map(([id, text]) => [id, prefilter(text) || 'genuine'])),
    dream: body.dream ? cleanStudentText(body.dream, schoolName) : '',
    matters_most: Array.isArray(body.matters_most) ? body.matters_most : (body.answers?.matters_most || [])
  };
  const { note, links } = templateNote(ranking, body.answers.activities, context);
  const storedNote = typeof note === 'object' && note !== null ? JSON.stringify(note) : note;
  return { row: { ai_questions: { ...section, source: 'fallback', fallback_reason: 'client_deadline' },
    ai_answers: answerLists(answers), written: allWritten,
    final_top3: ranking, ai_note: storedNote, ai_status: 'fallback_client_deadline' },
  result: { ranking, note, pick: null, links } };
}
