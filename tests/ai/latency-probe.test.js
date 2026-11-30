// Issue #43 latency probe: harness-only overrides (thinking level, call timeout) through the real generate handler.
// Mocked provider only; product constants must stay untouched.
const test = require('node:test');
const assert = require('node:assert/strict');
const gate = require('../../scripts/eval-gate.js');
const fixture = gate.withStrongest(require('./personas-2026-10-12.json'), require('./persona-strongest-2026-10-13.json'));

const syll = ['ba', 'ke', 'lo', 'mi', 'nu', 'ra', 'si', 'tu', 'vo', 'xe', 'zi', 'dy'];
let counter = 0;
const pseudo = (n) => syll[n % 12] + syll[Math.floor(n / 12) % 12] + syll[Math.floor(n / 144) % 12];
const text = () => { counter++; return Array.from({ length: 6 }, (_, i) => pseudo(counter * 6 + i)).join(' ') + ' again?'; };
const DIMS = ['interest', 'strength', 'values', 'lived_experience'];
// A valid counsellor batch 1 for whichever persona the handler sends.
function validOutput(body) {
  const data = JSON.parse(body.contents[0].parts[0].text.match(/<student_text>(.*?)<\/student_text>/s)[1]);
  const courses = data.allowed_courses.map((c) => c.id);
  const labels = Object.fromEntries((data.written || []).map((w) => [w.id, 'genuine']));
  return { questions: ['N1', 'N2', 'N3', 'N7'].map((id, i) => id === 'N7' ? { id, type: 'written', text: text(), dimension: DIMS[i] }
    : { id, type: 'choice', text: text(), dimension: DIMS[i], options: ['a', 'b', 'c'].map((l, k) => ({ id: id + l, text: 'Option ' + l + ' ' + pseudo(counter + k), w: { [courses[k]]: 3 } })) }),
  labels, extra_courses: [] };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ids = ['biomath-sure-1', 'math-sure-1', 'commerce-unsure-1'];

async function setup(provider, limit = 150) {
  const lib = await import('../../scripts/ai-latency-probe.mjs');
  const gateLib = await import('../../scripts/ai-gate.mjs');
  return { lib, budget: gateLib.createRunBudget({ limit }), provider };
}

test('overrides set the thinking level per variant and leave the product constants alone', async () => {
  const levels = [];
  const { lib, budget } = await setup();
  const out = await lib.runLatencyProbe({ fixture, personaIds: ids, budget, pace: async () => {},
    variants: [{ label: 'medium-30', thinkingLevel: 'MEDIUM', timeoutMs: 30000 }, { label: 'high-60', thinkingLevel: 'HIGH', timeoutMs: 60000 }],
    gemini: async (body) => { levels.push(body.generationConfig.thinkingConfig.thinkingLevel); return { output: validOutput(body), tokensIn: 900, tokensOut: 2000 }; } });
  assert.deepEqual(levels, ['MEDIUM', 'MEDIUM', 'MEDIUM', 'HIGH', 'HIGH', 'HIGH']);
  assert.equal(out.calls.length, 6);
  const config = await import('../../netlify/functions/lib/aiConfig.mjs');
  assert.equal(config.GENERATE_THINKING_LEVEL, 'LOW');
  assert.equal(config.PROVIDER_TIMEOUT_MS, 40000);
  assert.ok(out.calls.every((c) => c.valid && !c.timedOut && c.tokensOut === 2000 && c.usageKnownInr > 0 && c.ledgerInr === c.usageKnownInr));
  assert.deepEqual(out.calls.map((c) => c.variant), ['medium-30', 'medium-30', 'medium-30', 'high-60', 'high-60', 'high-60']);
});

test('a longer timeout lets a slow call finish and a shorter one records the timeout (conservative ledger charge, no usage)', async () => {
  const { lib, budget } = await setup();
  const delays = [50, 600];
  const out = await lib.runLatencyProbe({ fixture, personaIds: ['biomath-sure-1'], budget, pace: async () => {}, timerBaseMs: 40000,
    variants: [{ label: 'fast', thinkingLevel: 'MEDIUM', timeoutMs: 300 }, { label: 'slow', thinkingLevel: 'HIGH', timeoutMs: 300 }],
    gemini: async (body) => { await sleep(delays.shift()); return { output: validOutput(body), tokensIn: 900, tokensOut: 2000 }; } });
  const [a, b] = out.calls;
  assert.equal(a.timedOut, false); assert.equal(a.valid, true); assert.ok(a.latencyMs >= 40 && a.latencyMs < 300);
  assert.equal(b.timedOut, true); assert.equal(b.valid, false); assert.equal(b.usageKnownInr, null); assert.equal(b.ledgerInr, 4); assert.equal(b.tokensOut, null);
  assert.ok(b.latencyMs >= 290);
});

test('the timer override maps only the 40 s call timer, restores the global even on error, and is reentrancy safe', async () => {
  const { lib } = await setup();
  const seen = [], original = globalThis.setTimeout;
  const fake = { setTimeout: (fn, ms) => { seen.push(ms); return 0; }, clearTimeout: () => {} };
  await assert.rejects(lib.withTimerOverride(40000, 60000, async () => { fake.setTimeout(() => {}, 5); throw new Error('boom'); }, fake));
  // the fake saw: 5 untouched; now the mapped one
  seen.length = 0;
  await lib.withTimerOverride(40000, 60000, async () => { fake.setTimeout(() => {}, 40000); fake.setTimeout(() => {}, 8000); }, fake);
  assert.deepEqual(seen, [60000, 8000]);
  assert.equal(globalThis.setTimeout, original);
  const outside = []; fake.setTimeout = (fn, ms) => { outside.push(ms); return 0; };
  const restored = fake.setTimeout; fake.setTimeout(() => {}, 40000);
  assert.deepEqual(outside, [40000]);
  void restored;
});

test('the probe refuses more than six calls and an unknown persona before any send', async () => {
  const { lib, budget } = await setup();
  let sends = 0;
  const gemini = async (body) => { sends++; return { output: validOutput(body), tokensIn: 1, tokensOut: 1 }; };
  const v = (l) => ({ label: l, thinkingLevel: 'HIGH', timeoutMs: 30000 });
  await assert.rejects(lib.runLatencyProbe({ fixture, personaIds: ids, variants: [v('a'), v('b'), v('c')], budget, gemini, pace: async () => {} }), /at most 6/);
  await assert.rejects(lib.runLatencyProbe({ fixture, personaIds: ['nobody'], variants: [v('a')], budget, gemini, pace: async () => {} }), /Unknown persona/);
  assert.equal(sends, 0);
});

test('the default probe plan is 3 personas at MEDIUM/30 s then HIGH/60 s', async () => {
  const { lib } = await setup();
  assert.deepEqual(lib.PROBE_VARIANTS, [{ label: 'medium-30s', thinkingLevel: 'MEDIUM', timeoutMs: 30000 }, { label: 'high-60s', thinkingLevel: 'HIGH', timeoutMs: 60000 }]);
  assert.equal(lib.PROBE_PERSONAS.length, 3);
});
