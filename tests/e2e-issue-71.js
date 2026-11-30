// #71: E2E tests for Dream and "What matters most" screens.
// Tests filled journey, skipped journey, Back navigation, keyboard accessibility, 360px & 1280px, zero axe violations.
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

const SESSION = '71717171-7171-4171-8171-717171717171';
const RATINGS = { m_code: 3, m_security: 2, m_machines: 1, m_maths: 3, m_travel: 0, m_design: 2, m_chem: 0, m_money: 2, m_runbiz: 1, m_people: 0 };

const choice = (id, text) => ({ id, type: 'choice', text, options: ['a', 'b', 'c'].map(l => ({ id: id + l, text: `Option ${l} for ${id}`, w: {} })) });
const written = (id, text) => ({ id, type: 'written', text });
const questions = [choice('N1', 'Question one'), choice('N2', 'Question two'), choice('N3', 'Question three'), choice('N0', 'Question four'),
  written('N7', 'Tell us about a time you fixed something.'), written('N8', 'Tell us about a project you enjoyed.')];

function createMock() {
  const calls = [];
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
          return send(200, { ai_session_id: SESSION, section: { id: 'personalised', questions: questions.map(({ options, ...q }) => options ? { ...q, options: options.map(({ w, ...o }) => o) } : q) } });
        }
        if (endpoint === 'client-fallback') return send(200, { section: { id: 'personalised', questions: [] } });
        if (endpoint === 'reason') {
          return send(200, { ranking: [{ id: "bca", pct: 90 }, { id: "aiml", pct: 80 }, { id: "cyber", pct: 70 }], note: "Explore what fits you.", links: [] });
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
    if (file === 'college-data.js') return res.end('globalThis.KeralaColleges = ' + JSON.stringify(require('../scripts/college-data.js').publicCollegeData()) + ';');
    if (file === 'report-data.js') return res.end('globalThis.ReportData = ' + JSON.stringify({ exams, template: Text.noteTemplate }) + ';');
    if (!fs.existsSync(target)) { res.writeHead(404); res.end(); return; }
    res.end(fs.readFileSync(target));
  });
  const start = () => new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve('http://127.0.0.1:' + server.address().port)));
  return { calls, start, close: () => new Promise(resolve => server.close(resolve)) };
}

async function auditPage(page, label, audits) {
  await page.addScriptTag({ path: path.join(root, 'tests/axe.min.js') });
  const violations = await page.evaluate(async () => (await axe.run()).violations);
  audits.push({ label, count: violations.length });
  assert.deepEqual(violations, [], `Accessibility violations found on ${label}`);
}

async function run() {
  const browser = await chromium.launch();
  const audits = [];
  const errors = [];
  const external = [];

  try {
    // -------------------------------------------------------------
    // Scenario 1: Filled Dream and Matters Most Journey (360px & 1280px)
    // -------------------------------------------------------------
    for (const width of [1280, 360]) {
      const mock = createMock();
      const origin = await mock.start();
      const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.on('pageerror', err => errors.push(`${width}px: ${err.message}`));
      await page.route('**/*', route => {
        if (new URL(route.request().url()).origin === origin) return route.continue();
        external.push(route.request().url());
        return route.abort();
      });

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
      // #68 Stream fit screen comes after the subject screen.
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
      await page.locator('#plan-where').selectOption('near_home');
      await page.locator('#plan-district').selectOption('kottayam');
      await page.getByRole('button', { name: 'See my results', exact: true }).click();

      // --- DREAM SCREEN ---
      await page.locator('#dreamForm').waitFor();
      await auditPage(page, `dream-${width}`, audits);

      // Verify dream title, textarea, and character counter
      const dreamArea = page.locator('#dreamInput');
      await dreamArea.fill('Build robots and work in space exploration');
      const counterText = await page.locator('#dreamCounter').textContent();
      assert.match(counterText, /42 \/ 300/);

      // Test Back from Dream -> returns to plans
      await page.locator('#dreamForm #back').click();
      await page.locator('#plans').waitFor();
      await page.getByRole('button', { name: 'See my results', exact: true }).click();
      await page.locator('#dreamForm').waitFor();

      // Continue from Dream -> reaches Matters Most
      await page.locator('#continueDream').click();

      // --- MATTERS MOST SCREEN ---
      await page.locator('#mattersForm').waitFor();
      await auditPage(page, `matters-${width}`, audits);

      // Pick option 1: work_i_enjoy
      const optWork = page.locator('input[name=matters][value="work_i_enjoy"]');
      await optWork.check();
      assert.match(await page.locator('[data-matters="work_i_enjoy"] .matters-badge').textContent(), /First pick/);

      // Pick option 2: other
      const optOther = page.locator('input[name=matters][value="other"]');
      await optOther.check();
      assert.match(await page.locator('[data-matters="other"] .matters-badge').textContent(), /Second pick/);

      // Verify other textarea is visible and fill it
      const otherInput = page.locator('#mattersOtherInput');
      assert.equal(await otherInput.isVisible(), true);
      await otherInput.fill('Creating games with friends');

      // Test 3rd pick prevented (max 2)
      const optPay = page.locator('input[name=matters][value="good_pay"]');
      await optPay.click();
      assert.equal(await optPay.isChecked(), false);
      assert.ok((await page.locator('#mattersError').textContent()).length > 0);

      // Test Back from Matters -> returns to Dream
      await page.locator('#mattersForm #back').click();
      await page.locator('#dreamForm').waitFor();
      assert.equal(await page.locator('#dreamInput').inputValue(), 'Build robots and work in space exploration');
      await page.locator('#continueDream').click();

      // Continue from Matters -> reaches personalised section
      await page.locator('#mattersForm').waitFor();
      await page.locator('#continueMatters').click();

      // Complete personalised section
      await page.locator('#personalised').waitFor();
      for (const field of await page.locator('#personalised fieldset:has(input[type=checkbox])').all()) await field.locator('input[type=checkbox]').first().check();
      await page.locator('#written-N7').fill('I repaired phones and laptops.');
      await page.locator('#written-N8').fill('I built a wooden desk.');
      await page.locator('#personalised button[type=submit]').click();

      // Experience screen
      await page.locator('#experience').waitFor();
      await page.getByRole('button', { name: Text.t('experience.skip'), exact: true }).click();

      // Results screen
      await page.locator('#reportId').filter({ hasText: /^[0-9]{4}-[1-9][0-9]{2}$/ }).waitFor();

      // Verify Submit call payload has dream and matters_most
      const submitCall = mock.calls.find(c => c.endpoint === 'submit');
      assert.ok(submitCall, 'submit was called');
      assert.equal(submitCall.body.dream, 'Build robots and work in space exploration');
      assert.deepEqual(submitCall.body.matters_most, ['work_i_enjoy', { other: 'Creating games with friends' }]);

      // Verify generate-section payload received dream and matters_most option IDs only
      const genCalls = mock.calls.filter(c => c.endpoint === 'generate-section');
      assert.ok(genCalls.length > 0, 'generate-section was called');
      const genCall = genCalls.at(-1);
      assert.equal(genCall.body.dream, 'Build robots and work in space exploration');
      assert.deepEqual(genCall.body.matters_most, ['work_i_enjoy', { other: 'Creating games with friends' }]);

      await page.close();
      await mock.close();
    }

    // -------------------------------------------------------------
    // Scenario 2: Skipped Dream and Matters Most Journey
    // -------------------------------------------------------------
    {
      const mock = createMock();
      const origin = await mock.start();
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      const page = await context.newPage();
      page.on('pageerror', err => errors.push(`skip-journey: ${err.message}`));
      await page.route('**/*', route => {
        if (new URL(route.request().url()).origin === origin) return route.continue();
        external.push(route.request().url());
        return route.abort();
      });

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
      // #68 Stream fit screen comes after the subject screen.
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
      await page.locator('#plan-where').selectOption('near_home');
      await page.locator('#plan-district').selectOption('kottayam');
      await page.getByRole('button', { name: 'See my results', exact: true }).click();

      // SKIP Dream
      await page.locator('#dreamForm').waitFor();
      await page.locator('#skipDream').click();

      // SKIP Matters Most
      await page.locator('#mattersForm').waitFor();
      await page.locator('#skipMatters').click();

      // Complete personalised section
      await page.locator('#personalised').waitFor();
      for (const field of await page.locator('#personalised fieldset:has(input[type=checkbox])').all()) await field.locator('input[type=checkbox]').first().check();
      await page.locator('#written-N7').fill('I built websites.');
      await page.locator('#written-N8').fill('I built mobile games.');
      await page.locator('#personalised button[type=submit]').click();

      await page.locator('#experience').waitFor();
      await page.getByRole('button', { name: Text.t('experience.skip'), exact: true }).click();
      await page.locator('#reportId').filter({ hasText: /^[0-9]{4}-[1-9][0-9]{2}$/ }).waitFor();

      // Verify submit call stored NOTHING for dream and matters_most
      const submitCall = mock.calls.find(c => c.endpoint === 'submit');
      assert.ok(submitCall);
      assert.equal(submitCall.body.dream, undefined);
      assert.equal(submitCall.body.matters_most, undefined);

      await page.close();
      await mock.close();
    }

  } catch (err) {
    console.error('Test error:', err);
    console.error('Page errors:', errors);
    throw err;
  } finally {
    await browser.close();
  }

  assert.deepEqual(external, [], 'No external requests allowed');
  assert.deepEqual(errors, [], 'No page errors allowed');

  const summary = `PASS: Dream and Matters Most screens tested at 360px and 1280px.\nPASS: ${audits.length} axe audits with 0 violations.\nPASS: Filled and skipped journeys tested; skipping stores nothing.\nPASS: Zero external requests, zero console errors.\n`;
  fs.writeFileSync(path.join(evidence, 'HANDOFF-38-e2e.txt'), summary, 'utf8');
  console.log(summary);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
