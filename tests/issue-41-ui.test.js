const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const Text = require('../school-text');
const CATALOG = require('../catalog');
const Scoring = require('../scoring');
const StreamListsData = require('../stream-lists-data');
const { enterSchoolCode } = require('./helpers/school-code');
function journey() {
  const nodes = new Map();
  const node = id => {
    if (!nodes.has(id)) nodes.set(id, { innerHTML: '', value: '', textContent: '', focus() {}, removeAttribute() {},
      querySelectorAll: selector => selector === '[data-combination]' ? ['bio_math', 'cs_math', 'bio', 'commerce_maths', 'commerce_ca', 'humanities'].map(id => node('combo-' + id)) : selector === '[data-stream-fit]' ? ['yes', 'partly', 'no'].map(id => node('stream-fit-' + id)) : [] });
    return nodes.get(id);
  };
  ['bio_math', 'cs_math', 'bio', 'commerce_maths', 'commerce_ca', 'humanities'].forEach(id => { node('combo-' + id).dataset = { combination: id }; });
  ['yes', 'partly', 'no'].forEach(id => { node('stream-fit-' + id).dataset = { streamFit: id }; });
  const context = vm.createContext({ SchoolText: Text, CATALOG, Scoring: require('../scoring'), StreamListsData,
    SchoolContract: require('../school-contract'), SkillCompassAiMode: { resolve: () => 'fallback' },
    document: { getElementById: node }, window: { scrollTo() {} },
    URLSearchParams, location: { search: '' }, AbortSignal, performance,
    FormData: class { constructor(data) { this.data = data; } get(k) { return this.data[k] || null; } getAll(k) { return this.data[k] || []; } },
    fetch: async () => ({ ok: true, json: async () => ({ active: true }) }) });
  for (const file of ['../school-written', '../school-plans', '../school-section', '../school-plan-screen', '../school-personalised', '../school-report']) {
    try { vm.runInContext(fs.readFileSync(require.resolve(file), 'utf8'), context); Object.assign(context, context.window); } catch { /* not needed by these screens */ }
  }
  vm.runInContext(fs.readFileSync(require.resolve('../school-quiz'), 'utf8'), context);
  return { node, html: () => node('quizMain').innerHTML };
}
const pick = (j, id) => j.node('combo-' + id).onclick();
test('promise precedes first question; reselecting the same subjects preserves ratings', async () => {
  const j = journey(); await enterSchoolCode(j.node); await j.node('start').onclick();
  assert.ok(j.html().includes('This is anonymous. We never ask your name, phone or email, and no one at your school can see your answers.'));
  j.node('promiseContinue').onclick(); j.node('class12').onclick(); pick(j, 'commerce_maths');
  j.node('subjects').onsubmit({ preventDefault() {}, target: { strongest: ['accountancy'], enjoyed: 'economics' } });
  j.node('stream-fit-no').onclick();
  j.node('ratings').onchange({ target: { name: 'c_code', value: '3' } });
  j.node('back').onclick(); j.node('back').onclick(); j.node('back').onclick();
  pick(j, 'commerce_maths');
  j.node('subjects').onsubmit({ preventDefault() {}, target: { strongest: ['accountancy'], enjoyed: 'economics' } });
  j.node('stream-fit-no').onclick();
  assert.match(j.html(), /name="c_code" value="3" checked/);
});
test('Maths is never asked separately: it comes from the subjects', async () => {
  for (const id of ['bio_math', 'cs_math', 'bio', 'commerce_maths', 'commerce_ca', 'humanities']) {
    const j = journey(); await enterSchoolCode(j.node); await j.node('start').onclick(); j.node('promiseContinue').onclick();
    j.node('class12').onclick(); pick(j, id);
    assert.ok(!j.html().includes('Did you take Maths?'), id);
    assert.equal(j.html().includes('value="maths"'), Scoring.SUBJECT_COMBINATIONS[id].includes('maths'), id);
  }
});
test('the enjoyed subject is optional, and an empty choice is saved as no answer', async () => {
  const j = journey(); await enterSchoolCode(j.node); await j.node('start').onclick(); j.node('promiseContinue').onclick();
  j.node('class12').onclick(); pick(j, 'bio');
  j.node('subjects').onsubmit({ preventDefault() {}, target: { strongest: ['biology'], enjoyed: '' } });
  j.node('stream-fit-yes').onclick();
  assert.match(j.html(), /id="treeForm"/);
});
test('stream-fit-yes routes to treeForm for core combinations with deep-dive tree', async () => {
  const j = journey(); await enterSchoolCode(j.node); await j.node('start').onclick(); j.node('promiseContinue').onclick();
  j.node('class12').onclick(); pick(j, 'commerce_maths');
  j.node('subjects').onsubmit({ preventDefault() {}, target: { strongest: ['accountancy'], enjoyed: 'economics' } });
  j.node('stream-fit-yes').onclick();
  assert.match(j.html(), /id="treeForm"/);
});
