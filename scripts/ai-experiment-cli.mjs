// Issue #43 operator CLI. Paid work needs --live; every phase stops at an answer point or at the end.
//   node scripts/ai-experiment-cli.mjs --live --phase generate --env-file <abs .env>
//   node scripts/ai-experiment-cli.mjs --live --phase continue --env-file <abs .env> --answers <committed a.json>,<committed b.json>
//   node scripts/ai-experiment-cli.mjs --live --phase reason   --env-file <abs .env>
// The key comes only from the explicit env file and is never printed, copied or stored.
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, readdirSync } from 'node:fs';
import { resolve, relative, isAbsolute } from 'node:path';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { parseEnv } from 'node:util';
import gate from './eval-gate.js';
import { createGemini } from '../netlify/functions/lib/gemini.mjs';
import { createDailyCallBudget } from './ai-eval.mjs';
import { createRunBudget, createPacer, hashOutputs } from './ai-gate.mjs';
import { MODES, newState, createExperiment } from './ai-experiment.mjs';
import { runLatencyProbe, renderProbeTable } from './ai-latency-probe.mjs';

const PREFIX = 'handoffs/evidence/issue-43-';
const file = (name) => resolve(PREFIX + name);
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const write = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
const atomic = (path, value) => { write(path + '.tmp', value); renameSync(path + '.tmp', path); };

export function loadFixture() {
  return gate.withStrongest(read(resolve('tests/ai/personas-2026-10-12.json')), read(resolve('tests/ai/persona-strongest-2026-10-13.json')));
}
// The exact code that produced the questions must produce the reasoning (except by explicit, recorded choice).
export function sourceHash() {
  const paths = ['catalog.js', 'scoring.js', 'school-text.js', 'note-text.js', 'netlify/functions/generate-section.mjs', 'netlify/functions/reason.mjs',
    ...readdirSync('netlify/functions/lib').filter((f) => f.endsWith('.mjs')).sort().map((f) => 'netlify/functions/lib/' + f),
    ...readdirSync('data/ai').sort().map((f) => 'data/ai/' + f), 'scripts/ai-experiment.mjs'];
  return hashOutputs(paths.map((p) => [p, hashOutputs(readFileSync(p, 'utf8'))]));
}

export function parseOptions(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (key === '--live') { if (out[key]) throw Error('Duplicate option'); out[key] = true; }
    else if (['--phase', '--env-file', '--answers', '--min-gap-ms', '--accept-source-change', '--run-limit-inr'].includes(key) && argv[i + 1] && !argv[i + 1].startsWith('--')) {
      if (out[key]) throw Error('Duplicate option'); out[key] = argv[++i];
    } else throw Error('Unknown or incomplete option');
  }
  if (!out['--live']) throw Error('Paid work requires explicit --live');
  if (!['generate', 'continue', 'reason', 'probe'].includes(out['--phase'])) throw Error('--phase generate, continue, reason or probe required');
  if (!out['--env-file'] || !isAbsolute(out['--env-file'])) throw Error('Explicit absolute --env-file required');
  if (out['--answers'] && out['--phase'] !== 'continue') throw Error('--answers applies only to the continue phase');
  if (out['--run-limit-inr'] !== undefined) {
    const n = Number(out['--run-limit-inr']);
    if (!Number.isFinite(n) || n < 30 || n > 150) throw Error('Invalid run limit: --run-limit-inr must be 30 to 150');
  }
  return out;
}

function committed(path) {
  const local = relative(process.cwd(), resolve(path)).replaceAll('\\', '/');
  if (local.startsWith('../') || isAbsolute(local)) throw Error('Answers must be committed in this worktree');
  let head;
  try { head = execFileSync('git', ['show', 'HEAD:' + local], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); }
  catch { throw Error('Answers file is not committed at HEAD: ' + local); }
  if (head !== readFileSync(path, 'utf8')) throw Error('Answers file differs from its committed version: ' + local);
  return JSON.parse(head);
}

export async function runCli(argv) {
  const opts = parseOptions(argv), phase = opts['--phase'];
  const fixture = loadFixture();
  await gate.validatePersonas(fixture);
  if (!gate.gradeRankings(gate.replayPersonas(fixture)).passed) throw Error('Layer 1 FAIL; live work refused');
  const stateFile = file('state.json'), budgetFile = resolve('local/data/issue43-run-budget.json');
  const minGapMs = opts['--min-gap-ms'] === undefined ? 8000 : Number(opts['--min-gap-ms']);
  if (!Number.isFinite(minGapMs) || minGapMs < 0) throw Error('Invalid minimum gap');
  let state;
  if (phase === 'generate') {
    if (existsSync(stateFile)) {
      state = read(stateFile);
      const missing = MODES.some((m) => fixture.personas.some((p) => !state.entries[m][p.id]));
      if (!missing) throw Error('Generate round already complete; refusing a second one');
    } else {
      if (existsSync(budgetFile)) throw Error('Existing run ledger without state; refusing a second practice run');
      state = newState({ fixture, seed: randomBytes(8).toString('hex') });
      state.sourceHash = sourceHash(); state.sourceChanges = [];
    }
  } else {
    if (!existsSync(stateFile) || !existsSync(budgetFile)) throw Error('Run generate first');
    state = read(stateFile);
    if (phase !== 'probe' && state.sourceHash !== sourceHash()) {
      if (!opts['--accept-source-change']) throw Error('Runtime sources changed since the generate round; --accept-source-change "<reason>" records it');
      state.sourceChanges.push({ phase, reason: opts['--accept-source-change'], from: state.sourceHash, to: sourceHash() }); state.sourceHash = sourceHash();
    }
  }
  const env = parseEnv(readFileSync(opts['--env-file'], 'utf8'));
  if (!env.GEMINI_API_KEY) throw Error('Explicit env file has no GEMINI_API_KEY');
  mkdirSync(resolve('local/data'), { recursive: true });
  const daily = createDailyCallBudget({ file: resolve('local/data/issue43-daily-calls.json') });
  try {
    const save = (ledger) => { atomic(budgetFile, ledger); };
    const budget = createRunBudget({ state: existsSync(budgetFile) ? read(budgetFile) : undefined, ...(opts['--run-limit-inr'] ? { limit: Number(opts['--run-limit-inr']) } : {}), save, beforeTake: () => daily.take() });
    const pace = createPacer({ minGapMs });
    const gemini = createGemini({ key: env.GEMINI_API_KEY, minGapMs, onSend: pace.markSent });
    const exp = createExperiment({ fixture, state, gemini, budget, pace, onCheckpoint: (s) => atomic(stateFile, s) });
    const summary = () => `INR ${budget.cost.toFixed(4)} of ${budget.state.limit} spent; ${budget.state.sends.length} sends; HTTP ${JSON.stringify(budget.state.sends.reduce((h, s) => (h[s.status] = (h[s.status] || 0) + 1, h), {}))}`;
    if (phase === 'probe') {
      // Latency probe: at most 6 calls, outside the experiment state; the shared run ledger and daily call guard still apply.
      const out = await runLatencyProbe({ fixture, budget, gemini, pace, onCall: (c) => console.log(`${c.variant} ${c.persona}: ${(c.latencyMs / 1000).toFixed(1)} s, timedOut ${c.timedOut}, valid ${c.valid}, tokensOut ${c.tokensOut}`) });
      write(file('run2-probe.json'), { calls: out.calls, limitInr: budget.state.limit, ledgerInr: budget.cost });
      writeFileSync(file('run2-probe.md'), renderProbeTable(out.calls));
      console.log(`Probe done; ${summary()}`);
      return 0;
    }
    if (phase === 'reason') {
      const out = await exp.reason();
      write(file('results.json'), out.publicResults);
      writeFileSync(file('table.md'), out.table);
      write(file('judge-packet.json'), out.judge); write(file('judge-key.json'), out.judgeKey);
      write(file('ab-packet.json'), out.ab); write(file('ab-key.json'), { ...out.abKey, detail: out.detail });
      console.log(`Reason round complete; ${summary()}\nJudge packet ${file('judge-packet.json')}\nBlind A/B packet ${file('ab-packet.json')} (key kept separate)`);
      return 0;
    }
    const { packets } = phase === 'generate' ? await exp.generate()
      : opts['--answers'] ? await exp.applyAnswers(opts['--answers'].split(',').map(committed)) : { packets: await exp.issuePackets() };
    for (const p of packets) write(file('questions-' + p.packetId.toLowerCase().replace(/^p-/, '') + '.json'), p.content);
    console.log(`${phase} round saved; ${summary()}`);
    if (packets.length) console.log('STOP: give Haiku only these packet files:\n' + packets.map((p) => '  ' + file('questions-' + p.packetId.toLowerCase().replace(/^p-/, '') + '.json')).join('\n'));
    else console.log('No persona is waiting for answers. Next: --phase reason');
    return 0;
  } finally { daily.close(); }
}

if (process.argv[1] && import.meta.url === new URL('file:///' + resolve(process.argv[1]).replaceAll('\\', '/')).href) {
  runCli(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (error) => { console.error('STOP: ' + error.message); process.exitCode = 1; });
}
