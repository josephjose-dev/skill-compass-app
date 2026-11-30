// Ticket #53 browser journey: the counsellor mode (4 questions, then 6 follow-ups) behind a calm loading screen.
// Local synthetic server only; no provider, database or third-party calls. Slow and hung model calls are simulated
// by the server mock; a faked page clock lets the 32 s waits run in a moment.
// Scenarios: counsellor (slow batches, then 10 questions), hang-first (static bank after the wait), hang-second (closing only).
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
// The mock model holds each answer until the test releases it, so the loading screen is on show for as long as the test needs.
const held = [];
const release = async () => { while (!held.length) await new Promise(r => setTimeout(r, 25)); held.shift()(); };

const choice = (id, text) => ({ id, type: 'choice', text, allowOther: true,
  options: ['a', 'b', 'c'].map(l => ({ id: id + l, text: `Synthetic option ${l} for ${id}` })) });
const written = (id, text) => ({ id, type: 'written', text, allowOther: true });
const closing = [choice('N0', 'Which of these sounds most like you?'), written('N8', 'Has anyone suggested a course to you?')];
const batch1 = [choice('N1', 'Synthetic question one'), choice('N2', 'Synthetic question two'), choice('N3', 'Synthetic question three'), written('N7', 'Tell us about a time you made something.')];
const batch2 = [1, 2, 3, 4].map(i => choice('Nb2c' + i, 'Synthetic follow-up ' + i)).concat([1, 2].map(i => written('Nb2w' + i, 'Synthetic written follow-up ' + i)));
const bank = { id: 'personalised', questions: [1, 2, 3, 4].map(i => choice('F' + i, 'Static bank question ' + i)).concat([1, 2].map(i => written('Fw' + i, 'Static bank written ' + i))) };
const result = { ranking: [{ id: 'bca', pct: 80 }, { id: 'aiml', pct: 70 }, { id: 'cyber', pct: 60 }], note: 'You like making things.', pick: null, links: [] };
const TITLE = Text.t('personalised.loading.title');

async function run() {
  const calls = [];
  let scenario = 'counsellor';
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/.netlify/functions/')) {
      const endpoint = url.pathname.split('/').at(-1);
      let raw = ''; req.on('data', chunk => { raw += chunk; });
      req.on('end', () => {
        let body = null; try { body = JSON.parse(raw); } catch { /* GET */ }
        calls.push({ endpoint, body });
        res.setHeader('Content-Type', 'application/json');
        const send = (status, data, hold = false) => { const reply = () => { res.writeHead(status); res.end(JSON.stringify(data)); }; if (hold) held.push(reply); else reply(); };
        if (endpoint === 'generate-section') {
          if (body?.ai_session_id) {
            if (scenario === 'hang-second') return; // never answers: the client gives up
            return send(200, { ai_session_id: SESSION, section: { id: 'personalised', questions: batch2 }, batch: { index: 2, more: false, asked: 10, max: 10 } }, true);
          }
          if (scenario === 'hang-first') return;
          return send(200, { ai_session_id: SESSION, section: { id: 'personalised', questions: batch1 }, batch: { index: 1, more: true, asked: 4, max: 10 }, closing }, true);
        }
        if (endpoint === 'client-fallback') return send(200, { section: bank });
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
    for (const [width, reducedMotion] of [[390, 'reduce'], [1280, 'no-preference']]) for (const name of ['counsellor', 'hang-first', 'hang-second']) {
      scenario = name; calls.length = 0; held.length = 0;
      const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion });
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', route => {
        if (new URL(route.request().url()).origin === origin) return route.continue();
        external.push(route.request().url()); return route.abort();
      });
      // Test harness only: make AbortSignal.timeout follow the page clock, so a 46 s wait can be fast-forwarded.
      await page.addInitScript(() => {
        AbortSignal.timeout = ms => { const c = new AbortController(); setTimeout(() => c.abort(new DOMException('timed out', 'TimeoutError')), ms); return c.signal; };
      });
      await page.clock.install();
      const capture = async label => {
        await page.addScriptTag({ path: path.join(root, 'tests/axe.min.js') });
        const violations = await page.evaluate(async () => (await axe.run()).violations);
        audits.push({ width, scenario: name, label, violations });
        assert.deepEqual(violations, [], name + ' ' + label);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'horizontal overflow ' + name + ' ' + label);
        await page.screenshot({ path: path.join(evidence, `issue-53-${name}-${width}-${label}.png`), fullPage: true });
      };
      // The loading screen: the exact catalog text, a polite live region, no spinner-only state, motion only when allowed.
      const loadingScreen = async label => {
        await page.locator('#sectionLoading').waitFor();
        assert.equal(await page.locator('h1').innerText(), TITLE);
        assert.equal(TITLE, "We're personalising your questions");
        const region = page.locator('#sectionLoading');
        assert.equal(await region.getAttribute('role'), 'status');
        assert.equal(await region.getAttribute('aria-live'), 'polite');
        assert.equal((await region.innerText()).trim(), Text.t('personalised.loading.detail'), 'a second line of plain words, not only a spinner');
        const animation = await page.locator('.personalising-bars span').first().evaluate(el => getComputedStyle(el).animationName);
        if (reducedMotion === 'reduce') assert.equal(animation, 'none', 'reduced motion: nothing moves');
        else assert.notEqual(animation, 'none');
        await capture(label);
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
      // The plans flow may ask one more question (district) before the personalised section opens.
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      const fill = async () => {
        for (const field of await page.locator('#personalised fieldset').all()) {
          if (await field.locator('input[type=checkbox]').count()) await field.locator('input[type=checkbox]').first().check();
          else await field.locator('textarea').fill('I like making small things with my friends.');
        }
      };
      const legends = async () => page.locator('#personalised legend').allInnerTexts();
      if (name === 'hang-first') {
        await loadingScreen('loading-first');
        await page.clock.fastForward(45000);
        assert.equal(await page.locator('#sectionLoading').count(), 1, 'still waiting for the model at 45 s');
        await page.clock.fastForward(2000);
        await page.locator('#personalised').waitFor();
        assert.deepEqual((await legends()).map(t => t.split('. ')[1]), ['Static bank question 1', 'Static bank question 2', 'Static bank question 3', 'Static bank question 4', 'Static bank written 1', 'Static bank written 2'], 'after 36 s the static bank is served');
        await capture('bank');
        await fill();
        await page.getByRole('button', { name: 'Continue', exact: true }).click(); await page.locator('#experience').waitFor(); await page.getByRole('button', { name: 'Skip', exact: true }).click();
      } else {
        // Loading screen while the first batch is written (the request starts on the choices screen and is slow).
        await loadingScreen('loading-first');
        await release();
        await page.locator('#personalised').waitFor();
        assert.equal((await legends()).length, 4, 'first batch shows 4 questions, no closing yet');
        await capture('batch-1'); await fill();
        await page.getByRole('button', { name: 'Next questions', exact: true }).click();
        await loadingScreen('loading-second');
        if (name === 'counsellor') await release();
        assert.equal(await page.getByRole('button', { name: 'Back', exact: true }).count(), 0, 'no Back once batch 1 is sent');
        if (name === 'hang-second') {
          await page.clock.fastForward(45000);
          assert.equal(await page.locator('#sectionLoading').count(), 1, 'still waiting for batch 2 at 45 s');
          await page.clock.fastForward(2000);
          await page.locator('#personalised').waitFor();
          assert.deepEqual((await legends()).map(t => t.split('. ')[0]), ['5', '6'], 'after the wait only the closing questions remain');
          await capture('closing-only');
        } else {
          await page.locator('#personalised').waitFor();
          const second = await legends();
          assert.deepEqual(second.map(t => t.split('. ')[0]), ['5', '6', '7', '8', '9', '10', '11', '12'], '6 follow-ups numbered on, then the 2 closing questions');
          assert.equal(second.length - 2 + 4, 10, 'exactly 10 AI questions in total');
          await capture('batch-2');
        }
        await fill();
        await page.getByRole('button', { name: 'Continue', exact: true }).click(); await page.locator('#experience').waitFor(); await page.getByRole('button', { name: 'Skip', exact: true }).click();
      }
      await page.getByText('0001-100', { exact: true }).waitFor();
      await capture('results');
      const generate = calls.filter(c => c.endpoint === 'generate-section' && c.body);
      const reason = calls.find(c => c.endpoint === 'reason');
      if (name === 'hang-first') {
        assert.equal(generate.length, 1, 'no continuation after the fallback');
        assert.equal(reason, undefined, 'the bank section is submitted as a client fallback, never reasoned');
        assert.equal(calls.find(c => c.endpoint === 'submit').body.section, 'client_fallback');
      } else {
        assert.equal(generate.length, 2, name + ': one first request and one continuation');
        const next = generate[1].body;
        assert.deepEqual(Object.keys(next).sort(), ['ai_session_id', 'section_answers', 'wait_budget_ms', 'written']);
        assert.ok(next.wait_budget_ms > 42000 && next.wait_budget_ms <= 46000, 'the second call may take up to 46 s: ' + next.wait_budget_ms);
        assert.equal(reason.body.batches_seen, name === 'counsellor' ? 2 : 1);
        if (name === 'counsellor') assert.ok(Object.hasOwn(reason.body.section_answers, 'Nb2c4'), 'second batch answered');
        assert.equal(calls.find(c => c.endpoint === 'submit').body.ai_session_id, SESSION);
      }
      await context.close();
    }
    assert.deepEqual(external, []); assert.deepEqual(errors, []);
    completed = true;
    console.log('PASS: counsellor mode (slow batches then 10 questions; hung first call falls back; hung second call closes) at 390/1280; axe 0; third-party requests 0; browser errors 0.');
  } finally {
    fs.writeFileSync(path.join(evidence, 'issue-53-browser-audits.json'), JSON.stringify({ completed, audits, external, errors }, null, 2));
    await browser?.close(); await new Promise(resolve => server.close(resolve));
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
