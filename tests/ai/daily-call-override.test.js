// Issue #34f: eval-CLI-only, dated, capped override of the local daily call guard. Default stays 100.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function ledger(calls, date = '2026-10-12') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'calls-')), file = path.join(dir, 'calls.json');
  fs.writeFileSync(file, JSON.stringify({date, calls}) + '\n');
  return file;
}
const day = () => new Date('2026-10-12T10:00:00Z');

test('the default limit stays 100 calls a day', async () => {
  const {createDailyCallBudget} = await import('../../scripts/ai-eval.mjs');
  const budget = createDailyCallBudget({file: ledger(99), now: day});
  budget.take();
  assert.throws(() => budget.take(), /Daily call limit reached/);
  budget.close();
});

test('an explicit override raises the limit only on its date and never above 200', async () => {
  const {createDailyCallBudget} = await import('../../scripts/ai-eval.mjs');
  const on = createDailyCallBudget({file: ledger(100), now: day, limit: 200, limitDate: '2026-10-12'});
  for (let i = 0; i < 100; i++) on.take();
  assert.equal(on.calls, 200);
  assert.throws(() => on.take(), /Daily call limit reached/);
  on.close();
  // Wrong date: the override is ignored and the default applies.
  const off = createDailyCallBudget({file: ledger(100), now: day, limit: 200, limitDate: '2026-10-13'});
  assert.throws(() => off.take(), /Daily call limit reached/);
  off.close();
  assert.throws(() => createDailyCallBudget({file: ledger(0), now: day, limit: 201, limitDate: '2026-10-12'}), /200/);
  assert.throws(() => createDailyCallBudget({file: ledger(0), now: day, limit: 150}), /date/);
});

test('the CLI override needs its date and an approver, and is refused above 200', async () => {
  const {runCli} = await import('../../scripts/ai-gate-cli.mjs');
  const base = ['--live', '--phase', 'generate', '--env-file', path.resolve('x.env')];
  await assert.rejects(runCli([...base, '--daily-call-limit', '201', '--daily-call-limit-date', '2026-10-12', '--approved-by', 'coordinator']), /200/);
  await assert.rejects(runCli([...base, '--daily-call-limit', '200']), /date|approved/i);
  await assert.rejects(runCli([...base, '--daily-call-limit', '200', '--daily-call-limit-date', '2026-10-12']), /approved/i);
});

test('deployed functions neither import the eval guard nor read its ledger', () => {
  const dir = path.join(__dirname, '../../netlify/functions');
  const files = fs.readdirSync(dir, {recursive: true}).filter(f => /\.mjs$/.test(f));
  assert.ok(files.length > 5);
  for (const f of files) assert.doesNotMatch(fs.readFileSync(path.join(dir, f), 'utf8'), /ai-eval|createDailyCallBudget|daily-calls|DAILY_CALL/, f);
});
