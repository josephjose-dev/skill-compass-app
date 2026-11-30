// tests/e2e-issue-70.js
// Ticket #70 / HANDOFF-43: Explore route and remaining Deep-dive trees.
// Route 1: Explore route end-to-end (commerce_maths with Stream fit No: activities + explore tree).
// Route 2: Deep-dive for remaining combination (bio with Stream fit Yes: deep-dive tree).
// Local real handlers, in-memory store, zero external calls, Playwright with axe audits.
const assert = require('node:assert/strict');
const { typeSchoolCode } = require('./helpers/school-code');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
const { fakeStore } = require('./ai/fixtures');
const root = path.resolve(__dirname, '..');
const evidenceDir = path.join(root, 'handoffs/evidence');
if (!fs.existsSync(evidenceDir)) fs.mkdirSync(evidenceDir, { recursive: true });
const evidence = path.join(evidenceDir, 'HANDOFF-43-e2e.txt');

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

    async function press(page, locator, key = 'Enter') { await locator.focus(); await page.keyboard.press(key); }
    async function audit(page) {
      await page.addScriptTag({ path: path.join(root, 'tests/axe.min.js') });
      assert.deepEqual(await page.evaluate(async () => (await axe.run()).violations), []);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      audits++;
    }

    // =========================================================================
    // Journey 1: Explore route (Stream fit No) with commerce_maths at 360px
    // =========================================================================
    {
      const width = 360;
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      page.setDefaultTimeout(8000);
      page.on('pageerror', error => errors.push(`[Explore-360] ${error.message}`));
      await page.route('**/*', route => {
        if (new URL(route.request().url()).origin !== origin) { external.push(route.request().url()); return route.abort(); }
        return route.continue();
      });

      await page.goto(origin + '/');
      await typeSchoolCode(page, '101');
      await press(page, page.locator('#start'));
      await press(page, page.locator('#promiseContinue'));
      await press(page, page.locator('#class12'));

      // Select Commerce with Maths
      await press(page, page.locator('[data-combination="commerce_maths"]'));
      await page.locator('#subjects').waitFor();
      await audit(page);

      // Submit Strongest Subjects -> transitions to Stream Fit
      await press(page, page.locator('#subjects button[type=submit]'));
      await page.locator('[data-stream-fit]').first().waitFor();
      await audit(page);

      // Choose Stream Fit "No" -> transitions to Activities (#ratings)
      await press(page, page.locator('[data-stream-fit="no"]'));
      await page.locator('#ratings').waitFor();
      await audit(page);

      // Complete activity ratings
      for (const field of await page.locator('#ratings fieldset:has(input[type=radio])').all()) {
        await press(page, field.locator('input[value="2"]'), 'Space');
      }
      // Submit Activities -> transitions to Explore tree (#treeForm)
      await press(page, page.locator('#ratings button[type=submit]'));
      await page.locator('#treeForm').waitFor();
      await audit(page);

      // Verify Explore step heading
      assert.match(await page.locator('.step').textContent(), /Explore: 1/);

      // Test Back button: from Explore Question 1 -> returns to Activities screen (#ratings)
      await press(page, page.locator('#back'));
      await page.locator('#ratings').waitFor();
      await audit(page);

      // Resubmit activities -> back to Explore Question 1
      await press(page, page.locator('#ratings button[type=submit]'));
      await page.locator('#treeForm').waitFor();
      assert.match(await page.locator('.step').textContent(), /Explore: 1/);

      // Answer Question 1
      await press(page, page.locator('input[name="tree_option"]').first(), 'Space');
      await press(page, page.locator('#treeForm button[type=submit]'));

      // Question 2: test Back button returns to Question 1
      await page.locator('#treeForm').waitFor();
      assert.match(await page.locator('.step').textContent(), /Explore: 2/);
      await press(page, page.locator('#back'));
      await page.locator('#treeForm').waitFor();
      assert.match(await page.locator('.step').textContent(), /Explore: 1/);

      // Continue through Explore tree
      let qCount = 1;
      while (await page.locator('#treeForm').count()) {
        await press(page, page.locator('input[name="tree_option"]').first(), 'Space');
        await press(page, page.locator('#treeForm button[type=submit]'));
        qCount++;
        if (qCount > 10) break;
        try {
          await page.waitForSelector('#treeForm, #plans', { timeout: 2000 });
        } catch { break; }
      }

      // Lands on Plans screen
      await page.locator('#plans').waitFor();
      await audit(page);

      await page.locator('#plan-years').selectOption('3');
      await page.locator('#plan-where').selectOption('near_home');
      await page.locator('#plan-district').selectOption('kottayam');
      await press(page, page.getByRole('button', { name: 'See my results', exact: true }));

      // Dream screen
      await page.locator('#dreamForm').waitFor();
      await press(page, page.locator('#skipDream'));

      // Matters most screen
      await page.locator('#mattersForm').waitFor();
      await press(page, page.locator('#skipMatters'));

      // Personalised section (AI off / fallback)
      await page.locator('#personalised').waitFor();
      for (const field of await page.locator('#personalised fieldset').all()) {
        if (await field.locator('input[type=checkbox]').count()) await press(page, field.locator('input[type=checkbox]').first(), 'Space');
        else await field.locator('textarea').fill('I enjoy hands-on problems.');
      }
      await press(page, page.locator('#personalised button[type=submit]'));

      // Experience screen
      await page.locator('#experience').waitFor();
      await press(page, page.getByRole('button', { name: 'Skip', exact: true }));

      // Results screen
      await page.locator('#reportId').filter({ hasText: /^[0-9]{4}-[1-9][0-9]{2}$/ }).waitFor();
      await audit(page);

      const exploreBody = saved.at(-1);
      assert.ok(exploreBody, 'Explore submission payload must be saved');
      assert.equal(exploreBody.stream_fit, 'no');
      assert.ok(exploreBody.answers && exploreBody.answers.activities, 'activities ratings must be sent for Explore');
      assert.ok(Array.isArray(exploreBody.tree_answers) && exploreBody.tree_answers.length >= 5 && exploreBody.tree_answers.length <= 8,
        `tree_answers must have 5-8 items, got ${exploreBody.tree_answers ? exploreBody.tree_answers.length : 0}`);

      const reportId1 = await page.locator('#reportId').textContent();
      const row1 = await store.getResponse(reportId1);
      assert.ok(row1, 'Stored response must exist in store');
      assert.equal(row1.stream_fit, 'no');
      assert.ok(Array.isArray(row1.tree_answers) && row1.tree_answers.length >= 5);

      await page.close();
    }

    // =========================================================================
    // Journey 2: Deep-dive route for remaining tree (bio with Stream fit Yes) at 1280px
    // =========================================================================
    {
      const width = 1280;
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      page.setDefaultTimeout(8000);
      page.on('pageerror', error => errors.push(`[DeepDive-1280] ${error.message}`));
      await page.route('**/*', route => {
        if (new URL(route.request().url()).origin !== origin) { external.push(route.request().url()); return route.abort(); }
        return route.continue();
      });

      await page.goto(origin + '/');
      await typeSchoolCode(page, '101');
      await press(page, page.locator('#start'));
      await press(page, page.locator('#promiseContinue'));
      await press(page, page.locator('#class12'));

      // Select Biology without Maths
      await press(page, page.locator('[data-combination="bio"]'));
      await page.locator('#subjects').waitFor();
      await audit(page);

      // Submit Strongest Subjects -> transitions to Stream Fit
      await press(page, page.locator('#subjects button[type=submit]'));
      await page.locator('[data-stream-fit]').first().waitFor();
      await audit(page);

      // Choose Stream Fit "Yes" -> goes straight to Deep-dive tree (no activities screen!)
      await press(page, page.locator('[data-stream-fit="yes"]'));
      await page.locator('#treeForm').waitFor();
      await audit(page);

      // Verify Deep-dive step heading
      assert.match(await page.locator('.step').textContent(), /Deep-dive: 1/);

      // Test Back button: from Deep-dive Question 1 -> returns to Stream Fit screen
      await press(page, page.locator('#back'));
      await page.locator('[data-stream-fit]').first().waitFor();
      await audit(page);

      // Reselect Stream Fit "Yes" -> back to Question 1
      await press(page, page.locator('[data-stream-fit="yes"]'));
      await page.locator('#treeForm').waitFor();
      assert.match(await page.locator('.step').textContent(), /Deep-dive: 1/);

      // Continue through Deep-dive tree questions, testing "Write your own" option on Q2
      let qCount = 1;
      while (await page.locator('#treeForm').count()) {
        if (qCount === 2) {
          // Test "Write your own" option
          await press(page, page.locator('input[value="other"]'), 'Space');
          await page.locator('#tree_written').fill('I want to study clinical research in hospital labs.');
        } else {
          await press(page, page.locator('input[name="tree_option"]').first(), 'Space');
        }
        await press(page, page.locator('#treeForm button[type=submit]'));
        qCount++;
        if (qCount > 10) break;
        try {
          await page.waitForSelector('#treeForm, #plans', { timeout: 2000 });
        } catch { break; }
      }

      // Lands on Plans screen
      await page.locator('#plans').waitFor();
      await audit(page);

      await page.locator('#plan-years').selectOption('3');
      await page.locator('#plan-where').selectOption('near_home');
      await page.locator('#plan-district').selectOption('kottayam');
      await press(page, page.getByRole('button', { name: 'See my results', exact: true }));

      // Dream screen
      await page.locator('#dreamForm').waitFor();
      await press(page, page.locator('#skipDream'));

      // Matters most screen
      await page.locator('#mattersForm').waitFor();
      await press(page, page.locator('#skipMatters'));

      // Personalised section (AI off / fallback)
      await page.locator('#personalised').waitFor();
      for (const field of await page.locator('#personalised fieldset').all()) {
        if (await field.locator('input[type=checkbox]').count()) await press(page, field.locator('input[type=checkbox]').first(), 'Space');
        else await field.locator('textarea').fill('I like laboratory work.');
      }
      await press(page, page.locator('#personalised button[type=submit]'));

      // Experience screen
      await page.locator('#experience').waitFor();
      await press(page, page.getByRole('button', { name: 'Skip', exact: true }));

      // Results screen
      await page.locator('#reportId').filter({ hasText: /^[0-9]{4}-[1-9][0-9]{2}$/ }).waitFor();
      await audit(page);

      const deepDiveBody = saved.at(-1);
      assert.ok(deepDiveBody, 'Deep-dive submission payload must be saved');
      assert.equal(deepDiveBody.stream_fit, 'yes');
      assert.ok(Array.isArray(deepDiveBody.tree_answers) && deepDiveBody.tree_answers.length >= 5 && deepDiveBody.tree_answers.length <= 8,
        `tree_answers must have 5-8 items, got ${deepDiveBody.tree_answers ? deepDiveBody.tree_answers.length : 0}`);

      const reportId2 = await page.locator('#reportId').textContent();
      const row2 = await store.getResponse(reportId2);
      assert.ok(row2, 'Stored response must exist in store');
      assert.equal(row2.stream_fit, 'yes');
      assert.ok(Array.isArray(row2.tree_answers) && row2.tree_answers.length >= 5);

      await page.close();
    }

    assert.equal(external.length, 0, `External requests forbidden: ${external.join(', ')}`);
    assert.equal(errors.length, 0, `Browser errors: ${errors.join(', ')}`);
    assert.ok(audits >= 12, `Expected at least 12 axe audits, got ${audits}`);

    const report = [
      'PASS: Journey 1: Explore route end-to-end (commerce_maths + Stream fit No): activities rated, explore tree walked, ratings and tree both submitted.',
      'PASS: Journey 2: Deep-dive route end-to-end (bio + Stream fit Yes): directly to deep-dive tree, write your own option, tree answers submitted.',
      `PASS: ${audits} axe audits with 0 violations across 360px and 1280px viewports; no horizontal overflow.`,
      'PASS: Back navigation verified: Explore Q1 -> activities screen; Deep-dive Q1 -> Stream fit screen; within-tree back works.',
      'PASS: Both submissions stored in store with stream_fit, tree_answers (5-8 questions), and valid reportIds.',
      'PASS: Zero external requests, zero console errors.'
    ].join('\n');

    console.log(report);
    fs.writeFileSync(evidence, report + '\n');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})();
