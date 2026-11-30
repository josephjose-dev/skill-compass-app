const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const { enterSchoolCode } = require('./helpers/school-code');

// 2026-11-02: the welcome landing follows the school-code screen.
async function landing(mode) {
  const nodes = new Map();
  const node = id => { if (!nodes.has(id)) nodes.set(id, { innerHTML: '', value: '', textContent: '', removeAttribute() {}, focus() {}, setAttribute() {} }); return nodes.get(id); };
  const page = vm.createContext({ SkillCompassConfig: { aiMode: mode }, window: { scrollTo() {} },
    document: { getElementById: node }, SchoolContract: require('../school-contract.js'), AbortSignal, performance,
    fetch: async () => ({ ok: true, json: async () => ({ active: true }) }),
    SchoolText: require('../school-text.js') });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../ai-mode.js'), 'utf8'), page);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../school-quiz.js'), 'utf8'), page);
  await enterSchoolCode(node);
  return node('quizMain').innerHTML;
}
test('landing has exactly one Start after How it works and the complete privacy note', async () => {
  const html = await landing('fallback');
  assert.equal((html.match(/id="start"/g) || []).length, 1);
  assert.ok(html.indexOf('id="start"') > html.indexOf('so we can improve the questions.'));
  assert.ok(html.indexOf('landing-privacy') > html.indexOf('How it works'));
  assert.match(html, /<button[^>]*id="start"[^>]*>Start<\/button>/);
  assert.doesNotMatch(html, /demo/i);
});
test('landing AI disclosure matches the deployment mode, with no dangling "It" in fallback', async () => {
  const sentence = ' An AI helps write your questions and your note. It never sees who you are.';
  const live = await landing('ai');
  assert.match(live, /improve the questions\. An AI helps write your questions and your note\. It never sees who you are\./);
  for (const mode of ['fallback', 'invalid', undefined]) {
    const fallback = await landing(mode);
    assert.doesNotMatch(fallback, /An AI helps/);
    assert.doesNotMatch(fallback, /It never sees/);
    assert.match(fallback, /so we can improve the questions\.<\/p>/);
    assert.equal(live.replace(sentence, ''), fallback);
  }
  assert.equal(live.split(sentence).length - 1, 1);
});
