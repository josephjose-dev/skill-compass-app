// #79 (HANDOFF-42): local synthetic full journey for a tree student (cs_math, Stream fit Yes) whose Counsellor note cites a tree option.
// HTTP boundaries only; no live AI or database calls.
const assert = require('node:assert/strict');
const { typeSchoolCode } = require('./helpers/school-code');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const evidence = path.join(root, 'handoffs/evidence');
const Text = require('../school-text.js');
const exams = require('../data/research/exams-after12.json');
const SESSION = '79797979-7979-4979-8979-797979797979';
const Trees = require('../question-trees-data.js');
const treeLabel = (nodeId, optionId) => Trees[Object.keys(Trees).find(k => Trees[k].nodes.some(n => n.id === nodeId))].nodes.find(n => n.id === nodeId).options.find(o => o.id === optionId).text;
const RATINGS = { m_code: 3, m_security: 2, m_machines: 1, m_maths: 3, m_travel: 0, m_design: 2, m_chem: 0, m_money: 2, m_runbiz: 1, m_people: 0 };
const WRITTEN = 'I rebuilt my brother laptop and loved it';
let treeOptionLabel = null;

const choice = (id, text) => ({ id, type: 'choice', text, options: ['a', 'b', 'c'].map(l => ({ id: id + l, text: `Synthetic option ${l} for ${id}`, w: {} })) });
const written = (id, text) => ({ id, type: 'written', text });
const questions = [choice('N1', 'Synthetic question one'), choice('N2', 'Synthetic question two'), choice('N3', 'Synthetic question three'), choice('N0', 'Synthetic question four'),
  written('N7', 'Tell us about a time you made something.'), written('N8', 'Has anyone suggested a course to you?')];

function createMock(scenario) {
  const calls = [];
  let stored = null;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/.netlify/functions/')) {
      const endpoint = url.pathname.split('/').at(-1);
      let raw = ''; req.on('data', chunk => { raw += chunk; });
      req.on('end', async () => {
        let body = null; try { body = JSON.parse(raw); } catch { /* GET */ }
        calls.push({ endpoint, body });
        res.setHeader('Content-Type', 'application/json');
        const send = (status, data) => { res.writeHead(status); res.end(JSON.stringify(data)); };
        if (endpoint === 'generate-section') {
          stored = body;
          return send(200, { ai_session_id: SESSION, section: { id: 'personalised', questions: questions.map(({ options, ...q }) => options ? { ...q, options: options.map(({ w, ...o }) => o) } : q) } });
        }
        if (endpoint === 'client-fallback') return send(200, { section: { id: 'personalised', questions: [] } });
        if (endpoint === 'reason') {
          if (scenario === 'ai-off') return send(503, { error: 'Session storage unavailable' });
          const first = stored.tree_answers[0];
          treeOptionLabel = treeLabel(first.nodeId, first.optionId);
          return send(200, {
            ranking: [{ id: "bca", pct: 90 }, { id: "aiml", pct: 85 }, { id: "cyber", pct: 80 }],
            note: {
              courses: [
                {
                  course_id: "bca",
                  explanation: "You enjoy coding and building software <script>alert('xss')</script> tools.",
                  evidence: [
                    { option_id: first.optionId },
                    { quote: "I rebuilt my brother laptop" }
                  ]
                },
                {
                  course_id: "aiml",
                  explanation: "Your strong rating in mathematics links to data science and machine learning concepts.",
                  evidence: [
                    { option_id: stored.tree_answers[1].optionId }
                  ]
                }
              ],
              overall: "Your answers reflect a clear direction toward technology, software systems, and practical building."
            },
            links: []
          });
        }
        send(200, ({ school: { active: true }, submit: { report_id: '0001-100' }, feedback: { ok: true } })[endpoint] || {});
      });
      return;
    }
    const match = url.pathname.match(/^\/ai\/(.*)$/);
    if (!match) { res.writeHead(404); res.end(); return; }
    const file = match[1] || 'index.html';
    const target = path.resolve(root, file);
    if (!target.startsWith(root + path.sep)) { res.writeHead(404); res.end(); return; }
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' })[path.extname(file)] || 'application/octet-stream');
    if (file === 'ai-mode-config.js') return res.end('globalThis.SkillCompassConfig = ' + JSON.stringify({ aiMode: 'ai' }) + ';');
    if (file === 'report-data.js') return res.end('globalThis.ReportData = ' + JSON.stringify({ exams, template: Text.noteTemplate }) + ';');
    if (!fs.existsSync(target)) { res.writeHead(404); res.end(); return; }
    res.end(fs.readFileSync(target));
  });
  const start = () => new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve('http://127.0.0.1:' + server.address().port)));
  return { calls, start, close: () => new Promise(resolve => server.close(resolve)) };
}

async function journey(browser, width, scenario, outcome) {
  const mock = createMock(scenario), origin = await mock.start(), tag = `${scenario}-${width}`;
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('pageerror', error => outcome.errors.push(tag + ': ' + error.message));
  await page.route('**/*', route => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    outcome.external.push(route.request().url()); return route.abort();
  });
  try {
    await page.goto(origin + '/ai/');
    await typeSchoolCode(page, '100');
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByRole('button', { name: 'Class 12', exact: true }).click();
    await page.locator('[data-combination="cs_math"]').click();
    await page.locator('#subjects').waitFor();
    await page.locator('#subjects input[name=strongest]').first().check();
    await page.locator('#enjoyedSubject').selectOption({ index: 1 });
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    // Stream fit Yes: the #69 tree replaces the fixed questions.
    await page.locator('[data-stream-fit="yes"]').click();
    while (await page.locator('#treeForm').count()) {
      await page.locator('input[name="tree_option"]').first().check();
      await page.locator('#treeForm button[type=submit]').click();
      try { await page.waitForSelector('#treeForm, #plans', { timeout: 2000 }); } catch { break; }
    }
    await page.locator('#plans').waitFor();
    await page.locator('#plan-years').selectOption('3');
    await page.locator('#plan-where').selectOption('near_home'); await page.locator('#plan-district').selectOption('kottayam');
    await page.getByRole('button', { name: 'See my results', exact: true }).click();
    await page.locator('#dreamForm').waitFor();
    await page.locator('#dreamInput').fill('I want to build assistive software for hospitals');
    await page.locator('#continueDream').click();
    await page.locator('#mattersForm').waitFor();
    await page.locator('input[name=matters][value=work_i_enjoy]').check();
    await page.locator('#continueMatters').click();
    await page.locator('#personalised').waitFor({ timeout: 5000 });
    for (const field of await page.locator('#personalised fieldset:has(input[type=checkbox])').all()) await field.locator('input[type=checkbox]').first().check();
    await page.locator('#written-N7').fill(WRITTEN);
    await page.locator('#personalised [data-skip=N8]').click();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.locator('#experience').waitFor({ timeout: 5000 });
    await page.getByRole('button', { name: Text.t('experience.skip'), exact: true }).click();
    await page.getByText('0001-100', { exact: true }).waitFor({ timeout: 8000 });

    // Counsellor Note assertions
    const noteSection = page.locator('#counsellorNote');
    await noteSection.waitFor();
    assert.ok(await noteSection.isVisible(), 'counsellor note section must be visible');
    assert.equal(await noteSection.locator('#noteHeading').innerText(), Text.t('report.your.counsellor.note'));

    // Check course explanations and evidence
    const noteCourses = noteSection.locator('.note-course');
    assert.equal(await noteCourses.count(), 2, 'should render 2 course entries in note');

    // First course: BCA
    const bcaCard = noteCourses.nth(0);
    assert.match(await bcaCard.locator('h3').innerText(), /BCA/i);
    assert.match(await bcaCard.locator('.note-explanation').innerText(), /You enjoy coding and building software/);
    // XSS check: script tag must be escaped, not executed
    const bcaHtml = await bcaCard.innerHTML();
    assert.ok(!bcaHtml.includes('<script>'), 'script tag must be HTML-escaped');
    assert.ok(bcaHtml.includes('&lt;script&gt;alert('), 'script tag escaped in HTML');

    // Evidence checks
    const evidenceItems = bcaCard.locator('.note-evidence li');
    assert.equal(await evidenceItems.count(), 2);
    // The tree option shows as its shipped text, never a raw ID
    assert.equal(await evidenceItems.nth(0).locator('.note-choice').innerText(), treeOptionLabel);
    assert.ok(!/_d_/.test(await evidenceItems.nth(0).innerText()), 'no raw tree option ID');
    // Quote from student text
    assert.equal(await evidenceItems.nth(1).locator('.note-quote').innerText(), 'I rebuilt my brother laptop');

    // Overall reading
    const overall = noteSection.locator('.note-overall');
    assert.ok(await overall.isVisible(), 'overall reading must be visible');
    assert.match(await overall.innerText(), /technology, software systems, and practical building/);

    // Accessibility & layout audit
    await page.addScriptTag({ path: path.join(root, 'tests/axe.min.js') });
    const violations = await page.evaluate(async () => (await axe.run()).violations);
    outcome.audits.push({ width, violations });
    assert.deepEqual(violations, [], `axe violations at ${width}px: ` + JSON.stringify(violations));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `no horizontal overflow at ${width}px`);

    // Screenshot evidence
    await noteSection.screenshot({ path: path.join(evidence, `HANDOFF-42-note-${width}.png`) });
    outcome.samples.push({ width, noteText: await noteSection.innerText() });
  } finally { await context.close(); await mock.close(); }
}

async function run() {
  const outcome = { external: [], errors: [], audits: [], samples: [] };
  let browser, completed = false;
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    for (const width of [360, 1280]) {
      await journey(browser, width, 'ai-on', outcome);
    }
    assert.deepEqual(outcome.external, []);
    assert.deepEqual(outcome.errors, []);
    completed = true;
    const summary = 'PASS: browser rendering of a tree option label, a quote and the overall reading from a mocked /reason reply for a Stream fit Yes tree student (server behaviour is covered by the unit tests, not this script).\n' +
      'PASS: HTML text escaped on display; 0 axe violations; 360px and 1280px responsiveness; 0 external requests, 0 errors.\n';
    fs.writeFileSync(path.join(evidence, 'HANDOFF-42-e2e.txt'), summary);
    console.log(summary);
  } finally {
    fs.writeFileSync(path.join(evidence, 'HANDOFF-42-browser-audits.json'), JSON.stringify({ completed, ...outcome }, null, 2));
    await browser?.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
