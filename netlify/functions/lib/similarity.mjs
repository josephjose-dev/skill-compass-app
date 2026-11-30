// Ticket #53: is a new question a near-duplicate of an earlier one? Pure; no provider, store or network.
// Overlap is the Dice coefficient of the two questions' content words: 2 x shared / (words in one + words in the
// other). A reworded or reordered copy of a question scores high; a different question set in the same school
// scene (same fest, different ask) stays below the threshold. Tested with real pairs in tests/ai/counsellor-similarity.test.js.
export const OVERLAP_THRESHOLD = 0.6;
const MIN_TOKENS = 3;
const stop = new Set(('the a an to of and or i you your is it in for with what which would why how they do does did my me we our them ' +
  'their that this these those about anything something could can have has had be are was were at on as not so if when than then ' +
  'one most more keeps rather first us tell describe time').split(' '));
// Crude plural / -ed / -ing folding so "practicals" and "practical" match; not a real stemmer.
const fold = (w) => w.replace(/(?:ing|ed|es|s)$/, (m) => (w.length - m.length >= 4 ? '' : m));
export const tokens = (text) => new Set((String(text).toLowerCase().match(/[a-z]+/g) || []).filter((w) => !stop.has(w)).map(fold));
export function overlap(a, b) {
  const x = tokens(a), y = tokens(b);
  if (!x.size || !y.size) return 0;
  return 2 * [...x].filter((w) => y.has(w)).length / (x.size + y.size);
}
export function isNearDuplicate(a, b) {
  const x = tokens(a), y = tokens(b);
  if (Math.min(x.size, y.size) < MIN_TOKENS) return x.size > 0 && x.size === y.size && [...x].every((w) => y.has(w));
  return overlap(a, b) >= OVERLAP_THRESHOLD;
}
