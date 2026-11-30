const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const Text = require('../school-text.js');

test('every AI choice has a visible optional write-your-own box and escapes its draft', () => {
  let html;
  const form = { querySelectorAll: () => [] };
  const c = vm.createContext({ window: {}, SchoolText: Text, SchoolContract: require('../school-contract.js'),
    Scoring: require('../scoring.js'), document: { getElementById: () => form } });
  vm.runInContext(fs.readFileSync('school-written.js', 'utf8'), c); c.SchoolWritten = c.window.SchoolWritten;
  vm.runInContext(fs.readFileSync('school-personalised.js', 'utf8'), c);
  c.window.SchoolPersonalised.mount({ sectionDrafts: { N1: '<script>bad()</script>' }, sectionAnswers: {} },
    { questions: [{ id: 'N1', type: 'choice', text: 'What feels right?', options: [{ id: 'N1a', text: 'Try it' }] }] },
    (title, value) => { html = value; }, () => '', () => {}, () => {}, { later: true });
  assert.match(html, /Or write your own/);
  assert.doesNotMatch(html, /hidden| disabled|<script>/);
  assert.match(html, /&lt;script&gt;/);
});

test('AI choice writing goes through the redacted 300-character Written-answer seam', async () => {
  const { validWritten, cleanWritten } = await import('../netlify/functions/lib/fallback.mjs');
  const q = { id: 'N1', type: 'choice', allowOther: true, options: [{ id: 'N1a' }] };
  const words = 'My name is Ravi Kumar. ravi@example.com 9876543210. I enjoy drawing. ' + 'x'.repeat(400);
  assert.equal(validWritten({ N1: words }, [q], { N1: ['N1a'] }), true);
  const clean = cleanWritten({ N1: words });
  assert.doesNotMatch(clean.N1, /Ravi|Kumar|example.com|9876543210/);
  assert.ok(Array.from(clean.N1).length <= 300);
});
