// Issue #43: round-based live experiment harness ("counsellor" vs "ten"). Mocked provider only; no network.
const test = require('node:test');
const assert = require('node:assert/strict');

const gate = require('../../scripts/eval-gate.js');
const base = require('./personas-2026-10-12.json');
const strongest = require('./persona-strongest-2026-10-13.json');
const fixture = gate.withStrongest(base, strongest);

const topics = ['a poster for the school fest', 'a scoreboard for sports day', 'a map for the class trip', 'a quiz for the science club',
  'a budget for the farewell', 'a playlist for the annual day', 'a photo wall for the library', 'a phone guide for a grandparent'];
let counter = 0;
// Counsellor mode checks near-duplicates and dimensions, so every made-up question gets its own words and a dimension.
const syll = ['ba', 'ke', 'lo', 'mi', 'nu', 'ra', 'si', 'tu', 'vo', 'xe', 'zi', 'dy'];
const pseudo = (n) => syll[n % 12] + syll[Math.floor(n / 12) % 12] + syll[Math.floor(n / 144) % 12] + syll[Math.floor(n / 1728) % 12];
const uniqueText = () => { counter++; return Array.from({ length: 6 }, (_, i) => pseudo(counter * 6 + i)).join(' ') + ' again?'; };
const DIMS = ['interest', 'strength', 'values', 'work_style', 'lived_experience', 'doubt', 'admired_model'];

// A made-up provider that follows the schema it is given: ids come from the provider schema's enums.
function mockGemini({ moreAfterFirst = true, secondBatch = { choice: 2, written: 0 }, calls = [], failWith = null } = {}) {
  return async (body) => {
    calls.push(body);
    if (failWith) { const e = new Error('mock ' + failWith); e.status = failWith; throw e; }
    const data = JSON.parse(body.contents[0].parts[0].text.match(/<student_text>(.*?)<\/student_text>/s)[1]);
    const schema = body.generationConfig.responseJsonSchema;
    if (!schema.properties.questions) {
      return { tokensIn: 400, tokensOut: 200, output: { labels: Object.fromEntries(data.label_answer_ids.map(id => [id, 'genuine'])), adjustments: [],
        note: require('./fixtures.js').plainNote } };
    }
    const enumIds = schema.properties.questions.items.properties.id.enum;
    const courses = data.allowed_courses.map(c => c.id);
    const labels = Object.fromEntries((data.written || []).map(w => [w.id, 'genuine']));
    const isChoice = id => /^N[123]$/.test(id) || /c\d+$/.test(id);
    let ids = enumIds;
    const legacy = enumIds.includes('N1'), later = !legacy && enumIds.some(id => /^Nb[23]/.test(id));
    if (later) {
      const cs = enumIds.filter(isChoice).slice(0, secondBatch.choice), ws = enumIds.filter(id => !isChoice(id)).slice(0, secondBatch.written);
      ids = [...cs, ...ws];
    }
    const withDim = !!schema.properties.questions.items.properties.dimension;
    const questions = ids.map((id, qi) => {
      counter++;
      const dim = withDim ? { dimension: DIMS[(qi + (later ? 3 : 0)) % DIMS.length] } : {};
      if (!isChoice(id)) return { id, type: 'written', text: uniqueText(), ...dim };
      return { id, type: 'choice', text: uniqueText(), ...dim,
        options: ['a', 'b', 'c'].map((l, k) => ({ id: id + l, text: `Option ${l} about ${topics[(counter + k) % topics.length]}`, w: { [courses[k]]: 3 } })) };
    });
    const out = { questions, labels, extra_courses: [] };
    if (schema.properties.confident) out.confident = true;
    if (schema.properties.need_more) {
      out.need_more = later ? false : moreAfterFirst;
      out.need_more_reason = out.need_more ? 'Two close Courses are still hard to tell apart.' : '';
    }
    return { tokensIn: 900, tokensOut: 700, output: out };
  };
}
const answerFor = (questions) => ({
  section_answers: Object.fromEntries(questions.filter(q => q.type === 'choice').map(q => [q.id, [q.options[0].id]])),
  written: Object.fromEntries(questions.filter(q => q.type === 'written').map(q => [q.id, 'I enjoyed making the school fest poster with my friends.']))
});
const answerFile = (packet) => ({ packetHash: packet.content.packetHash,
  personas: packet.content.personas.map(p => ({ id: p.id, ...answerFor(p.questions) })) });

async function setup(options = {}) {
  const lib = await import('../../scripts/ai-experiment.mjs');
  const gateLib = await import('../../scripts/ai-gate.mjs');
  const budget = gateLib.createRunBudget(options.limit ? { limit: options.limit } : undefined), state = lib.newState({ fixture, seed: 'test-seed' });
  const calls = [];
  const exp = lib.createExperiment({ fixture, state, budget, gemini: options.gemini || mockGemini({ calls, ...(options.mock || {}) }),
    pace: async () => {}, now: options.now });
  return { lib, gateLib, budget, state, exp, calls };
}
async function throughAnswers(ctx) {
  const first = await ctx.exp.generate();
  let packets = first.packets;
  while (packets.length) {
    const second = await ctx.exp.applyAnswers(packets.map(answerFile));
    packets = second.packets;
  }
}

test('generate round: both modes on all 15 personas, blind packets with opaque ids and nothing that reveals the mode or expectations', async () => {
  const { state, exp, budget } = await setup();
  const { packets } = await exp.generate();
  assert.equal(packets.length, 2);
  assert.equal(Object.keys(state.entries.counsellor).length, 15);
  assert.equal(Object.keys(state.entries.ten).length, 15);
  assert.equal(budget.state.sends.length, 30);
  assert.ok(budget.state.sends.every(s => s.phase === 'generate' && /^(counsellor|ten)\//.test(s.id)));
  for (const p of packets) {
    const text = JSON.stringify(p.content);
    assert.match(p.content.packetId, /^P-[0-9a-f]{8}$/);
    assert.equal(p.content.personas.length, 15);
    for (const leak of ['expected_top3', '"w":', 'need_more', 'counsellor', '"mode"', '"batch', 'scores', 'weight', 'closing', 'dimension']) assert.ok(!text.includes(leak), leak);
    assert.ok(!/[Tt]en\b|\bten\b/.test(p.content.packetId));
  }
  const sizes = packets.map(p => p.content.personas[0].questions.length).sort((a, b) => a - b);
  assert.deepEqual(sizes, [4, 12], 'counsellor batch 1 = 4; ten = 10 + 2 closing');
  assert.ok(packets.every(p => p.content.personas.every(x => x.questions.every(q => !('dimension' in q)))));
  assert.notEqual(packets[0].content.packetHash, packets[1].content.packetHash);
});

test('continue rounds: counsellor gets its next batch, ten is ready at once, final batch brings the closing questions', async () => {
  const { state, exp, budget } = await setup();
  const { packets } = await exp.generate();
  const second = await exp.applyAnswers(packets.map(answerFile));
  assert.equal(second.packets.length, 1, 'only counsellor has a next batch');
  assert.ok(Object.values(state.entries.ten).every(e => e.step === 'ready'));
  assert.equal(budget.state.sends.filter(s => s.phase === 'continue').length, 15);
  const next = second.packets[0].content.personas[0].questions;
  assert.deepEqual(next.map(q => q.id), ['Nb2c1', 'Nb2c2', 'N0', 'N8']);
  const third = await exp.applyAnswers(second.packets.map(answerFile));
  assert.equal(third.packets.length, 0);
  assert.ok(Object.values(state.entries.counsellor).every(e => e.step === 'ready'));
  assert.equal(budget.state.sends.filter(s => s.phase === 'continue').length, 15, 'the final batch needs no further call');
  const persona = Object.values(state.entries.counsellor)[0];
  assert.deepEqual(Object.keys(persona.answers.section_answers), ['N1', 'N2', 'N3', 'Nb2c1', 'Nb2c2', 'N0']);
  assert.ok(persona.answers.written.N7 && persona.answers.written.N8, 'written closing questions are answered too');
});

test('answer files are validated in full before any paid send', async () => {
  const { exp, budget } = await setup();
  const { packets } = await exp.generate();
  const before = budget.state.sends.length;
  const good = packets.map(answerFile);
  const bad = structuredClone(good);
  bad[1].personas[3].section_answers[Object.keys(bad[1].personas[3].section_answers)[0]] = ['zzz'];
  await assert.rejects(exp.applyAnswers(bad), /Invalid committed answers/);
  await assert.rejects(exp.applyAnswers([{ ...good[0], packetHash: 'stale' }]), /Unknown or already used packet/);
  const missing = structuredClone(good); missing[0].personas.pop();
  await assert.rejects(exp.applyAnswers(missing), /Invalid committed answers/);
  const noText = structuredClone(good);
  const withWritten = noText[0].personas[0];
  const wq = Object.keys(withWritten.written)[0];
  if (wq) delete withWritten.written[wq]; else delete withWritten.section_answers[Object.keys(withWritten.section_answers)[0]];
  await assert.rejects(exp.applyAnswers(noText), /Invalid committed answers/);
  assert.equal(budget.state.sends.length, before, 'no send happened');
  await exp.applyAnswers(good);
  await assert.rejects(exp.applyAnswers(good), /Unknown or already used packet/);
});

test('a failed or invalid next batch closes the section: closing questions only, answers kept', async () => {
  const calls = [];
  const good = mockGemini({ calls });
  let n = 0;
  const gemini = async (body, o) => { n++; if (n === 31 || n === 32) { const e = new Error('unavailable'); e.status = 503; throw e; } return good(body, o); };
  const { exp, state } = await setup({ gemini });
  const { packets } = await exp.generate();
  const second = await exp.applyAnswers(packets.map(answerFile));
  const entry = Object.values(state.entries.counsellor)[0];
  assert.equal(entry.step, 'awaiting');
  assert.equal(entry.final, true);
  assert.match(entry.stopped, /batch_stopped|http|provider/i);
  assert.deepEqual(entry.awaiting.map(q => q.id), ['N0', 'N8']);
  assert.ok(second.packets.length <= 1);
});

test('reason refuses until every persona in both modes is ready', async () => {
  const { exp } = await setup();
  await exp.generate();
  await assert.rejects(exp.reason(), /Not ready/);
});

test('reason produces results, judge packet (AI-written questions only), blind A/B packet and separate keys', async () => {
  const ctx = await setup();
  await throughAnswers(ctx);
  const out = await ctx.exp.reason();
  const { results, judge, judgeKey, ab, abKey } = out;
  for (const mode of ['counsellor', 'ten']) {
    const m = results.modes[mode];
    assert.equal(m.personas.length, 15);
    assert.equal(typeof m.hits, 'number');
    assert.equal(m.generateValid, 15);
    assert.ok(m.cost.meanAccountedInr > 0 && m.cost.meanActual2026Inr > 0);
    assert.ok(m.wait.meanTotalMs >= 0 && m.wait.p95TotalMs >= 0);
    assert.ok(m.questions.mean > 0);
    assert.equal(typeof m.timeouts, 'number');
    assert.ok(m.cost.meanUsageKnownInr > 0 && m.cost.meanUsageKnownInr <= m.cost.meanAccountedInr + 1e-9);
    assert.ok(m.wait.p50TotalMs >= 0 && m.wait.p50TotalMs <= m.wait.p95TotalMs);
  }
  assert.equal(results.modes.ten.personas[0].questionsAsked, 10);
  assert.equal(results.modes.counsellor.personas[0].questionsAsked, 6);
  // judge packet: 30 opaque sections, no closing questions, no mode
  assert.equal(judge.sections.length, 30);
  const jtext = JSON.stringify(judge);
  assert.ok(!jtext.includes('counsellor') && !jtext.includes('expected_top3') && !jtext.includes('"mode"'));
  for (const s of judge.sections) {
    assert.match(s.id, /^J-[0-9a-f]{8}$/);
    assert.ok(!s.questions.some(q => ['N0', 'N8'].includes(q.id)));
  }
  assert.equal(Object.keys(judgeKey.sections).length, 30);
  assert.ok(Object.values(judgeKey.sections).every(v => ['counsellor', 'ten'].includes(v.mode)));
  // A/B: 15 personas, A and B hold top-3 course ids; modes only in the key
  assert.equal(ab.personas.length, 15);
  const atext = JSON.stringify(ab);
  assert.ok(!atext.includes('counsellor') && !atext.includes('expected_top3') && !atext.includes('"ten"'));
  assert.equal(abKey.mapping.length, 15);
  for (const p of ab.personas) {
    const k = abKey.mapping.find(m => m.id === p.id);
    const row = results.modes[k.A].personas.find(x => x.id === p.id);
    assert.deepEqual(p.A.map(c => c.id), row.finalTop3);
  }
  assert.notEqual(ab.packetHash, undefined);
  assert.ok(!JSON.stringify(ab).includes(abKey.seed));
});

test('provider outage stops the run after three consecutive failures; the failed personas are rolled back so a resume retries them', async () => {
  const { exp, state, budget } = await setup({ gemini: mockGemini({ failWith: 503 }) });
  await assert.rejects(exp.generate(), /Provider outage/);
  assert.equal(Object.keys(state.entries.counsellor).length, 0);
  assert.equal(budget.state.sends.length, 3);
});

test('state survives a JSON round trip and a resumed generate only fills the missing personas', async () => {
  const lib = await import('../../scripts/ai-experiment.mjs');
  const gateLib = await import('../../scripts/ai-gate.mjs');
  const calls = [], good = mockGemini({ calls });
  const state = lib.newState({ fixture, seed: 's' }), budget = gateLib.createRunBudget();
  let done = 0;
  const first = lib.createExperiment({ fixture, state, budget, pace: async () => {},
    gemini: async (b, o) => { if (done >= 5) throw Object.assign(new Error('stop'), { status: 400 }); done++; return good(b, o); } });
  await assert.rejects(first.generate(), /Provider outage/);
  const saved = JSON.parse(JSON.stringify({ state, ledger: budget.state }));
  assert.equal(Object.keys(saved.state.entries.counsellor).length, 5);
  const resumed = lib.createExperiment({ fixture, state: saved.state, budget: gateLib.createRunBudget({ state: saved.ledger }), gemini: good, pace: async () => {} });
  const before = calls.length;
  const { packets } = await resumed.generate();
  assert.equal(packets.length, 2);
  assert.equal(calls.length - before, 25);
});

test('headroom check refuses a send the run cap or the 100-send ceiling could not cover', async () => {
  const { exp, budget } = await setup();
  for (let i = 0; i < 7; i++) budget.take(4, 'generate', 'pre' + i);
  await assert.rejects(exp.generate(), /Run budget exhausted/);
  assert.equal(budget.state.sends.length, 7);
});

test('operator CLI refuses paid work without --live, a relative env file, unknown phases and misplaced answers', async () => {
  const { parseOptions } = await import('../../scripts/ai-experiment-cli.mjs');
  const env = process.platform === 'win32' ? 'C:/x/.env' : '/x/.env';
  assert.throws(() => parseOptions(['--phase', 'generate', '--env-file', env]), /--live/);
  assert.throws(() => parseOptions(['--live', '--phase', 'generate', '--env-file', 'rel/.env']), /absolute/);
  assert.throws(() => parseOptions(['--live', '--phase', 'bogus', '--env-file', env]), /--phase/);
  assert.throws(() => parseOptions(['--live', '--phase', 'reason', '--env-file', env, '--answers', 'a.json']), /only to the continue/);
  assert.throws(() => parseOptions(['--live', '--phase', 'generate', '--env-file', env, '--bogus']), /Unknown/);
  assert.equal(parseOptions(['--live', '--phase', 'continue', '--env-file', env, '--answers', 'a.json,b.json'])['--answers'], 'a.json,b.json');
});

test('run limit flag raises the cap up to 150, refuses more, and the ledger keeps counting earlier sends', async () => {
  const { createRunBudget } = await import('../../scripts/ai-gate.mjs');
  const { parseOptions } = await import('../../scripts/ai-experiment-cli.mjs');
  const env = process.platform === 'win32' ? 'C:/x/.env' : '/x/.env';
  assert.equal(createRunBudget().state.limit, 30, 'default stays 30');
  const old = createRunBudget();
  for (let i = 0; i < 7; i++) old.take(4, 'generate', 'a' + i);
  assert.throws(() => old.take(4, 'generate', 'b'), /budget/);
  const saved = JSON.parse(JSON.stringify(old.state));
  const raised = createRunBudget({ state: saved, limit: 55 });
  assert.equal(raised.state.limit, 55);
  assert.equal(raised.state.sends.length, 7, 'earlier sends are kept');
  assert.equal(raised.cost, 28, 'and still counted');
  raised.take(4, 'generate', 'c');
  assert.equal(raised.cost, 32);
  assert.equal(createRunBudget({ state: JSON.parse(JSON.stringify(old.state)), limit: 100 }).state.limit, 100);
  assert.throws(() => createRunBudget({ limit: 151 }), /limit/);
  assert.throws(() => createRunBudget({ limit: 29 }), /limit/);
  assert.throws(() => createRunBudget({ state: { limit: 55, sends: [{ cost: 56 }] } }), /ledger/);
  assert.equal(parseOptions(['--live', '--phase', 'generate', '--env-file', env, '--run-limit-inr', '55'])['--run-limit-inr'], '55');
  assert.throws(() => parseOptions(['--live', '--phase', 'generate', '--env-file', env, '--run-limit-inr', '151']), /run limit/i);
  assert.throws(() => parseOptions(['--live', '--phase', 'generate', '--env-file', env, '--run-limit-inr', 'abc']), /run limit/i);
});

test('counsellor mode: batch 1 always leads to a batch 2, the section wait is two 46 s calls, and the run ceiling is 150', async () => {
  const { exp, state, budget, calls } = await setup();
  const { packets } = await exp.generate();
  assert.ok(Object.values(state.entries.counsellor).every(e => e.final === false && e.awaiting.length === 4), 'follow-up always requested');
  const second = await exp.applyAnswers(packets.map(answerFile));
  const asks = calls.filter(b => b.generationConfig.responseJsonSchema.properties.questions.items.properties.id.enum.includes('Nb2c1'));
  assert.equal(asks.length, 15);
  assert.equal(second.packets.length, 1);
  const body = JSON.stringify(calls.at(-1));
  assert.ok(body.length > 0);
  const lib = await import('../../scripts/ai-experiment.mjs'), gateLib = await import('../../scripts/ai-gate.mjs');
  assert.equal(lib.SECTION_WAIT_MS, 92000);
  assert.equal(gateLib.RUN_LIMIT_MAX, 150);
  assert.equal(gateLib.createRunBudget({ limit: 150 }).state.limit, 150);
  assert.throws(() => gateLib.createRunBudget({ limit: 151 }), /limit/);
  const { parseOptions } = await import('../../scripts/ai-experiment-cli.mjs');
  const env = process.platform === 'win32' ? 'C:/x/.env' : '/x/.env';
  assert.equal(parseOptions(['--live', '--phase', 'generate', '--env-file', env, '--run-limit-inr', '150'])['--run-limit-inr'], '150');
  assert.throws(() => parseOptions(['--live', '--phase', 'generate', '--env-file', env, '--run-limit-inr', '151']), /run limit/i);
  void budget;
});

test('provider timeouts are a result, not an outage: the round carries on and records each persona as a timeout fallback', async () => {
  const { ProviderTimeout } = await import('../../netlify/functions/lib/gemini.mjs');
  const { exp, state, budget } = await setup({ limit: 150, gemini: async () => { throw new ProviderTimeout(); } });
  const { packets } = await exp.generate();
  assert.equal(packets.length, 2);
  assert.equal(budget.state.sends.length, 30);
  for (const mode of ['counsellor', 'ten']) {
    assert.equal(Object.values(state.entries[mode]).filter(e => e.fallbackReason === 'timeout').length, 15);
  }
});
