// Simple pilot patterns, not a general-purpose detector of personal information.
import SchoolContract from '../../../school-contract.js';

// Malayalam has no capitalisation cue. These are bounded introduction heuristics:
// 1–4 name words after ente peru / എന്റെ പേര് or inside njan … aanu / ഞാൻ … ആണ്.
// Whole recognized predicates and degree abbreviations are protected, but this vocabulary
// cannot distinguish every name from ordinary prose. Bare names, novel spelling,
// longer names and introductions outside these phrases are not reliably caught.
// Emails accept Unicode letters/marks/digits; phones accept >=10 Unicode digits
// with spaces, hyphens, parentheses, dots, slashes, commas or zero-width separators.
const ordinaryWords = new Set(('student happy good interested teacher vidyarthi vidyarthini santhosham ' +
  'coding maths math science padikkan ishtam ' +
  'വിദ്യാർത്ഥി വിദ്യാർഥി വിദ്യാർത്ഥിനി അധ്യാപകൻ സന്തോഷവാൻ സന്തോഷവതി സന്തോഷം ഗണിതം പഠിക്കാൻ ഇഷ്ടം ബി ടെക് കോം').split(' '));
// Degree abbreviations only: catalog label tokens such as Dev are also names.
const courseWords = new Set(['bca', 'bba', 'b.tech', 'b.com', 'b.sc', 'm.tech', 'ba', 'b.a']);
const nameWord = String.raw`(?!(?:എനിക്ക്|ഞാൻ|ആണ്|ആണു|enikku|njan|aanu|anu|aan|and|is)(?![\p{L}\p{M}\u200C\u200D]))[\p{L}\p{M}\u200C\u200D]+(?:\.[\p{L}\p{M}\u200C\u200D]+)*\.?(?![\p{L}\p{M}\u200C\u200D])`;
// A prior handler scrubber may already have removed a two-part name. Continue
// through its marker so a remaining surname is not left behind.
const nameToken = `(?:\\[removed\\]|${nameWord})`;
const nameWords = `${nameToken}(?:[ \\t]+${nameToken}){0,3}`;
const namedIntroduction = new RegExp(`(?<![\\p{L}\\p{M}])(?:എന്റെ\\s+(?:പേര്|പേരാണ്)|ente\\s+(?:peru|per|name))(?:\\s*:\\s*|\\s+)(${nameWords})`, 'giu');
const selfIntroduction = new RegExp(`(?<![\\p{L}\\p{M}])(?:ഞാൻ|njan)\\s+(${nameWords})\\s+(?:ആണ്|ആണു|aanu|anu|aan)(?![\\p{L}\\p{M}])`, 'giu');
const protectedWord = word => ordinaryWords.has(word.toLowerCase().replace(/\.$/, '')) ||
  courseWords.has(word.toLowerCase().replace(/\.$/, ''));
const removeIntroduction = (span, name) => name.split(/\s+/).every(protectedWord) ? span : '[removed]';
const removeNamedIntroduction = (span, name) => {
  const words = [...name.matchAll(/\S+/g)];
  // A Course word inside a name never exempts it. Preserve only an ordinary tail.
  const ordinary = words.findIndex((word, index) => index > 0 &&
    index < words.length - 1 && /^(?:ishtam|ഇഷ്ടം)$/iu.test(words.at(-1)[0]) &&
    ordinaryWords.has(word[0].toLowerCase()) && words.slice(index).every(w => protectedWord(w[0])));
  if (ordinary < 0) return '[removed]';
  // Preserve the interest after a name, rather than exempting the whole span.
  const previous = words[ordinary - 1];
  return '[removed]' + name.slice(previous.index + previous[0].length);
};
export function redact(text, { preserveLength = false } = {}) {
  // Storage/AI keeps bounded work and a 300-point cap; exports preserve full text.
  const bounded = preserveLength ? text : Array.from(text).slice(0, 1000).join('');
  // NFC alone does not compose the old consonant + virama + ZWJ chillus.
  const normalised = bounded.normalize('NFC')
    .replace(/[ണനരലളക]\u0D4D\u200D/gu, chillu => ({
      'ണ': 'ൺ', 'ന': 'ൻ', 'ര': 'ർ', 'ല': 'ൽ', 'ള': 'ൾ', 'ക': 'ൿ'
    })[chillu[0]])
    .replace(/ൻ(?:്റ|റ)/gu, 'ന്റ');
  const redacted = normalised
    // Start only at a token boundary: otherwise a failed long address/domain
    // retries the whole suffix at every character (quadratic on export text).
    .replace(/(?<![\p{L}\p{M}\p{N}._%+-])[\p{L}\p{M}\p{N}._%+-]+[@＠][\p{L}\p{M}\p{N}.-]+\.[\p{L}\p{M}]{2,}/gu, '[removed]')
    .replace(/\b(?:https?:\/\/|www\.)[^\s<>]+/gi, '[removed]')
    // Lowercase TLDs distinguish bare domains from Course abbreviations like B.Tech.
    .replace(/(?<![A-Za-z0-9.-])(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[a-z]{2,63}\b(?:[/?#][^\s<>]*)?/g, '[removed]')
    .replace(/\+?\p{Nd}(?:[\s().,/\-\u200B-\u200D\uFEFF]*\p{Nd}){9,}/gu, '[removed]')
    .replace(namedIntroduction, removeNamedIntroduction)
    .replace(selfIntroduction, removeIntroduction)
    .replace(new RegExp(`\\b(?:my name is|naan|name:)\\s+${nameWords}`, 'giu'), '[removed]')
    .replace(/\b[iI] [aA][mM]\s+(?![iI]nterested\b)(?:\[removed\]|[\p{Lu}\p{Script=Malayalam}][\p{L}\p{M}\u200C\u200D]*)(?:[ \t]+(?:\[removed\]|[\p{Lu}\p{Script=Malayalam}][\p{L}\p{M}\u200C\u200D]*)){0,3}/gu, '[removed]')
    .replace(/\b[iI]['\u2019][mM]\s+(?![iI]nterested\b)(?:\[removed\]|[\p{Lu}\p{Script=Malayalam}][\p{L}\p{M}\u200C\u200D]*)(?:[ \t]+(?:\[removed\]|[\p{Lu}\p{Script=Malayalam}][\p{L}\p{M}\u200C\u200D]*)){0,3}/gu, '[removed]');
  return preserveLength ? redacted : Array.from(redacted.trim()).slice(0, SchoolContract.writtenAnswerLimit).join('');
}
