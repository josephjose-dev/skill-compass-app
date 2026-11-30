// Local synthetic journey. Compare preserved pre-ticket sources with current
// sources at both widths and in both prepared AI modes; no provider/DB calls.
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
const section = { id: 'personalised', questions: Array.from({ length: 6 }, (_, i) => ({
  id: 'smoke' + i, text: 'Local synthetic question ' + (i + 1), type: i < 4 ? 'choice' : 'written',
  ...(i < 4 ? { options: [{ id: 'first', text: 'Synthetic first option' }, { id: 'second', text: 'Synthetic second option' }] } : {})
})) };
async function run() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/.netlify/functions/')) {
      const endpoint = url.pathname.split('/').at(-1);
      res.setHeader('Content-Type', 'application/json');
      if (endpoint === 'generate-section') { res.writeHead(503); res.end('{}'); }
      else res.end(JSON.stringify(({ school: { active: true }, 'client-fallback': { section },
        submit: { report_id: '0001-100' }, feedback: { ok: true } })[endpoint] || {}));
      return;
    }
    const match = url.pathname.match(/^\/(after)-(fallback)\/(.*)$/);
    if (!match) { res.writeHead(404); res.end(); return; }
    const [, phase, aiMode, requested] = match;
    const file = requested || 'index.html';
    const target = path.resolve(root, file);
    if (!target.startsWith(root + path.sep)) { res.writeHead(404); res.end(); return; }
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' })[path.extname(file)] || 'application/octet-stream');
    if (file === 'ai-mode-config.js') return res.end('globalThis.SkillCompassConfig = ' + JSON.stringify({ aiMode }) + ';');
    if (file === 'report-data.js') return res.end('globalThis.ReportData = ' + JSON.stringify({ exams,
      template: Text.noteTemplate }) + ';');
    
    if (!fs.existsSync(target)) { res.writeHead(404); res.end(); return; }
    res.end(fs.readFileSync(target));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  let browser;
  const audits = [], external = [], errors = [], saved = [];
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    for (const width of [390, 1280]) for (const [group, maths] of [['bio_math', 'yes'], ['bio', 'no'], ['math', 'no'], ['math', 'yes'], ['commerce', 'no'], ['commerce', 'yes'], ['humanities', 'no'], ['humanities', 'yes'], ['pc_cs', 'no'], ['other', 'no']]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      page.on('pageerror', e => errors.push(e.message));
      await page.route('**/*', route => {
        if (new URL(route.request().url()).origin !== origin) { external.push(route.request().url()); return route.abort(); }
        if (route.request().url().endsWith('/submit')) saved.push(route.request().postDataJSON());
        return route.continue();
      });
      async function audit(name) {
        await page.addScriptTag({ path: path.join(root, 'tests/axe.min.js') });
        const violations = await page.evaluate(async () => (await axe.run()).violations);
        audits.push({ width, group, maths, name, violations }); assert.deepEqual(violations, []);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
        if (['promise', 'strongest'].includes(name) && group === 'commerce') await page.screenshot({ path: path.join(evidence, `issue-41-${width}-${group}-${maths}-${name}.png`), fullPage: true });
      }
      await page.goto(origin + '/after-fallback/');
      await typeSchoolCode(page, '100');
      await page.getByRole('button', { name: 'Start', exact: true }).click();
      await page.getByText('This is anonymous. We never ask your name, phone or email, and no one at your school can see your answers.', { exact: true }).waitFor();
      await audit('promise');
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      await page.getByRole('button', { name: 'Class 12', exact: true }).click(); await audit('groups');
      await page.locator(`[data-group=${group}]`).click();
      if (group === 'other') { await audit('closest'); await page.locator('[data-group=commerce]').click(); }
      if (['commerce', 'humanities', 'math', 'other'].includes(group)) {
        await page.getByRole('heading', { name: 'Did you take Maths?' }).waitFor(); await audit('maths');
        await page.getByRole('button', { name: maths === 'yes' ? 'Yes' : 'No', exact: true }).click();
      }
      await page.locator('#subjects').waitFor(); await audit('strongest');
      const hasMaths = await page.locator('#subjects input[name=strongest][value=maths]').count();
      assert.equal(!!hasMaths, maths === 'yes');
      await page.locator('#subjects input[name=strongest]').first().check();
      await page.locator('#subjects input[name=strongest]').nth(1).check();
      await page.locator('#subjects input[name=strongest]').nth(2).check();
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      assert.ok(await page.locator('#subjects').count(), 'reject three picks');
      await page.locator('#subjects input[name=strongest]').nth(2).uncheck();
      await page.locator('#enjoyedSubject').selectOption('other');
      await page.locator('#enjoyedOther').fill('I enjoy learning languages.');
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      await audit('activities');
      await page.locator('#ratings input[value="3"]').first().check();
      await page.getByRole('button', { name: 'Back', exact: true }).click();
      await page.getByRole('button', { name: 'Back', exact: true }).click();
      if (['commerce', 'humanities', 'math', 'other'].includes(group)) {
        await page.getByRole('button', { name: 'Back', exact: true }).click();
      }
      await page.locator(`[data-group=${group === 'other' ? 'commerce' : group}]`).click();
      if (['commerce', 'humanities', 'math', 'other'].includes(group)) await page.getByRole('button', { name: maths === 'yes' ? 'Yes' : 'No', exact: true }).click();
      assert.equal(await page.locator('#subjects input[name=strongest]:checked').count(), 2);
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      assert.ok(await page.locator('#ratings input[value="3"]').first().isChecked(), 'same group preserves ratings');
      for (const field of await page.locator('#ratings fieldset:has(input[type=radio])').all()) await field.locator('input[value="2"]').check();
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      if (await page.locator('[data-field]').count()) await page.locator('[data-field]').first().click();
      for (const field of await page.locator('#choices fieldset').all()) await field.locator('input[type=checkbox]').first().check();
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      await page.locator('#plans').waitFor();
      await page.locator('#plan-years').selectOption('3'); await page.locator('#plan-where').selectOption('near_home'); await page.locator('#plan-district').selectOption('kottayam');
      await page.getByRole('button', { name: 'See my results', exact: true }).click();
      await page.locator('#personalised').waitFor();
      for (const field of await page.locator('#personalised fieldset').all()) {
        if (await field.locator('input[type=checkbox]').count()) await field.locator('input[type=checkbox]').first().check();
        else await field.locator('textarea').fill('I enjoy building small projects.');
      }
      await page.getByRole('button', { name: 'Continue', exact: true }).click(); await page.locator('#experience').waitFor(); await page.getByRole('button', { name: 'Skip', exact: true }).click();
      await page.getByText('0001-100', { exact: true }).waitFor(); await audit('results');
      assert.equal(saved.at(-1).maths_answer, maths);
      assert.equal(saved.at(-1).strongest_subjects.length, 2);
      assert.equal(saved.at(-1).enjoyed_subject, 'other');
      assert.equal(saved.at(-1).written.enjoyed_subject, 'I enjoy learning languages.');
      assert.equal(saved.at(-1).stream_group, group === 'pc_cs' ? 'math' : group === 'other' ? 'commerce' : group);
      await page.close();
    }
    assert.deepEqual(external, []); assert.deepEqual(errors, []);
    console.log('PASS: promise, Strongest subjects, Back preservation and explicit Maths at 390/1280; axe 0, overflow 0, third-party requests 0.');
  } finally {
    fs.writeFileSync(path.join(evidence, 'issue-41-browser-audits.json'), JSON.stringify({ audits, external, errors, saved }, null, 2));
    await browser?.close(); await new Promise(resolve => server.close(resolve));
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
