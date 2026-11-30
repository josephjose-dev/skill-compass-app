// Issue #34c: fresh run on a new key. One probe send, free-tier identity stops the run, tagged run files.
const test = require('node:test');
const assert = require('node:assert/strict');

const freeTier = () => ({error: {code: 429, status: 'RESOURCE_EXHAUSTED', message: 'quota',
  details: [{'@type': 'type.googleapis.com/google.rpc.QuotaFailure', violations: [{
    quotaMetric: 'generativelanguage.googleapis.com/generate_content_free_tier_requests',
    quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier', quotaValue: '20'}]}]}});

test('a single-probe key check sends exactly one request, with no native retry and no ten-minute wait', async () => {
  const {retestKey} = await import('../../scripts/ai-gate-cli.mjs');
  const {createRunBudget} = await import('../../scripts/ai-gate.mjs');
  const {createGemini} = await import('../../netlify/functions/lib/gemini.mjs');
  let count = 0; const sleeps = [];
  const gemini = createGemini({key: 'fake', sleep: async () => {}, fetchImpl: async () => {count++; return Response.json(freeTier(), {status: 429});}});
  const budget = createRunBudget();
  const result = await retestKey({gemini, budget, events: [], sleep: async ms => sleeps.push(ms), attempts: 1, noRetry: true});
  assert.equal(count, 1); assert.deepEqual(sleeps, []); assert.equal(result.passed, false);
  assert.equal(budget.state.sends.length, 1);
  assert.match(budget.state.sends[0].providerError.details[0].violations[0].quotaId, /FreeTier/);
});

test('a free-tier quota identity anywhere in the ledger stops generation before the next send', async () => {
  const {generatePhase, createRunBudget, freeTierEvidence} = await import('../../scripts/ai-gate.mjs');
  const {createGemini} = await import('../../netlify/functions/lib/gemini.mjs');
  const fixture = require('./personas-2026-10-12.json');
  let count = 0;
  const gemini = createGemini({key: 'fake', sleep: async () => {}, fetchImpl: async () => {count++; return Response.json(freeTier(), {status: 429});}});
  const budget = createRunBudget();
  await assert.rejects(generatePhase({fixture, gemini, budget}), /free-tier/i);
  assert.ok(count <= 2); // first persona only (one native retry at most), never the second
  assert.equal(new Set(budget.state.sends.map(s => s.id)).size, 1);
  assert.equal(freeTierEvidence(budget.state.sends).length >= 1, true);
  assert.deepEqual(freeTierEvidence([{providerError: {details: [{type: 'QuotaFailure', violations: [{quotaId: 'GenerateRequestsPerMinutePerProjectPerModel'}]}]}}]), []);
});
