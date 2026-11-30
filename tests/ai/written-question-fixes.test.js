const test = require('node:test');
const assert = require('node:assert/strict');
const { payload, request, fakeStore } = require('./fixtures.js');
const { output, spend } = require('./fixtures.js');

test('safe written questions accept varied wording while still enforcing type, count and safe text', async () => {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  for (const [kind, accepted] of [['think', true], ['describe', true], ['options', false], ['count', false], ['html', false]]) {
    const generated = output(), store = fakeStore();
    generated.questions[3].text = kind === 'describe' ? 'Describe a small problem you solved recently.' : 'Think of a time you helped a friend with a phone problem. What did you try?';
    if (kind === 'options') generated.questions[3].options = generated.questions[0].options;
    if (kind === 'count') generated.questions[2] = { id: 'N4', type: 'written', text: 'Describe something you made.' };
    if (kind === 'html') generated.questions[3].text = '<script>secret</script>';
    const response = await createGenerateSectionHandler({ store, mode: 'ai', spend: spend(), log: () => {},
      gemini: async () => ({ output: generated, tokensIn: 100, tokensOut: 100 }) })(request(payload()));
    const row = await store.getAiSession((await response.json()).ai_session_id);
    assert.equal(row.source, accepted ? 'ai' : 'fallback', kind);
  }
});
