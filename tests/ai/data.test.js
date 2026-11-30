const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const CATALOG = require('../../catalog.js');
const Scoring = require('../../scoring.js');
const bank = require('../../data/ai/fallback-bank.json');
const lines = require('../../data/ai/course-oneliners.json').oneliners;
const templates = require('../../school-text.js').noteTemplate;
const ids = new Set(CATALOG.COURSES.map((c) => c.id));
const tieTexts = Object.values(CATALOG.TIEBREAKERS).flat().flatMap((q) => [q.question, ...q.options.map((o) => o.text)]);
// Function words do not carry a question's meaning. Similarity uses Jaccard
// overlap (shared meaningful tokens / union); exact text copies are checked separately.
const stop = new Set('the a an to of and or i you your is it in for with what which would why how they do does did my me we our them their that this these those about anything something could can have has had be are was were at on as not so if'.split(' '));
const words = (s) => new Set(s.toLowerCase().match(/[a-z]+/g)?.filter((w) => !stop.has(w)) || []);
function noRepeat(text) {
  const a = words(text);
  for (const tie of tieTexts) {
    assert.notEqual(text.toLowerCase(), tie.toLowerCase());
    const b = words(tie);
    const overlap = [...a].filter((w) => b.has(w)).length;
    assert.ok(overlap / Math.max(new Set([...a, ...b]).size, 1) < 0.6, `Repeats Tie-breaker: ${text} / ${tie}`);
  }
}

test('all authored Course IDs exist, every catalog Course is covered and bank limits stay valid', () => {
  assert.deepEqual(new Set(Object.keys(lines)), ids);
  const covered = new Set();
  // Recursively visit Course ID containers, including future data/ai JSON files.
  function visit(value) {
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      if (['w', 'oneliners'].includes(key)) for (const id of Object.keys(child)) assert.ok(ids.has(id), id);
      if (['courses', 'course_ids'].includes(key)) for (const id of child) assert.ok(ids.has(id), id);
      if (['course_id', 'courseId'].includes(key)) assert.ok(ids.has(child), child);
      visit(child);
    }
  }
  for (const file of fs.readdirSync(path.join(__dirname, '../../data/ai')).filter((f) => f.endsWith('.json'))) {
    visit(JSON.parse(fs.readFileSync(path.join(__dirname, '../../data/ai', file), 'utf8')));
  }
  for (const cluster of bank.clusters) {
    cluster.courses.forEach((id) => covered.add(id));
    assert.equal(cluster.choice.length, 6);
    for (const q of cluster.choice) {
      assert.match(q.id, /^N[0-9a-z]{1,6}$/);
      assert.ok(q.text.length <= 160);
      assert.ok(q.options.length >= 3 && q.options.length <= 4);
      noRepeat(q.text);
      for (const o of q.options) {
        noRepeat(o.text);
        assert.ok(o.text.length <= 100);
        assert.ok(Object.keys(o.w).length <= 2);
        for (const [id, w] of Object.entries(o.w)) {
          assert.ok(ids.has(id) && cluster.courses.includes(id));
          assert.ok(Number.isInteger(w) && w >= 0 && w <= 3);
        }
        assert.doesNotMatch(o.text, /\b(secretly|alongside|guarantee|freelance|professional|stressful|preparation)\b/i);
      }
    }
  }
  assert.deepEqual(covered, ids);
});

test('every cluster with enough eligible Courses serves the first 3 usable questions, then N0/N7/N8', async () => {
  const { buildFallback } = await import('../../netlify/functions/lib/fallback.mjs');
  let combinations = 0;
  for (const { id: group } of CATALOG.SUBJECT_GROUPS) {
    const eligible = Scoring.eligibleCourses(group);
    for (const cluster of bank.clusters) {
      const clusterIds = cluster.courses.filter((id) => eligible.includes(id));
      if (clusterIds.length < 2) continue;
      const ranked = [...clusterIds, ...eligible.filter((id) => !clusterIds.includes(id))]
        .map((id, i) => ({ id, pct: i < clusterIds.length ? 100 - i : 30 - i }));
      const section = buildFallback(ranked, group);
      const expected = cluster.choice.filter((q) => q.options.filter((o) => Object.entries(o.w)
        .some(([id, w]) => eligible.includes(id) && w > 0)).length >= 2).slice(0, 3);
      assert.equal(expected.length, 3, `${group}/${cluster.id} lacks enough questions`);
      assert.deepEqual(section.questions.slice(0, 3).map((q) => q.text), expected.map((q) => q.text), `${group}/${cluster.id}`);
      assert.deepEqual(section.questions.map((q) => q.type), ['choice', 'choice', 'choice', 'choice', 'written', 'written']);
      assert.equal(section.questions[4].text, cluster.written[0].text);
      const courseOptions = section.questions[3].options.filter((o) => Object.keys(o.w).length);
      const outside = courseOptions.filter((o) => !cluster.courses.includes(Object.keys(o.w)[0]));
      assert.equal(outside.length >= Math.min(2, eligible.length - clusterIds.length), true);
      assert.ok(courseOptions.length <= 4);
      for (const o of courseOptions) assert.equal(o.text, lines[Object.keys(o.w)[0]]);
      for (const q of section.questions) {
        noRepeat(q.text);
        for (const o of q.options || []) for (const id of Object.keys(o.w)) assert.ok(eligible.includes(id));
      }
      combinations++;
    }
  }
  assert.ok(combinations >= 20);
});

test('approved clear/close template variants stay 80–120 words, including sparse ratings and catalog extremes', async () => {
  const { templateNote } = await import('../../netlify/functions/lib/noteTemplate.mjs');
  for (const { id: group } of CATALOG.SUBJECT_GROUPS) {
    const eligible = Scoring.eligibleCourses(group);
    const activities = CATALOG.ACTIVITIES.filter((a) => Scoring.activitySet(group).includes(a.id))
      .sort((a, b) => a.label.split(/\s+/).length - b.label.split(/\s+/).length);
    const ratingCases = [{}, { [activities[0].id]: 3 },
      Object.fromEntries(activities.slice(0, 2).map((a) => [a.id, 3])),
      Object.fromEntries(activities.slice(-2).map((a) => [a.id, 3]))];
    for (const c1 of eligible) for (const c2 of eligible.filter((id) => id !== c1)) {
      for (const c3 of eligible.filter((id) => id !== c1 && id !== c2)) for (const gap of [5, 6]) {
        for (const ratings of ratingCases) {
          const { note } = templateNote([{ id: c1, pct: 100 }, { id: c2, pct: 100 - gap }, { id: c3, pct: 90 }], ratings);
          const count = note.split(/\s+/).length;
          assert.ok(count >= 80 && count <= 120, `${group}/${c1}/${c2}/${c3}/${gap}: ${count}`);
          assert.ok(note.endsWith(templates.closing));
        }
      }
    }
  }
});
