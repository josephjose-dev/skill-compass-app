// Ticket #55: the report page shows each Course's own reasons and the comparison; with no explain data it keeps the old line.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Scoring = require('../scoring.js');
const CATALOG = require('../catalog.js');
const Text = require('../school-text.js');

function mountReport(args) {
  const html = {}, nodes = new Map();
  const node = id => {
    if (!nodes.has(id)) nodes.set(id, { innerHTML: '', textContent: '', focus() {}, removeAttribute() {}, querySelectorAll() { return []; },
      insertAdjacentHTML(position, markup) { (html[id] ||= []).push([position, markup]); } });
    return nodes.get(id);
  };
  const context = vm.createContext({ SchoolText: Text, NoteText: require('../note-text.js'), CourseLinks: require('../course-links.js'),
    ReportData: { exams: require('../data/research/exams-after12.json'), template: Text.noteTemplate }, Scoring, SchoolContract: require('../school-contract.js'),
    window: { addEventListener() {} }, document: { title: 'x', getElementById: node, querySelector: node,
      querySelectorAll: selector => selector === '.course-result' ? [0, 1, 2].map(i => node('course' + i)) : [] } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../catalog.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../school-reasons.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../school-report.js'), 'utf8'), context);
  context.window.SchoolReport.mount(args);
  return { html, nodes };
}

function persona() {
  const s = Scoring.createSession('math', undefined, { mathsAnswer: 'yes' });
  const ratings = { m_code: 3, m_maths: 3, m_security: 2, m_design: 2, m_machines: 1, m_money: 2, m_travel: 0, m_chem: 0, m_runbiz: 1, m_people: 0 };
  for (const id of s.activities()) s.rate(id, ratings[id]);
  const choiceQuestions = s.questions(s.nextQuestions().fields[0]);
  for (const q of choiceQuestions) s.answer(q.id, [q.options[0].id]);
  return { s, ratings, choiceQuestions };
}
const courseHtml = (out, i) => out.html['course' + i].map(([, markup]) => markup).join('');

test('each Course card shows its own reasons, so the three cards do not repeat one sentence', () => {
  const { s, ratings, choiceQuestions } = persona();
  const ranking = s.result().slice(0, 3);
  const out = mountReport({ ranking, ratings: s.ratings(), explain: s.explain(3), choiceQuestions, choiceAnswers: s.answers() });
  const cards = [0, 1, 2].map(i => courseHtml(out, i));
  const lists = cards.map(card => card.match(/<ul class="why-list">[\s\S]*?<\/ul>/)?.[0]);
  assert.ok(lists.every(Boolean), 'each card has a reasons list');
  assert.equal(new Set(lists).size, 3);
  assert.ok(cards.every(card => card.includes('<h3>Why it fits</h3>')));
  assert.ok(cards.every(card => !card.includes('helped this course match your answers')), 'the shared sentence is gone');
});

test('the comparison block follows the Courses and is built from the same explain data', () => {
  const { s, ratings, choiceQuestions } = persona();
  const out = mountReport({ ranking: s.result().slice(0, 3), ratings: s.ratings(), explain: s.explain(3), choiceQuestions, choiceAnswers: s.answers() });
  const [position, block] = out.html.course2.find(([, markup]) => markup.includes('id="howCompare"'));
  assert.equal(position, 'afterend');
  assert.match(block, /<h2 id="compareHeading">How these compare<\/h2>/);
  assert.match(block, /is ahead of/);
});

test('student words and Course names are escaped when they reach the page', () => {
  const { s, choiceQuestions } = persona();
  const explain = s.explain(3);
  explain[0].parts.push({ kind: 'written', origin: 'personalised', id: 'N7', optionIds: [], quote: '<img src=x onerror=alert(1)>', points: 0.5, gap: 0 });
  const out = mountReport({ ranking: s.result().slice(0, 3), ratings: s.ratings(), explain, choiceQuestions, choiceAnswers: s.answers() });
  const all = Object.values(out.html).flat().map(([, markup]) => markup).join('');
  assert.ok(!all.includes('<img src=x'));
  assert.ok(all.includes('&lt;img src=x'));
});

test('with no explain data the old shared line still renders (AI off and no session keeps working)', () => {
  const { s } = persona();
  const out = mountReport({ ranking: s.result().slice(0, 3), ratings: s.ratings() });
  assert.match(courseHtml(out, 0), /helped this course match your answers/);
  assert.ok(!Object.values(out.html).flat().some(([, markup]) => markup.includes('howCompare')));
});

test('explain data that does not match the ranking shown is ignored', () => {
  const { s } = persona();
  const ranking = s.result().slice(0, 3);
  const out = mountReport({ ranking: [ranking[1], ranking[0], ranking[2]], ratings: s.ratings(), explain: s.explain(3) });
  assert.match(courseHtml(out, 0), /helped this course match your answers/);
});

test('the quote line is not repeated when a written change is already in the reasons', () => {
  const { s, choiceQuestions } = persona();
  const explain = s.explain(3), ranking = s.result().slice(0, 3);
  explain[0].parts.push({ kind: 'written', origin: 'personalised', id: 'N7', optionIds: [], quote: 'I rebuilt my brother laptop', points: 0.5, gap: 0 });
  const out = mountReport({ ranking, ratings: s.ratings(), explain, choiceQuestions, choiceAnswers: s.answers(),
    quotes: [{ course_id: ranking[0].id, quote: 'I rebuilt my brother laptop' }] });
  const card = courseHtml(out, 0);
  assert.equal(card.split('I rebuilt my brother laptop').length - 1, 1);
});
