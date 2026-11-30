// Issue #34b: generation-only re-check and the audited Phase 1 source rebind.
const test = require('node:test');
const assert = require('node:assert/strict');

test('runtime evaluation hash changes when the shared English copy changes', async () => {
  const {runtimeHash} = await import('../../scripts/ai-gate-cli.mjs');
  const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
  const root = path.resolve(__dirname, '../..'), previous = process.cwd();
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'text-runtime-hash-'));
  try {
    for (const file of fs.readdirSync(root).filter(f => f.endsWith('.js'))) fs.copyFileSync(path.join(root, file), path.join(temp, file));
    for (const dir of ['scripts', 'netlify/functions', 'data/ai']) fs.cpSync(path.join(root, dir), path.join(temp, dir), { recursive: true });
    process.chdir(temp);
    const before = runtimeHash();
    const textPath = path.join(temp, 'school-text.js');
    const text = fs.readFileSync(textPath, 'utf8');
    fs.writeFileSync(textPath, text.replace('Match score: {score}%', 'Course match: {score}%'));
    assert.notEqual(runtimeHash(), before);
    fs.writeFileSync(textPath, text);
    assert.equal(runtimeHash(), before);
  } finally {
    process.chdir(previous);
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('Phase 2 may rebind a Phase 1 state only when just the generate-path sources changed', async () => {
  const {rebindPhase1} = await import('../../scripts/ai-gate-cli.mjs');
  assert.deepEqual(rebindPhase1(['netlify/functions/lib/aiSchema.mjs', 'scripts/ai-gate.mjs']), {ok: true, outside: []});
  assert.deepEqual(rebindPhase1([]), {ok: true, outside: []});
  for (const file of ['netlify/functions/reason.mjs', 'netlify/functions/lib/fallback.mjs', 'scoring.js', 'data/ai/fallback-bank.json']) {
    assert.deepEqual(rebindPhase1(['netlify/functions/lib/aiSchema.mjs', file]), {ok: false, outside: [file]});
  }
});

test('re-check sends are ledgered as their own phase and stop before the cap without a send', async () => {
  const {generatePhase, createRunBudget, summariseRecheck} = await import('../../scripts/ai-gate.mjs');
  const fixture = require('./personas-2026-10-12.json');
  const budget = createRunBudget({state: {limit: 30, sends: [{phase: 'generate', id: 'x', cost: 21, status: 200, usageKnown: true, tokensIn: 1, tokensOut: 1, retries: 0}]}});
  let calls = 0;
  const gemini = async () => {calls++; throw Error('network mock, outcome unknown');};
  const out = await generatePhase({fixture, gemini, budget, phaseName: 'recheck', stopAtCap: true});
  // 21 accounted of 30: two sends at the 4 INR reservation fit (21+4+4 = 29); a third does not (29+4 > 30 once costs stay).
  assert.equal(calls, 2);
  assert.equal(out.sessions.length, 2);
  assert.equal(out.notRun.length, 13);
  assert.deepEqual(new Set(budget.state.sends.slice(1).map(s => s.phase)), new Set(['recheck']));
  const summary = summariseRecheck({fixture, out, sends: budget.state.sends});
  assert.equal(summary.sent, 2);
  assert.equal(summary.notRun, 13);
  assert.equal(summary.valid, 0);
});

test('re-check summary reports validity percent, rejection check names and captured 429 details', async () => {
  const {summariseRecheck} = await import('../../scripts/ai-gate.mjs');
  const fixture = {personas: [{id: 'a'}, {id: 'b'}, {id: 'c'}]};
  const out = {sessions: [{source: 'ai', generate_latency_ms: 4000}, {source: 'fallback', fallback_reason: 'invalid_output', generate_latency_ms: 7000}, {source: 'fallback', fallback_reason: 'error', generate_latency_ms: 500}],
    answerPacket: {personas: [{id: 'a', ai_session_id: 0}, {id: 'b', ai_session_id: 1}, {id: 'c', ai_session_id: 2}]}, notRun: []};
  out.sessions.forEach((s, i) => s.session_id = i);
  const quota = {httpStatus: 429, status: 'RESOURCE_EXHAUSTED', message: 'x', details: [{type: 'QuotaFailure', violations: [{quotaMetric: 'm', quotaId: 'q'}]}]};
  const sends = [
    {phase: 'recheck', id: 'a', status: 200, reached: true, usageKnown: true, cost: 0.4, validatorCheck: null},
    {phase: 'recheck', id: 'b', status: 200, reached: true, usageKnown: true, cost: 0.4, validatorCheck: 'option_weights', validatorPath: 'questions[1].options[0].w'},
    {phase: 'recheck', id: 'c', status: 429, reached: false, cost: 0, providerError: quota}];
  const s = summariseRecheck({fixture, out, sends});
  assert.equal(s.sent, 3);
  assert.equal(s.valid, 1);
  assert.equal(Math.round(s.validPercent * 100) / 100, 33.33);
  assert.deepEqual(s.rejections, [{check: 'option_weights', path: 'questions[1].options[0].w', count: 1}]);
  assert.deepEqual(s.providerErrors, [{id: 'c', status: 429, detail: quota}]);
  assert.equal(s.http['429'], 1);
  assert.equal(s.http['200'], 2);
});

test('a reason re-run may change the reason path but never what generated the served sections', async () => {
  const {rebindPhase1} = await import('../../scripts/ai-gate-cli.mjs');
  assert.deepEqual(rebindPhase1(['netlify/functions/reason.mjs', 'netlify/functions/lib/noteTemplate.mjs', 'netlify/functions/lib/aiPrompt.mjs'], {rerun: true}), {ok: true, outside: []});
  assert.deepEqual(rebindPhase1(['netlify/functions/lib/aiSchema.mjs'], {rerun: true}), {ok: false, outside: ['netlify/functions/lib/aiSchema.mjs']});
  assert.deepEqual(rebindPhase1(['netlify/functions/generate-section.mjs'], {rerun: true}), {ok: false, outside: ['netlify/functions/generate-section.mjs']});
  // Without rerun the original generate-path rule is unchanged.
  assert.equal(rebindPhase1(['netlify/functions/reason.mjs']).ok, false);
});

test('a reason re-run archives the first run in the ledger and requires the Phase 1 ledger as its prefix', async () => {
  const {archiveReasonSends, ledgerHasPhase1Prefix} = await import('../../scripts/ai-gate-cli.mjs');
  const p1 = [{phase: 'probe', id: '0', cost: 1}, {phase: 'generate', id: 'a', cost: 2}];
  const state = {limit: 30, sends: [...p1, {phase: 'reason', id: 'a', cost: 3}]};
  assert.equal(ledgerHasPhase1Prefix({limit: 30, sends: p1}, state), true);
  assert.equal(ledgerHasPhase1Prefix({limit: 30, sends: [{phase: 'probe', id: '0', cost: 9}]}, state), false);
  archiveReasonSends(state);
  assert.deepEqual(state.sends.map(s => s.phase), ['probe', 'generate', 'reason-run1']);
  assert.equal(state.sends.reduce((n, s) => n + s.cost, 0), 6); // spend is never erased
});
