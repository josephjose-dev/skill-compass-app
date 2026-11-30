// Hosted smoke profiles: fallback stays exactly as reviewed; ai mode expects the AI landing note and records
// how the Personalised section was produced (source, latency) without any student content.
const test = require('node:test');
const assert = require('node:assert/strict');

test('smoke profiles: fallback keeps its reviewed expectations and files, ai gets its own', async () => {
  const {smokeProfile} = await import('../scripts/smoke-trip.mjs');
  const fallback = smokeProfile('fallback');
  assert.equal(fallback.filePrefix, ''); assert.equal(fallback.reportFile, 'smoke.txt');
  assert.match('An AI helps write', fallback.landingForbids); assert.equal(fallback.landingRequires, null);
  const ai = smokeProfile('ai');
  assert.equal(ai.filePrefix, 'ai-'); assert.equal(ai.reportFile, 'ai-smoke.txt');
  assert.match('An AI helps write your questions', ai.landingRequires);
  assert.doesNotMatch('An AI helps write', ai.landingForbids); assert.match('demo build', ai.landingForbids);
  assert.throws(() => smokeProfile('mock'), /mode/i);
  assert.throws(() => smokeProfile(undefined), /mode/i);
});

test('AI section evidence keeps only source, model, latencies and reason status', async () => {
  const {aiSectionEvidence} = await import('../scripts/smoke-trip.mjs');
  const row = {session_id: 's', source: 'ai', fallback_reason: null, model: 'gemini-3.8-flash', generate_latency_ms: 5123,
    reason_source: null, questions: {secret: 'student content'}, written: {N7: 'text'}};
  const evidence = aiSectionEvidence({row, clientMs: 5400.4});
  assert.deepEqual(evidence, {source: 'ai', fallbackReason: null, model: 'gemini-3.8-flash', serverLatencyMs: 5123, clientLatencyMs: 5400, ok: true});
  assert.equal(aiSectionEvidence({row: {...row, source: 'fallback', fallback_reason: 'error'}, clientMs: 100}).ok, false);
  assert.doesNotMatch(JSON.stringify(evidence), /student content|text|"s"/);
});
