const test = require('node:test');
const assert = require('node:assert/strict');
const { payload, request, fakeStore } = require('./fixtures.js');

test('generation storage 503 logs only the error name, without message, stack or student text', async () => {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  for (const method of ['consumeSubmitLimit', 'getSchool', 'insertAiSession']) {
    const events = [], body = payload(); body.school_code = 'TEST-SCH';
    const store = { ...fakeStore(), [method]: async () => { throw new TypeError('Ravi secret message ravi@example.com'); } };
    const response = await createGenerateSectionHandler({ store, log: e => events.push(e) })(request(body));
    assert.equal(response.status, 503);
    assert.deepEqual(events, [{ event: 'generation_storage_error', name: 'TypeError' }], method);
    assert.doesNotMatch(JSON.stringify(events) + await response.text(), /Ravi|secret|example|stack/);
  }
});
