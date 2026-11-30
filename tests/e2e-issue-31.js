// Local-only real student handlers and in-memory storage; no env or live resources.
const assert = require('node:assert/strict');
const { typeSchoolCode } = require('./helpers/school-code');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
async function run() {
  require('node:child_process').execFileSync(process.execPath, ['scripts/build-dist.js'], { cwd: root });
  const { createMemoryStore } = await import('../netlify/functions/lib/db.mjs');
  const { fakeStore } = require('./ai/fixtures.js');
  const store = { ...fakeStore(), ...createMemoryStore() };
  await store.putSchool({ code: '101', active: true });
  const handlers = {};
  const { createAdminPage } = await import('../netlify/functions/admin-page.mjs');
  const adminPage = createAdminPage({ url: 'http://127.0.0.1:1', key: 'sb_publishable_fixture' });
  for (const [name, factory] of [['school', 'createSchoolHandler'], ['submit', 'createSubmitHandler'], ['feedback', 'createFeedbackHandler'],
    ['generate-section', 'createGenerateSectionHandler'], ['client-fallback', 'createClientFallbackHandler'], ['reason', 'createReasonHandler']]) {
    const module = await import('../netlify/functions/' + name + '.mjs');
    handlers[name] = module[factory]({ store, mode: 'fallback_only' });
  }
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname === '/admin') {
        const response = await adminPage(new Request(url));
        res.writeHead(response.status, Object.fromEntries(response.headers)); res.end(await response.text()); return;
      }
      if (url.pathname.startsWith('/.netlify/functions/')) {
        const chunks = []; for await (const chunk of req) chunks.push(chunk);
        const response = await handlers[url.pathname.split('/').at(-1)](new Request(url, { method: req.method, headers: req.headers,
          ...(req.method === 'POST' ? { body: Buffer.concat(chunks) } : {}) }));
        res.writeHead(response.status, Object.fromEntries(response.headers)); res.end(await response.text()); return;
      }
      const file = path.resolve(root, 'dist', '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(path.join(root, 'dist') + path.sep) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript' }[path.extname(file)] || 'application/octet-stream' });
      res.end(fs.readFileSync(file));
    } catch (error) { console.error(error); res.writeHead(500); res.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  let browser;
  const external = [], errors = [];
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    for (const colorScheme of ['light', 'dark']) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme, reducedMotion: 'reduce' });
      page.on('pageerror', e => errors.push(e.message));
      await page.route('**/*', route => {
        if (route.request().url().startsWith(origin + '/')) return route.continue();
        external.push(route.request().url()); return route.abort();
      });
      async function audit(name) {
        await page.addScriptTag({ path: path.join(root, 'tests/axe.min.js') });
        const violations = await page.evaluate(async () => (await axe.run()).violations);
        assert.deepEqual(violations, [], name);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      async function pickTwo(field) {
        const boxes = field.locator('input[type=checkbox]');
        assert.ok(await boxes.count() >= 3);
        assert.match(await field.innerText(), /pick up to 2/i);
        await boxes.nth(0).focus(); await page.keyboard.press('Space');
        await page.keyboard.press('Tab'); await page.keyboard.press('Space');
        assert.equal(await boxes.nth(0).isChecked(), true);
        assert.equal(await boxes.nth(1).isChecked(), true);
        await boxes.nth(2).focus(); await page.keyboard.press('Space');
        assert.equal(await boxes.nth(2).isChecked(), false);
        assert.match(await field.innerText(), /untick/i);
        await boxes.nth(0).uncheck(); await boxes.nth(2).check();
        assert.equal(await field.locator('input:checked').count(), 2);
        await boxes.nth(2).uncheck(); await boxes.nth(0).check();
        return boxes;
      }
      await page.goto(origin + '/');
      await typeSchoolCode(page, '101');
      await page.getByRole('button', { name: 'Start', exact: true }).click();
      await page.getByRole('button', { name: 'Continue', exact: true }).click(); // #41 promise screen
      await page.getByRole('button', { name: 'Class 12', exact: true }).click();
      await page.locator('[data-group=math]').click();
      if (await page.getByRole('heading', { name: 'Did you take Maths?' }).count()) await page.getByRole('button', { name: 'Yes', exact: true }).click();
      await page.locator('#subjects').waitFor(); await page.getByRole('button', { name: 'Continue', exact: true }).click();
      assert.equal(await page.locator('#ratings input[type=checkbox]').count(), 0);
      for (const field of await page.locator('#ratings fieldset:has(input[type=radio])').all()) await field.getByLabel('Like it', { exact: true }).check();
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      if (await page.locator('[data-field]').count()) await page.locator('[data-field]').first().click();
      const fixedField = page.locator('#choices fieldset').first();
      await pickTwo(fixedField); await audit(colorScheme + ' fixed');
      for (const field of (await page.locator('#choices fieldset').all()).slice(1)) await field.locator('input').first().check();
      const fixedLabels = await fixedField.locator('label:has(input:checked)').allTextContents();
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      await page.getByLabel('How many years of study after Class 12 feel right?').selectOption('3');
      await page.getByLabel('Where would you like to study?').selectOption('kerala');
      await page.getByLabel('Which district do you live in?').selectOption('kottayam');
      await page.getByRole('button', { name: 'See my results', exact: true }).click();
      await page.locator('#personalised').waitFor();
      const dynamicField = page.locator('#personalised fieldset').first();
      const boxes = await pickTwo(dynamicField); await audit(colorScheme + ' personalised');
      await boxes.nth(1).uncheck(); await dynamicField.getByLabel('Other: type your own answer').check();
      await dynamicField.locator('textarea').fill('I enjoy trying small projects.');
      assert.equal(await boxes.nth(0).isChecked(), true, 'normal option survives Other');
      await dynamicField.getByLabel('Other: type your own answer').uncheck();
      assert.equal(await dynamicField.locator('textarea').isDisabled(), true);
      await boxes.nth(1).check();
      const dynamicLabels = await dynamicField.locator('label:has(input:checked)').allTextContents();
      for (const field of (await page.locator('#personalised fieldset').all()).slice(1)) {
        if (await field.locator('input').count()) await field.locator('input').first().check();
        else await field.locator('textarea').fill('I enjoy learning by making things.');
      }
      await page.getByRole('button', { name: 'Back', exact: true }).click();
      await page.getByRole('button', { name: 'See my results', exact: true }).click();
      await page.locator('#personalised').waitFor();
      assert.equal(await page.locator('#personalised fieldset').first().locator('input:checked').count(), 2);
      await page.getByRole('button', { name: 'Continue', exact: true }).click(); await page.locator('#experience').waitFor(); await page.getByRole('button', { name: 'Skip', exact: true }).click();
      await page.getByRole('button', { name: 'Save / print my report', exact: true }).waitFor();
      await page.waitForFunction(() => !document.getElementById('printReport').disabled);
      for (const label of [...fixedLabels, ...dynamicLabels]) assert.ok((await page.locator('#choiceAnswers').innerText()).includes(label.trim()));
      await audit(colorScheme + ' report');
      await page.emulateMedia({ media: 'print' });
      assert.equal(await page.locator('#choiceAnswers').isVisible(), true);
      const reportId = await page.locator('#reportId').innerText();
      const saved = await store.getResponse(reportId);
      saved.created_at ||= '2026-10-12T00:00:00Z'; // Memory adapter has no database timestamp default.
      await page.emulateMedia({ media: 'screen' });
      await page.route('**/assets/admin/admin.mjs', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
      await page.goto(origin + '/admin');
      // Exercise the real Responses renderer; replace only its authenticated API boundary.
      await page.evaluate(async row => {
        const { createResponses } = await import('/assets/admin/responses.mjs');
        document.getElementById('signin').hidden = true;
        createResponses({ request: async () => ({ row, question_set: null }), run: fn => fn() });
        document.getElementById('search-report').value = row.report_id;
        document.getElementById('report-search').requestSubmit();
        window.print = () => {};
      }, saved);
      await page.getByRole('heading', { name: 'Response ' + reportId, exact: true }).waitFor();
      for (const ids of [Object.values(saved.answers.tie_answers)[0], Object.values(saved.ai_answers)[0]]) {
        for (const id of ids) assert.ok((await page.locator('#journey').innerText()).includes(id));
      }
      await page.locator('#admin-print').click();
      await page.emulateMedia({ media: 'print' });
      assert.equal(await page.locator('#admin-report #choiceAnswers').isVisible(), true);
      for (const label of [...fixedLabels, ...dynamicLabels]) assert.ok((await page.locator('#admin-report #choiceAnswers').innerText()).includes(label.trim()));
      await page.close();
      console.log(colorScheme + ': 390px keyboard, two-pick limit, Other, back navigation, student/admin printed picks, zero axe violations');
    }
    assert.deepEqual(external, []); assert.deepEqual(errors, []);
    console.log('No third-party student requests or page errors.');
  } finally { if (browser) await browser.close(); await new Promise(resolve => server.close(resolve)); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
