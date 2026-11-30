import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { functionEnvironment } from './deploy-trip.mjs';

export function smokeUrl(value) {
  if (!/^https:\/\/[a-f0-9]{24}--skill-compass\.netlify\.app\/?$/.test(value || '')) throw new Error('A Demo 2.0 HTTPS draft permalink is required');
  return value.replace(/\/$/, '');
}
export function syntheticSubmission(body) {
  if (body.school_code !== '100') throw new Error('Synthetic smoke is restricted to School 100');
  return { ...body, source: 'synthetic' };
}
// fallback keeps the reviewed expectations and file names; ai expects the AI landing note and uses its own files.
export function smokeProfile(aiMode) {
  if (aiMode === 'fallback') return { aiMode, filePrefix: '', reportFile: 'smoke.txt', landingForbids: /An AI helps|demo/i, landingRequires: null };
  if (aiMode === 'ai') return { aiMode, filePrefix: 'ai-', reportFile: 'ai-smoke.txt', landingForbids: /demo/i, landingRequires: /An AI helps/ };
  throw new Error('Smoke AI mode must be fallback or ai');
}
// Source, model and latency only: never questions, answers or any student text.
export function aiSectionEvidence({ row, clientMs }) {
  return { source: row.source, fallbackReason: row.fallback_reason ?? null, model: row.model ?? null,
    serverLatencyMs: row.generate_latency_ms ?? null, clientLatencyMs: Math.round(clientMs), ok: row.source === 'ai' };
}
export async function hostedSmoke({ url, envFile, buildHash, aiMode = 'fallback', channel = 'msedge' }) {
  const profile = smokeProfile(aiMode);
  url = smokeUrl(url);
  if (!envFile || !path.isAbsolute(envFile)) throw new Error('Explicit absolute env file required');
  const credentials = parseEnv(fs.readFileSync(envFile, 'utf8'));
  functionEnvironment(credentials, profile.aiMode);
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const evidence = path.join(root, 'handoffs/evidence/HANDOFF-28-issue-36-' + profile.filePrefix);
  const report = { url, buildHash, aiMode: profile.aiMode, passed: false, environment: 'DEV', school: '100', widths: [], thirdPartyRequests: 0, browserErrors: 0, axeViolations: 0 };
  async function stored(table, reportId, select, key = 'report_id') {
    const endpoint = new URL('/rest/v1/' + table, credentials.SUPABASE_URL);
    endpoint.search = new URLSearchParams({ [key]: `eq.${reportId}`, select }).toString();
    const response = await fetch(endpoint, { headers: { apikey: credentials.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${credentials.SUPABASE_SERVICE_ROLE_KEY}` }, signal: AbortSignal.timeout(15000) });
    assert.equal(response.ok, true, 'DEV storage read acknowledged');
    const rows = await response.json(); assert.equal(rows.length, 1, 'exactly the synthetic smoke record is present'); return rows[0];
  }
  const browser = await chromium.launch({ channel, headless: true });
  try {
    for (const width of [390, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      page.on('pageerror', () => report.browserErrors++);
      await page.route('**/*', route => {
        if (new URL(route.request().url()).origin === url) {
          if (route.request().url().endsWith('/.netlify/functions/submit') && route.request().method() === 'POST')
            return route.continue({ postData: JSON.stringify(syntheticSubmission(route.request().postDataJSON())) });
          return route.continue();
        }
        report.thirdPartyRequests++; return route.abort();
      });
      async function audit(stage) {
        report.stage = stage + '-' + width;
        // CDP evaluation lets the local audit run without relaxing the hosted CSP.
        await page.evaluate(fs.readFileSync(path.join(root, 'tests/axe.min.js'), 'utf8'));
        const violations = await page.evaluate(async () => (await axe.run()).violations.map(v => ({ id: v.id, impact: v.impact })));
        report.axeViolations += violations.length;
        assert.deepEqual(violations, [], `${stage} ${width}px axe`);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no horizontal overflow');
        await page.screenshot({ path: evidence + `${stage}-${width}.png`, fullPage: true });
      }
      const landing = await page.goto(url);
      assert.equal(landing.status(), 200);
      // 2026-11-30: one open link with no school code: the page opens on the welcome screen (open code 100).
      await page.getByRole('heading', { name: 'How it works', exact: true }).waitFor();
      assert.equal(await page.getByRole('button', { name: 'Have a school code? Enter it', exact: true }).count(), 1);
      assert.equal(await page.getByLabel('School code', { exact: true }).count(), 0, 'no code screen first');
      const start = page.getByRole('button', { name: 'Start', exact: true });
      assert.equal(await start.count(), 1);
      const landingText = await page.locator('main').innerText();
      assert.doesNotMatch(landingText, profile.landingForbids);
      if (profile.landingRequires) assert.match(landingText, profile.landingRequires);
      const generation = { started: 0, finished: 0, sessionId: null };
      page.on('request', request => { if (request.url().endsWith('/.netlify/functions/generate-section') && !generation.started) generation.started = Date.now(); });
      page.on('response', async response => {
        if (response.url().endsWith('/.netlify/functions/generate-section') && response.status() === 200 && !generation.finished) {
          generation.finished = Date.now(); generation.sessionId = (await response.json()).ai_session_id;
        }
      });
      assert.equal(await start.evaluate(el => !!(document.querySelector('.landing-privacy').compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)), true);
      assert.equal(await start.evaluate(el => getComputedStyle(el).position), 'static');
      const target = await start.boundingBox(); assert.ok(target.width >= 44 && target.height >= 44);
      await page.keyboard.press('Tab');
      assert.equal(await start.evaluate(el => el === document.activeElement), true);
      assert.equal(await start.evaluate(el => getComputedStyle(el).outlineStyle), 'solid');
      await audit('landing');
      await page.getByRole('button', { name: 'Start', exact: true }).click();
      report.stage = 'quiz-journey-' + width;
      await page.getByRole('button', { name: 'Continue', exact: true }).click(); // #41 promise screen
      await page.getByRole('button', { name: 'Class 12', exact: true }).click();
      await page.locator('[data-group="math"]').click();
      if (await page.getByRole('heading', { name: 'Did you take Maths?' }).count()) await page.getByRole('button', { name: 'Yes', exact: true }).click();
      await page.locator('#subjects').waitFor(); await page.getByRole('button', { name: 'Continue', exact: true }).click();
      for (const field of await page.locator('#ratings fieldset:has(input[type=radio])').all()) await field.getByLabel('Like it', { exact: true }).check();
      await audit('quiz');
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      if (await page.locator('[data-field]').count()) await page.locator('[data-field]').first().click();
      for (const field of await page.locator('#choices fieldset').all()) await field.locator('input').first().check();
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      await page.getByLabel('How many years of study after Class 12 feel right?').selectOption('3');
      await page.getByLabel('Where would you like to study?').selectOption('kerala');
      await page.getByLabel('Which district do you live in?').selectOption('prefer_not');
      await page.getByRole('button', { name: 'See my results', exact: true }).click();
      report.stage = 'personalised-wait-' + width;
      await page.locator('#personalised').waitFor({ timeout: 45000 });
      if (profile.aiMode === 'ai') {
        assert.ok(generation.sessionId, 'generate-section returned a session');
        const row = await stored('ai_sessions', generation.sessionId, 'session_id,source,fallback_reason,model,generate_latency_ms', 'session_id');
        report.aiSections = [...(report.aiSections || []), { width, ...aiSectionEvidence({ row, clientMs: generation.finished - generation.started }) }];
        assert.equal(row.source, 'ai', 'AI draft must serve an AI-generated section (record: ' + report.aiSections.at(-1).fallbackReason + ')');
      }
      for (const field of await page.locator('#personalised fieldset').all()) {
        if (await field.locator('input').count()) await field.locator('input').first().check();
        else await field.locator('textarea').fill('Synthetic smoke: I enjoy making and testing small projects.');
      }
      await audit('personalised');
      report.stage = 'submit-and-dev-response-' + width;
      const submitted = page.waitForResponse(response => response.url().endsWith('/.netlify/functions/submit') && response.status() === 201, { timeout: 60000 });
      await page.getByRole('button', { name: 'See my results', exact: true }).click();
      const acknowledgement = await (await submitted).json();
      assert.match(acknowledgement.report_id, /^[0-9]{4}-100$/);
      await page.waitForFunction(id => document.getElementById('reportId')?.textContent === id, acknowledgement.report_id);
      const row = await stored('submissions', acknowledgement.report_id, 'report_id,school_code,source');
      assert.equal(row.school_code, '100');
      assert.equal(row.source, 'synthetic', 'DEV smoke must remain synthetic test data');
      await audit('report');
      report.stage = 'feedback-save-' + width;
      await page.getByLabel('How right did your result feel?').selectOption('4');
      await page.getByLabel('Did you learn something new?').selectOption('yes');
      await page.getByLabel('Would you recommend Skill Compass?').selectOption('8');
      await page.getByRole('button', { name: 'Send feedback', exact: true }).click();
      await page.getByText('Thank you for your feedback.', { exact: true }).waitFor();
      assert.equal((await stored('feedback', acknowledgement.report_id, 'report_id,felt_right')).felt_right, 4);
      await audit('feedback');
      report.stage = 'admin-signin-' + width;
      const admin = await page.goto(url + '/admin'); assert.equal(admin.status(), 200);
      await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
      assert.equal(await page.getByLabel('Email address', { exact: true }).count(), 1);
      assert.equal(await page.getByRole('button', { name: 'Send sign-in link', exact: true }).count(), 1);
      await audit('admin');
      report.widths.push({ width, reportId: acknowledgement.report_id, responseInDev: true, feedbackInDev: true, adminSignIn: true });
      await page.close();
    }
    assert.equal(report.thirdPartyRequests, 0); assert.equal(report.browserErrors, 0);
    report.passed = true;
    report.stage = 'complete';
  } finally {
    await browser.close();
    fs.writeFileSync(path.join(root, 'handoffs/evidence/HANDOFF-28-issue-36-' + profile.reportFile), JSON.stringify(report, null, 2) + '\n');
  }
  return report;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), options = {};
  while (args.length) {
    const name = { '--url': 'url', '--env-file': 'envFile', '--build-hash': 'buildHash', '--ai-mode': 'aiMode' }[args.shift()];
    if (!name || options[name] || !args[0]) { console.error('Invalid smoke arguments'); process.exit(1); }
    options[name] = args.shift();
  }
  hostedSmoke(options).then(result => console.log(JSON.stringify(result))).catch(() => { console.error('Hosted smoke failed; sanitized evidence saved.'); process.exitCode = 1; });
}
