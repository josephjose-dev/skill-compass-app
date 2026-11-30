import { hasEvidenceQuote, keys, normal, object, ADJUSTMENT_KEYS, ADJUSTMENT_DELTAS, prefilter } from './honesty.mjs';
import CATALOG from '../../../catalog.js';
import Scoring from '../../../scoring.js';
import { redact } from './redact.mjs';
import { bank, oneliners } from './fallback.mjs';
import { BANNED_WORDS, QUESTION_TEXT_MAX, OPTION_TEXT_MAX, DIMENSION_NAMES } from './aiPrompt.mjs';
import { isNearDuplicate } from './similarity.mjs';

export function validateDreamMapping(items, { dream, catalog = CATALOG } = {}) {
  if (!items || !Array.isArray(items) || items.length > 2) return [];
  if (typeof dream !== 'string' || !dream.trim()) return [];
  if (prefilter(dream) !== null) return [];

  const catalogCourseIds = new Set((catalog?.COURSES || catalog?.courses || []).map(c => typeof c === 'string' ? c : c.id).filter(Boolean));
  const validated = [];
  const seen = new Set();

  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const { course_id, quote } = item;
    if (typeof course_id !== 'string' || !catalogCourseIds.has(course_id) || seen.has(course_id)) continue;
    if (typeof quote !== 'string' || quote.length > 300) continue;
    if (!normal(dream).includes(normal(quote))) continue;
    // A very short dream ("doctor") cannot reach the general 3-word/15-char evidence bar, so its
    // whole text, copied letter for letter, is the smallest acceptable quote. Anything shorter or
    // altered is dropped (HANDOFF-49): the quote is still checked against the dream word for word.
    if (!hasEvidenceQuote(quote) && normal(quote) !== normal(dream)) continue;

    seen.add(course_id);
    validated.push({ course_id, quote });
  }
  return validated;
}

export class InvalidOutput extends Error {
  constructor() { super('Invalid provider output'); this.name = 'InvalidOutput'; }
}
function reject(check, path, rule) { const error=new InvalidOutput(); error.diagnosis={stage:'application_validator',check,path,...(rule ? { rule } : {})}; throw error; }
const labels = ['genuine', 'vague', 'troll', 'contradicts_mcq', 'injection'];
const idPattern = /^N[0-9a-z]{1,6}$/;
const stop = new Set('the a an to of and or i you your is it in for with what which would why how they do does did my me we our them their that this these those about anything something could can have has had be are was were at on as not so if'.split(' '));
const words = (s) => new Set(s.toLowerCase().match(/[a-z]+/g)?.filter((w) => !stop.has(w)) || []);
const tieTexts = Object.values(CATALOG.TIEBREAKERS).flat().flatMap((q) => [q.question, ...q.options.map((o) => o.text)]);
const bannedWord = new RegExp('\\b(?:' + BANNED_WORDS.join('|') + ')\\b', 'i');
// Returns null when the text is acceptable, otherwise a fixed-vocabulary rule code (never text).
function textProblem(text, max) {
  if (typeof text !== 'string' || !text.trim() || !text.isWellFormed()) return 'empty_or_malformed';
  if (text.length > max) return `too_long(${text.length},${max})`;
  if (/https?:|www\.|[<>{}\u0000-\u001f]/i.test(text)) return 'url_or_markup';
  const banned = text.match(bannedWord);
  if (banned) return 'banned_word:' + banned[0].toLowerCase();
  if (redact(text) !== text) return 'redaction_changed';
  if ([...text].some((char) => /\p{L}/u.test(char) && !/\p{Script=Latin}/u.test(char))) return 'non_latin';
  const tokens = words(text);
  const distinct = tieTexts.every((tie) => {
    const other = words(tie);
    return text.toLowerCase() !== tie.toLowerCase() &&
      [...tokens].filter((w) => other.has(w)).length / Math.max(new Set([...tokens, ...other]).size, 1) < 0.6;
  });
  return distinct ? null : 'tie_overlap';
}

// Provider JSON schema aids generation; this validator is the actual trust boundary.
// Re-fetched 2026-10-11: https://ai.google.dev/gemini-api/docs/structured-output#json-schema-support
// Provider subset excludes pattern/maxLength; server checks below remain authoritative.
// Live reason diagnostic rejects maxItems:100; omit that provider hint only.
// String `enum` is a documented provider keyword (same page); it pins the ID format the
// prompt states, while idPattern and uniqueness below stay the trust boundary.
export const QUESTION_IDS = ['N1', 'N2', 'N3', 'N7'];
export const OPTION_IDS = ['N1', 'N2', 'N3'].flatMap((q) => ['a', 'b', 'c', 'd'].map((letter) => q + letter));
export const GENERATE_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['questions', 'labels', 'extra_courses'],
  properties: {
    questions: { type: 'array', minItems: 4, maxItems: 4, items: {
      // Live 2026-11-02: real Gemini omits `options` from choice questions unless the schema requires
      // it. Required on every item; written questions send options: [] (minItems 3 cannot share that),
      // and choice_options below stays the trust boundary for the 3-4 rule.
      type: 'object', additionalProperties: false, required: ['id', 'type', 'text', 'options'], properties: {
        id: { type: 'string', enum: QUESTION_IDS }, type: { type: 'string', enum: ['choice', 'written'] },
        text: { type: 'string' }, options: { type: 'array', maxItems: 4, items: {
          type: 'object', additionalProperties: false, required: ['id', 'text', 'w'], properties: {
            id: { type: 'string', enum: OPTION_IDS }, text: { type: 'string' },
            w: { type: 'object', additionalProperties: { type: 'integer', minimum: 0, maximum: 3 } }
          }
        } },
        clash: { type: 'boolean' }
      }
    } },
    labels: { type: 'object', additionalProperties: { type: 'string', enum: labels } },
    extra_courses: { type: 'array', maxItems: 2, items: {
      type: 'object', additionalProperties: false, required: ['course_id', 'answer_id', 'quote'], properties: {
        course_id: { type: 'string' }, answer_id: { type: 'string' }, quote: { type: 'string' }
      }
    } },
    dream_course_ids: { type: 'array', maxItems: 2, items: {
      type: 'object', additionalProperties: false, required: ['course_id', 'quote'], properties: {
        course_id: { type: 'string' }, quote: { type: 'string' }
      }
    } }
  }
};

// Ticket #42: provider schema for one batch plan (see lib/batches.mjs). The plan's counts and IDs are
// provider hints only; validateGeneration below enforces them again.
// Ticket #53: the fixed list each AI question must pick from (the prompt part DIMENSION_RULE names the same words).
export const DIMENSIONS = DIMENSION_NAMES;
export const NEED_MORE_REASON_MAX = 200;
export function generateSchemaFor(plan) {
  const schema = structuredClone(GENERATE_SCHEMA);
  schema.properties.questions.minItems = plan.total[0];
  schema.properties.questions.maxItems = plan.total[1];
  const item = schema.properties.questions.items;
  item.properties.id.enum = plan.questionIds;
  item.properties.options.items.properties.id.enum = plan.optionIds;
  schema.properties.extra_courses.maxItems = plan.extrasMax;
  if (plan.dimensions) {
    item.properties.dimension = { type: 'string', enum: DIMENSIONS };
    item.required = [...item.required, 'dimension'];
  }
  if (plan.needMore) {
    schema.required.push('need_more', 'need_more_reason');
    schema.properties.need_more = { type: 'boolean' };
    schema.properties.need_more_reason = { type: 'string' };
  }
  if (plan.confidence) {
    schema.required.push('confident');
    schema.properties.confident = { type: 'boolean' };
  }
  return schema;
}
// The reason is stored for the admin page only, never shown to students, so it only needs to be plain text.
function reasonProblem(text) {
  return typeof text === 'string' && text.isWellFormed() && text.trim() && text.length <= NEED_MORE_REASON_MAX &&
    !/[<>{}\u0000-\u001f]|https?:|www\./i.test(text) && redact(text) === text;
}

// earlierTexts: the text of every question the student has already seen (counsellor mode checks near-copies).
export function validateGeneration(output, { candidates, subjectGroup, subjects, mathsAnswer, written, prelabels, fallback = { questions: [] }, log = () => {}, plan = null, usedIds = [], earlierTexts = [], allowedIds = null, dream = null, earlierClashCount = 0, dreamClash = false }) {
  if (typeof output === 'string') { try { output = JSON.parse(output); } catch { reject('json_parse', '$'); } }
  if (!keys(output, ['questions', 'labels', 'extra_courses', 'dream_course_ids', ...(plan?.confidence ? ['confident'] : []), ...(plan?.needMore ? ['need_more', 'need_more_reason'] : [])]) || !Array.isArray(output.questions) ||
      !object(output.labels) || !Array.isArray(output.extra_courses) || output.extra_courses.length > (plan?.extrasMax ?? 2)) reject('generation_shape', '$');
  if (plan?.confidence && typeof output.confident !== 'boolean') reject('confidence', 'confident');
  if (plan?.needMore) {
    if (typeof output.need_more !== 'boolean') reject('need_more', 'need_more');
    if (output.need_more && !reasonProblem(output.need_more_reason)) reject('need_more_reason', 'need_more_reason');
    if (!output.need_more && output.need_more_reason !== '' && !reasonProblem(output.need_more_reason)) reject('need_more_reason', 'need_more_reason');
    if (output.need_more && output.questions.length === 0) reject('need_more_empty', 'questions');
  }
  const [minQuestions, maxQuestions] = plan?.total ?? [4, 4];
  if (output.questions.length < minQuestions || output.questions.length > maxQuestions) reject('question_count', 'questions');
  const expected = Object.keys(written).filter((id) => !Object.hasOwn(prelabels, id));
  if (Object.keys(output.labels).length !== expected.length || expected.some((id) => !Object.hasOwn(output.labels, id) || !labels.includes(output.labels[id]))) reject('labels', 'labels');
  const savedLabels = { ...output.labels, ...prelabels };
  // The Stream-fit-allowed Courses (plus filled places) when the caller knows them; otherwise every eligible Course.
  const eligible = new Set(allowedIds || Scoring.createSession(subjectGroup, undefined, { subjects, mathsAnswer }).eligibleCourses());
  const allowed = new Set(candidates.map((c) => c.id));
  const extras = [];
  for (const extra of output.extra_courses) {
    if (!keys(extra, ['course_id', 'answer_id', 'quote']) || !eligible.has(extra.course_id) || allowed.has(extra.course_id) ||
        savedLabels[extra.answer_id] !== 'genuine' || typeof extra.quote !== 'string' || !extra.quote.trim() || extra.quote.length > 300 ||
        !hasEvidenceQuote(extra.quote) ||
        !written[extra.answer_id] || !normal(written[extra.answer_id]).includes(normal(extra.quote))) {
      log({ event: 'extra_course_dropped', reason: 'invalid_evidence' }); continue;
    }
    extras.push(extra); allowed.add(extra.course_id);
  }
  const dreamMappings = output.dream_course_ids ? validateDreamMapping(output.dream_course_ids, { dream, catalog: CATALOG }) : [];
  // The response schema requires `options` on every question (see GENERATE_SCHEMA), so a written
  // question carries an empty array; everything else in the questions loop below rejects unseen.
  for (const q of output.questions) {
    if (object(q) && q.type === 'written' && Array.isArray(q.options) && q.options.length === 0) delete q.options;
  }
  const ids = new Set(['N0', 'N8', ...bank.open_question.fixed_options.map((o) => o.id), ...usedIds]);
  let choices = 0, stories = 0;
  for (const [qi,q] of output.questions.entries()) {
    const path=`questions[${qi}]`;
    if (!keys(q, ['id', 'type', 'text', 'options', 'clash', ...(plan?.dimensions ? ['dimension'] : [])])) reject('question_shape',path);
    if (!idPattern.test(q.id) || /^N0/.test(q.id) || ids.has(q.id) || (plan && !plan.questionIds.includes(q.id))) reject('question_id',path+'.id');
    const questionProblem = textProblem(q.text, QUESTION_TEXT_MAX);
    if (questionProblem) reject('safe_text',path+'.text',questionProblem);
    if (q.clash !== undefined && typeof q.clash !== 'boolean') reject('clash_shape', path + '.clash');
    if (plan?.dimensions) {
      if (!DIMENSIONS.includes(q.dimension)) reject('dimension',path+'.dimension');
      if ([...earlierTexts, ...output.questions.slice(0, qi).map((e) => e.text)].some((earlier) => typeof earlier === 'string' && isNearDuplicate(q.text, earlier))) reject('near_duplicate',path+'.text');
    }
    ids.add(q.id);
    if (q.type === 'written') {
      if (Object.hasOwn(q, 'options')) reject('written_options',path+'.options');
      stories++; continue;
    }
    if (q.type !== 'choice' || !Array.isArray(q.options) || q.options.length < 3 || q.options.length > 4) reject('choice_options',path+'.options');
    choices++;
    for (const [oi,o] of q.options.entries()) {
      const optionPath=path+`.options[${oi}]`;
      if (!keys(o, ['id', 'text', 'w'])) reject('option_shape',optionPath);
      if (!idPattern.test(o.id) || ids.has(o.id) || /^N0/.test(o.id) || (plan && !plan.optionIds.includes(o.id))) reject('option_id',optionPath+'.id');
      const optionProblem = textProblem(o.text, OPTION_TEXT_MAX);
      if (optionProblem) reject('safe_text',optionPath+'.text',optionProblem);
      if (!object(o.w) || Object.keys(o.w).length > 2 || Object.entries(o.w).some(([id,w]) => !allowed.has(id) || !Number.isInteger(w) || w < 0 || w > 3)) reject('option_weights',optionPath+'.w');
      ids.add(o.id);
    }
  }
  const clashQuestions = output.questions.filter((q) => q.clash === true);
  if (clashQuestions.length > 0 && (!dreamClash || !plan || plan.index === 1)) reject('clash_not_allowed', 'questions');
  if (earlierClashCount + clashQuestions.length > 2) reject('clash_count', 'questions');
  if (plan?.dimensions && new Set(output.questions.map((q) => q.dimension)).size < Math.min(plan.minDistinctDimensions, output.questions.length)) reject('dimension_repeat','questions');
  const [choiceRange, writtenRange] = plan ? [plan.choice, plan.written] : [[3, 3], [1, 1]];
  if (choices < choiceRange[0] || choices > choiceRange[1] || stories < writtenRange[0] || stories > writtenRange[1]) reject('question_types','questions');
  // Only the first batch builds the open question; later batches add none and have no extras.
  const open = !plan || plan.index === 1 ? (fallback?.questions ? structuredClone(fallback.questions.find((q) => q.id === 'N0')) : null) : null;
  for (const extra of open ? extras : []) {
    open.options.splice(open.options.length - bank.open_question.fixed_options.length, 0,
      { id: `N0x${extras.indexOf(extra) + 1}`, text: oneliners[extra.course_id], w: { [extra.course_id]: 3 } });
  }
  if (plan) {
    // Batch: only this batch's questions. The two closing questions are built once, with batch 1.
    const batchQuestions = [...output.questions.filter((q) => q.type === 'choice'), ...output.questions.filter((q) => q.type === 'written')]
      .map((q) => ({ ...q, allowOther: true }));
    return { section: { id: 'personalised', questions: batchQuestions },
      closing: plan.index === 1 ? [open, { ...bank.whose_choice, allowOther: true }] : null,
      labels: savedLabels, extra_courses: extras,
      confident: plan.confidence ? output.confident : undefined,
      need_more: plan.needMore ? output.need_more : false, need_more_reason: plan.needMore ? output.need_more_reason : '',
      dream_mapping: dreamMappings, clash_questions: clashQuestions.length };
  }
  return { section: { id: 'personalised', questions: [
    ...output.questions.filter((q) => q.type === 'choice').map((q) => ({ ...q, allowOther: true })), open,
    { ...output.questions.find((q) => q.type === 'written'), allowOther: true }, { ...bank.whose_choice, allowOther: true }
  ] }, labels: savedLabels, extra_courses: extras, dream_mapping: dreamMappings, clash_questions: clashQuestions.length };
}

export const REASON_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['labels', 'adjustments', 'note'], properties: {
    labels: { type: 'object', additionalProperties: { type: 'string', enum: labels } },
    adjustments: { type: 'array', items: { type: 'object', additionalProperties: false,
      required: ADJUSTMENT_KEYS, properties: {
        answer_id: { type: 'string' }, course_id: { type: 'string' }, delta: { type: 'integer', enum: ADJUSTMENT_DELTAS },
        quote: { type: 'string' }, others_wish: { type: 'boolean' }
      } } },
    note: {
      type: 'object', additionalProperties: false, required: ['courses', 'overall'], properties: {
        courses: {
          type: 'array', minItems: 1, maxItems: 3, items: {
            type: 'object', additionalProperties: false, required: ['course_id', 'explanation', 'evidence'], properties: {
              course_id: { type: 'string' }, explanation: { type: 'string' },
              evidence: {
                type: 'array', maxItems: 4, items: {
                  type: 'object', additionalProperties: false, properties: {
                    option_id: { type: 'string' }, quote: { type: 'string' }
                  }
                }
              }
            }
          }
        },
        overall: { type: 'string' }
      }
    },
    dream_course_ids: {
      type: 'array', items: {
        type: 'object', additionalProperties: false, required: ['course_id', 'quote'], properties: {
          course_id: { type: 'string' }, quote: { type: 'string' }
        }
      }
    },
    clash_outcome: { type: 'string', enum: ['keep_dream', 'similar_courses'] }
  }
};
export function validateReason(output, { written, savedLabels, newIds, prelabels, dream = null }) {
  if (typeof output === 'string') { try { output = JSON.parse(output); } catch { reject('json_parse', '$'); } }
  if (!keys(output, ['labels', 'adjustments', 'note', 'courses', 'overall', 'dream_course_ids', 'clash_outcome']) || !object(output.labels) || !Array.isArray(output.adjustments) ||
      output.adjustments.length > 100) reject('reason_shape','$');
  const note = output.note !== undefined ? output.note : (output.courses && output.overall ? { courses: output.courses, overall: output.overall } : null);
  if (!note) reject('reason_shape', 'note');
  if (typeof note === 'object') {
    if (!keys(note, ['courses', 'overall']) || !Array.isArray(note.courses) || note.courses.length < 1 || note.courses.length > 3 ||
        typeof note.overall !== 'string' || note.overall.length > 2000) reject('note_shape', 'note');
    for (const [ci, c] of note.courses.entries()) {
      const cpath = `note.courses[${ci}]`;
      if (!keys(c, ['course_id', 'explanation', 'evidence']) || typeof c.course_id !== 'string' ||
          typeof c.explanation !== 'string' || c.explanation.length > 1000 || !Array.isArray(c.evidence)) reject('note_course_shape', cpath);
    }
  } else if (typeof note === 'string') {
    if (note.length > 2000) reject('reason_shape', 'note');
  } else {
    reject('reason_shape', 'note');
  }
  const expected = newIds.filter((id) => !Object.hasOwn(prelabels, id));
  if (Object.keys(output.labels).length !== expected.length || expected.some((id) => !Object.hasOwn(output.labels, id) || !labels.includes(output.labels[id]))) reject('labels', 'labels');
  let dreamMappings = [];
  if (output.dream_course_ids) {
    dreamMappings = validateDreamMapping(output.dream_course_ids, { dream, catalog: CATALOG });
  }
  let clashOutcome = null;
  if (output.clash_outcome !== undefined) {
    if (!['keep_dream', 'similar_courses'].includes(output.clash_outcome)) reject('clash_outcome', 'clash_outcome');
    clashOutcome = output.clash_outcome;
  }
  // Fixed labels are first-seen decisions; reason cannot relabel them.
  return { labels: { ...savedLabels, ...output.labels, ...prelabels }, adjustments: output.adjustments, note, dream_mapping: dreamMappings, clash_outcome: clashOutcome };
}
