// Local synthetic Written-answer journeys at both widths in both prepared modes.
// Based on e2e-issue-38; no provider, database or third-party calls.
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
  const generations = [];
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/.netlify/functions/')) {
      const endpoint = url.pathname.split('/').at(-1);
      res.setHeader('Content-Type', 'application/json');
      if (endpoint === 'generate-section') {
        let body = ''; req.on('data', chunk => { body += chunk; });
        req.on('end', () => { try { generations.push(JSON.parse(body)); } catch { generations.push(null); } res.writeHead(503); res.end('{}'); });
        return;
      }
      else res.end(JSON.stringify(({ school: { active: true }, 'client-fallback': { section },
        submit: { report_id: '0001-100' }, feedback: { ok: true } })[endpoint] || {}));
      return;
    }
    const match = url.pathname.match(/^\/(after)-(fallback|ai)\/(.*)$/);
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
  let browser, external = [], errors = [], audits = [], completed = false;
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    for (const width of [390, 1280]) for (const mode of ['fallback', 'ai']) {
      const pair = {};
      for (const phase of ['after']) {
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
        generations.length = 0;
        const hint = async () => await page.locator('strong.section-written-hint').allInnerTexts();
        const waitFor = async (test, label) => { for (let i = 0; i < 100 && !test(); i++) await page.waitForTimeout(50); assert.ok(test(), label); };
        async function capture(name) {
          await page.addScriptTag({ path: path.join(root, 'tests/axe.min.js') });
          const violations = await page.evaluate(async () => (await axe.run()).violations);
          audits.push({ width, mode, phase, name, violations });
          assert.deepEqual(violations, [], phase + ' ' + name);
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'horizontal overflow ' + name);
          if (['activities', 'field-other', 'choices-other', 'plan-other', 'personalised-other'].includes(name))
            await page.screenshot({ path: path.join(evidence, `issue-39-${mode}-${width}-${name}.png`), fullPage: true });
          states[name] = await page.evaluate(() => ({ text: document.body.innerText, title: document.title,
            alt: [...document.querySelectorAll('[alt]')].map(n => n.alt),
            description: document.querySelector('meta[name=description]').content,
            options: [...document.querySelectorAll('option')].map(n => n.textContent) }));
        }
        await page.goto(origin + '/' + phase + '-' + mode + '/');
        if (phase === 'after') await typeSchoolCode(page, '100'); // frozen pre-#38 sources have no code screen
        await page.getByRole('button', { name: 'Start', exact: true }).waitFor(); await capture('landing');
        await page.getByRole('button', { name: 'Start', exact: true }).click();
        await page.getByRole('button', { name: 'Continue', exact: true }).click(); // #41 promise screen
        await page.getByRole('button', { name: 'Class 12', exact: true }).waitFor(); await capture('grade');
        assert.deepEqual(await hint(), [], 'no Other on Class, so no hint');
        await page.getByRole('button', { name: 'Class 12', exact: true }).click(); await capture('groups');
        assert.deepEqual(await hint(), [], 'no Other on Subject group, so no hint');
        await page.locator('[data-group=math]').click();
        await page.getByRole('button', { name: 'Yes', exact: true }).click(); // #41 Maths question for this group
        await page.locator('#subjects').waitFor(); await page.getByRole('button', { name: 'Continue', exact: true }).click(); // #41 Strongest subjects
        await capture('activities');
        assert.deepEqual(await hint(), [Text.t('written.ratings.hint')], 'ratings hint points at the extra box');
        assert.doesNotMatch((await hint())[0], /choose Other/i);
        assert.equal(await page.locator('#ratings input[value=other]').count(), 0);
        await page.locator('[data-written=activity_extra]').fill('I enjoy drawing stories.');
        await page.getByRole('button', { name: 'Continue', exact: true }).click(); await capture('activity-error');
        for (const field of await page.locator('#ratings fieldset:has(input[type=radio])').all()) await field.locator('input[value="2"]').check();
        await page.getByRole('button', { name: 'Continue', exact: true }).click();
        if (await page.locator('[data-field]').count()) {
          await capture('field-picker');
          if (mode === 'ai') {
            await page.locator('#fieldOther').click();
            await page.locator('[data-written=field_pick]').fill('I enjoy drawing stories and making films.');
            await capture('field-other');
            await page.getByRole('button', { name: 'Continue', exact: true }).click();
          } else await page.locator('[data-field]').first().click();
        }
        if (await page.locator('#choices').count()) {
          await capture('choices');
          assert.deepEqual(await hint(), [Text.t('written.section.hint')]);
          const fields = await page.locator('#choices fieldset').all();
          for (const [i, field] of fields.entries()) {
            if (i === 0) {
              await field.locator('input[value=other]').check();
              await field.locator('textarea').fill('I enjoy drawing stories and making films.');
              await field.locator('input[type=checkbox]').first().check();
              assert.equal(await field.locator('input:checked').count(), 2);
            } else await field.locator('input[type=checkbox]').first().check();
          }
          await capture('choices-other');
          await page.getByRole('button', { name: 'Continue', exact: true }).click();
        }
        await page.locator('#plans').waitFor(); await capture('plans');
        assert.deepEqual(await hint(), [Text.t('written.plans.hint')]);
        // Generation starts when the choices are submitted, before the plans screen is finished.
        await waitFor(() => generations.length === 1, 'AI generation starts before the plans screen');
        assert.equal(generations[0].plans, undefined, 'early request carries no plans');
        assert.equal(await page.locator('#plan-district option[value=other]').count(), 0);
        await page.locator('#plan-years').selectOption('other');
        await page.locator('[data-written=plan_years]').fill('I want time for projects.');
        if (mode === 'ai') {
          await page.locator('#plan-where').selectOption('other');
          await page.locator('[data-written=plan_where]').fill('I like quiet places with space to draw.');
          await page.locator('#plan-district').selectOption('kottayam');
          await capture('plan-other');
        } else { await page.locator('#plan-where').selectOption('near_home'); await page.locator('#plan-district').selectOption('prefer_not'); }
        await page.getByRole('button', { name: 'See my results', exact: true }).click();
        if (mode === 'fallback') { assert.equal(generations.length, 1, 'plans with no writing reuse the early generation'); await capture('district-reask'); assert.deepEqual(await hint(), [], 'no Other on the district re-ask'); await page.getByRole('button', { name: 'Continue', exact: true }).click(); }
        await page.locator('#personalised').waitFor(); await capture('personalised');
        assert.deepEqual(await hint(), [Text.t('written.section.hint')]);
        if (mode === 'ai') {
          assert.equal(generations.length, 2, 'plans writing restarts generation once');
          assert.equal(generations[1].written.plan_years, 'I want time for projects.');
          assert.equal(generations[1].plans.years, 'other');
        }
        for (const field of await page.locator('#personalised fieldset').all()) {
          if (await field.locator('input[type=checkbox]').count()) {
            await field.locator('input[value=other]').check();
            await field.locator('textarea').fill('I like drawing scenes and making stories.');
          }
          else await field.locator('textarea').fill('I enjoy building and testing small projects.');
        }
        await capture('personalised-other');
        await page.getByRole('button', { name: 'Continue', exact: true }).click(); await page.locator('#experience').waitFor(); await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await page.getByText('0001-100', { exact: true }).waitFor(); await capture('results-feedback');
        await page.getByRole('button', { name: 'Send feedback', exact: true }).click(); await capture('feedback-error');
        await page.locator('#why').fill('A useful starting point.'); await capture('feedback-counter');
        await page.getByRole('button', { name: 'Skip feedback', exact: true }).click(); await capture('feedback-skipped');
        await page.emulateMedia({ media: 'print' }); await capture('print');
        if (phase === 'after') await page.pdf({ path: path.join(evidence, `issue-39-${mode}-${width}-report.pdf`), printBackground: true });
        pair[phase] = states; await page.close();
      }
      fs.writeFileSync(path.join(evidence, `issue-39-text-dumps-${mode}-${width}.json`), JSON.stringify(pair, null, 2));
      
    }
    assert.deepEqual(external, []); assert.deepEqual(errors, []);
    completed = true;
    console.log('PASS: Written controls at 390/1280 in both modes; all states axe 0; third-party requests 0; browser errors 0.');
  } finally {
    fs.writeFileSync(path.join(evidence, 'issue-39-browser-audits.json'), JSON.stringify({ completed, audits, external, errors }, null, 2));
    await browser?.close(); await new Promise(resolve => server.close(resolve));
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
