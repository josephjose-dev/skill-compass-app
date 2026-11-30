// Tiny stand-in for data/stream-thinking-questions.json, same shape: 6 groups x 4 questions x 3-4 options.
// Generated, not authored: the wording is test data only and is never shown to a real student.
const DIMENSIONS = ['interest', 'strength', 'values', 'work_style', 'lived_experience', 'doubt', 'admired_model'];
const GROUPS = ['bio_math', 'bio', 'math', 'pc_cs', 'commerce', 'humanities'];
function buildThinking(courses = { a: 'bca', b: 'aiml', c: 'cyber' }) {
  return { version: 'fixture-1', source: 'test fixture', groups: Object.fromEntries(GROUPS.map((group, g) => [group,
    [0, 1, 2, 3].map(i => ({ id: `T_${group}_${i + 1}`, dimension: DIMENSIONS[(i + g) % DIMENSIONS.length],
      question: `Synthetic thinking question ${i + 1} for ${group}`,
      options: [['a', courses.a, 3], ['b', courses.b, 2], ['c', courses.c, 1]].map(([letter, course, weight]) => ({
        id: `T_${group}_${i + 1}${letter}`, text: `Synthetic choice ${letter} for question ${i + 1}`, relates_to: { [course]: weight } })) }))])) };
}
module.exports = { buildThinking, DIMENSIONS, GROUPS };
