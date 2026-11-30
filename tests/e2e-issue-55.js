// Ticket #55 browser journey: every top-3 Course explains itself, and a "How these compare" block follows the three.
// Local synthetic server only; the real server scoring code builds the reason reply. No provider, database or third-party call.
// Scenarios per width (390 and 1280):
//   ai-on      the reason reply carries the server's explanation, including a personalised answer and a checked Written change.
//   ai-off     the reason call fails: the report is built from the browser's own session and still gives per-Course reasons.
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
const SESSION = '55555555-5555-4555-8555-555555555555';
const RATINGS = { m_code: 3, m_security: 2, m_machines: 1, m_maths: 3, m_travel: 0, m_design: 2, m_chem: 0, m_money: 2, m_runbiz: 1, m_people: 0 };
const WRITTEN = 'I rebuilt my brother laptop and loved it';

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
          const { scoreSection, explainSection } = await import('../netlify/functions/lib/fallback.mjs');
          const Scoring = require('../scoring.js');
          // The same Maths student the browser built; section weights favour the 2nd and 3rd Courses of the fixed result.
          const fixedSession = Scoring.createSession('math', undefined, { mathsAnswer: stored.maths_answer, strongestSubjects: stored.strongest_subjects, enjoyedSubject: stored.enjoyed_subject });
          for (const [id, v] of Object.entries(stored.ratings)) fixedSession.rate(id, v);
          fixedSession.pickField(stored.field_pick === 'other' ? null : stored.field_pick);
          for (const [id, v] of Object.entries(stored.answers)) fixedSession.answer(id, v);
          const [, second, third] = fixedSession.result().map(r => r.id);
          const withWeights = questions.map(q => q.options ? { ...q, options: q.options.map(o => ({ ...o, w: o.id.endsWith('a') ? { [second]: 3 } : o.id.endsWith('b') ? { [third]: 3 } : {} })) } : q);
          const row = { stream_group: 'math', source: 'ai', reason_source: 'ai', fixed_context: { maths_answer: stored.maths_answer, strongest_subjects: stored.strongest_subjects, enjoyed_subject: stored.enjoyed_subject, ratings: stored.ratings, answers: stored.answers, field_pick: stored.field_pick },
            questions: { questions: withWeights }, written: body.written, labels: { N7: 'genuine' } };
          const adjustments = body.written?.N7 ? [{ answer_id: 'N7', course_id: second, delta: 5, quote: 'rebuilt my brother laptop', others_wish: false }] : [];
          const ranking = scoreSection(row, body.section_answers, adjustments);
          return send(200, { ranking: ranking.slice(0, 3), note: 'You like making things.', pick: null, links: [], explain: explainSection(row, body.section_answers, adjustments) });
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
  await page.goto(origin + '/ai/');
  await typeSchoolCode(page, '100');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Class 12', exact: true }).click();
  await page.locator('[data-group=math]').click();
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await page.locator('#subjects').waitFor();
  await page.locator('#subjects input[name=strongest]').first().check();
  await page.locator('#enjoyedSubject').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  for (const field of await page.locator('#ratings fieldset:has(input[type=radio])').all()) {
    const id = await field.locator('input[type=radio]').first().getAttribute('name');
    await field.locator(`input[value="${RATINGS[id]}"]`).check();
  }
  await page.locator('#ratings [data-skip=activity_extra]').click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  if (await page.locator('[data-field]').count()) await page.locator('[data-field]').first().click();
  await page.locator('#choices').waitFor();
  for (const field of await page.locator('#choices fieldset').all()) await field.locator('input[type=checkbox]').first().check();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.locator('#plans').waitFor();
  await page.locator('#plan-years').selectOption('3');
  await page.locator('#plan-where').selectOption('near_home'); await page.locator('#plan-district').selectOption('kottayam');
  await page.getByRole('button', { name: 'See my results', exact: true }).click();
  await page.locator('#personalised').waitFor({ timeout: 5000 });
  for (const field of await page.locator('#personalised fieldset:has(input[type=checkbox])').all()) await field.locator('input[type=checkbox]').first().check();
  await page.locator('#written-N7').fill(WRITTEN);
  await page.locator('#personalised [data-skip=N8]').click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.locator('#experience').waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: Text.t('experience.skip'), exact: true }).click();
  await page.getByText('0001-100', { exact: true }).waitFor({ timeout: 8000 });

  // The three Courses each have their own reasons.
  const cards = page.locator('.course-result');
  assert.equal(await cards.count(), 3);
  const lists = [];
  for (let i = 0; i < 3; i++) {
    const items = await cards.nth(i).locator('.why-list li').allInnerTexts();
    assert.ok(items.length >= 1 && items.length <= 4, tag + ' card ' + i + ' has 1 to 3 reasons (plus a separator line)');
    lists.push(items.join('\n'));
  }
  assert.equal(new Set(lists).size, 3, tag + ': three different reason lists');
  assert.equal(await page.getByText('helped this course match your answers').count(), 0, 'the shared sentence is gone');
  // The comparison.
  const compare = page.locator('#howCompare');
  assert.equal(await compare.locator('h2').innerText(), Text.t('reasons.compare.title'));
  assert.equal(await compare.locator('h3').count(), 2);
  const compareText = await compare.innerText();
  assert.ok(!/bvm|holy cross/i.test(await page.locator('main').innerText()), 'BVM is never mentioned');
  assert.ok(!/\d+%\s*(?:ahead|more)/.test(compareText));
  if (scenario === 'ai-on') {
    const all = lists.join('\n') + compareText;
    assert.ok(all.includes('rebuilt my brother laptop') || all.includes(WRITTEN), 'the student\'s own words are quoted where they lifted a Course');
  }
  // Take-home report: the same text is on the printed page.
  await page.emulateMedia({ media: 'print' });
  for (const selector of ['.why-list', '#howCompare']) assert.ok(await page.locator(selector).first().isVisible(), selector + ' prints');
  assert.equal(await page.locator('#howCompare').innerText(), compareText, 'print shows the same comparison');
  await page.emulateMedia({ media: 'screen' });
  await page.addScriptTag({ path: path.join(root, 'tests/axe.min.js') });
  const violations = await page.evaluate(async () => (await axe.run()).violations);
  outcome.audits.push({ width, scenario, violations });
  assert.deepEqual(violations, [], tag + ' axe');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'horizontal overflow ' + tag);
  await page.screenshot({ path: path.join(evidence, `issue-55-${tag}-results.png`), fullPage: true });
  outcome.samples.push({ tag, whyLists: lists, compare: compareText });
  await context.close(); await mock.close();
}

async function run() {
  const outcome = { external: [], errors: [], audits: [], samples: [] };
  let browser, completed = false;
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    for (const width of [390, 1280]) for (const scenario of ['ai-on', 'ai-off']) await journey(browser, width, scenario, outcome);
    assert.deepEqual(outcome.external, []); assert.deepEqual(outcome.errors, []);
    completed = true;
    console.log('PASS: per-Course reasons and How these compare at 390/1280, AI on and off; axe 0; third-party requests 0; browser errors 0.');
  } finally {
    fs.writeFileSync(path.join(evidence, 'issue-55-browser-audits.json'), JSON.stringify({ completed, ...outcome }, null, 2));
    await browser?.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
