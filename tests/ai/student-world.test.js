// Issue #34e: every generated question sits in a Class 11-12 student's own world (owner rule).
const test = require('node:test');
const assert = require('node:assert/strict');
const {payload, request, fakeStore, output, spend} = require('./fixtures.js');

test('the generate request carries a student-world part with DON\'Ts, DOs and worked examples; earlier parts are untouched', async () => {
  const {createGenerateSectionHandler} = await import('../../netlify/functions/generate-section.mjs');
  let received;
  await createGenerateSectionHandler({store: fakeStore(), mode: 'ai', spend: spend(), log: () => {},
    gemini: async body => {received = body; return {output: output(), tokensIn: 1, tokensOut: 1};}})(request(payload()));
  const parts = received.systemInstruction.parts.map(p => p.text);
  assert.equal(parts.length, 5);
  assert.match(parts[4], /written words outweigh.*ticks/i);
  assert.match(parts[0], /^COUNSELLOR CORE/); assert.match(parts[0], /tell exactly these courses apart/);
  assert.match(parts[1], /^ID FORMAT/); assert.match(parts[2], /^VALIDATOR LIMITS/);
  const rule = parts[3];
  assert.match(rule, /^STUDENT WORLD/);
  for (const word of ['future jobs', 'workplaces', 'shifts', 'daily routines', 'five years from now', 'companies', 'taxes', 'offices']) assert.ok(rule.includes(word), word);
  for (const word of ['class', 'practicals', 'projects', 'school fest', 'sports day', 'clubs', 'friends', 'phone', 'home', 'chores', 'hobbies']) assert.ok(rule.includes(word), word);
  assert.match(rule, /this year/);
  assert.equal((rule.match(/^GOOD:/gm) || []).length, 2);
  assert.equal((rule.match(/^BAD:/gm) || []).length, 2);
  // Separation stays the point of the section.
  assert.match(rule, /still tell the close courses apart/);
  // The new part must not contain any word the validator would reject if the model copied an example.
  const {BANNED_WORDS} = await import('../../netlify/functions/lib/aiPrompt.mjs');
  const examples = rule.split('\n').filter(l => /^(GOOD|BAD):/.test(l)).filter(l => l.startsWith('GOOD')).join(' ');
  for (const w of BANNED_WORDS) assert.doesNotMatch(examples, new RegExp('\b' + w + '\b', 'i'), w);
});
