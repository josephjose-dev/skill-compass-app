// Local-only real handlers + memory storage. Never reads local/.env.
const assert = require('node:assert/strict');
const { typeSchoolCode } = require('./helpers/school-code');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const CATALOG = require('../catalog.js');
const courseLinks = require('../course-links.js');
const exams = require('../data/research/exams-after12.json');

async function run() {
  const root = path.resolve(__dirname, '..');
  const evidence = path.join(root, 'handoffs/evidence');
  execFileSync(process.execPath, ['scripts/build-dist.js'], { cwd: root });
  const publicRoot = path.join(root, 'dist');
  const { createMemoryStore } = await import('../netlify/functions/lib/db.mjs');
  const { createSubmitHandler } = await import('../netlify/functions/submit.mjs');
  const { createSchoolHandler } = await import('../netlify/functions/school.mjs');
  const { createFeedbackHandler } = await import('../netlify/functions/feedback.mjs');
  const { fakeStore } = require('./ai/fixtures.js');
  const store = { ...fakeStore(), ...createMemoryStore() };
  const { createGenerateSectionHandler } = await import('../netlify/functions/generate-section.mjs');
  const { createReasonHandler } = await import('../netlify/functions/reason.mjs');
  const { createClientFallbackHandler } = await import('../netlify/functions/client-fallback.mjs');
  const generate = createGenerateSectionHandler({ store, mode: 'fallback_only' });
  const reason = createReasonHandler({ store, mode: 'fallback_only' });
  const bank = createClientFallbackHandler({ store });
  const generationRequests = [];
  await store.putSchool({ code: '101', active: true, watermark_off: true });
  await store.putSchool({ code: '102', active: false });
  await store.putSchool({ code: '103', active: true });
  await store.putSchool({ code: '104', active: true });
  const submit = createSubmitHandler({ store }), school = createSchoolHandler({ store }), feedback = createFeedbackHandler({ store });
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/.netlify/functions/')) {
        const chunks = []; for await (const chunk of req) chunks.push(chunk);
        if (url.pathname.endsWith('/generate-section')) generationRequests.push(Date.now());
        const handlers = { school, feedback, submit, 'generate-section': generate, reason, 'client-fallback': bank };
        const response = await handlers[url.pathname.split('/').at(-1)](new Request(url, {
          method: req.method, headers: req.headers,
          ...(req.method === 'POST' ? { body: Buffer.concat(chunks) } : {})
        }), { ip: 'local-test-' + (req.headers['x-local-case'] || 'default') });
        if (url.pathname.endsWith('/client-fallback') && !response.ok) console.log('Local bank handler status:', response.status);
        res.writeHead(response.status, Object.fromEntries(response.headers)); res.end(await response.text()); return;
      }
      const file = path.resolve(publicRoot, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(publicRoot + path.sep) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
      const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' };
      res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
      res.end(fs.readFileSync(file));
    } catch { res.writeHead(500); res.end('Local test error'); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const axe = [], requests = [], errors = [];
  const { templateNote } = await import('../netlify/functions/lib/noteTemplate.mjs');
  let browser, pageNumber = 0;
  async function newPage(options = {}) {
    // Separate synthetic students/field sweeps get independent rate buckets;
    // retries on one page still share a bucket. This header is test-server-only.
    const page = await browser.newPage({ ...options, extraHTTPHeaders: { 'x-local-case': String(++pageNumber) } });
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => {
      if (route.request().url().startsWith(origin + '/')) return route.continue();
      requests.push(route.request().url()); return route.abort();
    });
    return page;
  }
  // Keep representative fixes screenshots; all journeys still run and are audited.
  const screenshotNames = new Set(['390-math-pick-result', '390-math-reason-error-section',
    '1280-math-stall-section', '390-math-error-section', '1280-welcome', '390-welcome']);
  async function capture(page, options) {
    const name = path.basename(options.path).replace('HANDOFF-21-issue-22-fixes-', '').replace('.png', '');
    if (screenshotNames.has(name)) await page.screenshot(options);
  }
  async function audit(page, name) {
    await page.addScriptTag({ path: path.join(root, 'tests/axe.min.js') });
    const result = await page.evaluate(async () => (await window.axe.run()).violations);
    axe.push({ name, violations: result });
    assert.deepEqual(result.filter(v => ['serious', 'critical'].includes(v.impact)), [], name);
    assert.equal(await page.locator('#bvmSpotlightCard, #leadForm, #careerCounselorCard').count(), 0);
    assert.match(await page.locator('footer').innerText(), /Built by BVM Holy Cross College/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' overflow');
  }
  async function completeSection(page, expectResult = true) {
    await page.getByRole('heading', { name: 'A few more questions for you', exact: true }).waitFor();
    await page.locator('#personalised').waitFor();
    assert.equal(await page.locator('#personalised fieldset').count(), 6);
    assert.equal(await page.locator('#personalised input[value=other]').count(), 4);
    assert.equal(await page.getByLabel('None of these', { exact: true }).count(), 1);
    assert.equal(await page.getByLabel("I'm not sure yet", { exact: true }).count(), 1);
    for (const field of await page.locator('#personalised fieldset').all()) {
      if (await field.locator('input[type=checkbox]').count()) {
        if (!await field.locator('input:checked').count()) await field.locator('input[type=checkbox]').first().check();
      } else if (!await field.locator('textarea').inputValue()) await field.locator('textarea').fill('I enjoy making and testing small projects.');
    }
    await audit(page, 'Personalised 4+2 controls');
    await page.getByRole('button', { name: 'Continue', exact: true }).click(); await page.locator('#experience').waitFor(); await page.getByRole('button', { name: 'Skip', exact: true }).click();
    if (expectResult) await page.getByRole('heading', { name: 'Courses to explore', exact: true }).waitFor();
  }
  async function completePlans(page, reask = false, goBack = false, where = 'kerala', districtValue = 'prefer_not') {
    await page.getByLabel('How many years of study after Class 12 feel right?').selectOption(reask ? '5plus' : '3');
    await page.getByLabel('Where would you like to study?').selectOption(reask ? 'near_home' : where);
    const district = page.getByLabel('Which district do you live in?');
    await district.selectOption(districtValue);
    assert.equal(await district.locator('option[value]').count(), 17); // Empty prompt + 14 districts + two alternatives.
    await page.getByRole('button', { name: 'See my results', exact: true }).click();
    const prompt = page.getByText("To find colleges near you in the future, which district do you live in? You can still choose 'Prefer not to say'.", { exact: true });
    if (reask) {
      await prompt.waitFor();
      await audit(page, 'district re-ask');
      await capture(page, { path: path.join(evidence, 'HANDOFF-21-issue-22-fixes-reask.png'), fullPage: true });
      if (goBack) {
        await page.getByRole('button', { name: 'Back', exact: true }).click();
        assert.equal(await page.getByLabel('Where would you like to study?').inputValue(), 'near_home');
        await page.getByRole('button', { name: 'See my results', exact: true }).click();
      } else {
        assert.equal(await district.inputValue(), 'prefer_not');
        await page.getByRole('button', { name: 'Continue', exact: true }).click();
      }
      // Keeping Prefer not to say or going back cannot trap the student.
    }
    assert.equal(await prompt.count(), 0);
    await completeSection(page);
  }
  async function sectionCases() {
    const attack = '<img src="https://evil.invalid/x" onerror="window.injected=true"> & "quoted"';
    let cases = [
      ...CATALOG.SUBJECT_GROUPS.map(g => ({ group: g.id, mode: 'stall' })),
      ...['bank-not-ready', 'late', 'error', 'ready-during-plans', 'pick', 'no-pick', 'reason-error', 'other-and-text', 'fallback-retry', 'bank-fails', 'bank-retry', 'both-fail'].map(mode => ({ group: 'math', mode }))
    ];
    const modeArg = process.argv.find(arg => arg.startsWith('--mode='));
    if (modeArg) cases = cases.filter(c => c.mode === modeArg.slice(7));
    if (process.argv.includes('--bank-only')) cases = cases.filter(c => c.mode === 'bank-not-ready');
    for (const [index, { group, mode }] of cases.entries()) {
      const width = index % 2 ? 390 : 1280;
      const page = await newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      let started = false, lateRoute, lateResponse, saveAttempts = 0, allowSave = mode !== 'fallback-retry';
      let bankRoute, bankResponse, bankHeldResolve;
      const bankHeld = new Promise(resolve => { bankHeldResolve = resolve; });
      let bankAttempts = 0, retryReady = false; const bankTimes = [];
      let releaseSave; const saveGate = new Promise(resolve => { releaseSave = resolve; });
      const keys = [], savedBodies = [], publicResponses = [];
      page.on('response', response => {
        if (/\/(generate-section|client-fallback|reason)$/.test(new URL(response.url()).pathname) && response.ok()) {
          publicResponses.push(response.json().catch(() => null));
        }
      });
      await page.route('**/.netlify/functions/client-fallback', async route => {
        assert.equal(Object.hasOwn(route.request().postDataJSON(), 'written'), false, 'bank selection never receives writing');
        bankAttempts++; bankTimes.push(Date.now());
        if (mode === 'bank-fails' || (mode === 'both-fail' && !retryReady)) return route.fulfill({ status: 503, body: '{}' });
        if (mode === 'bank-retry' && bankAttempts === 1) return route.fulfill({ status: 429, headers: { 'Retry-After': '2' }, body: '{}' });
        if (mode === 'bank-retry' && bankAttempts === 2) return route.fulfill({ status: 503, body: '{}' });
        if (mode === 'bank-not-ready') {
          bankRoute = route; bankResponse = await route.fetch(); bankHeldResolve(); return;
        }
        return route.continue();
      });
      await page.route('**/.netlify/functions/generate-section', async route => {
        started = true;
        if (['stall', 'ready-during-plans'].includes(mode)) return; // The independent bank request still completes.
        if (['error', 'fallback-retry', 'bank-retry'].includes(mode) || (mode === 'both-fail' && !retryReady)) return route.fulfill({ status: 503, body: '{}' });
        const response = await route.fetch();
        if (mode === 'late') { lateRoute = route; lateResponse = response; return; }
        if (mode === 'other-and-text') {
          const body = await response.json();
          body.section.questions[0].text = attack;
          body.section.questions[0].options[0].text = attack;
          return route.fulfill({ response, json: body });
        }
        return route.fulfill({ response });
      });
      await page.route('**/.netlify/functions/reason', async route => {
        const requestBody = route.request().postDataJSON();
        assert.deepEqual(Object.keys(requestBody).sort(), ['ai_session_id', 'section_answers', 'written']);
        if (mode === 'reason-error') return route.fulfill({ status: 503, body: '{}' });
        const response = await route.fetch(), body = await response.json();
        if (mode === 'pick') { body.note = attack; body.pick = { course_id: body.ranking[0].id, quote: attack }; }
        return route.fulfill({ response, json: body });
      });
      await page.route('**/.netlify/functions/submit', async route => {
        saveAttempts++; const body = route.request().postDataJSON(); keys.push(body.submission_key); savedBodies.push(body);
        await saveGate;
        return allowSave ? route.continue() : route.abort('failed');
      });
      if (['stall', 'late', 'ready-during-plans'].includes(mode)) {
        await page.clock.install({ time: new Date('2026-10-11T12:00:00Z') });
        await page.addInitScript(() => { const original = window.fetch; window.fetch = (...args) => { if (String(args[0]).endsWith('/generate-section')) window.sectionRequestedAt = Date.now(); return original(...args); }; });
      }
      await page.goto(origin + '/');
      await typeSchoolCode(page, '104');
      await page.getByRole('button', { name: 'Start', exact: true }).click();
      await page.getByRole('button', { name: 'Continue', exact: true }).click(); // #41 promise screen
      await page.getByRole('button', { name: 'Class 12', exact: true }).click();
      await page.locator(`[data-group="${group}"]`).click();
      if (await page.getByRole('heading', { name: 'Did you take Maths?' }).count()) await page.getByRole('button', { name: 'Yes', exact: true }).click();
      await page.locator('#subjects').waitFor(); await page.getByRole('button', { name: 'Continue', exact: true }).click();
      for (const field of await page.locator('#ratings fieldset:has(input[type=radio])').all()) await field.getByLabel('Like it', { exact: true }).check();
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      if (await page.locator('[data-field]').count()) await page.locator('[data-field]').first().click();
      for (const field of await page.locator('#choices fieldset').all()) await field.locator('input[type=checkbox]').first().check();
      if (mode === 'both-fail') {
        await page.locator('#choices fieldset').first().getByLabel('Other: type your own answer', { exact: true }).check();
        await page.locator('#choices fieldset').first().locator('textarea').fill('My earlier writing survives.');
      }
      const prepared = ['bank-fails', 'both-fail'].includes(mode) ? Promise.resolve() : page.waitForResponse(r => r.url().endsWith('/client-fallback') && r.ok());
      prepared.catch(() => {}); // Keep a failing pre-response assertion from masking its evidence.
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      if (mode === 'bank-not-ready') {
        await bankHeld;
        assert.equal(started, true, 'generation starts independently of bank readiness');
        await bankRoute.fulfill({ response: bankResponse });
      }
      await prepared;
      await page.locator('#plans').waitFor();
      assert.ok(started, 'generation starts before plans are answered');
      assert.equal(await page.locator('#plans').count(), 1);
      if (mode === 'ready-during-plans') {
        await page.clock.pauseAt(await page.evaluate(() => Date.now() + 10));
        await page.clock.runFor(20000); await page.clock.resume();
      }
      await page.getByLabel('How many years of study after Class 12 feel right?').selectOption('3');
      await page.getByLabel('Where would you like to study?').selectOption('kerala');
      await page.getByLabel('Which district do you live in?').selectOption('kottayam');
      await page.getByRole('button', { name: 'See my results', exact: true }).click();
      if (['stall', 'late'].includes(mode)) {
        await page.locator('#sectionLoading').waitFor();
        await audit(page, `${group} ${mode} loading`);
        await page.clock.pauseAt(await page.evaluate(() => Date.now() + 10));
        const remaining = await page.evaluate(() => 20000 - (Date.now() - window.sectionRequestedAt));
        assert.ok(remaining > 1000);
        await page.clock.runFor(remaining - 1000);
        assert.equal(await page.locator('#personalised').count(), 0, 'deadline is from generation, not plans');
        await page.clock.runFor(1000); await page.clock.resume();
      }
      if (mode === 'both-fail') {
        await page.getByRole('heading', { name: 'Your questions could not be loaded', exact: true }).waitFor();
        await page.getByRole('button', { name: 'Back', exact: true }).click();
        assert.equal(await page.getByLabel('Which district do you live in?').inputValue(), 'kottayam');
        await page.getByRole('button', { name: 'Back', exact: true }).click();
        assert.equal(await page.locator('#choices fieldset').first().locator('textarea').inputValue(), 'My earlier writing survives.');
        await page.getByRole('button', { name: 'Continue', exact: true }).click();
        await page.getByRole('button', { name: 'See my results', exact: true }).click();
        retryReady = true;
        await page.getByRole('button', { name: 'Try again', exact: true }).click();
      }
      await page.locator('#personalised').waitFor();
      if (mode === 'bank-retry') {
        assert.equal(bankAttempts, 3);
        assert.ok(bankTimes[1] - bankTimes[0] >= 1900, 'Retry-After is honored');
        assert.ok(bankTimes[2] - bankTimes[1] >= 1900, 'bank retries back off');
      }
      if (mode === 'ready-during-plans') assert.equal(await page.locator('#sectionLoading').count(), 0);
      if (mode === 'late') {
        const before = await page.locator('#personalised').innerText();
        await lateRoute.fulfill({ response: lateResponse }).catch(() => {});
        assert.equal(await page.locator('#personalised').innerText(), before, 'late generated section is ignored');
      }

      assert.equal(await page.locator('#personalised fieldset').count(), 6);
      assert.equal(await page.locator('#personalised input[value=other]').count(), 4);
      assert.equal(await page.getByLabel('None of these', { exact: true }).count(), 1);
      assert.equal(await page.getByLabel("I'm not sure yet", { exact: true }).count(), 1);
      if (mode === 'other-and-text') {
        assert.equal(await page.locator('#personalised legend').first().innerText(), '1. ' + attack);
        assert.equal(await page.locator('main img, main script').count(), 0);
        for (const field of await page.locator('#personalised fieldset').all()) {
          if (await field.locator('input[type=checkbox]').count()) await field.getByLabel('Other: type your own answer', { exact: true }).check();
        }
        await page.getByRole('button', { name: 'Continue', exact: true }).click();
        assert.match(await page.locator('main .error').allInnerTexts().then(t => t.join(' ')), /Please type your answer/);
        for (const field of await page.locator('#personalised fieldset').all()) {
          await field.locator('textarea').fill('😀'.repeat(301));
          assert.equal(Array.from(await field.locator('textarea').inputValue()).length, 300);
          assert.equal(await field.locator('[data-counter]').innerText(), '300 / 300');
          await field.locator('textarea').fill(attack);
        }
        await page.getByRole('button', { name: 'Back', exact: true }).click();
        await page.getByRole('button', { name: 'See my results', exact: true }).click();
        await page.locator('#personalised').waitFor();
        for (const input of await page.locator('#personalised textarea').all()) assert.equal(await input.inputValue(), attack);
        assert.equal(await page.locator('main img').count(), 0);
        await audit(page, 'escaped question/option and preserved written text');
      }
      await capture(page, { path: path.join(evidence, `HANDOFF-21-issue-22-fixes-${width}-${group}-${mode}-section.png`), fullPage: true });
      if (mode === 'reason-error') {
        await page.locator('textarea[data-written=N7]').fill('My draft must survive reading failure.');
        await page.locator('#personalised fieldset').first().getByLabel('Other: type your own answer', { exact: true }).check();
        await page.locator('#personalised fieldset').first().locator('textarea').fill('My Other draft survives too.');
      }
      // Ticket #54: the note call is made after the last section screen, behind the experience questions. If it fails the
      // student keeps the deterministic report (no bank questions are asked again) and the Response is saved without the session.
      await completeSection(page);
      await page.getByRole('heading', { name: 'Courses to explore', exact: true }).waitFor();
      assert.equal(await page.locator('#counsellorNote').count(), 1, 'note appears before save acknowledgement');
      assert.equal(await page.getByText('Why it fits', { exact: true }).count(), 3, 'reasons appear before save acknowledgement');
      const previewCourses = await page.locator('.course-result h2').allInnerTexts();
      releaseSave();
      if (mode === 'fallback-retry') {
        await page.getByRole('button', { name: 'Try again', exact: true }).waitFor();
        assert.equal(saveAttempts, 3); allowSave = true;
        await page.getByRole('button', { name: 'Try again', exact: true }).click();
      }
      await page.locator('#reportId').filter({ hasText: /^\d{4}-104$/ }).waitFor();
      const stored = await store.getResponse(await page.locator('#reportId').innerText());
      assert.deepEqual(stored.plans, { years: '3', where: 'kerala', district: 'kottayam' });
      assert.equal(new Set(keys).size, 1);
      const renderedCourses = await page.locator('.course-result h2').allInnerTexts();
      assert.deepEqual(renderedCourses, previewCourses, 'saving never changes the visible top three');
      assert.deepEqual(renderedCourses, stored.final_top3.map((r, i) => `${i + 1}. ${CATALOG.courses[r.id].name}`));
      if (mode === 'reason-error') {
        assert.equal(stored.session_id, undefined);
        assert.equal(stored.ai_note, undefined, 'a Response saved without the session carries no stored note');
        assert.equal(savedBodies.at(-1).section, undefined);
        assert.equal(savedBodies.at(-1).ai_session_id, undefined);
        assert.equal(await page.locator('#counsellorNote').count(), 1, 'the deterministic note is still shown');
      } else if (['stall', 'late', 'error', 'ready-during-plans', 'fallback-retry', 'bank-retry'].includes(mode)) {
        assert.equal(stored.ai_status, 'fallback_client_deadline');
        assert.equal(stored.session_id, undefined);
        assert.equal(savedBodies.at(-1).section, 'client_fallback');
        assert.equal(savedBodies.at(-1).ai_session_id, undefined);
        assert.equal(await page.locator('#counsellorNote p').innerText(), stored.ai_note);
      } else {
        assert.equal(stored.session_id, savedBodies.at(-1).ai_session_id);
        assert.equal(savedBodies.at(-1).section, undefined);
      }
      assert.equal(await page.locator('.course-result').filter({ hasText: 'Based on what you wrote' }).count(), mode === 'pick' ? 1 : 0);
      if (mode === 'pick') {
        assert.equal(await page.locator('.course-result q').count(), 1);
        assert.equal(await page.locator('.course-result q').innerText(), attack);
        assert.equal(await page.locator('#counsellorNote p').innerText(), attack);
        assert.equal(await page.locator('main img').count(), 0);
      }
      const responses = (await Promise.all(publicResponses)).filter(Boolean);
      for (const response of responses) assert.doesNotMatch(JSON.stringify(response), /"(?:w|weights|source|labels|clusters|fallback_reason)":/);
      assert.doesNotMatch(await page.locator('#personalised').allInnerTexts().then(t => t.join(' ')), /\bAI\b|fallback|genuine|contradicts_mcq/);
      await audit(page, `${group} ${mode} result`);
      await capture(page, { path: path.join(evidence, `HANDOFF-21-issue-22-fixes-${width}-${group}-${mode}-result.png`), fullPage: true });
      console.log(`Personalised ${group} ${mode}: passed at ${width}px`);
      await page.close();
    }
    assert.equal((await store.listResponses()).filter(r => r.school_code === '104').length, cases.length);
  }
  try {
    browser = await chromium.launch({ channel: 'msedge' });
    if (process.argv.includes('--section-only') || process.argv.includes('--bank-only') || process.argv.some(arg => arg.startsWith('--mode='))) { await sectionCases(); return; }
    // 2026-11-02: one link; unknown, inactive and malformed typed codes are refused, never replaced by a default.
    for (const typed of ['999', '102', 'WEB', '101 102']) {
      const page = await newPage();
      await page.goto(origin + '/?s=101');
      await page.locator('#changeCode').click(); // 2026-11-30: the code form is reached via "Have a school code?"
      await page.getByLabel('School code', { exact: true }).fill(typed);
      await page.keyboard.press('Enter');
      await assert.doesNotReject(() => page.getByText("We couldn't find that code. Check it with your teacher and try again.", { exact: true }).waitFor());
      assert.equal(await page.locator('#start').count(), 0);
      await audit(page, 'blocked ' + typed); await page.close();
    }
    // Public journey regression: report rendering is optional, durable saving is not.
    for (const failure of ['mount-throws', 'data-missing', 'saved-throws']) {
      const page = await newPage({ viewport: { width: 390, height: 900 } });
      if (failure === 'data-missing') await page.route('**/report-data.js', route => route.fulfill({ status: 404, contentType: 'text/javascript', body: '' }));
      else await page.route('**/school-report.js', async route => {
        const response = await route.fetch();
        await route.fulfill({ response, body: (await response.text()) + `\nSchoolReport.${failure === 'saved-throws' ? 'saved' : 'mount'} = () => { throw new Error('Synthetic render failure'); };` });
      });
      await page.goto(origin + '/');
      await typeSchoolCode(page, '103');
      await page.getByRole('button', { name: 'Start', exact: true }).click();
      await page.getByRole('button', { name: 'Continue', exact: true }).click(); // #41 promise screen
      await page.getByRole('button', { name: 'Class 12' }).click();
      await page.locator('[data-group="math"]').click();
      if (await page.getByRole('heading', { name: 'Did you take Maths?' }).count()) await page.getByRole('button', { name: 'Yes', exact: true }).click();
      await page.locator('#subjects').waitFor(); await page.getByRole('button', { name: 'Continue', exact: true }).click();
      for (const field of await page.locator('#ratings fieldset:has(input[type=radio])').all()) await field.getByLabel('Like it', { exact: true }).check();
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      if (await page.locator('[data-field]').count()) await page.locator('[data-field]').first().click();
      for (const field of await page.locator('#choices fieldset').all()) await field.locator('input[type=checkbox]').first().check();
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      await completePlans(page);
      await page.locator('#reportId').filter({ hasText: /^[0-9]{4}-103$/ }).waitFor({ timeout: 2000 });
      assert.match(await page.locator('#reportId').innerText(), /^[0-9]{4}-103$/, 'Mount failure still saves and displays the Report ID');
      assert.ok(await store.getResponse(await page.locator('#reportId').innerText()));
      assert.equal(await page.locator('.course-result').count(), 3);
      assert.match(await page.locator('#saveStatus').innerText(), /Tell your teacher/);
      assert.equal((await store.listResponses()).filter(r => r.school_code === '103').length, failure === 'mount-throws' ? 1 : failure === 'data-missing' ? 2 : 3);
      await audit(page, 'saved despite ' + failure);
      await page.close();
    }
    assert.deepEqual(errors, []);
    if (process.argv.includes('--render-failures-only')) { console.log('S1: throwing mount, missing report data and throwing saved UI all preserve one Response and its Report ID; zero browser errors.'); return; }
    // Keep the original 13-response journey numbering independent of regression fixtures.
    // Regression saves use their own School so they cannot consume its counter.
    for (const width of [1280, 390]) for (const group of CATALOG.SUBJECT_GROUPS) {
      const page = await newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      await page.goto(origin + '/');
      await typeSchoolCode(page, '101');
      await page.getByRole('button', { name: 'Start' }).waitFor();
      assert.equal((await page.locator('main').innerText()).match(/An AI helps/g)?.length, undefined, 'fallback landing makes no AI claim');
      await audit(page, `${width} welcome`);
      await capture(page, { path: path.join(evidence, `HANDOFF-21-issue-22-fixes-${width}-welcome.png`), fullPage: true });
      await page.getByRole('button', { name: 'Start', exact: true }).click();
      await audit(page, `${width} grade`);
      await page.getByRole('button', { name: 'Continue', exact: true }).click(); // #41 promise screen
      await page.getByRole('button', { name: 'Class 12' }).click();
      await audit(page, `${width} Subject group`);
      await page.locator(`[data-group="${group.id}"]`).click();
      if (await page.getByRole('heading', { name: 'Did you take Maths?' }).count()) await page.getByRole('button', { name: 'Yes', exact: true }).click();
      await page.locator('#subjects').waitFor(); await page.getByRole('button', { name: 'Continue', exact: true }).click();
      await audit(page, `${width} ${group.id} activities`);
      await capture(page, { path: path.join(evidence, `HANDOFF-21-issue-22-fixes-${width}-${group.id}-activities.png`), fullPage: true });
      assert.equal(await page.locator('#ratings fieldset:has(input[type=radio]) textarea').count(), 0, 'Rating scales have no Other');
      assert.equal(await page.locator('textarea').count(), 1, '#39 one optional written box on the activities step');
      await capture(page, { path: path.join(evidence, `HANDOFF-21-issue-22-fixes-${width}-${group.id}-activities.png`), fullPage: true });
      for (const field of await page.locator('#ratings fieldset:has(input[type=radio])').all()) await field.getByLabel('Like it', { exact: true }).check();
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      if (width === 1280) {
        const fields = await page.locator('[data-field]').evaluateAll(buttons => buttons.map(b => b.dataset.field));
        for (const field of fields) {
          await page.locator(`[data-field="${field}"]`).click();
          const questions = await page.locator('#choices fieldset').all();
          assert.ok(questions.length > 0);
          for (const question of questions) {
            await question.getByLabel('Other: type your own answer', { exact: true }).check();
          }
          await page.getByRole('button', { name: 'Continue', exact: true }).click();
          assert.match(await page.locator('#choices .error').allInnerTexts().then(t => t.join(' ')), /Please type your answer/);
          for (const question of questions) await question.locator('textarea').fill('Field sweep written answer');
          await audit(page, `${group.id} ${field} all fixed Other controls`);
          await page.getByRole('button', { name: 'Continue', exact: true }).click();
          await page.locator('#plans').waitFor();
          assert.ok((await page.locator('#plans label').allTextContents()).includes('How many years of study after Class 12 feel right?'));
          assert.deepEqual(await page.locator('#plan-where option').evaluateAll(options => options.filter(o => o.value && o.value !== 'other').map(o => o.textContent)), ['Near my home', 'Anywhere in Kerala', 'Outside Kerala too']);
          await page.getByRole('button', { name: 'Back', exact: true }).click();
          for (const question of await page.locator('#choices fieldset').all()) assert.equal(await question.locator('textarea').inputValue(), 'Field sweep written answer');
          await page.getByRole('button', { name: 'Back', exact: true }).click();
          await page.getByRole('button', { name: 'Continue', exact: true }).click();
        }
      }
      const picker = page.locator('[data-field]').first();
      if (await picker.count()) await picker.click();
      await audit(page, `${width} ${group.id} choices`);
      const attack = '<script>alert(1)</script></textarea><img src=x onerror=alert(2)>';
      let dialogs = 0;
      page.on('dialog', async dialog => { dialogs++; await dialog.dismiss(); });
      for (const field of await page.locator('#choices fieldset').all()) {
        await field.getByLabel('Other: type your own answer', { exact: true }).check();
        const input = field.locator('textarea');
        await input.fill('😀'.repeat(301));
        assert.equal(Array.from(await input.inputValue()).length, 300);
        assert.equal(await field.locator('[data-counter]').innerText(), '300 / 300');
        await input.fill(attack);
        assert.equal(await field.locator('[data-counter]').innerText(), `${Array.from(attack).length} / 300`);
      }
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      await page.getByRole('heading', { name: 'About your plans', exact: true }).waitFor();
      await page.waitForFunction(() => performance.getEntriesByType('resource').some(e => e.name.endsWith('/generate-section')));
      assert.ok(generationRequests.length > 0, 'generation starts before plans finish');
      await page.getByRole('button', { name: 'Back', exact: true }).click();
      const current = await page.locator('#choices fieldset').all();
      for (const field of current) assert.equal(await field.locator('textarea').inputValue(), attack);
      assert.equal(await page.locator('main script, main img').count(), 0);
      assert.equal(dialogs, 0);
      if (current.length > 1) await current[1].locator('textarea').fill('sample@example.test 9876543210 ' + '😀'.repeat(300));
      let switchedId;
      if (current.length > 2) {
        switchedId = await current.at(-1).locator('input[type=checkbox]').first().getAttribute('name');
        await current.at(-1).getByLabel('Other: type your own answer', { exact: true }).uncheck();
        await current.at(-1).locator('input[type=checkbox]').first().check();
        assert.equal(await current.at(-1).locator('textarea').isVisible(), false);
      }
      await audit(page, `${width} ${group.id} Other`);
      await capture(page, { path: path.join(evidence, `HANDOFF-21-issue-22-fixes-${width}-${group.id}-choices.png`), fullPage: true });
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      await audit(page, `${width} ${group.id} plans`);
      await capture(page, { path: path.join(evidence, `HANDOFF-21-issue-22-fixes-${width}-${group.id}-plans.png`), fullPage: true });
      await completePlans(page, true, width === 1280);
      await page.locator('#reportId').filter({ hasText: /\d{4}-101/ }).waitFor();
      await audit(page, `${width} ${group.id} results`);
      const reportId = await page.locator('#reportId').innerText();
      assert.equal(await page.locator('#printReport').isDisabled(), false, 'Saved report can print without feedback');
      assert.equal(await page.locator('#reportDate').count(), 1);
      assert.equal(await page.locator('#counsellorNote').count(), 1);
      assert.equal(await page.locator('#nextSteps').count(), 1);

      assert.ok(await page.evaluate(() => [...document.querySelectorAll('.sourced-links')].every(list => Boolean(document.getElementById('counsellorNote').compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING))), 'Owner-approved linked below copy matches the order of every resource list');
      const card = await page.locator('#feedbackCard').boundingBox(), print = await page.locator('#printReport').boundingBox();
      assert.ok(card.y + card.height <= print.y, 'Feedback above print on screen');
      assert.ok(await page.evaluate(() => Boolean(document.getElementById('feedbackCard').compareDocumentPosition(document.getElementById('printReport')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'Feedback precedes print in DOM');
      assert.match(await page.locator('main').innerText(), /This isn't available yet/);
      assert.doesNotMatch(await page.locator('main').innerText(), /(?:we will|we'll|admissions.*) contact|follow.up session/i);
      await capture(page, { path: path.join(evidence, `HANDOFF-21-issue-22-fixes-${width}-${group.id}-results.png`), fullPage: true });
      const expected = await page.locator('.course-result h2').allTextContents();
      const ids = expected.map(text => CATALOG.COURSES.find(c => text.endsWith(c.name)).id);
      const ranking = await page.locator('.course-result').evaluateAll(articles => articles.map(article => ({
        id: CATALOG.COURSES.find(c => article.querySelector('h2').textContent.endsWith(c.name)).id,
        pct: Number(article.querySelector('p').textContent.match(/[0-9]+/)[0])
      })));
      const ratings = Object.fromEntries(require('../scoring.js').createSession(group.id).activities().map(id => [id, 2]));
      assert.equal(await page.locator('#counsellorNote p').innerText(), templateNote(ranking, ratings).note);
      // The note contains every ranked Course, without unsourced links from prose.
      for (const id of ids) assert.ok((await page.locator('#counsellorNote').innerText()).includes(CATALOG.courses[id].abbr));
      for (let i = 0; i < ids.length; i++) {
        const article = page.locator('.course-result').nth(i);
        assert.match(await article.innerText(), /Why it fits/);
        assert.ok((await article.innerText()).includes(CATALOG.courses[ids[i]].entrance));
        assert.deepEqual((await article.locator('.full-url').allTextContents()).sort(), courseLinks(CATALOG.courses[ids[i]], exams).map(l => l.url).sort());
      }
      if (width === 390) {
        await page.getByRole('button', { name: 'Skip feedback', exact: true }).click();
        assert.equal(await store.getFeedback(reportId), null);
        assert.equal(await page.locator('#printReport').isDisabled(), false);
      } else {
        await page.getByRole('button', { name: 'Send feedback', exact: true }).click();
        assert.match(await page.locator('#feedbackError').innerText(), /first three questions/);
        await audit(page, 'feedback validation');
        await page.getByLabel('How right did your result feel?').selectOption('4');
        await page.getByLabel("Did you discover a Course you hadn't thought about?").selectOption('yes');
        await page.getByLabel('Would you recommend this quiz to a friend?').selectOption('8');
        await page.getByLabel('Which course did you want?').selectOption(group.id === 'commerce' ? 'bcom' : 'other');
        if (group.id !== 'commerce') {
          await page.getByLabel('Other course', { exact: true }).fill('A course I enjoy');
          assert.equal(await page.locator('#otherCount').innerText(), '16 / 300 characters');
        }
        await page.getByLabel('Why? (optional)').fill('I like making things');
        await page.getByLabel('If you could keep chatting').selectOption('maybe');
        if (group.id === 'bio_math') {
          await page.route('**/.netlify/functions/feedback', route => route.fulfill({ status: 503, body: '{}' }));
          await page.getByRole('button', { name: 'Send feedback', exact: true }).click();
          await page.getByText('Feedback could not be sent.', { exact: false }).waitFor();
          assert.equal(await page.locator('#printReport').isDisabled(), false, 'Feedback failure cannot block print');
          await audit(page, 'feedback network failure');
          await page.unroute('**/.netlify/functions/feedback');
        }
        await page.getByRole('button', { name: 'Send feedback', exact: true }).click();
        await page.getByText('Thank you for your feedback.', { exact: true }).waitFor();
        const stored = await store.getFeedback(reportId);
        assert.equal(stored.followup_interest, 'maybe'); assert.equal(stored.felt_right, 4);
        assert.equal(stored.discovered_course, 'yes'); assert.equal(stored.recommend, 8); assert.equal(Object.hasOwn(stored, 'learned_new'), false);
        assert.equal(stored.wanted_course_id, group.id === 'commerce' ? 'bcom' : null);
        assert.equal(stored.wanted_other, group.id === 'commerce' ? '' : 'A course I enjoy');
        assert.equal(stored.why, 'I like making things');
      }
      await page.evaluate(() => { window.print = () => { window.dispatchEvent(new Event('beforeprint')); window.printedTitle = document.title; }; });
      await page.getByRole('button', { name: 'Save / print my report', exact: true }).click();
      assert.equal(await page.evaluate(() => window.printedTitle), `SkillCompass-${reportId}`);
      await page.emulateMedia({ media: 'print' });
      for (const selector of ['#reportId', '#reportDate', '.course-result', '#counsellorNote', '#nextSteps', 'footer']) assert.equal(await page.locator(selector).first().isVisible(), true, selector);
      assert.equal(await page.locator('#feedbackCard').isVisible(), false);
      assert.equal(await page.locator('#printReport').isVisible(), false);
      for (const url of await page.locator('.full-url').all()) assert.equal(await url.isVisible(), true);
      assert.match(await page.locator('footer').innerText(), /Built by BVM Holy Cross College/);
      if (width === 1280 && group.id === 'bio') {
        await page.pdf({ path: path.join(evidence, 'HANDOFF-21-issue-22-fixes-report.pdf'), format: 'A4', preferCSSPageSize: true });
        await capture(page, { path: path.join(evidence, 'HANDOFF-21-issue-22-fixes-print.png'), fullPage: true });
      }
      await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
      assert.equal(await page.title(), 'Skill Compass — BVM Holy Cross College');
      const stored = await store.getResponse(await page.locator('#reportId').innerText());
      assert.deepEqual(stored.plans, { years: '5plus', where: 'near_home', district: 'prefer_not' });
      assert.equal(Object.values(stored.written)[0], attack);
      for (const text of Object.values(stored.written)) {
        assert.ok(Array.from(text).length <= 300);
        assert.doesNotMatch(text, /sample@|9876543210/);
      }
      if (switchedId) assert.equal(Object.hasOwn(stored.written, switchedId), false);
      if (width === 1280 && group.id === 'math') await page.pdf({ path: path.join(evidence, 'HANDOFF-21-issue-22-fixes-local-results.pdf'), format: 'A4' });
      await capture(page, { path: path.join(evidence, `HANDOFF-21-issue-22-fixes-${width}-${group.id}-results.png`), fullPage: true });
      await page.close();
    }
    assert.equal((await store.listResponses()).filter(r => r.school_code === '101').length, 10);
    for (const mode of ['lost-ack', 'manual', 'limited']) {
      const page = await newPage({ viewport: { width: 390, height: 900 } });
      const keys = [], bodies = [], times = []; let attempt = 0, allowManual = false;
      await page.route('**/.netlify/functions/submit', async route => {
        keys.push(route.request().postDataJSON().submission_key);
        bodies.push(route.request().postData()); times.push(Date.now());
        attempt++;
        // First response commits, then loses its acknowledgement on the wire.
        if (attempt === 1 && mode === 'lost-ack') return route.fetch().then(() => route.abort('failed'));
        if (attempt === 1 && mode === 'limited') return route.fulfill({ status: 429, headers: { 'Retry-After': '1' }, body: '{}' });
        return mode === 'limited' || (mode === 'lost-ack' && attempt === 2) || allowManual ? route.continue() : route.abort('failed');
      });
      await page.goto(origin + '/');
      await typeSchoolCode(page, '101');
      await page.getByRole('button', { name: 'Start', exact: true }).click();
      await page.getByRole('button', { name: 'Continue', exact: true }).click(); // #41 promise screen
      await page.getByRole('button', { name: 'Class 11' }).click();
      await page.locator('[data-group="math"]').click();
      if (await page.getByRole('heading', { name: 'Did you take Maths?' }).count()) await page.getByRole('button', { name: 'Yes', exact: true }).click();
      await page.locator('#subjects').waitFor(); await page.getByRole('button', { name: 'Continue', exact: true }).click();
      for (const field of await page.locator('#ratings fieldset:has(input[type=radio])').all()) await field.getByLabel('Like it', { exact: true }).check();
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      if (await page.locator('[data-field]').count()) await page.locator('[data-field]').first().click();
      for (const field of await page.locator('#choices fieldset').all()) await field.locator('input').first().check();
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      await completePlans(page, false, false, mode === 'manual' ? 'outside_ok' : mode === 'limited' ? 'near_home' : 'kerala', mode === 'limited' ? 'kottayam' : 'prefer_not');
      if (mode === 'manual') {
        await page.getByRole('button', { name: 'Try again', exact: true }).waitFor();
        assert.equal(attempt, 3);
        await audit(page, 'save failed with retry');
        await capture(page, { path: path.join(evidence, 'HANDOFF-21-issue-22-fixes-save-failed.png'), fullPage: true });
        allowManual = true;
        await page.getByRole('button', { name: 'Try again', exact: true }).click();
      }
      await page.locator('#reportId').filter({ hasText: mode === 'lost-ack' ? '0011-101' : mode === 'manual' ? '0012-101' : '0013-101' }).waitFor();
      assert.equal(new Set(keys).size, 1); assert.equal(new Set(bodies).size, 1);
      assert.equal(attempt, mode === 'manual' ? 4 : 2);
      if (mode === 'limited') assert.ok(times[1] - times[0] >= 1000, '429 must back off for Retry-After');
      assert.equal(await page.getByRole('button', { name: 'Try again', exact: true }).count(), 0);
      assert.equal(await page.locator('.course-result').count(), 3);
      await audit(page, mode + ' recovered');
      await capture(page, { path: path.join(evidence, `HANDOFF-21-issue-22-fixes-${mode}.png`), fullPage: true });
      await page.close();
    }
    assert.equal((await store.listResponses()).filter(r => r.school_code === '101').length, 13);
    const hostile = await newPage({ viewport: { width: 390, height: 900 } });
    await hostile.goto(origin + '/');
    await typeSchoolCode(hostile, '101');
    await hostile.getByRole('button', { name: 'Start', exact: true }).waitFor();
    const attack = '<img src="https://evil.invalid/x" onerror="window.injected=true"> & "quoted"';
    await hostile.evaluate(attack => {
      document.getElementById('quizMain').innerHTML = '<h1>Courses to explore</h1><div class="report"><strong id="reportId">0042-101</strong></div><article class="course-result"><h2>Medicine</h2></article><article class="course-result"><h2>Nursing</h2></article><article class="course-result"><h2>Physiotherapy</h2></article>';
      SchoolReport.mount({ ranking: [{id:'med',pct:90},{id:'nursing',pct:80},{id:'bpt',pct:70}], ratings: {}, note: attack, quotes: [{ course_id:'med',quote:attack }] });
      SchoolReport.saved('0042-101');
    }, attack);
    assert.equal(await hostile.locator('#counsellorNote p').innerText(), attack);
    assert.equal(await hostile.locator('.course-result q').innerText(), attack);
    assert.equal(await hostile.locator('main img').count(), 0);
    assert.equal(await hostile.evaluate(() => window.injected), undefined);
    await hostile.getByLabel('Which course did you want?').selectOption('other');
    await hostile.getByLabel('Other course', { exact: true }).fill('😀'.repeat(301));
    assert.equal(await hostile.locator('#otherCount').innerText(), '300 / 300 characters');
    await hostile.getByLabel('Why? (optional)').fill(attack);
    assert.equal(await hostile.locator('main img').count(), 0);
    await audit(hostile, 'hostile note and quote rendered as text');
    await hostile.close();
    await sectionCases();
    assert.deepEqual(requests, []); assert.deepEqual(errors, []);
    console.log('Feedback and print: five Subject groups at desktop and 390 px; feedback saved or skipped; title, printed sections, exact sourced URLs, PDF, escaped hostile note/quote; 13 Responses including lost-ack, manual and 429 retries; failures retain results and a reusable key; no external requests or browser errors.');
    console.log('Other + plans: five Subject groups at desktop and 390 px; every picker Field exercised; blank Other validation, literal script text, 300-code-point counters, saved redaction, preserved back state and one-time optional district re-ask passed. 13 Responses including lost-ack, manual and 429 retries. Zero external requests, browser errors or serious/critical axe issues.');
  } finally {
    fs.writeFileSync(path.join(evidence, 'HANDOFF-21-issue-22-fixes-axe.json'), JSON.stringify(axe, null, 2));
    if (browser) await browser.close(); await new Promise(resolve => server.close(resolve));
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
