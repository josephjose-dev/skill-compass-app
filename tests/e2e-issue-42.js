// Ticket #42 browser journey: batched personalised section at 390 and 1280 px.
// Local synthetic server only; no provider, database or third-party calls.
// Scenarios: adaptive (two batches), stopped (the next batch fails, so the closing questions end it), ten (one screen).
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
const SESSION = '11111111-1111-4111-8111-111111111111';

const choice = (id, text) => ({ id, type: 'choice', text, allowOther: true,
  options: ['a', 'b', 'c'].map(l => ({ id: id + l, text: `Synthetic option ${l} for ${id}` })) });
const written = (id, text) => ({ id, type: 'written', text, allowOther: true });
const closing = [choice('N0', 'Which of these sounds most like you?'), written('N8', 'Has anyone suggested a course to you?')];
const batch1 = [choice('N1', 'Synthetic question one'), choice('N2', 'Synthetic question two'), choice('N3', 'Synthetic question three'), written('N7', 'Tell us about a time you made something.')];
const batch2 = [choice('Nb2c1', 'Synthetic follow-up one'), choice('Nb2c2', 'Synthetic follow-up two')];
const ten = [...Array.from({ length: 7 }, (_, i) => choice('Nb1c' + (i + 1), 'Synthetic ten-set question ' + (i + 1))),
  ...Array.from({ length: 3 }, (_, i) => written('Nb1w' + (i + 1), 'Synthetic written question ' + (i + 1)))];
const result = { ranking: [{ id: 'bca', pct: 80 }, { id: 'aiml', pct: 70 }, { id: 'cyber', pct: 60 }], note: 'You like making things.', pick: null, links: [] };

async function run() {
  const calls = [];
  let scenario = 'adaptive';
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/.netlify/functions/')) {
      const endpoint = url.pathname.split('/').at(-1);
      let raw = ''; req.on('data', chunk => { raw += chunk; });
      req.on('end', () => {
        let body = null; try { body = JSON.parse(raw); } catch { /* GET */ }
        calls.push({ endpoint, body });
        res.setHeader('Content-Type', 'application/json');
        const send = (status, data) => { res.writeHead(status); res.end(JSON.stringify(data)); };
        if (endpoint === 'generate-section') {
          if (body?.ai_session_id) {
            if (scenario === 'stopped') return send(503, {});
            return send(200, { ai_session_id: SESSION, section: { id: 'personalised', questions: batch2 }, batch: { index: 2, more: false, asked: 6, max: 10 } });
          }
          if (scenario === 'ten') return send(200, { ai_session_id: SESSION, section: { id: 'personalised', questions: ten }, batch: { index: 1, more: false, asked: 10, max: 10 }, closing });
          return send(200, { ai_session_id: SESSION, section: { id: 'personalised', questions: batch1 }, batch: { index: 1, more: true, asked: 4, max: 10 }, closing });
        }
        if (endpoint === 'reason') return send(200, result);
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
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  let browser; const external = [], errors = [], audits = []; let completed = false;
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    for (const width of [390, 1280]) for (const name of ['adaptive', 'stopped', 'ten']) {
      scenario = name; calls.length = 0;
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', route => {
        if (new URL(route.request().url()).origin === origin) return route.continue();
        external.push(route.request().url()); return route.abort();
      });
      const capture = async label => {
        await page.addScriptTag({ path: path.join(root, 'tests/axe.min.js') });
        const violations = await page.evaluate(async () => (await axe.run()).violations);
        audits.push({ width, scenario: name, label, violations });
        assert.deepEqual(violations, [], name + ' ' + label);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'horizontal overflow ' + name + ' ' + label);
        await page.screenshot({ path: path.join(evidence, `issue-42-${name}-${width}-${label}.png`), fullPage: true });
      };
      await page.goto(origin + '/ai/');
      await typeSchoolCode(page, '100');
      await page.getByRole('button', { name: 'Start', exact: true }).click();
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      await page.getByRole('button', { name: 'Class 12', exact: true }).click();
      await page.locator('[data-group=math]').click();
      await page.getByRole('heading', { name: 'Did you take Maths?' }).waitFor();
      await page.getByRole('button', { name: 'Yes', exact: true }).click();
      await page.locator('#subjects').waitFor();
      await page.locator('#subjects input[name=strongest]').first().check();
      await page.locator('#enjoyedSubject').selectOption({ index: 1 });
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      for (const field of await page.locator('#ratings fieldset:has(input[type=radio])').all()) await field.locator('input[value="2"]').check();
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      if (await page.locator('[data-field]').count()) await page.locator('[data-field]').first().click();
      if (await page.locator('#choices').count()) {
        for (const field of await page.locator('#choices fieldset').all()) await field.locator('input[type=checkbox]').first().check();
        await page.getByRole('button', { name: 'Continue', exact: true }).click();
      }
      await page.locator('#plans').waitFor();
      await page.locator('#plan-years').selectOption({ index: 1 });
      await page.locator('#plan-where').selectOption('near_home'); await page.locator('#plan-district').selectOption('prefer_not');
      await page.getByRole('button', { name: 'See my results', exact: true }).click();
      if (await page.locator('#personalised').count() === 0 && await page.getByRole('button', { name: 'Continue', exact: true }).count()) await page.getByRole('button', { name: 'Continue', exact: true }).click();
      await page.locator('#personalised').waitFor();
      const fill = async () => {
        for (const field of await page.locator('#personalised fieldset').all()) {
          if (await field.locator('input[type=checkbox]').count()) await field.locator('input[type=checkbox]').first().check();
          else await field.locator('textarea').fill('I like making small things with my friends.');
        }
      };
      const legends = async () => page.locator('#personalised legend').allInnerTexts();
      if (name === 'ten') {
        assert.equal((await legends()).length, 12, 'ten questions plus the two closing ones on one screen');
        assert.equal(await page.getByRole('button', { name: 'Next questions' }).count(), 0);
        await capture('ten-screen'); await fill();
        await page.getByRole('button', { name: 'Continue', exact: true }).click(); await page.locator('#experience').waitFor(); await page.getByRole('button', { name: 'Skip', exact: true }).click();
      } else {
        assert.equal((await legends()).length, 4, 'first batch shows 4 questions, no closing yet');
        assert.equal(await page.getByRole('button', { name: 'Back', exact: true }).count(), 1);
        await capture('batch-1'); await fill();
        await page.getByRole('button', { name: 'Next questions', exact: true }).click();
        await page.locator('#personalised legend', { hasText: 'Synthetic question one' }).waitFor({ state: 'detached' });
        // Ticket #53: the loading screen shows while the next batch is written; wait for the next form.
        await page.locator('#personalised').waitFor();
        if (name === 'adaptive') {
          const second = await legends();
          assert.deepEqual(second.map(t => t.split('. ')[0]), ['5', '6', '7', '8'], 'numbering continues; closing joins the last batch');
          assert.equal(await page.getByRole('button', { name: 'Back', exact: true }).count(), 0, 'earlier batches are already sent');
          await capture('batch-2');
        } else {
          const only = await legends();
          assert.deepEqual(only.map(t => t.split('. ')[0]), ['5', '6'], 'a failed next batch leaves just the closing questions');
          await capture('closing-only');
        }
        await fill();
        await page.getByRole('button', { name: 'Continue', exact: true }).click(); await page.locator('#experience').waitFor(); await page.getByRole('button', { name: 'Skip', exact: true }).click();
      }
      await page.getByText('0001-100', { exact: true }).waitFor();
      await capture('results');
      const generate = calls.filter(c => c.endpoint === 'generate-section' && c.body);
      const reason = calls.find(c => c.endpoint === 'reason').body;
      if (name === 'ten') {
        assert.equal(generate.length, 1);
        assert.equal(Object.keys(reason.section_answers).length, 8, '7 choice questions and the closing choice are answered');
        assert.equal(reason.batches_seen, 1);
      } else {
        assert.equal(generate.length, 2, name + ': one first request and one continuation');
        const next = generate[1].body;
        assert.deepEqual(Object.keys(next).sort(), ['ai_session_id', 'section_answers', 'wait_budget_ms', 'written']);
        assert.deepEqual(Object.keys(next.section_answers).sort(), ['N1', 'N2', 'N3']);
        assert.ok(Number.isInteger(next.wait_budget_ms) && next.wait_budget_ms > 0 && next.wait_budget_ms <= 46000);
        assert.equal(reason.batches_seen, name === 'adaptive' ? 2 : 1);
        assert.ok(Object.hasOwn(reason.section_answers, 'N0'), 'closing question answered');
        if (name === 'adaptive') assert.ok(Object.hasOwn(reason.section_answers, 'Nb2c1'), 'second batch answered');
      }
      const submit = calls.find(c => c.endpoint === 'submit').body;
      assert.equal(submit.ai_session_id, SESSION);
      await page.close();
    }
    assert.deepEqual(external, []); assert.deepEqual(errors, []);
    completed = true;
    console.log('PASS: batched personalised section (adaptive, stopped, ten) at 390/1280; axe 0; third-party requests 0; browser errors 0.');
  } finally {
    fs.writeFileSync(path.join(evidence, 'issue-42-browser-audits.json'), JSON.stringify({ completed, audits, external, errors }, null, 2));
    await browser?.close(); await new Promise(resolve => server.close(resolve));
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
