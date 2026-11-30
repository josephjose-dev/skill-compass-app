// Ticket #54 browser journey: hide the AI waits.
// choices -> plans (batch 1 writes) -> 4 personalised -> 4 stream thinking questions (batch 2 writes) -> follow-ups ->
// 4 quiz-experience questions (the note writes) -> results (early top 3, then final).
// Local synthetic server only; no provider, database or third-party calls.
// Scenarios per width (390 and 1280):
//   normal       every model call takes DELAY ms (default 20000, as the real model); the student spends a little longer than that on the
//                screen in front of each call, so NO loading screen may ever appear.
//   slow         calls are held until the test releases them: the short wait screen appears only when a call is slower than the
//                screen in front of it; the early top 3 shows "finalising" until the note returns, then the final view.
//   reason-error the note call fails: the deterministic report is shown and saved without the AI session.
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
const SESSION = '22222222-2222-4222-8222-222222222222';
const DELAY = Number(process.env.E2E_DELAY_MS || 20000);

const choice = (id, text) => ({ id, type: 'choice', text, allowOther: true, options: ['a', 'b', 'c'].map(l => ({ id: id + l, text: `Synthetic option ${l} for ${id}` })) });
const written = (id, text) => ({ id, type: 'written', text, allowOther: true });
const closing = [choice('N0', 'Which of these sounds most like you?'), written('N8', 'Has anyone suggested a course to you?')];
const batch1 = [choice('N1', 'Synthetic question one'), choice('N2', 'Synthetic question two'), choice('N3', 'Synthetic question three'), written('N7', 'Tell us about a time you made something.')];
const batch2 = [1, 2, 3, 4].map(i => choice('Nb2c' + i, 'Synthetic follow-up ' + i)).concat([1, 2].map(i => written('Nb2w' + i, 'Synthetic written follow-up ' + i)));
const thinking = [1, 2, 3, 4].map(i => ({ id: 'T' + i, question: `Synthetic situation ${i}: what would you do?`, options: ['a', 'b', 'c'].map(l => ({ id: l, text: `Synthetic thinking option ${l}${i}` })) }));
const result = { ranking: [{ id: 'bca', pct: 80 }, { id: 'aiml', pct: 70 }, { id: 'cyber', pct: 60 }], note: 'You like making things.', pick: null, links: [] };

function createMock(mode) {
  const calls = [], held = [];
  let hangReason = false;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/.netlify/functions/')) {
      const endpoint = url.pathname.split('/').at(-1);
      let raw = ''; req.on('data', chunk => { raw += chunk; });
      req.on('end', () => {
        let body = null; try { body = JSON.parse(raw); } catch { /* GET */ }
        calls.push({ endpoint, body, at: Date.now() });
        res.setHeader('Content-Type', 'application/json');
        const send = (status, data, slow = false) => {
          const reply = () => { res.writeHead(status); res.end(JSON.stringify(data)); };
          if (!slow) return reply();
          if (mode === 'slow') held.push(reply); else if (mode === 'normal') setTimeout(reply, DELAY); else reply();
        };
        if (endpoint === 'generate-section') {
          if (body?.ai_session_id) return send(200, { ai_session_id: SESSION, section: { id: 'personalised', questions: batch2 }, batch: { index: 2, more: false, asked: 10, max: 10 } }, true);
          return send(200, { ai_session_id: SESSION, section: { id: 'personalised', questions: batch1 }, batch: { index: 1, more: true, asked: 4, max: 10 }, closing, thinking }, true);
        }
        if (endpoint === 'client-fallback') return send(200, { section: { id: 'personalised', questions: [] } });
        if (endpoint === 'reason') return mode === 'reason-error' ? send(503, { error: 'Session storage unavailable' }) : send(200, result, true);
        send(200, ({ school: { active: true }, submit: { report_id: '0001-100' }, feedback: { ok: true } })[endpoint] || {});
      });
      return;
    }
    const match = url.pathname.match(/^\/ai\/(.*)$/);
    if (!match) { res.writeHead(404); res.end(); return; }
    const file = match[1] || 'index.html';
    const target = path.resolve(root, file);
    if (!target.startsWith(root + path.sep)) { res.writeHead(404); res.end(); return; }
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' })[path.extname(file)] || 'application/octet-stream');
    if (file === 'ai-mode-config.js') return res.end('globalThis.SkillCompassConfig = ' + JSON.stringify({ aiMode: 'ai' }) + ';');
    if (file === 'report-data.js') return res.end('globalThis.ReportData = ' + JSON.stringify({ exams, template: Text.noteTemplate }) + ';');
    if (!fs.existsSync(target)) { res.writeHead(404); res.end(); return; }
    res.end(fs.readFileSync(target));
  });
  const release = async () => { while (!held.length) await new Promise(r => setTimeout(r, 25)); held.shift()(); };
  const start = () => new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve('http://127.0.0.1:' + server.address().port)));
  return { calls, release, start, close: () => new Promise(resolve => server.close(resolve)), setHangReason: value => { hangReason = value; return hangReason; } };
}

async function journey(browser, width, scenario, outcome) {
  const mock = createMock(scenario), origin = await mock.start(), tag = `${scenario}-${width}`;
  const reducedMotion = width === 390 ? 'reduce' : 'no-preference';
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion });
  const page = await context.newPage();
  page.on('pageerror', error => outcome.errors.push(tag + ': ' + error.message));
  await page.route('**/*', route => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    outcome.external.push(route.request().url()); return route.abort();
  });
  // Test harness only: remember if the short wait screen was ever on show.
  await page.addInitScript(() => {
    window.__waitSeen = false;
    new MutationObserver(() => { if (document.getElementById('sectionLoading')) window.__waitSeen = true; }).observe(document, { childList: true, subtree: true });
  });
  const capture = async label => {
    await page.addScriptTag({ path: path.join(root, 'tests/axe.min.js') });
    const violations = await page.evaluate(async () => (await axe.run()).violations);
    outcome.audits.push({ width, scenario, label, violations });
    assert.deepEqual(violations, [], tag + ' ' + label);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'horizontal overflow ' + tag + ' ' + label);
    await page.screenshot({ path: path.join(evidence, `issue-54-${tag}-${label}.png`), fullPage: true });
  };
  const screens = [];
  const heading = async () => screens.push((await page.locator('main h1').innerText()));
  const waited = () => page.evaluate(() => window.__waitSeen);
  const body = endpoint => mock.calls.filter(c => c.endpoint === endpoint && c.body);
  const hintOf = () => page.locator('.section-written-hint').allInnerTexts();

  await page.goto(origin + '/ai/');
  await typeSchoolCode(page, '100');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Class 12', exact: true }).click();
  await page.locator('[data-group=math]').click();
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await page.locator('#subjects').waitFor();
  await page.locator('#subjects input[name=strongest]').first().check();
  await page.locator('#enjoyedSubject').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  for (const field of await page.locator('#ratings fieldset:has(input[type=radio])').all()) await field.locator('input[value="2"]').check();
  // "Anything we missed?" is a standalone written question: it carries "I'm not sure yet"; pressing it sends nothing.
  assert.equal(await page.locator('#ratings [data-skip=activity_extra]').count(), 1, 'the standalone written box has a skip button');
  assert.equal(await page.locator('#ratings [data-skip]').innerText(), Text.t('written.skip'));
  await page.locator('#ratings [data-skip=activity_extra]').click();
  assert.equal(await page.locator('#ratings [data-skip=activity_extra]').getAttribute('aria-pressed'), 'true');
  assert.equal((await page.locator('#skipnote-activity_extra').innerText()).trim(), Text.t('written.skipped.note'));
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  if (await page.locator('[data-field]').count()) {
    assert.deepEqual(await hintOf(), [Text.t('written.plans.hint')], 'pick-one screen with an Other button');
    assert.equal(await page.locator('#fieldOther').count(), 1, 'field pick offers Other');
    await page.locator('[data-field]').first().click();
  }
  // Choices: one bold heading line, and Other under every question.
  await page.locator('#choices').waitFor(); await heading();
  assert.deepEqual(await hintOf(), [Text.t('written.section.hint')]);
  assert.equal(Text.t('written.section.hint'), 'You can pick up to 2 options. If none feel right, choose Other and write your own.');
  const fixedQuestions = await page.locator('#choices fieldset').count();
  assert.equal(await page.locator('#choices input[type=checkbox][value=other]').count(), fixedQuestions, 'every fixed choice question offers Other');
  assert.equal(await page.locator('#choices [data-skip]').count(), 0, 'no skip button on multiple-choice questions');
  for (const field of await page.locator('#choices fieldset').all()) await field.locator('input[type=checkbox]').first().check();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  // Plans: all of it, while batch 1 is being written.
  await page.locator('#plans').waitFor(); await heading();
  assert.deepEqual(await hintOf(), [Text.t('written.plans.hint')]);
  for (const key of ['years', 'where']) assert.equal(await page.locator(`#plan-${key} option[value=other]`).count(), 1, `plans ${key} offers Other`);
  assert.equal(await page.locator('#plans [data-skip]').count(), 0, 'no skip button on the Other boxes of plans');
  assert.equal(body('generate-section').filter(c => !c.body.ai_session_id).length, 1, 'batch 1 is requested when the choices are submitted');
  await page.locator('#plan-years').selectOption('3');
  await page.locator('#plan-where').selectOption('near_home'); await page.locator('#plan-district').selectOption('kottayam');
  await capture('plans');
  if (scenario === 'normal') await page.waitForTimeout(DELAY + 1500);
  await page.getByRole('button', { name: 'See my results', exact: true }).click();

  // Personalised batch 1.
  if (scenario === 'slow') {
    await page.locator('#sectionLoading').waitFor();
    assert.equal(await page.locator('main h1').innerText(), Text.t('personalised.loading.title'), 'batch 1 is slower than the plans screen: only now the wait screen shows');
    await mock.release();
  }
  await page.locator('#personalised').waitFor({ timeout: 3000 });
  await heading();
  assert.equal(await page.locator('#personalised legend').count(), 4);
  assert.deepEqual(await hintOf(), [Text.t('written.section.hint')]);
  assert.equal(await page.locator('#personalised input[type=checkbox][value=other]').count(), 3, 'every personalised choice question offers Other');
  assert.equal(await page.locator('#personalised [data-skip]').count(), 1, 'the written question offers I am not sure yet');
  await capture('batch-1');
  for (const field of await page.locator('#personalised fieldset:has(input[type=checkbox])').all()) await field.locator('input[type=checkbox]').first().check();
  await page.locator('#personalised [data-skip=N7]').click();
  assert.equal(await page.locator('#written-N7').inputValue(), '');
  await page.getByRole('button', { name: 'Next questions', exact: true }).click();

  // Stream thinking: shown at once; batch 2 was requested the moment batch 1 was submitted.
  await page.locator('#thinking').waitFor({ timeout: 3000 }); await heading();
  assert.equal(body('generate-section').filter(c => c.body.ai_session_id).length, 1, 'batch 2 is requested when batch 1 is submitted');
  const second = body('generate-section').find(c => c.body.ai_session_id).body;
  assert.deepEqual(Object.keys(second).sort(), ['ai_session_id', 'section_answers', 'wait_budget_ms', 'written']);
  assert.equal(Object.hasOwn(second.written, 'N7'), false, 'a skipped box sends nothing');
  assert.equal(body('generate-section').filter(c => !c.body.ai_session_id).length, 1, 'a skip never restarts batch 1');
  assert.equal(await page.locator('#thinking fieldset').count(), 4);
  assert.deepEqual(await hintOf(), [Text.t('written.section.hint')]);
  assert.equal(await page.locator('#thinking input[type=checkbox][value=other]').count(), 4, 'every thinking question offers Other');
  assert.equal(await page.locator('#thinking [data-skip]').count(), 0, 'no skip button on multiple-choice questions');
  assert.equal(await page.getByText('Not sure', { exact: true }).count(), 0, 'no separate Not sure option on thinking questions');
  await capture('thinking');
  for (const field of await page.locator('#thinking fieldset').all()) await field.locator('input[type=checkbox]').first().check();
  const lastBox = page.locator('#thinking fieldset').last();
  await lastBox.locator('input[type=checkbox]').first().uncheck();
  await lastBox.locator('input[value=other]').check();
  assert.equal(await page.locator('#written-T4').isVisible(), true, 'Other opens a text box');
  await page.locator('#written-T4').fill('I would ask my cousin who studies it');
  if (scenario === 'normal') await page.waitForTimeout(DELAY + 1500);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  if (scenario === 'slow') {
    await page.locator('#sectionLoading').waitFor();
    await mock.release();
  }
  await page.locator('#personalised').waitFor({ timeout: 3000 }); await heading();
  assert.deepEqual((await page.locator('#personalised legend').allInnerTexts()).map(t => t.split('. ')[0]), ['5', '6', '7', '8', '9', '10', '11', '12']);
  await capture('follow-ups');
  for (const field of await page.locator('#personalised fieldset').all()) {
    if (await field.locator('input[type=checkbox]').count()) await field.locator('input[type=checkbox]').first().check();
    else await field.locator('textarea').fill('I like making small things with my friends.');
  }
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  // Four quiz-experience questions while the note is written.
  await page.locator('#experience').waitFor({ timeout: 3000 }); await heading();
  assert.equal(await page.locator('#experience fieldset').count(), 4);
  assert.equal(await page.locator('#experience [data-skip], #experience textarea').count(), 0, 'tick-only');
  await capture('experience');
  assert.equal(body('reason').length, 1, 'the note is requested when the follow-ups are submitted');
  if (scenario === 'normal') await page.waitForTimeout(DELAY + 1500);
  if (scenario === 'slow') {
    await page.getByRole('button', { name: Text.t('experience.skip'), exact: true }).click();
  } else {
    await page.locator('#experience input[name=personal][value=very]').check();
    await page.locator('#experience input[name=easy_to_understand][value=mostly]').check();
    await page.locator('#experience input[name=say_what_you_think][value=not_sure]').check();
    await page.locator('#experience input[name=length][value=just_right]').check();
    await page.getByRole('button', { name: Text.t('experience.continue'), exact: true }).click();
  }

  // Results.
  if (scenario === 'slow') {
    await page.locator('#finalising').waitFor(); await heading();
    assert.equal((await page.locator('#finalising').innerText()).trim(), `${Text.t('results.finalising')} ${Text.t('results.finalising.detail')}`);
    assert.equal(await page.locator('.course-result').count(), 3, 'the top 3 is already on screen');
    const earlyTitles = await page.locator('.course-result h2').allInnerTexts();
    assert.equal(body('submit').length, 0, 'nothing is saved before the note returns');
    await capture('early-top-3');
    await mock.release();
    await page.getByText('0001-100', { exact: true }).waitFor();
    assert.equal(await page.locator('#finalising').count(), 0);
    const finalTitles = await page.locator('.course-result h2').allInnerTexts();
    assert.match(finalTitles[0], new RegExp(require('../catalog.js').COURSES.find(c => c.id === 'bca').name.replace(/[()]/g, '.')));
    assert.notDeepEqual(finalTitles, earlyTitles, 'the note moved the scores, so the final view differs from the early one');
  } else if (scenario === 'normal') {
    await page.getByText('0001-100', { exact: true }).waitFor({ timeout: 8000 });
  } else {
    await page.getByText('0001-100', { exact: true }).waitFor();
  }
  if (scenario !== 'slow') await heading();
  await capture('results');
  const feedbackLabels = await page.locator('#feedbackForm label').allInnerTexts();
  assert.ok(feedbackLabels.includes(Text.t('report.discovered.a.course')));
  assert.ok(feedbackLabels.includes(Text.t('report.would.you.recommend.this.quiz')));
  assert.ok(!feedbackLabels.some(t => /learn something new|recommend Skill Compass/i.test(t)));
  assert.equal(await page.locator('#feedbackForm textarea[name=why]').count(), 1, 'the optional comment stays');

  // What went where.
  const submit = body('submit').at(-1).body, reason = body('reason').at(-1)?.body;
  assert.deepEqual(submit.skipped, ['activity_extra', 'N7']);
  assert.equal(Object.hasOwn(submit.written, 'activity_extra'), false);
  if (scenario === 'reason-error') {
    assert.equal(Object.hasOwn(submit, 'ai_session_id'), false);
    assert.equal(Object.hasOwn(submit, 'section'), false);
    assert.equal(Object.hasOwn(submit, 'thinking_answers'), false);
    assert.equal(await page.locator('#counsellorNote').count(), 1, 'the deterministic note is still shown');
  } else {
    assert.equal(submit.ai_session_id, SESSION);
    assert.deepEqual(submit.thinking_answers.T1, { picks: ['a'] });
    assert.deepEqual(submit.thinking_answers.T4, { picks: ['other'], other: 'I would ask my cousin who studies it' });
    assert.deepEqual(Object.keys(reason.thinking).sort(), ['T1', 'T2', 'T3', 'T4']);
    assert.equal(reason.batches_seen, 2);
  }
  if (scenario === 'slow') assert.equal(Object.hasOwn(submit, 'quiz_feedback'), false, 'Skip stores nothing');
  else assert.deepEqual(submit.quiz_feedback, { personal: 'very', easy_to_understand: 'mostly', say_what_you_think: 'not_sure', length: 'just_right' });
  for (const call of mock.calls.filter(c => ['generate-section', 'reason'].includes(c.endpoint))) {
    assert.equal(Object.hasOwn(call.body || {}, 'quiz_feedback'), false, 'quiz-experience ticks never reach the AI');
    assert.equal(Object.hasOwn(call.body || {}, 'skipped'), false, 'skips are not sent to the AI');
    if (call.endpoint !== 'reason') assert.equal(Object.hasOwn(call.body || {}, 'thinking'), false, 'thinking reaches only the reason call');
  }
  if (scenario === 'normal') assert.equal(await waited(), false, 'no loading screen in the normal path');
  if (scenario === 'slow') assert.equal(await waited(), true);
  outcome.flows.push({ tag, screens });
  await context.close(); await mock.close();
}

async function run() {
  const outcome = { external: [], errors: [], audits: [], flows: [] };
  let browser, completed = false;
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    await Promise.all([390, 1280].map(width => journey(browser, width, 'normal', outcome)));
    for (const width of [390, 1280]) { await journey(browser, width, 'slow', outcome); await journey(browser, width, 'reason-error', outcome); }
    const expected = [Text.t('quiz.which.sounds.more.like.you'), Text.t('plan-screen.about.your.plans'), Text.t('quiz.a.few.more.questions.for.you'), Text.t('thinking.title'),
      Text.t('quiz.a.few.more.questions.for.you'), Text.t('experience.title'), Text.t('report.courses.to.explore')];
    for (const flow of outcome.flows) assert.deepEqual(flow.screens, expected, flow.tag + ' flow order');
    assert.deepEqual(outcome.external, []); assert.deepEqual(outcome.errors, []);
    completed = true;
    console.log('PASS: flow choices > plans > 4 personalised > 4 thinking > follow-ups > experience > results at 390/1280; no wait screen in the normal path; early top 3 then final; skips; Other everywhere; axe 0; third-party requests 0; browser errors 0.');
  } finally {
    fs.writeFileSync(path.join(evidence, 'issue-54-browser-audits.json'), JSON.stringify({ completed, DELAY, audits: outcome.audits, flows: outcome.flows, external: outcome.external, errors: outcome.errors }, null, 2));
    await browser?.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
