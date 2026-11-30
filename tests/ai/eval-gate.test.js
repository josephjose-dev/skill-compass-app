const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const fixture = require('./personas-2026-10-12.json');
const draft = require('./personas-draft-2026-10-12.json');
const recorded = require('./persona-answers-2026-10-12.json');
const Scoring = require('../../scoring.js');
const catalog = require('../../catalog.js');
const offerings = require('../../bvm-offerings.js');

test('Layer 1 rejects a doctored persona with legacy Activity IDs before scoring', async () => {
  const doctored = structuredClone(fixture);
  const persona = doctored.personas.find(p => p.subject_group === 'bio');
  persona.ratings = {code:0,data:0,body:3,care:3,listen:2,visual:0,lead:0,money:0,debate:0,build:0};
  const result = spawnSync(process.execPath, ['-e',
    `const gate=require('./scripts/eval-gate.js'); const fixture=JSON.parse(process.argv[1]); (async()=>{if(gate.validatePersonas) await gate.validatePersonas(fixture);gate.printGate(gate.gradeRankings(gate.replayPersonas(fixture)));})().catch(e=>{console.error('Gate: FAIL '+e.message);process.exitCode=1;});`, JSON.stringify(doctored)
  ], {cwd:path.resolve(__dirname,'../..'),encoding:'utf8'});
  assert.equal(result.status,1, result.stdout);
  assert.match(result.stderr,/Invalid runtime quiz payload.*bio-sure-1/);
});

test('every combined persona is accepted by the real runtime validator and expectations are byte-identical JSON', async () => {
  const { validatePersonas } = require('../../scripts/eval-gate.js');
  await validatePersonas(fixture);
  for (const p of fixture.personas) assert.equal(JSON.stringify(p.expected_top3), JSON.stringify(draft.personas.find(d=>d.id===p.id).expected_top3));
});

// Independent literal rankings at the gate's grading boundary, not scorer mocks.
function passingRows() {
  const courses = ['med', 'nursing', 'aiml', 'bcom', 'law'];
  return Array.from({ length: 15 }, (_, i) => ({
    id: `persona-${i}`, expected: [courses[i % 5], 'psych', 'bsw'],
    actual: [courses[i % 5], 'psych', 'bsw'],
    flipped: [courses[i % 5], 'psych', 'bsw']
  }));
}

function gradeInProcess(rows) {
  return spawnSync(process.execPath, ['-e',
    `const gate = require('./scripts/eval-gate.js'); gate.printGate(gate.gradeRankings(JSON.parse(process.argv[1])));`,
    JSON.stringify(rows)
  ], { cwd: path.resolve(__dirname, '../..'), encoding: 'utf8' });
}

test('hit gate accepts 12/15 and exits nonzero for a doctored 11/15 fixture', () => {
  const rows = passingRows();
  for (let i = 0; i < 3; i++) rows[i].expected = ['bca', 'psych', 'bsw'];
  const boundary = gradeInProcess(rows);
  assert.equal(boundary.status, 0, boundary.stderr);
  assert.match(boundary.stdout, /Hit rate: PASS 12\/15/);
  rows[3].expected = ['bca', 'psych', 'bsw'];
  const failure = gradeInProcess(rows);
  assert.equal(failure.status, 1, failure.stderr);
  assert.match(failure.stdout, /Hit rate: FAIL 11\/15/);
});

test('concentration gate accepts 3/15 and exits nonzero for a doctored 4/15 fixture', () => {
  const rows = passingRows();
  assert.equal(gradeInProcess(rows).status, 0);
  rows[1].actual = ['med', 'psych', 'bsw'];
  rows[1].flipped = [...rows[1].actual];
  const failure = gradeInProcess(rows);
  assert.equal(failure.status, 1);
  assert.match(failure.stdout, /Concentration: FAIL med=4/);
  assert.match(failure.stdout, /Hit rate: PASS 14\/15/);
});

test('neutrality gate checks the full ranking and exits nonzero for a doctored flip', () => {
  const rows = passingRows();
  rows.forEach(row => {
    row.actual.push('bca', 'stats');
    row.flipped.push('bca', 'stats');
  });
  assert.equal(gradeInProcess(rows).status, 0);
  rows[0].flipped.splice(3, 2, 'stats', 'bca');
  const failure = gradeInProcess(rows);
  assert.equal(failure.status, 1);
  assert.match(failure.stdout, /BVM neutrality: FAIL persona-0/);
  assert.match(failure.stdout, /Hit rate: PASS 15\/15/);
  assert.match(failure.stdout, /Concentration: PASS/);
});

test('frozen fixture preserves draft expectations and Haiku answers exactly', () => {
  assert.equal(fixture.author, draft.author);
  assert.equal(fixture.written, draft.written);
  assert.equal(fixture.personas.length, 15);
  for (const persona of fixture.personas) {
    const original = draft.personas.find(p => p.id === persona.id);
    const answers = recorded.personas.find(p => p.id === persona.id);
    assert.deepEqual(persona.expected_top3, original.expected_top3);
    assert.equal(persona.subject_group, answers.subject_group);
    assert.deepEqual(persona.ratings, answers.ratings);
    assert.equal(persona.field, answers.field);
    assert.deepEqual(persona.answers, answers.answers);
  }
});

test('offline replay uses recorded ratings, Field pick and ID lists through the session', () => {
  const { replayPersonas, ONE_TAP } = require('../../scripts/eval-gate.js');
  const rows = replayPersonas(fixture, catalog);
  assert.equal(rows.length, 15);
  for (const [i, persona] of fixture.personas.entries()) {
    // The gate builds sessions from the one-tap combination's subjects, the path students use (#67).
    const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS[ONE_TAP[persona.subject_group]]);
    Object.entries(persona.ratings).forEach(([id, value]) => session.rate(id, value));
    session.pickField(persona.field);
    Object.entries(persona.answers).forEach(([id, ids]) => session.answer(id, ids));
    assert.deepEqual(rows[i].actual, session.result().map(course => course.id));
    assert.deepEqual(rows[i].real, rows[i].actual);
    assert.deepEqual(rows[i].flipped, rows[i].actual);
  }
});

test('evidence prints expected/actual top 3, concentration and helping counts without gating the report', () => {
  const result = gradeInProcess(passingRows());
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Persona\s+Expected top 3\s+Actual top 3\s+Hit/);
  assert.match(result.stdout, /persona-0\s+med,psych,bsw\s+med,psych,bsw\s+yes/);
  assert.match(result.stdout, /Course\s+Top 1\s+Top 3/);
  assert.match(result.stdout, /psych\s+0\s+15/);
  assert.match(result.stdout, /bsw\s+0\s+15/);
  assert.match(result.stdout, /Teaching\s+not in catalog/);
});

test('both mixed BVM assignments use real offerings in both catalog views without altering other data', () => {
  const { flippedCatalog, membershipCatalog } = require('../../scripts/eval-gate.js');
  const before = JSON.stringify(catalog);
  const real = membershipCatalog(catalog);
  const flipped = flippedCatalog(catalog);
  const members = catalog.COURSES.filter(course => !!offerings.byCourse[course.id]);
  assert.ok(members.length > 0 && members.length < catalog.COURSES.length);
  for (const course of catalog.COURSES) {
    assert.deepEqual(real.courses[course.id], { ...course, isBvm: !!offerings.byCourse[course.id] });
    assert.deepEqual(flipped.courses[course.id], { ...course, isBvm: !offerings.byCourse[course.id] });
    assert.equal(real.COURSES.find(c => c.id === course.id), real.courses[course.id]);
    assert.equal(flipped.COURSES.find(c => c.id === course.id), flipped.courses[course.id]);
  }
  assert.equal(JSON.stringify(catalog), before);
});

test('offline CLI prints real replay results and returns the grader status', () => {
  const gate = require('../../scripts/eval-gate.js');
  const expected = gate.gradeRankings(gate.replayPersonas(fixture));
  const command = spawnSync(process.execPath, ['scripts/eval-gate.js'], {
    cwd: path.resolve(__dirname, '../..'), encoding: 'utf8'
  });
  assert.equal(command.status, expected.passed ? 0 : 1, command.stderr);
  assert.match(command.stdout, /Layer 1: AI off/);
  assert.match(command.stdout, new RegExp(`Hit rate: (PASS|FAIL) ${expected.hits}/15`));
});

test('neutrality rejects a copied scorer that gives every BVM Course the same bonus', t => {
  const root = path.resolve(__dirname, '../..');
  const isolated = fs.mkdtempSync(path.join(os.tmpdir(), 'compass-32-biased-'));
  t.after(() => fs.rmSync(isolated, { recursive: true, force: true }));
  for (const file of ['scripts/eval-gate.js', 'catalog.js', 'school-text.js', 'bvm-offerings.js', 'stream-lists-data.js', 'tests/ai/personas-2026-10-12.json', 'tests/ai/persona-strongest-2026-10-13.json']) {
    const target = path.join(isolated, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(root, file), target);
  }
  // The gate now imports the real validator and its local dependencies.
  for (const dir of ['netlify/functions/lib','data/ai','data/research']) fs.cpSync(path.join(root,dir),path.join(isolated,dir),{recursive:true});
  for(const file of ['ai-mode.js','school-plans.js','school-contract.js','course-links.js','note-text.js']) fs.copyFileSync(path.join(root,file),path.join(isolated,file));
  const source = fs.readFileSync(path.join(root, 'scoring.js'), 'utf8');
  const expression = 'var rawScore = W1 * base[id] + (1 - W1) * t;';
  assert.equal(source.split(expression).length, 2, 'Mutation must patch exactly one score expression');
  fs.writeFileSync(path.join(isolated, 'scoring.js'), source.replace(expression,
    'var rawScore = W1 * base[id] + (1 - W1) * t + (catalog.courses[id].isBvm ? 0.2 : 0);'));
  const command = spawnSync(process.execPath, ['scripts/eval-gate.js'], {
    cwd: isolated, encoding: 'utf8'
  });
  assert.equal(command.status, 1, command.stderr);
  assert.match(command.stdout, /BVM neutrality: FAIL/);
});
