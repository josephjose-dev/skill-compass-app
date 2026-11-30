// tests/e2e-issue-69.js
// Deep-dive tree journey with AI off (one of the 4 combinations: cs_math).
// Local real handlers, in-memory store, zero external calls, Playwright with axe audits.
const assert = require('node:assert/strict');
const { typeSchoolCode } = require('./helpers/school-code');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
const { fakeStore } = require('./ai/fixtures');
const Scoring = require('../scoring');
const root = path.resolve(__dirname, '..');
const scratchDir = path.join(root, 'scratch');
if (!fs.existsSync(scratchDir)) fs.mkdirSync(scratchDir, { recursive: true });
const evidence = path.join(scratchDir, 'HANDOFF-39-e2e.txt');

(async () => {
  const { createMemoryStore } = await import('../netlify/functions/lib/db.mjs');
  const { createGenerateSectionHandler } = await import('../netlify/functions/generate-section.mjs');
  const { createClientFallbackHandler } = await import('../netlify/functions/client-fallback.mjs');
  const { createReasonHandler } = await import('../netlify/functions/reason.mjs');
  const { createSubmitHandler } = await import('../netlify/functions/submit.mjs');

  const store = { ...createMemoryStore(), ...fakeStore() };
  const handlers = {
    'generate-section': createGenerateSectionHandler({ store, mode: 'fallback' }),
    'client-fallback': createClientFallbackHandler({ store }),
    reason: createReasonHandler({ store, mode: 'fallback' }),
    submit: createSubmitHandler({ store })
  };

  const saved = [], external = [], errors = [], statuses = [];
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/.netlify/functions/')) {
        const endpoint = url.pathname.split('/').at(-1);
        if (endpoint === 'school') { res.setHeader('Content-Type', 'application/json'); res.end('{"active":true}'); return; }
        const chunks = []; for await (const chunk of req) chunks.push(chunk);
        const raw = Buffer.concat(chunks).toString();
        const response = await handlers[endpoint](new Request(url, { method: req.method, headers: { 'content-type': 'application/json' }, body: raw }));
        statuses.push([endpoint, response.status]);
        if (endpoint === 'submit' && response.ok) saved.push(JSON.parse(raw));
        res.writeHead(response.status, Object.fromEntries(response.headers)); res.end(await response.text()); return;
      }
      const file = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
      const target = path.resolve(root, file);
      if (!target.startsWith(root + path.sep) || !fs.existsSync(target)) { res.writeHead(404); res.end(); return; }
      res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' })[path.extname(file)] || 'application/octet-stream');
      res.end(fs.readFileSync(target));
    } catch (error) { errors.push(error.message); res.writeHead(500); res.end(); }
  });

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  let browser, audits = 0;

  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });

    for (const width of [360, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      page.setDefaultTimeout(8000);
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', route => {
        if (new URL(route.request().url()).origin !== origin) { external.push(route.request().url()); return route.abort(); }
        return route.continue();
      });

      async function press(locator, key = 'Enter') { await locator.focus(); await page.keyboard.press(key); }
      async function audit() {
        await page.addScriptTag({ path: path.join(root, 'tests/axe.min.js') });
        assert.deepEqual(await page.evaluate(async () => (await axe.run()).violations), []);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
        audits++;
      }

      await page.goto(origin + '/');
      await typeSchoolCode(page, '101');
      await press(page.locator('#start'));
      await press(page.locator('#promiseContinue'));
      await press(page.locator('#class12'));

      // Select CS + Maths
      await press(page.locator('[data-combination="cs_math"]'));
      await page.locator('#subjects').waitFor();
      await audit();

      // Submit Strongest Subjects -> transitions to Stream Fit
      await press(page.locator('#subjects button[type=submit]'));
      await page.locator('[data-stream-fit]').first().waitFor();
      await audit();

      // Choose Yes -> Deep-dive tree replaces fixed ratings/choices!
      await press(page.locator('[data-stream-fit="yes"]'));
      await page.locator('#treeForm').waitFor();
      await audit();

      // Verify Deep-dive step heading
      assert.match(await page.locator('.step').textContent(), /Deep-dive/);

      // Test Back button: from Question 1 -> returns to Stream fit
      await press(page.locator('#back'));
      await page.locator('[data-stream-fit]').first().waitFor();
      await press(page.locator('[data-stream-fit="yes"]'));
      await page.locator('#treeForm').waitFor();

      // Answer Question 1 with "Write your own", then go Back and pick a normal option: the stale written text must not be sent
      await press(page.locator('input[value="other"]'), 'Space');
      await page.locator('#tree_written').fill('stale text that must not be sent');
      await press(page.locator('#treeForm button[type=submit]'));

      // Question 2: test Back button returns to Question 1
      await page.locator('#treeForm').waitFor();
      assert.match(await page.locator('.step').textContent(), /Deep-dive: 2/);
      await press(page.locator('#back'));
      await page.locator('#treeForm').waitFor();
      assert.match(await page.locator('.step').textContent(), /Deep-dive: 1/);

      // Continue through tree questions (5-8 questions)
      let qCount = 1;
      while (await page.locator('#treeForm').count()) {
        if (qCount === 3 && width === 1280) {
          // On Question 3 at 1280px, test "Write your own" option
          await press(page.locator('input[value="other"]'), 'Space');
          await page.locator('#tree_written').fill('I want to build software for robotics.');
        } else {
          await press(page.locator('input[name="tree_option"]').first(), 'Space');
        }
        await press(page.locator('#treeForm button[type=submit]'));
        qCount++;
        if (qCount > 10) break; // safeguard
        try {
          await page.waitForSelector('#treeForm, #plans', { timeout: 2000 });
        } catch { break; }
      }

      // After tree completion, lands on Plans
      await page.locator('#plans').waitFor();
      await audit();

      // Test Back from Plans returns to last tree question (no loop)
      await press(page.locator('#plans #back'));
      await page.locator('#treeForm').waitFor();
      assert.match(await page.locator('.step').textContent(), /Deep-dive:/);
      await press(page.locator('input[name="tree_option"]').first(), 'Space');
      await press(page.locator('#treeForm button[type=submit]'));
      await page.locator('#plans').waitFor();

      await page.locator('#plan-years').selectOption('3');
      await page.locator('#plan-where').selectOption('near_home');
      await page.locator('#plan-district').selectOption('kottayam');
      await press(page.getByRole('button', { name: 'See my results', exact: true }));

      // Dream screen
      await page.locator('#dreamForm').waitFor();
      await press(page.locator('#skipDream'));

      // Matters most screen
      await page.locator('#mattersForm').waitFor();
      await press(page.locator('#skipMatters'));

      // Personalised section (AI off / fallback)
      await page.locator('#personalised').waitFor();
      for (const field of await page.locator('#personalised fieldset').all()) {
        if (await field.locator('input[type=checkbox]').count()) await press(field.locator('input[type=checkbox]').first(), 'Space');
        else await field.locator('textarea').fill('I enjoy practical projects.');
      }
      await press(page.locator('#personalised button[type=submit]'));

      // Experience screen
      await page.locator('#experience').waitFor();
      await press(page.getByRole('button', { name: 'Skip', exact: true }));

      // Results screen
      await page.locator('#reportId').filter({ hasText: /^[0-9]{4}-[1-9][0-9]{2}$/ }).waitFor();
      await audit();

      const body = saved.at(-1);
      assert.ok(body, "Submission payload must be saved");
      assert.equal(body.stream_fit, 'yes');
      assert.ok(!JSON.stringify(body.written || {}).includes('stale text'), 'stale written answer must not be sent');
      assert.ok(Array.isArray(body.tree_answers) && body.tree_answers.length >= 5 && body.tree_answers.length <= 8);

      const row = await store.getResponse(await page.locator('#reportId').textContent());
      assert.ok(row, "Stored response must exist in database");
      assert.equal(row.stream_fit, 'yes');
      assert.ok(Array.isArray(row.tree_answers) && row.tree_answers.length >= 5);
    }

    assert.equal(external.length, 0, `External requests forbidden: ${external.join(', ')}`);
    assert.equal(errors.length, 0, `Browser errors: ${errors.join(', ')}`);
    assert.ok(audits >= 8, `Expected at least 8 axe audits, got ${audits}`);

    const report = [
      'PASS: Deep-dive tree journey with AI off (cs_math) tested at 360px and 1280px.',
      `PASS: ${audits} axe audits with 0 violations, zero horizontal overflow.`,
      'PASS: Back navigation between questions and back to Stream fit tested.',
      'PASS: Choice options and Write your own option tested.',
      'PASS: Response stored with tree_answers (5-8 questions) and stream_fit=yes.',
      'PASS: Zero external requests, zero console errors.'
    ].join('\n');
    console.log(report);
    fs.writeFileSync(evidence, report + '\n');
    fs.writeFileSync(path.join(root, 'handoffs/evidence/HANDOFF-39-e2e.txt'), report + '\n');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})();
