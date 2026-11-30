// Ticket #42: the plan for one batch of AI questions, and the stored batch state.
// Pure; no provider, store or network. The plan is the contract between the provider
// schema, the prompt and validateGeneration: all three read the same object.
import { MAX_PERSONALISED_QUESTIONS, MAX_QUESTION_BATCHES, LATER_BATCH_MAX_QUESTIONS, BATCH3_MAX_ELAPSED_MS } from './aiConfig.mjs';
import { QUESTION_IDS, OPTION_IDS } from './aiSchema.mjs';

const letters = ['a', 'b', 'c', 'd'];
const range = (n) => Array.from({ length: n }, (_, i) => i + 1);
const optionIdsOf = (ids) => ids.flatMap((id) => letters.map((letter) => id + letter));
export const CLOSING_IDS = Object.freeze(['N0', 'N8']);

// asked: how many AI questions are already in the section. Returns null for "four" mode and for
// a batch that must not exist (cap or batch limit reached): the caller never calls the model then.
export function planFor({ mode, index, asked = 0, confident, elapsedMs = 0 }) {
  if (!Number.isSafeInteger(asked) || asked < 0 || asked >= MAX_PERSONALISED_QUESTIONS) return null;
  if (index === 3 && (confident !== false || elapsedMs >= BATCH3_MAX_ELAPSED_MS)) return null;
  // Ticket #53 "counsellor" (the default): batch 1 = today's 4 questions, batch 2 = up to 6 follow-ups that are
  // ALWAYS requested once batch 1 succeeded (followUp: no model decision). Every question declares a dimension;
  // a batch must cover min(4, its size) different dimensions. Batch 3 needs uncertainty and time.
  if (mode === 'counsellor' && index === 1) {
    return { mode, index, needMore: false, followUp: true, extrasMax: 2, choice: [3, 3], written: [1, 1], total: [4, 4],
      questionIds: QUESTION_IDS, optionIds: OPTION_IDS, legacyIds: true, dimensions: true, minDistinctDimensions: 4 };
  }
  if (mode === 'counsellor' && (index === 2 || index === 3)) {
    const max = Math.min(index === 3 ? 5 : LATER_BATCH_MAX_QUESTIONS, MAX_PERSONALISED_QUESTIONS - asked);
    if (max < 1) return null;
    const choiceIds = range(max).map((i) => `Nb${index}c${i}`), writtenIds = range(Math.min(2, max)).map((i) => `Nb${index}w${i}`);
    return { mode, index, confidence: index === 2, needMore: false, followUp: index === 2, extrasMax: 0, choice: [0, max], written: [0, Math.min(2, max)], total: [1, max],
      questionIds: [...choiceIds, ...writtenIds], optionIds: optionIdsOf(choiceIds), legacyIds: false, dimensions: true, minDistinctDimensions: 4 };
  }
  if (mode === 'adaptive' && index === 1) {
    // Today's 3 choice + 1 written with today's IDs, plus the need_more decision.
    return { mode, index, needMore: true, extrasMax: 2, choice: [3, 3], written: [1, 1], total: [4, 4],
      questionIds: QUESTION_IDS, optionIds: OPTION_IDS, legacyIds: true };
  }
  if (mode === 'ten' && index === 1) {
    const choiceIds = range(7).map((i) => `Nb1c${i}`), writtenIds = range(3).map((i) => `Nb1w${i}`);
    return { mode, index, needMore: false, extrasMax: 2, choice: [7, 7], written: [3, 3], total: [10, 10],
      questionIds: [...choiceIds, ...writtenIds], optionIds: optionIdsOf(choiceIds), legacyIds: false };
  }
  if (mode === 'adaptive' && index > 1 && index <= MAX_QUESTION_BATCHES) {
    const remaining = MAX_PERSONALISED_QUESTIONS - asked;
    if (remaining < 1) return null;
    const max = Math.min(index === 3 ? 5 : LATER_BATCH_MAX_QUESTIONS, remaining);
    const choiceIds = range(max).map((i) => `Nb${index}c${i}`), writtenIds = range(Math.min(2, max)).map((i) => `Nb${index}w${i}`);
    return { mode, index, confidence: index === 2, needMore: true, extrasMax: 0, choice: [0, max], written: [0, Math.min(2, max)], total: [0, max],
      questionIds: [...choiceIds, ...writtenIds], optionIds: optionIdsOf(choiceIds), legacyIds: false };
  }
  return null;
}

// Does the student get another batch after this one? The model decides in the adaptive mode (needMore); the
// counsellor mode continues while a next batch exists; planFor gates batch 3 using confidence and time.
export const wantsMore = (plan, needMore, nextPlan) => !!nextPlan && (plan.followUp ? true : needMore);

// Stored in ai_sessions.questions (jsonb): { id, questions, batches, mode, closed }.
// questions = every validated batch in order, then the two closing questions.
export function batchState(row) {
  const q = row?.questions;
  if (!q || !Array.isArray(q.batches) || !q.batches.length || !Array.isArray(q.questions)) return null;
  return q;
}
export const askedCount = (stored) => stored.batches.reduce((sum, b) => sum + b.question_ids.length, 0);
export function currentBatchQuestions(stored) {
  const ids = new Set(stored.batches.at(-1).question_ids);
  return stored.questions.filter((q) => ids.has(q.id));
}
// Questions the student was shown through batch `seen` (1-based), closing questions included.
export function truncateTo(stored, seen) {
  const keep = new Set(stored.batches.slice(0, seen).flatMap((b) => b.question_ids));
  for (const id of CLOSING_IDS) keep.add(id);
  return { ...stored, questions: stored.questions.filter((q) => keep.has(q.id)), batches: stored.batches.slice(0, seen), closed: true };
}
