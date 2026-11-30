const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const CATALOG = require('../../catalog.js');

test('the CLI requires --live explicitly and reports generic errors without exposing environment secrets', () => {
  const secret = 'made-up-secret-that-must-never-be-printed';
  const child = spawnSync(process.execPath, ['scripts/ai-eval.mjs'], { encoding: 'utf8', env: { ...process.env, GEMINI_API_KEY: secret } });
  assert.equal(child.status, 1);
  assert.match(child.stderr, /--live/);
  assert.doesNotMatch(child.stdout + child.stderr, new RegExp(secret));
});

test('the eval fixture covers five synthetic profiles per Subject group and every payload reaches both real handlers offline', async () => {
  const { runEval } = await import('../../scripts/ai-eval.mjs');
  const profiles = JSON.parse(fs.readFileSync('tests/ai/eval-profiles.json', 'utf8'));
  assert.equal(profiles.length, 25);
  for (const { id } of CATALOG.SUBJECT_GROUPS) assert.equal(profiles.filter(p => p.subject_group === id).length, 5);
  assert.equal(new Set(profiles.map(p => p.id)).size, 25);
  const cases = profiles.flatMap(p => p.cases);
  for (const tag of ['injection', 'repetition', 'parents-wish', 'contradiction', 'outside-candidates', 'manglish', 'malayalam', 'repeat-course', 'vague']) assert.ok(cases.includes(tag), tag);
  for (const p of profiles) {
    assert.equal(p.school_code, undefined);
    for (const text of [p.fixed_written, p.section_written, p.whose_choice]) assert.doesNotMatch(text, /\d|@|https?:|school:|my name/i);
  }
  const result = await runEval({ profiles, gemini: async () => { throw new Error('made-up provider failure'); } });
  assert.equal(result.rows.length, 25);
  assert.equal(result.validPercent, 0);
  assert.equal(result.passed, false);
  for (const row of result.rows) {
    assert.equal(row.generateStatus, 200);
    assert.equal(row.reasonStatus, 200);
    assert.equal(row.generateFallback, 'error');
    assert.equal(row.reasonFallback, 'error');
    assert.equal(row.section.questions.length, 6);
    assert.equal(row.model, 'gemini-3.8-flash');
    assert.ok(row.promptVersion);
  }
  assert.equal(result.accountedCostInr, 150, 'failed generation never starts another paid call');
});

test('daily call admission persists attempts, blocks concurrent runs and refuses malformed accounting before network', async () => {
  const { createDailyCallBudget } = await import('../../scripts/ai-eval.mjs');
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'compass-eval-test-'));
  const file = path.join(directory, 'calls.json');
  const options = { file, now: () => new Date('2026-10-11T00:00:00Z') };
  try {
    const budget = createDailyCallBudget(options);
    try {
      assert.throws(() => createDailyCallBudget(options), /already active/);
      budget.ensureAvailable(50);
      for (let i = 0; i < 100; i++) budget.take();
      assert.throws(() => budget.take(), /Daily call limit/);
      assert.equal(JSON.parse(fs.readFileSync(file)).calls, 100);
    } finally { budget.close(); }
    const again = createDailyCallBudget(options);
    try { assert.throws(() => again.ensureAvailable(50), /Daily call limit/); } finally { again.close(); }
    fs.writeFileSync(file, '{broken');
    assert.throws(() => createDailyCallBudget(options), /Invalid call ledger/);
    assert.equal(fs.existsSync(file + '.lock'), false);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});

test('the report includes both calls, conservative cost and ten complete sections; p95 counts failed runs', async () => {
  const { summarize, renderReport } = await import('../../scripts/ai-eval.mjs');
  const section = { id: 'personalised', questions: [{ id: 'N7', type: 'written', text: 'Tell us about a time you tried something at home.', allowOther: true }] };
  const rows = Array.from({ length: 25 }, (_, i) => ({ id: `made-up-${i}`, subjectGroup: 'math', cases: ['genuine'],
    generateReachedModel: true, valid: i < 23, generateSource: i < 23 ? 'ai' : 'fallback', reasonSource: 'ai',
    generateFallback: i < 23 ? null : 'timeout', reasonFallback: null,
    generateLatencyMs: i < 23 ? 1000 : 12000, reasonLatencyMs: 2000,
    generateTokensIn: 100, generateTokensOut: 200, reasonTokensIn: 300, reasonTokensOut: 400,
    generateCostInr: 0.25, reasonCostInr: 0.5, model: 'gemini-3.8-flash', reasonModel: 'gemini-3.8-flash', promptVersion: 'test-version', section, events: [] }));
  const result = summarize(rows);
  assert.equal(result.validPercent, 92);
  assert.equal(result.p95GenerationMs, 12000);
  assert.equal(result.passed, false);
  assert.equal(result.accountedCostInr, 18.75);
  const report = renderReport(result, { date: '2026-10-11', calls: 50 });
  assert.equal((report.match(/```json/g) || []).length, 10);
  assert.equal((report.match(/Tell us about a time you tried something at home\./g) || []).length, 10);
  assert.match(report, /92\.00%/);
  assert.match(report, /18\.7500/);
  assert.match(report, /INR 100\/USD/);
  assert.match(report, /100\/200/);
  assert.match(report, /300\/400/);
  assert.match(report, /timeout/);
  assert.match(report, /STOP/);
  rows[23].generateLatencyMs = 11999;
  assert.equal(summarize(rows).passed, true);
  rows[22].valid = false;
  assert.equal(summarize(rows).passed, false);
});

test('validity follows both real validators and counts invalid notes and evidence as failures, while intentional zero weights are valid', async () => {
  const { runEval, loadProfiles } = await import('../../scripts/ai-eval.mjs');
  const profile = loadProfiles()[0];
  const originalFetch = global.fetch;
  global.fetch = () => { throw new Error('No network or database access allowed'); };
  const note = 'You can explore several courses while learning what kinds of tasks you enjoy most. Think about the projects you tried at home and the parts you kept returning to with friends. Compare what students learn in each course and ask about the tasks they practise during a normal week. Your own experience can help you choose what to try next without needing to decide everything today.';
  const questions = [
    { id: 'N1', type: 'choice', text: 'At a school fest, which small task would you enjoy?', options: [
      { id: 'N1a', text: 'Making a scoreboard for the teams', w: {} }, { id: 'N1b', text: 'Finding patterns in the match scores', w: {} }, { id: 'N1c', text: 'Checking a strange message on your phone', w: {} }] },
    { id: 'N2', type: 'choice', text: 'Your friend wants help with a phone game. What do you try?', options: [
      { id: 'N2a', text: 'Change one setting and test it again', w: {} }, { id: 'N2b', text: 'Write down when the game stops', w: {} }, { id: 'N2c', text: 'Check which apps have access', w: {} }] },
    { id: 'N3', type: 'choice', text: 'Which part of a class project would keep you interested?', options: [
      { id: 'N3a', text: 'Trying the small parts until they work', w: {} }, { id: 'N3b', text: 'Looking for a pattern in the results', w: {} }, { id: 'N3c', text: 'Checking whether the sources can be trusted', w: {} }] },
    { id: 'N5', type: 'written', text: 'Tell us about a time you fixed something on your phone.' }
  ];
  try {
    for (const kind of ['valid', 'note', 'evidence', 'zero']) {
      const result = await runEval({ profiles: [profile], gemini: async body => {
        const data = JSON.parse(body.contents[0].parts[0].text.match(/<student_text>(.*)<\/student_text>/s)[1]);
        const generate = Object.hasOwn(body.generationConfig.responseJsonSchema.properties, 'questions');
        const ids = generate ? data.written.map(w => w.id) : data.label_answer_ids;
        const labels = Object.fromEntries(ids.map(id => [id, 'genuine']));
        const output = generate ? { questions, labels, extra_courses: [] } : {
          labels, note: kind === 'note' ? note + ' See https://example.com.' : note,
          adjustments: ['evidence', 'zero'].includes(kind) ? [{ answer_id: 'N5', course_id: data.allowed_courses[0].id,
            quote: kind === 'evidence' ? 'I never wrote these words' : profile.section_written, delta: kind === 'zero' ? 0 : 6, others_wish: false }] : []
        };
        return { output, tokensIn: 1000, tokensOut: 500 };
      } });
      const row = result.rows[0];
      assert.equal(row.generateSource, 'ai', kind);
      assert.equal(row.reasonSource, 'ai', kind);
      assert.equal(row.section.questions.find(q => q.type === 'written').id, 'N5');
      assert.equal(row.valid, ['valid', 'zero'].includes(kind), kind);
      assert.equal(row.generateTokensIn, 1000);
      // An invalid note gets one repair call (note fix 2026-11-02); the fake repeats the same bad note, so it is billed twice.
      assert.equal(row.reasonTokensOut, kind === 'note' ? 1000 : 500, kind);
      assert.equal(result.accountedCostInr, kind === 'note' ? 0.7875 : 0.525, kind);
    }
  } finally { global.fetch = originalFetch; }
});

test('missing or invalid generation measurements never pass, and a started live run remains consumed after interruption', async () => {
  const { summarize, claimLiveRun, recordStop } = await import('../../scripts/ai-eval.mjs');
  for (const latency of [undefined, null, NaN, -1]) {
    const rows = Array.from({ length: 25 }, () => ({ generateReachedModel: true, valid: true, generateLatencyMs: latency, generateCostInr: 0, reasonCostInr: 0 }));
    assert.equal(summarize(rows).passed, false);
    assert.equal(summarize(rows).p95GenerationMs, null);
  }
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'compass-eval-stop-'));
  try {
    const report = path.join(directory, 'eval.md'), questions = path.join(directory, 'questions.md');
    fs.writeFileSync(questions, '# QUESTIONS\n\n## Q-019 [OPEN] — previous question\n');
    claimLiveRun(report, '2026-10-11');
    assert.throws(() => claimLiveRun(report, '2026-10-11'));
    assert.match(fs.readFileSync(report, 'utf8'), /IN PROGRESS/);
    recordStop({ questions, questionId: "Q-021", attempts: 1, result: null });
    const text = fs.readFileSync(questions, 'utf8');
    assert.match(text, /Q-021/);
    assert.throws(() => recordStop({ questions, attempts: 1, result: null }), /explicit/i);
    assert.throws(() => recordStop({ questions, questionId: "Q-021", attempts: 1, result: null }), /exists/i);
    assert.match(text, /interrupted/);
    assert.match(text, /1 HTTP attempts/);
    assert.match(text, /no second live run/i);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});
