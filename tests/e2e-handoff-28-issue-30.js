// Local-only browser seam: real Functions, memory database, no live credentials.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const evidence = path.join(root, 'handoffs/evidence/HANDOFF-28-issue-30-');

async function run() {
  execFileSync(process.execPath, ['scripts/build-dist.js'], { cwd: root, stdio: 'ignore' });
  const { createMemoryStore } = await import('../netlify/functions/lib/db.mjs');
  const { createSchoolHandler } = await import('../netlify/functions/school.mjs');
  const { createSubmitHandler } = await import('../netlify/functions/submit.mjs');
  const { createGenerateSectionHandler } = await import('../netlify/functions/generate-section.mjs');
  const { createClientFallbackHandler } = await import('../netlify/functions/client-fallback.mjs');
  const { createReasonHandler } = await import('../netlify/functions/reason.mjs');
  const { fakeStore } = require('./ai/fixtures.js');
  const store = { ...fakeStore(), ...createMemoryStore() };
  await store.putSchool({ code: '100', name: 'Open demo', active: true });
  await store.putSchool({ code: '101', active: true });
  await store.putSchool({ code: '102', active: false });
  const school = createSchoolHandler({ store });
  const handlers = { school, submit: createSubmitHandler({ store }),
    reason: createReasonHandler({ store, mode: 'fallback_only' }),
    'generate-section': createGenerateSectionHandler({ store, mode: 'fallback_only' }),
    'client-fallback': createClientFallbackHandler({ store }) };
  const saves = [];
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/.netlify/functions/')) {
        const chunks = []; for await (const chunk of req) chunks.push(chunk);
        const body = chunks.length ? Buffer.concat(chunks).toString() : undefined;
        if (url.pathname.endsWith('/submit')) saves.push(JSON.parse(body));
        const handler = handlers[url.pathname.split('/').pop()];
        const response = handler ? await handler(new Request(origin + req.url, { method: req.method, headers: req.headers, body }), { ip: 'local-fixture' }) : Response.json({}, { status: 404 });
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(await response.text()); return;
      }
      const file = path.join(root, 'dist', url.pathname === '/' ? 'index.html' : url.pathname);
      if (!file.startsWith(path.join(root, 'dist') + path.sep) || !fs.existsSync(file)) {
        res.writeHead(404); res.end(); return;
      }
      const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' };
      res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
      res.end(fs.readFileSync(file));
    } catch (error) { res.writeHead(500); res.end('Local fixture failure'); console.error(error); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ channel: 'msedge' });
  const external = [], errors = [];
  try {
    for (const width of [390, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', route => {
        if (route.request().url().startsWith(origin + '/')) return route.continue();
        external.push(route.request().url()); return route.abort();
      });
      // 2026-11-02: one link for everyone. The link query is ignored; each student types the code their teacher gives.
      const typedCodes = { '': '100', '?s=101': '101', '?s=WEB': 'web', '?s=': '', '?s=101&s=102': '101 102', '?s=100&s=100': '100100', '?s=999': '999', '?s=102': '102' };
      for (const query of ['', '?s=101', '?s=WEB', '?s=', '?s=101&s=102', '?s=100&s=100', '?s=999', '?s=102']) {
        await page.goto(origin + '/' + query);
        await page.locator('main[aria-busy]').waitFor({ state: 'detached' });
        if (!process.argv.includes('--before')) {
          // 2026-11-30: the open link starts on the welcome screen; a school code is typed via "Have a school code?".
          await page.getByRole('button', { name: 'Start', exact: true }).waitFor();
          await page.locator('#changeCode').click();
          await page.getByRole('heading', { name: 'Enter your school code', exact: true }).waitFor();
          assert.equal(await page.getByRole('button', { name: 'Start', exact: true }).count(), 0, 'the code form replaces the welcome screen for ' + (query || 'plain link'));
          await page.addScriptTag({ path: path.join(root, 'tests/axe.min.js') });
          assert.deepEqual(await page.evaluate(async () => (await axe.run()).violations), [], 'zero axe violations on the code screen');
          const field = await page.getByLabel('School code', { exact: true }).boundingBox();
          assert.ok(field.height >= 44, 'code field target is at least 44 px');
          await page.getByLabel('School code', { exact: true }).fill(typedCodes[query]);
          await page.keyboard.press('Enter');
          if (!['', '?s=101'].includes(query)) {
            await page.getByText("We couldn't find that code. Check it with your teacher and try again.", { exact: true }).waitFor();
            assert.equal(await page.getByRole('button', { name: 'Start', exact: true }).count(), 0, 'refused code never falls back to a default');
            continue;
          }
          await page.locator('#start').waitFor();
          await page.locator('main').focus();
        }
        if (process.argv.includes('--before')) {
          await page.screenshot({ path: evidence + `before-${width}${query ? '-school' : ''}.png`, fullPage: true });
          if (query) break;
          continue;
        }
        assert.equal(await page.getByRole('heading', { name: 'How it works', exact: true }).count(), 1, 'landing appears before Start for ' + (query || 'plain link'));
        assert.equal(await page.locator('main ol li').count(), 3);
        assert.equal(await page.getByRole('button', { name: 'Start', exact: true }).count(), 1);
        assert.equal(await page.locator('header img').count(), 1);
        assert.equal(await page.locator('nav, #bvmSpotlightCard, #leadForm').count(), 0);
        assert.doesNotMatch(await page.locator('main').innerText(), /About BVM|For parents|admissions|Spotlight/i);
        await page.addScriptTag({ path: path.join(root, 'tests/axe.min.js') });
        assert.deepEqual(await page.evaluate(async () => (await axe.run()).violations), [], 'zero axe violations');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        const box = await page.locator('#start').boundingBox();
        assert.ok(box.width >= 44 && box.height >= 44, 'Start target is at least 44 px');
        await page.keyboard.press('Tab');
        assert.equal(await page.locator('#start').evaluate(el => el === document.activeElement), true, 'Start is keyboard-reachable from main');
        assert.equal(await page.locator('#start').evaluate(el => getComputedStyle(el).outlineStyle), 'solid');
        if (!query) await page.screenshot({ path: evidence + `after-${width}.png`, fullPage: true });
        if (process.argv.includes('--landing-only')) continue;
        // Activate Start using only the keyboard, then exercise the full public journey.
        await page.keyboard.press('Enter');
        await page.getByRole('button', { name: 'Continue', exact: true }).click(); // #41 promise screen
        await page.getByRole('button', { name: 'Class 12', exact: true }).click({ timeout: 3000 });
        await page.locator('[data-group="math"]').click();
        if (await page.getByRole('heading', { name: 'Did you take Maths?' }).count()) await page.getByRole('button', { name: 'Yes', exact: true }).click();
        await page.locator('#subjects').waitFor(); await page.getByRole('button', { name: 'Continue', exact: true }).click();
        for (const field of await page.locator('#ratings fieldset:has(input[type=radio])').all()) await field.getByLabel('Like it', { exact: true }).check();
        await page.getByRole('button', { name: 'Continue', exact: true }).click();
        if (await page.locator('[data-field]').count()) await page.locator('[data-field]').first().click();
        for (const field of await page.locator('#choices fieldset').all()) await field.locator('input[type=checkbox]').first().check();
        await page.getByRole('button', { name: 'Continue', exact: true }).click();
        await page.getByLabel('How many years of study after Class 12 feel right?').selectOption('3');
        await page.getByLabel('Where would you like to study?').selectOption('kerala');
        await page.getByLabel('Which district do you live in?').selectOption('prefer_not');
        await page.getByRole('button', { name: 'See my results', exact: true }).click();
        await page.locator('#personalised').waitFor();
        for (const field of await page.locator('#personalised fieldset').all()) {
          if (await field.locator('input[type=checkbox]').count()) await field.locator('input[type=checkbox]').first().check();
          else if (await field.locator('input[type=radio]').count()) await field.locator('input[type=radio]').first().check();
          else await field.locator('textarea').fill('I enjoy making and testing small projects.');
        }
        await page.getByRole('button', { name: 'Continue', exact: true }).click(); await page.locator('#experience').waitFor(); await page.getByRole('button', { name: 'Skip', exact: true }).click();
        const code = typedCodes[query];
        await page.waitForFunction(suffix => document.getElementById('reportId')?.textContent.endsWith('-' + suffix), code);
        const reportId = await page.locator('#reportId').innerText();
        assert.match(reportId, new RegExp('^[0-9]{4}-' + code + '$'));
        const response = await store.getResponse(reportId);
        assert.equal(response.school_code, code);
        assert.equal(response.source, 'real');
        assert.equal(saves.at(-1).school_code, code);
        assert.equal(saves.at(-1).source, 'real');
        assert.equal(await page.locator('nav, #bvmSpotlightCard, #leadForm').count(), 0);
        assert.doesNotMatch(await page.locator('main').innerText(), /BVM Spotlight|About BVM|For parents|BVM admissions/i);
        console.log(`PASS: ${width}px ${query || 'plain link'} -> keyboard Start -> full quiz -> Response ${reportId}, School ${code}, Source real (local memory store).`);
      }
      await page.close();
    }
    assert.deepEqual(external, [], 'no third-party requests');
    assert.deepEqual(errors, [], 'no browser errors');
    console.log(process.argv.includes('--before') ? 'Captured baseline screenshots at 390/1280.' :
      'PASS: landing at 390/1280; plain, explicit, malformed and duplicate links; logo, three steps, Start, targets, focus, zero axe violations and external requests.');
  } finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
