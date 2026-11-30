// tests/e2e-issue-68.js
// Stream fit screen and result limits e2e journey. Local real handlers, in-memory store, zero external calls.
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
const evidence = path.join(scratchDir, 'HANDOFF-37-e2e.txt');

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

    // Test at 360 px viewport (mobile) and 1280 px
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

      // Submit Strongest Subjects -> transitions to Stream Fit screen
      await press(page.locator('#subjects button[type=submit]'));
      await page.locator('[data-stream-fit]').first().waitFor();
      await audit();

      // Verify stream fit screen copy, step and accessibility
      assert.equal(await page.locator('h1').textContent(), 'Do you enjoy your subjects and want a career that uses them?');
      assert.equal(await page.locator('.step').textContent(), 'Stream fit');

      const options = await page.locator('[data-stream-fit]').all();
      assert.equal(options.length, 3);
      assert.equal(await page.locator('[data-stream-fit="yes"]').locator('.combo-name').textContent(), 'Yes');
      assert.equal(await page.locator('[data-stream-fit="yes"]').locator('.combo-subjects').textContent(), 'Show me Courses built on my subjects');
      assert.equal(await page.locator('[data-stream-fit="partly"]').locator('.combo-name').textContent(), 'Partly');
      assert.equal(await page.locator('[data-stream-fit="partly"]').locator('.combo-subjects').textContent(), 'My subjects, plus close options');
      assert.equal(await page.locator('[data-stream-fit="no"]').locator('.combo-name').textContent(), 'No');
      assert.equal(await page.locator('[data-stream-fit="no"]').locator('.combo-subjects').textContent(), 'Show me anything I can study');

      // Test Back button: Stream fit back -> Strongest subjects
      await press(page.locator('#back'));
      await page.locator('#subjects').waitFor();
      await press(page.locator('#subjects button[type=submit]'));
      await page.locator('[data-stream-fit]').first().waitFor();

      // Choose Yes (keyboard navigation)
      const choice = width === 360 ? 'yes' : 'no';
      await press(page.locator(`[data-stream-fit="${choice}"]`));

      // Next screen: treeForm for yes (ticket #69), ratings for no
      const nextSelector = choice === 'yes' ? '#treeForm' : '#ratings';
      await page.locator(nextSelector).waitFor();
      await audit();

      // Test Back button from Next screen -> returns to Stream fit
      await press(page.locator('#back'));
      await page.locator('[data-stream-fit]').first().waitFor();
      await press(page.locator(`[data-stream-fit="${choice}"]`));
      await page.locator(nextSelector).waitFor();

      if (choice === 'yes') {
        while (await page.locator('#treeForm').count()) {
          await press(page.locator('input[name="tree_option"]').first(), 'Space');
          await press(page.locator('#treeForm button[type=submit]'));
          try { await page.waitForSelector('#treeForm, #plans', { timeout: 2000 }); } catch { break; }
        }
      } else {
        // Complete ratings
        for (const field of await page.locator('#ratings fieldset:has(input[type=radio])').all()) {
          await press(field.locator('input[value="2"]'), 'Space');
        }
        await press(page.locator('#ratings button[type=submit]'));

        if (await page.locator('#treeForm').count()) {
          while (await page.locator('#treeForm').count()) {
            await press(page.locator('input[name="tree_option"]').first(), 'Space');
            await press(page.locator('#treeForm button[type=submit]'));
            try { await page.waitForSelector('#treeForm, #plans', { timeout: 2000 }); } catch { break; }
          }
        } else {
          if (await page.locator('[data-field]').count()) await press(page.locator('[data-field]').first());
          for (const field of await page.locator('#choices fieldset').all()) await press(field.locator('input[type=checkbox]').first(), 'Space');
          await press(page.locator('#choices button[type=submit]'));
        }
      }

      await page.locator('#plans').waitFor();
      await page.locator('#plan-years').selectOption('3');
      await page.locator('#plan-where').selectOption('near_home');
      await page.locator('#plan-district').selectOption('kottayam');
      await press(page.getByRole('button', { name: 'See my results', exact: true }));
      // #71 screens (Dream, matters most) come before the Personalised section; skip both.
      await page.locator('#dreamForm').waitFor();
      await press(page.locator('#skipDream'));
      await page.locator('#mattersForm').waitFor();
      await press(page.locator('#skipMatters'));

      await page.locator('#personalised').waitFor();
      for (const field of await page.locator('#personalised fieldset').all()) {
        if (await field.locator('input[type=checkbox]').count()) await press(field.locator('input[type=checkbox]').first(), 'Space');
        else await field.locator('textarea').fill('I enjoy practical projects.');
      }
      await press(page.locator('#personalised button[type=submit]'));

      await page.locator('#experience').waitFor();
      await press(page.getByRole('button', { name: 'Skip', exact: true }));

      await page.locator('#reportId').filter({ hasText: /^[0-9]{4}-[1-9][0-9]{2}$/ }).waitFor();
      await audit();

      const body = saved.at(-1);
      const row = await store.getResponse(await page.locator('#reportId').textContent());
      assert.equal(body.stream_fit, choice);
      assert.equal(row.stream_fit, choice);

      // Acceptance criterion check: CS + Maths with Yes never ranks BBA
      if (choice === 'yes') {
        const courseHeaders = await page.locator('.course-result h2').allInnerTexts();
        assert.equal(courseHeaders.some(h => h.includes('BBA') || h.includes('Business')), false, 'CS+Maths with Yes must not rank BBA');
      }

      await page.close();
    }

    // Journey C: Unmatched combination skips Stream fit screen and defaults to No
    {
      const page = await browser.newPage({ viewport: { width: 360, height: 900 } });
      page.setDefaultTimeout(8000);
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(origin + '/');
      await typeSchoolCode(page, '101');
      await page.locator('#start').click();
      await page.locator('#promiseContinue').click();
      await page.locator('#class12').click();

      // Tick mixed subjects that don't match any standard combination
      await page.locator('#differentSubjects').click();
      while (await page.locator('#subjectPicker input:checked').count()) {
        await page.locator('#subjectPicker input:checked').first().click();
      }
      for (const sub of ['physics', 'history', 'art']) {
        await page.locator(`#subjectPicker input[value="${sub}"]`).click();
      }
      await page.locator('#subjectPicker button[type=submit]').click();
      await page.locator('#subjects').waitFor();

      // Submitting subjects directly goes to ratings (stream fit skipped!)
      await page.locator('#subjects button[type=submit]').click();
      await page.locator('#ratings').waitFor();
      assert.equal(await page.locator('h1').textContent(), 'What do you enjoy doing?');

      await page.close();
    }

    assert.deepEqual(external, []);
    assert.deepEqual(errors, []);
    assert.ok(statuses.every(([, status]) => status >= 200 && status < 300), JSON.stringify(statuses));

    const summary = `PASS: Stream fit screen keyboard navigation, screen reader accessibility (360/1280 px).\n` +
      `PASS: ${audits} axe audits, no horizontal overflow, zero third-party requests or errors.\n` +
      `PASS: Yes/No journeys store stream_fit, Yes excludes BBA, unmatched combination skips question.\n` +
      `No live AI, database writes, migration application or deployment.\n`;
    fs.writeFileSync(evidence, summary);
    console.log(summary);
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => {
  fs.writeFileSync(evidence, 'FAIL: ' + error.message + '\n');
  console.error(error);
  process.exitCode = 1;
});
