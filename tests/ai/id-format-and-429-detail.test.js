// Issue #34b: model must be told the ID format (server validator stays strict),
// and 429 quota details are captured without secrets.
const test = require('node:test');
const assert = require('node:assert/strict');
const {payload, request, fakeStore, output, spend} = require('./fixtures.js');

const QUESTION_IDS = ['N1', 'N2', 'N3', 'N7'];
const OPTION_IDS = ['N1a', 'N1b', 'N1c', 'N1d', 'N2a', 'N2b', 'N2c', 'N2d', 'N3a', 'N3b', 'N3c', 'N3d'];

test('a model that invents q1-style IDs is still rejected by the unchanged server validator', async () => {
  const {createGenerateSectionHandler} = await import('../../netlify/functions/generate-section.mjs');
  for (const rename of [
    (o) => { o.questions[0].id = 'q1'; return [o, 'question_id', 'questions[0].id']; },
    (o) => { o.questions[0].options[0].id = 'q1a'; return [o, 'option_id', 'questions[0].options[0].id']; }
  ]) {
    const [o, check, path] = rename(output());
    const events = [], store = fakeStore();
    const res = await createGenerateSectionHandler({store, mode: 'ai', spend: spend(), log: e => events.push(e),
      gemini: async () => ({output: o, tokensIn: 100, tokensOut: 100})})(request(payload()));
    const row = await store.getAiSession((await res.json()).ai_session_id);
    assert.equal(row.fallback_reason, 'invalid_output');
    const diagnosis = events.find(e => e.event === 'invalid_output_diagnosis');
    assert.deepEqual([diagnosis.check, diagnosis.path], [check, path]);
  }
});

test('the generate request states the ID format and constrains IDs with provider enums', async () => {
  const {createGenerateSectionHandler} = await import('../../netlify/functions/generate-section.mjs');
  let received;
  await createGenerateSectionHandler({store: fakeStore(), mode: 'ai', spend: spend(), log: () => {},
    gemini: async body => {received = body; return {output: output(), tokensIn: 100, tokensOut: 100};}})(request(payload()));
  const items = received.generationConfig.responseJsonSchema.properties.questions.items.properties;
  assert.deepEqual(items.id.enum, QUESTION_IDS);
  assert.deepEqual(items.options.items.properties.id.enum, OPTION_IDS);
  const prompt = received.systemInstruction.parts.map(p => p.text).join('\n');
  assert.match(prompt, /ID FORMAT/);
  assert.match(prompt, /N1, N2, N3/);
  assert.match(prompt, /N7/);
  assert.match(prompt, /N1a, N1b, N1c/);
  assert.doesNotMatch(prompt, /\bq1\b/i);
  // The provider schema may only use documented keywords; pattern is not one of them.
  assert.doesNotMatch(JSON.stringify(received.generationConfig.responseJsonSchema), /"pattern"/);
});

const KEY = 'AIzaSyMadeUpKey0123456789abcdefghijk';
function quotaBody() {
  return {error: {code: 429, status: 'RESOURCE_EXHAUSTED', message: `Resource exhausted. key=${KEY} Please try again later.`,
    details: [
      {'@type': 'type.googleapis.com/google.rpc.ErrorInfo', reason: 'RATE_LIMIT_EXCEEDED', domain: 'googleapis.com', metadata: {service: 'generativelanguage.googleapis.com'}},
      {'@type': 'type.googleapis.com/google.rpc.QuotaFailure', violations: [{
        quotaMetric: 'generativelanguage.googleapis.com/generate_content_paid_tier_input_token_count',
        quotaId: 'GenerateContentPaidTierInputTokensPerModelPerMinute',
        quotaDimensions: {model: 'gemini-3.8-flash', location: 'global'}, quotaValue: '2000000'}]},
      {'@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '31s'},
      {'@type': 'type.googleapis.com/google.rpc.Help', links: [{url: 'https://example.com/?key=' + KEY}]}
    ]}};
}

test('a 429 body is captured as bounded non-secret detail: status, quota violations, retry delay', async () => {
  const {createGemini} = await import('../../netlify/functions/lib/gemini.mjs');
  const provider = createGemini({key: KEY, sleep: async () => {}, fetchImpl: async () => Response.json(quotaBody(), {status: 429})});
  const error = await provider({}, {deadline: 0}).catch(e => e);
  assert.equal(error.status, 429);
  const d = error.detail;
  assert.equal(d.httpStatus, 429);
  assert.equal(d.status, 'RESOURCE_EXHAUSTED');
  assert.match(d.message, /Resource exhausted/);
  assert.deepEqual(d.details.map(x => x.type), ['ErrorInfo', 'QuotaFailure', 'RetryInfo', 'Help']);
  const quota = d.details.find(x => x.type === 'QuotaFailure').violations[0];
  assert.deepEqual(quota, {quotaMetric: 'generativelanguage.googleapis.com/generate_content_paid_tier_input_token_count',
    quotaId: 'GenerateContentPaidTierInputTokensPerModelPerMinute', quotaDimensions: {model: 'gemini-3.8-flash', location: 'global'}, quotaValue: '2000000'});
  assert.equal(d.details.find(x => x.type === 'RetryInfo').retryDelay, '31s');
  assert.equal(d.details.find(x => x.type === 'ErrorInfo').reason, 'RATE_LIMIT_EXCEEDED');
  assert.doesNotMatch(JSON.stringify(d), /AIza|MadeUpKey/);
});

test('the run ledger and events keep the captured 429 detail, never the key', async () => {
  const {createGemini} = await import('../../netlify/functions/lib/gemini.mjs');
  const {observedProvider, createRunBudget} = await import('../../scripts/ai-gate.mjs');
  const budget = createRunBudget(), events = [];
  const gemini = createGemini({key: KEY, sleep: async () => {}, fetchImpl: async () => Response.json(quotaBody(), {status: 429})});
  const wrapped = observedProvider(gemini, budget, 'generate', 'p1', events);
  await assert.rejects(wrapped({}, {deadline: 0, onStarted() {}, onUsage() {}}));
  const entry = budget.state.sends[0];
  assert.equal(entry.status, 429);
  assert.equal(entry.providerError.status, 'RESOURCE_EXHAUSTED');
  assert.equal(entry.providerError.details.find(x => x.type === 'QuotaFailure').violations[0].quotaId, 'GenerateContentPaidTierInputTokensPerModelPerMinute');
  assert.equal(events.find(e => e.event === 'provider_error').detail.details.find(x => x.type === 'RetryInfo').retryDelay, '31s');
  assert.doesNotMatch(JSON.stringify([budget.state, events]), /AIza|MadeUpKey/);
});

test('error bodies without details still produce a status-only detail', async () => {
  const {sanitiseProviderErrorDetail} = await import('../../netlify/functions/lib/gemini.mjs');
  assert.deepEqual(sanitiseProviderErrorDetail({}, {status: 503}), {httpStatus: 503, status: null, message: null, details: []});
  assert.deepEqual(sanitiseProviderErrorDetail({error: {status: 'UNAVAILABLE', message: 'busy', details: 'oops'}}, {status: 503}),
    {httpStatus: 503, status: 'UNAVAILABLE', message: 'busy', details: []});
});
