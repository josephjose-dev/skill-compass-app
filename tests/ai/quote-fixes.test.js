const test = require('node:test');
const assert = require('node:assert/strict');
const { payload, request, fakeStore } = require('./fixtures.js');
const { output, spend } = require('./fixtures.js');

test('extra Course evidence needs three words or fifteen characters, as well as a genuine matching span', async () => {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  for (const [quote, accepted] of [['I', false], ['a', false], ['like scores', false], ['I like a', true], ['patternmatching', true]]) {
    const body = payload(), id = Object.keys(body.answers)[0], store = fakeStore(), events = [];
    body.answers[id] = 'other'; body.written[id] = 'I like a patternmatching task and I like scores';
    const generated = output(); generated.labels[id] = 'genuine';
    generated.extra_courses = [{ course_id: 'stats', answer_id: id, quote }];
    const response = await createGenerateSectionHandler({ store, mode: 'ai', spend: spend(), log: e => events.push(e),
      gemini: async () => ({ output: generated, tokensIn: 100, tokensOut: 100 }) })(request(body));
    const row = await store.getAiSession((await response.json()).ai_session_id);
    assert.equal(row.source, 'ai'); assert.equal(row.extra_courses.length, accepted ? 1 : 0, quote);
    assert.equal(events.some(e => e.event === 'extra_course_dropped'), !accepted, quote);
  }
});
