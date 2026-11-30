// #75: local synthetic full student journey. HTTP boundaries only; no AI or database calls.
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
          return send(200, { ranking: [{ id: "bpt", pct: 90 }, { id: "bca", pct: 80 }, { id: "nursing", pct: 70 }], note: "Explore what fits you.", links: [] });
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
  await page.locator('[data-stream-fit="yes"]').click();
  if (await page.locator('#treeForm').count()) {
    while (await page.locator('#treeForm').count()) {
      await page.locator('input[name="tree_option"]').first().check();
      await page.locator('#treeForm button[type=submit]').click();
      try { await page.waitForSelector('#treeForm, #plans', { timeout: 2000 }); } catch { break; }
    }
  } else {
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
  }
  await page.locator('#plans').waitFor();
  await page.locator('#plan-years').selectOption('3');
  await page.locator('#plan-where').selectOption('near_home'); await page.locator('#plan-district').selectOption('kottayam');
  await page.getByRole('button', { name: 'See my results', exact: true }).click();
  await page.locator('#dreamForm').waitFor();
  await page.locator('#skipDream').click();
  await page.locator('#mattersForm').waitFor();
  await page.locator('#skipMatters').click();
  await page.locator('#personalised').waitFor({ timeout: 5000 });
  for (const field of await page.locator('#personalised fieldset:has(input[type=checkbox])').all()) await field.locator('input[type=checkbox]').first().check();
  await page.locator('#written-N7').fill(WRITTEN);
  await page.locator('#personalised [data-skip=N8]').click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.locator('#experience').waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: Text.t('experience.skip'), exact: true }).click();
  await page.getByText('0001-100', { exact: true }).waitFor({ timeout: 8000 });

  const cards = page.locator(".course-result");
  assert.equal(await cards.count(), 3);
  const both = cards.nth(0), neither = cards.nth(1);
  assert.match(await both.innerText(), /BPT/);
  assert.equal(await both.locator(".course-demand summary").getByText("High demand", { exact: true }).count(), 1);
  assert.equal(await both.getByRole("heading", { name: "Abroad options" }).count(), 1);
  assert.equal(await neither.locator(".course-demand, .course-abroad").count(), 0);
  assert.equal(await cards.nth(2).locator(".course-demand").count(), 0);
  const summary = both.locator("summary");
  await both.locator(".course-abroad a").first().focus();
  await page.keyboard.press("Shift+Tab");
  assert.ok(await summary.evaluate(el => el === document.activeElement), "keyboard reaches label");
  assert.ok(await both.locator(".course-demand p").first().isVisible(), "focus reveals provenance");
  assert.match(await both.locator(".course-demand").innerText(), /It is not a promise of a job[\s\S]*Source: Ministry.*checked 29 October 2026/);
  await summary.press("Enter");
  assert.equal(await both.locator(".course-demand p").first().isVisible(), false, "Enter closes disclosure");
  await both.locator(".course-abroad a").first().focus();
  await summary.click();
  assert.ok(await both.locator(".course-demand p").first().isVisible(), "one tap reveals provenance");
  const route = both.locator(".course-abroad a").first();
  assert.ok(await both.locator(".course-abroad a").count() >= 2, "every Abroad source shown");
  assert.equal(await route.getAttribute("target"), "_blank");
  assert.equal(await route.getAttribute("rel"), "noopener noreferrer");
  assert.match(await both.locator(".course-abroad").innerText(), /does not establish automatic acceptance/);
  await page.emulateMedia({ media: "print" });
  assert.equal(await both.locator(".course-demand").isVisible(), false, "print hides the collapsed disclosure");
  const printed = await both.locator(".course-demand-print").innerText();
  assert.match(printed, /High demand[\s\S]*Source: Ministry[\s\S]*https:\/\//, "print shows High demand with its source");
  await page.emulateMedia({ media: "screen" });
  assert.equal(await both.locator(".course-demand-print").isVisible(), false, "screen hides the print copy");
  await page.addScriptTag({ path: path.join(root, "tests/axe.min.js") });
  const violations = await page.evaluate(async () => (await axe.run()).violations);
  outcome.audits.push({ width, violations });
  assert.deepEqual(violations, []);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no horizontal overflow");
  await both.screenshot({ path: path.join(evidence, `HANDOFF-36-course-${width}.png`) });
  outcome.samples.push({ width, sourced: await both.innerText(), unsourced: await neither.innerText() });
  } finally { await context.close(); await mock.close(); }
}

async function run() {
  const outcome = { external: [], errors: [], audits: [], samples: [] };
  let browser, completed = false;
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    for (const width of [360, 1280]) for (const scenario of ['ai-on']) await journey(browser, width, scenario, outcome);
    assert.deepEqual(outcome.external, []); assert.deepEqual(outcome.errors, []);
    completed = true;
    console.log('PASS: sourced and unsourced Course cards at 360/1280; focus/tap source disclosure; axe 0; third-party requests 0; browser errors 0.');
  } finally {
    fs.writeFileSync(path.join(evidence, 'HANDOFF-36-browser-audits.json'), JSON.stringify({ completed, ...outcome }, null, 2));
    await browser?.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
