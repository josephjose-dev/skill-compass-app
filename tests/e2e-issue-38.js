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
const beforeTemplate = JSON.parse(fs.readFileSync(path.join(evidence, 'issue-38-before-note-template.json.txt')));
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
    const match = url.pathname.match(/^\/(before|after)-(fallback|ai)\/(.*)$/);
    if (!match) { res.writeHead(404); res.end(); return; }
    const [, phase, aiMode, requested] = match;
    const file = requested || 'index.html';
    const target = path.resolve(root, file);
    if (!target.startsWith(root + path.sep)) { res.writeHead(404); res.end(); return; }
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' })[path.extname(file)] || 'application/octet-stream');
    if (file === 'ai-mode-config.js') return res.end('globalThis.SkillCompassConfig = ' + JSON.stringify({ aiMode }) + ';');
    if (file === 'report-data.js') return res.end('globalThis.ReportData = ' + JSON.stringify({ exams,
      template: phase === 'before' ? { clear: beforeTemplate.clear, close: beforeTemplate.close, closing: beforeTemplate.closing } : Text.noteTemplate }) + ';');
    const baseline = path.join(evidence, 'issue-38-before-' + file + '.txt');
    if (phase === 'before' && fs.existsSync(baseline)) return res.end(fs.readFileSync(baseline));
    if (!fs.existsSync(target)) { res.writeHead(404); res.end(); return; }
    res.end(fs.readFileSync(target));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  let browser, external = [], errors = [], dumps = {}, audits = [];
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    for (const width of [390, 1280]) for (const mode of ['fallback', 'ai']) {
      const pair = {};
      for (const phase of ['before', 'after']) {
        const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
        page.on('pageerror', error => errors.push(error.message));
        await page.route('**/*', route => {
          if (new URL(route.request().url()).origin === origin) return route.continue();
          external.push(route.request().url()); return route.abort();
        });
        await page.addInitScript(() => {
          const OriginalDate = Date;
          globalThis.Date = class extends OriginalDate {
            constructor(...args) { super(...(args.length ? args : ['2026-10-13T12:00:00Z'])); }
            static now() { return new OriginalDate('2026-10-13T12:00:00Z').getTime(); }
          };
        });
        const states = {};
        async function capture(name) {
          await page.addScriptTag({ path: path.join(root, 'tests/axe.min.js') });
          const violations = await page.evaluate(async () => (await axe.run()).violations);
          audits.push({ width, mode, phase, name, violations });
          assert.deepEqual(violations, [], phase + ' ' + name);
          states[name] = await page.evaluate(() => ({ text: document.body.innerText, title: document.title,
            alt: [...document.querySelectorAll('[alt]')].map(n => n.alt),
            description: document.querySelector('meta[name=description]').content,
            options: [...document.querySelectorAll('option')].map(n => n.textContent) }));
        }
        await page.goto(origin + '/' + phase + '-' + mode + '/');
        if (phase === 'after') await typeSchoolCode(page, '100'); // frozen pre-#38 sources have no code screen
        await page.getByRole('button', { name: 'Start', exact: true }).waitFor(); await capture('landing');
        await page.getByRole('button', { name: 'Start', exact: true }).click();
        // #41 promise screen: frozen pre-#38 sources do not have it, so only walk it when present.
        if (phase === 'after') { await page.getByText('This is anonymous.').waitFor(); await page.getByRole('button', { name: 'Continue', exact: true }).click(); }
        await page.getByRole('button', { name: 'Class 12', exact: true }).waitFor(); await capture('grade');
        await page.getByRole('button', { name: 'Class 12', exact: true }).click(); await capture('groups');
        await page.locator('[data-group=math]').click();
        if (await page.getByRole('heading', { name: 'Did you take Maths?' }).count()) await page.getByRole('button', { name: 'Yes', exact: true }).click();
        if (await page.locator('#subjects').count()) await page.getByRole('button', { name: 'Continue', exact: true }).click();
        await capture('activities');
        await page.getByRole('button', { name: 'Continue', exact: true }).click(); await capture('activity-error');
        for (const field of await page.locator('#ratings fieldset:has(input[type=radio])').all()) await field.locator('input[value="2"]').check();
        await page.getByRole('button', { name: 'Continue', exact: true }).click();
        if (await page.locator('[data-field]').count()) { await capture('field-picker'); await page.locator('[data-field]').first().click(); }
        await capture('choices');
        for (const field of await page.locator('#choices fieldset').all()) await field.locator('input[type=checkbox]').first().check();
        await page.getByRole('button', { name: 'Continue', exact: true }).click();
        await page.locator('#plans').waitFor(); await capture('plans');
        await page.locator('#plan-years').selectOption('3'); await page.locator('#plan-where').selectOption('near_home'); await page.locator('#plan-district').selectOption('prefer_not');
        await page.getByRole('button', { name: 'See my results', exact: true }).click(); await capture('district-reask');
        await page.getByRole('button', { name: 'Continue', exact: true }).click();
        await page.locator('#personalised').waitFor(); await capture('personalised');
        for (const field of await page.locator('#personalised fieldset').all()) {
          if (await field.locator('input[type=checkbox]').count()) await field.locator('input[type=checkbox]').first().check();
          else await field.locator('textarea').fill('I enjoy building and testing small projects.');
        }
        if (phase === 'before') await page.getByRole('button', { name: 'See my results', exact: true }).click(); else { await page.getByRole('button', { name: 'Continue', exact: true }).click(); await page.locator('#experience').waitFor(); await page.getByRole('button', { name: 'Skip', exact: true }).click(); }
        await page.getByText('0001-100', { exact: true }).waitFor(); await capture('results-feedback');
        await page.getByRole('button', { name: 'Send feedback', exact: true }).click(); await capture('feedback-error');
        await page.locator('#why').fill('A useful starting point.'); await capture('feedback-counter');
        await page.getByRole('button', { name: 'Skip feedback', exact: true }).click(); await capture('feedback-skipped');
        await page.emulateMedia({ media: 'print' }); await capture('print');
        if (phase === 'after') await page.pdf({ path: path.join(evidence, `issue-38-${mode}-${width}-report.pdf`), printBackground: true });
        pair[phase] = states; await page.close();
      }
      dumps[mode + '-' + width] = pair;
      fs.writeFileSync(path.join(evidence, `issue-38-text-dumps-${mode}-${width}.json`), JSON.stringify(pair, null, 2));
      // #39/#40 deliberately ADDED text (Other boxes, hints, two groups). The #38 invariant is that
      // nothing that existed before changed: every earlier line survives and only additions appear.
      // Ticket #54 owner decisions replaced exactly this wording: the section hint, the results-card questions and the last button.
      const changedBy54 = new Set(['If none of these fit you, choose Other and write it in your own words. What you write counts more than a tick.',
        'Did you learn something new?', 'Would you recommend Skill Compass?', 'See my results']);
      assert.deepEqual(Object.keys(pair.after), Object.keys(pair.before), mode + ' ' + width + ' states');
      for (const name of Object.keys(pair.before)) {
        for (const [field, was] of Object.entries(pair.before[name])) {
          const now = pair.after[name][field];
          if (field === 'text') {
            const after = now.split('\n');
            for (const line of was.split('\n')) if (!changedBy54.has(line)) assert.ok(after.includes(line), `${mode} ${width} ${name}: lost "${line}"`);
          } else if (field === 'options') assert.deepEqual(now.filter(o => o !== 'Other: type your own answer' && o !== 'Not sure'), was.filter(o => o !== 'Not sure'), mode + ' ' + width + ' options');
          else assert.deepEqual(now, was, `${mode} ${width} ${name} ${field} changed`);
        }
      }
    }
    assert.deepEqual(external, []); assert.deepEqual(errors, []);
    console.log('PASS: no earlier text changed (only #39/#40 additions) at 390/1280 in both modes; all states axe 0; third-party requests 0; browser errors 0.');
  } finally {
    fs.writeFileSync(path.join(evidence, 'issue-38-browser-audits.json'), JSON.stringify({ audits, external, errors }, null, 2));
    await browser?.close(); await new Promise(resolve => server.close(resolve));
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
