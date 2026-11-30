const fs = require('node:fs');
const C = require('../catalog.js');
const S = require('../scoring.js');
const lines = ['# HANDOFF-21 / #21 fixed-choice coverage', '', 'Local authored catalog inspection, 2026-10-11. No wording or weights changed.', '', 'Method: for each Subject group, union all visible fixed choice questions across all Fields. A Course is covered when at least one visible option has a positive weight for it. Activities can still cover a Course absent from choices. A single student only sees their shortlisted/picked Fields; this is a bank audit, not a claim that everyone sees every Course.', '', '| Subject group | Eligible Courses | Covered by choices | Missing | Visible questions |', '|---|---:|---:|---|---:|'];
const detail = [];
const reach = [];
for (const group of C.SUBJECT_GROUPS) {
  const session = S.createSession(group.id);
  const eligible = session.eligibleCourses();
  const covered = new Set();
  let count = 0;
  const fields = [];
  for (const {id:field} of C.FIELD_PICKER.options) {
    const questions = session.questions(field);
    count += questions.length;
    const ids = new Set();
    for (const q of questions) for (const o of q.options) for (const [id,w] of Object.entries(o.w || {})) if (w > 0 && eligible.includes(id)) { covered.add(id); ids.add(id); }
    if (questions.length) fields.push(`${field}: ${questions.map(q => q.id).join(', ')} (${ids.size} Courses)`);
  }
  const missing = eligible.filter(id => !covered.has(id));
  lines.push(`| ${group.label} | ${eligible.length} | ${covered.size} | ${missing.join(', ') || 'None'} | ${count} |`);
  detail.push(`- ${group.label} bank union: ${fields.join('; ')}.`);
  // Concrete reachable routing: equal Like it ratings cause the real Field picker.
  for (const id of session.activities()) session.rate(id, 2);
  const route = session.nextQuestions();
  for (const { id: field } of route.pickerOptions || []) {
    const questions = session.questions(field);
    const reached = new Set();
    for (const q of questions) for (const o of q.options) for (const [id, w] of Object.entries(o.w || {})) {
      if (w > 0 && eligible.includes(id)) reached.add(id);
    }
    const missed = eligible.filter(id => !reached.has(id));
    reach.push(`| ${group.label} | ${field} | ${eligible.length} | ${reached.size} | ${missed.length} | ${missed.length >= eligible.length / 2 ? 'FLAG: misses at least half' : 'Below half'} |`);
  }
}
lines.push('', ...detail, '', '## Per-student picked-Field reach', '',
  'The bank union above is not per-student coverage. With every Activity rated Like it (2), the actual session presents a Field picker. The following are all its reachable choices. Each student then sees only the chosen Field questions, not the union. Covered means a positive fixed-option weight, not a semantic assessment of the wording or an assurance about final rankings.', '',
  '| Subject group | Picked Field | Eligible Courses | Reached by choices | Missed | Owner flag |',
  '|---|---|---:|---:|---:|---|', ...reach, '',
  'OWNER FLAG Q-022: every Subject group has reachable picked-Field paths whose fixed questions miss at least half its eligible Courses. Biology and Maths reaches only 7/28 through tech or 6/28 through health; those paths miss 21 or 22 eligible Courses respectively. A student picking tech receives no health Field questions, and vice versa. The earlier 100% bank-union result cannot establish the spec\'s medical-and-engineering breadth for an individual student.', '',
  'Activity ratings still score eligible Courses, and other rating patterns can shortlist multiple Fields. This audit does not claim those Courses are ineligible or cannot rank, and it does not enumerate all rating combinations. The owner/coordinator must decide whether to broaden routing or wording in a separate approved ticket. No questions, routing or weights are rewritten here.', '',
  'Browser evidence separately exercises every picker Field for all five Subject groups and requires an Other control for every served fixed choice.');
fs.writeFileSync(require('node:path').join(require('node:os').tmpdir(), 'issue-21-coverage.md'), lines.join('\n') + '\n');
console.log(lines.join('\n'));
