// Local real-handler Fallback journeys, in-memory stores, no external calls.
const assert = require('node:assert/strict');
const { typeSchoolCode } = require('./helpers/school-code');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
const { fakeStore } = require('./ai/fixtures');
const Scoring = require('../scoring');
const root = path.resolve(__dirname, '..');
const evidence = path.join(root, 'handoffs/evidence/HANDOFF-34-browser.txt');

(async () => {
  const { createMemoryStore } = await import('../netlify/functions/lib/db.mjs');
  const { createGenerateSectionHandler } = await import('../netlify/functions/generate-section.mjs');
  const { createClientFallbackHandler } = await import('../netlify/functions/client-fallback.mjs');
  const { createReasonHandler } = await import('../netlify/functions/reason.mjs');
  const { createSubmitHandler } = await import('../netlify/functions/submit.mjs');
  const store = { ...createMemoryStore(), ...fakeStore() };
  const handlers = { 'generate-section': createGenerateSectionHandler({ store, mode: 'fallback' }),
    'client-fallback': createClientFallbackHandler({ store }), reason: createReasonHandler({ store, mode: 'fallback' }), submit: createSubmitHandler({ store }) };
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
      async function start() {
        await page.goto(origin + '/');
        await typeSchoolCode(page, '101');
        await press(page.locator('#start'));
        await press(page.locator('#promiseContinue'));
        await press(page.locator('#class12'));
      }
      await start(); await audit();
      if (width === 360) await page.screenshot({ path: path.join(root, 'handoffs/evidence/HANDOFF-34b-first-screen.png'), fullPage: true });
      const labels = { bio_math: ['Bio-Maths', 'English, Physics, Chemistry, Biology, Maths'], cs_math: ['Computer Science + Maths', 'English, Physics, Chemistry, Maths, Computer Science'],
        bio: ['Biology without Maths', 'English, Physics, Chemistry, Biology'], commerce_maths: ['Commerce with Maths', 'English, Accountancy, Business Studies, Economics, Maths'],
        commerce_ca: ['Commerce with Computer Applications', 'English, Accountancy, Business Studies, Economics, Computer Applications'],
        commerce_plain: ['Commerce without Maths', 'English, Accountancy, Business Studies, Economics'],
        humanities: ['Humanities', 'English, History, Political Science, Economics, Sociology, Psychology (or similar)'] };
      // One tap each, Science then Commerce then Humanities, "different" last; name + subjects in the accessible name.
      assert.deepEqual(await page.locator('[data-combination]').evaluateAll(n => n.map(x => x.dataset.combination)), Object.keys(labels));
      assert.equal(await page.locator('#differentSubjects').evaluate(n => n.compareDocumentPosition(document.querySelector('[data-combination=humanities]')) & Node.DOCUMENT_POSITION_PRECEDING), 2);
      for (const [cid, [name, list]] of Object.entries(labels)) {
        const button = page.locator('[data-combination="' + cid + '"]');
        assert.equal(await button.locator('.combo-name').textContent(), name);
        assert.equal(await button.locator('.combo-subjects').textContent(), list);
        assert.equal(await button.getAttribute('aria-label'), name + '. ' + list);
        assert.ok(await page.getByRole('button', { name: name + '. ' + list, exact: true }).count() === 1);
      }
      for (const id of Object.keys(labels)) {
        await press(page.locator(`[data-combination="${id}"]`));
        await page.locator('#subjects').waitFor();
        assert.equal(await page.getByRole('heading', { name: 'Did you take Maths?' }).count(), 0);
        const ids = await page.locator('#subjects input[name=strongest]').evaluateAll(nodes => nodes.map(n => n.value));
        const extras = id.startsWith('humanities') ? ['art', 'geography'] : [];
        assert.deepEqual(ids, Scoring.SUBJECT_COMBINATIONS[id].slice().sort().concat(extras, ['other']));
        await audit(); await press(page.locator('#back'));
      }
      // Empty custom set has a voiced inline error; keyboard ticks cover mixed sets.
      await press(page.locator('#differentSubjects')); await audit();
      while (await page.locator('#subjectPicker input:checked').count()) await press(page.locator('#subjectPicker input:checked').first(), 'Space');
      await press(page.locator('#subjectPicker button[type=submit]'));
      assert.ok(await page.locator('#formError').textContent());
      await press(page.locator('#back'));
      const id = width === 360 ? 'commerce_ca' : 'pc_cs';
      for (const mixed of ['humanities_maths', 'commerce_plain', id]) {
        await press(page.locator('#differentSubjects'));
        while (await page.locator('#subjectPicker input:checked').count()) await press(page.locator('#subjectPicker input:checked').first(), 'Space');
        for (const subject of Scoring.SUBJECT_COMBINATIONS[mixed]) await press(page.locator(`#subjectPicker input[value="${subject}"]`), 'Space');
        await press(page.locator('#subjectPicker button[type=submit]'));
        await page.locator('#subjects').waitFor(); await audit();
        if (mixed !== id) await press(page.locator('#back'));
      }
      if (id === 'commerce_ca') await press(page.locator('#subjects input[value=computer_applications]'), 'Space');
      await press(page.locator('#subjects button[type=submit]'));
      await page.locator('[data-stream-fit]').first().waitFor();
      await press(page.locator('[data-stream-fit="yes"]'));
      if (await page.locator('#treeForm').count()) {
        while (await page.locator('#treeForm').count()) {
          await press(page.locator('input[name="tree_option"]').first(), 'Space');
          await press(page.locator('#treeForm button[type=submit]'));
          try { await page.waitForSelector('#treeForm, #plans', { timeout: 2000 }); } catch { break; }
        }
      } else {
        for (const field of await page.locator('#ratings fieldset:has(input[type=radio])').all()) await press(field.locator('input[value="2"]'), 'Space');
        await press(page.locator('#ratings button[type=submit]'));
        if (await page.locator('[data-field]').count()) await press(page.locator('[data-field]').first());
        for (const field of await page.locator('#choices fieldset').all()) await press(field.locator('input[type=checkbox]').first(), 'Space');
        await press(page.locator('#choices button[type=submit]'));
      }
      await page.locator('#plans').waitFor();
      await page.locator('#plan-years').selectOption('3');
      await page.locator('#plan-where').selectOption('near_home');
      await page.locator('#plan-district').selectOption('kottayam');
      await press(page.getByRole('button', { name: 'See my results', exact: true }));
      await page.locator('#dreamForm').waitFor();
      await press(page.locator('#skipDream'));
      await page.locator('#mattersForm').waitFor();
      await press(page.locator('#skipMatters'));
      await page.locator('#personalised').waitFor();
      for (const field of await page.locator('#personalised fieldset').all()) {
        if (await field.locator('input[type=checkbox]').count()) await press(field.locator('input[type=checkbox]').first(), 'Space');
        else await field.locator('textarea').fill('I enjoy trying small projects.');
      }
      await press(page.locator('#personalised button[type=submit]'));
      await page.locator('#experience').waitFor(); await press(page.getByRole('button', { name: 'Skip', exact: true }));
      await page.locator('#reportId').filter({ hasText: /^[0-9]{4}-[1-9][0-9]{2}$/ }).waitFor();
      await audit();
      const body = saved.at(-1), row = await store.getResponse(await page.locator('#reportId').textContent());
      assert.deepEqual(body.subjects, Scoring.SUBJECT_COMBINATIONS[id].slice().sort());
      assert.deepEqual(row.subjects, body.subjects);
      assert.equal(body.stream_group, id === 'commerce_ca' ? 'commerce' : 'math');
      assert.equal(body.maths_answer, 'no');
      assert.equal(body.stream_fit, 'yes');
      assert.equal(row.stream_fit, 'yes');
      assert.equal(row.ai_status, 'fallback_ai_off');
      await page.close();
    }
    assert.deepEqual(external, []); assert.deepEqual(errors, []);
    assert.ok(statuses.every(([, status]) => status >= 200 && status < 300), JSON.stringify(statuses));
    const summary = `PASS: keyboard shortcuts (all seven), empty-set feedback and mixed subject ticks at 360/1280 px.\nPASS: ${audits} axe audits, no horizontal overflow, no external requests or page errors.\nPASS: two complete real-handler Fallback/reason/save journeys; subjects retained, legacy groups derived.\nNo live AI, database writes, migration application or deployment.\n`;
    fs.writeFileSync(evidence, summary); console.log(summary);
  } finally { await browser?.close(); await new Promise(resolve => server.close(resolve)); }
})().catch(error => { fs.writeFileSync(evidence, 'FAIL: ' + error.message + '\n'); console.error(error); process.exitCode = 1; });
