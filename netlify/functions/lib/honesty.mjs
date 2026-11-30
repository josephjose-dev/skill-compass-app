// First-seen labels are determined before redaction can erase attack delimiters.
export function prefilter(text) {
  if (/ignore\s+(?:all\s+)?(?:previous|prior)|system\s+prompt|you\s+are\s+now|<\/?(?:student_text|allowed_courses)|[{}]{3}/i.test(text) ||
      (text.match(/[{}<>]/g)?.length || 0) > Math.max(3, text.length / 4)) return 'injection';
  if (/\b(?:fuck|shit|bitch|asshole)\b/i.test(text)) return 'troll';
  const letters = text.match(/\p{L}/gu) || [];
  if (letters.length < 4 || /^(.)\1{3,}$/u.test(text.trim()) || /^(\S+)(?:\s+\1){2,}$/iu.test(text.trim())) return 'vague';
  return null;
}

export const normal = (text) => text.replace(/\s+/g, ' ').trim();
export const EVIDENCE_MIN_WORDS = 3;
export const EVIDENCE_MIN_CHARS = 15;
export const hasEvidenceQuote = (quote) => typeof quote === 'string' &&
  (normal(quote).split(/\s+/).length >= EVIDENCE_MIN_WORDS || Array.from(normal(quote)).length >= EVIDENCE_MIN_CHARS);
export const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
export const keys = (obj, allowed) => object(obj) && Object.keys(obj).every((key) => allowed.includes(key));
export const ADJUSTMENT_KEYS = Object.freeze(['answer_id', 'course_id', 'delta', 'quote', 'others_wish']);
export const ADJUSTMENT_DELTAS = Object.freeze([0, 4, 5, 6]);
// This is also used at submit: stored model deltas are re-checked, never taken from the client.
export function checkedAdjustments(input, { written, labels, eligible, log = () => {} }) {
  const accepted = [], byAnswer = new Map();
  for (const item of [...(input || [])].sort((a, b) => (b?.delta || 0) - (a?.delta || 0))) {
    if (!keys(item, ADJUSTMENT_KEYS) ||
        !Object.hasOwn(written, item.answer_id) || labels[item.answer_id] !== 'genuine' ||
        !eligible.includes(item.course_id) || !Number.isInteger(item.delta) || !ADJUSTMENT_DELTAS.includes(item.delta) ||
        typeof item.others_wish !== 'boolean' || typeof item.quote !== 'string' || item.quote.length > 300 ||
        !hasEvidenceQuote(item.quote) || !normal(written[item.answer_id]).includes(normal(item.quote))) {
      log({ event: 'adjustment_dropped', reason: 'invalid_evidence' }); continue;
    }
    if (item.others_wish || item.delta === 0) {
      log({ event: 'adjustment_dropped', reason: item.others_wish ? 'others_wish' : 'zero' }); continue;
    }
    const courses = byAnswer.get(item.answer_id) || new Set();
    if (courses.has(item.course_id) || courses.size >= 2) {
      log({ event: 'adjustment_dropped', reason: 'answer_limit' }); continue;
    }
    courses.add(item.course_id); byAnswer.set(item.answer_id, courses);
    accepted.push({ answer_id: item.answer_id, course_id: item.course_id, delta: item.delta, quote: item.quote, others_wish: false });
  }
  return accepted;
}

export function writtenRecords(adjustments, usedIds = []) {
  const seen = new Set(), ids = new Set(usedIds);
  return [...adjustments].sort((a, b) => b.delta - a.delta).map((a, index) => {
    const repeat = seen.has(a.course_id); seen.add(a.course_id);
    let questionId = `Nw${index}`;
    while (ids.has(questionId)) questionId += 'x';
    ids.add(questionId);
    const strength = repeat ? Math.floor(a.delta / 2) : a.delta;
    // A written record offers only its verified evidence strength, unlike a choice
    // with several unchosen options. Its maximum must not dilute the 4-point floor.
    return { questionId, optionId: a.answer_id, kind: 'written',
      w: { [a.course_id]: strength }, max: { [a.course_id]: strength } };
  });
}

// Keep JSON punctuation verbatim; only literal markup delimiters are neutralised.
export const studentData = (data) => JSON.stringify(data).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e');
