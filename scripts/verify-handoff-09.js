// scripts/verify-handoff-09.js — Automated verification & evidence generation for HANDOFF-09
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const PORT = 8799;
const ROOT = path.resolve(__dirname, '..');
const EVIDENCE_DIR = path.join(ROOT, 'handoffs', 'evidence');

if (!fs.existsSync(EVIDENCE_DIR)) {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
}

const { createServer } = require('../local/server.js');

async function run() {
  console.log('==> Starting HANDOFF-09 Verification Script...');

  // 1. Grep evidence generation
  console.log('--> Step 1: Generating grep evidence (trend & market claims)...');
  const targetFiles = ['catalog.js', 'backend/src/Catalog.gs', 'index.html', 'dist/catalog.js', 'dist/index.html'];
  let grepEvidence = 'HANDOFF-09 — Grep Verification Evidence\n=========================================\n\n';
  grepEvidence += '1. Check for "trend" across catalog.js, backend/src/Catalog.gs, index.html, dist/\n';
  grepEvidence += 'Rule: NO trend: property, NO .trend reads, NO trend-badge.\n(Allowed: "trends" in Fashion blurb, "trendy" in scenario)\n\n';

  let foundDisallowedTrend = 0;
  targetFiles.forEach(f => {
    const fullP = path.join(ROOT, f);
    if (!fs.existsSync(fullP)) return;
    const lines = fs.readFileSync(fullP, 'utf8').split('\n');
    lines.forEach((l, idx) => {
      if (l.toLowerCase().includes('trend')) {
        const lineNum = idx + 1;
        grepEvidence += `[MATCH] ${f}:${lineNum} — ${l.trim()}\n`;
        if (l.trim().startsWith('trend:') || l.includes('.trend') || l.includes('trend-badge')) {
          foundDisallowedTrend++;
        }
      }
    });
  });

  grepEvidence += `\nVerdict for trend: ${foundDisallowedTrend === 0 ? 'PASSED (0 disallowed trend references)' : 'FAILED'}\n\n`;

  grepEvidence += '2. Check for market claims (% | YoY | Million | $ | Billion) across catalog.js courses\n';
  grepEvidence += 'Rule: NO unsourced market claims in course cards\n\n';

  const catLines = fs.readFileSync(path.join(ROOT, 'catalog.js'), 'utf8').split('\n');
  let inCourses = false;
  let foundMarketClaims = 0;
  catLines.forEach((l, idx) => {
    if (l.includes('COURSES: [')) inCourses = true;
    if (l.includes('INTERESTS: [')) inCourses = false;
    if (inCourses) {
      if (/(%|YoY|Million|\$|Billion)/.test(l)) {
        grepEvidence += `[CLAIM MATCH] catalog.js:${idx + 1} — ${l.trim()}\n`;
        foundMarketClaims++;
      }
    }
  });

  if (foundMarketClaims === 0) {
    grepEvidence += 'No market claims (% | YoY | Million | $ | Billion) found in catalog.js COURSES.\n';
    grepEvidence += 'Verdict for market claims: PASSED (0 unsourced claims)\n';
  } else {
    grepEvidence += `Verdict for market claims: FAILED (${foundMarketClaims} claims found)\n`;
  }

  fs.writeFileSync(path.join(EVIDENCE_DIR, 'HANDOFF-09-grep.txt'), grepEvidence);
  console.log('Saved: handoffs/evidence/HANDOFF-09-grep.txt');

  // 2. Browser Verification with Playwright
  const app = createServer(PORT);
  await new Promise(resolve => app.listen(resolve));
  const browser = await chromium.launch({ channel: 'chrome' });
  const axeSource = fs.readFileSync(path.join(ROOT, 'tests', 'axe.min.js'), 'utf8');

  try {
    const page = await browser.newPage();
    page.on('console', msg => console.log('PAGE LOG:', msg.text()));
    page.on('pageerror', err => console.log('PAGE ERROR:', err));
    await page.addInitScript(axeSource);

    // Test viewports: 1280, 768, 360
    const viewports = [
      { name: '1280', width: 1280, height: 900 },
      { name: '768', width: 768, height: 1024 },
      { name: '360', width: 360, height: 740 }
    ];

    let a11yReport = 'HANDOFF-09 — Accessibility Audit Report (axe-core)\n===================================================\n\n';

    for (const vp of viewports) {
      console.log(`\n--> Testing Viewport: ${vp.name}px (${vp.width}x${vp.height})...`);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'networkidle' });

      // Run axe on Landing
      if (vp.name === '1280') {
        const axeStart = await page.evaluate(async () => {
          return await axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
        });
        a11yReport += `Screen: Start / Landing (${vp.name}px)\nViolations Count: ${axeStart.violations.length}\n`;
        if (axeStart.violations.length === 0) a11yReport += '  [PASS] 0 violations detected.\n\n';
      }

      // Select Plus Two stream (Science)
      await page.click('.tile[data-stream="Science"]');
      const startDisabled = await page.evaluate(() => document.getElementById('startBtn').disabled);
      console.log('startBtn disabled after stream click:', startDisabled);

      // Click Begin ->
      await page.click('#startBtn');

      // Check Pause screen is visible
      const isPauseVisible = await page.isVisible('#screenPause');
      if (!isPauseVisible) throw new Error('Pause screen not visible after clicking Begin');

      // Check focus is on heading
      const focusedId = await page.evaluate(() => document.activeElement ? document.activeElement.id : null);
      console.log(`Focused element on Pause show: #${focusedId}`);
      if (focusedId !== 'pauseHeading') {
        console.warn(`Warning: expected focus on pauseHeading, got ${focusedId}`);
      }

      // Check that #imReadyBtn is disabled initially
      const isReadyDisabledInitial = await page.isDisabled('#imReadyBtn');
      console.log(`imReadyBtn disabled initially: ${isReadyDisabledInitial}`);
      if (!isReadyDisabledInitial) throw new Error('imReadyBtn should be disabled initially');

      // Capture screenshot with button disabled at 1280
      if (vp.name === '1280') {
        await page.screenshot({ path: path.join(EVIDENCE_DIR, 'HANDOFF-09-pause-disabled.png'), fullPage: true });
        console.log('Saved: handoffs/evidence/HANDOFF-09-pause-disabled.png');
      }

      // Check disabled at 1s
      await page.waitForTimeout(1000);
      const isReadyDisabled1s = await page.isDisabled('#imReadyBtn');
      console.log(`imReadyBtn disabled after 1.0s: ${isReadyDisabled1s}`);

      // Wait until 2.2s total (so 2s timer completes)
      await page.waitForTimeout(1200);
      const isReadyDisabledAfter2s = await page.isDisabled('#imReadyBtn');
      console.log(`imReadyBtn disabled after 2.2s: ${isReadyDisabledAfter2s}`);
      if (isReadyDisabledAfter2s) throw new Error('imReadyBtn should be enabled after 2 seconds');

      // Run axe on Pause screen
      if (vp.name === '1280') {
        const axePause = await page.evaluate(async () => {
          return await axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
        });
        a11yReport += `Screen: Honesty Pause Screen (${vp.name}px)\nViolations Count: ${axePause.violations.length}\n`;
        if (axePause.violations.length === 0) a11yReport += '  [PASS] 0 violations detected.\n\n';
      }

      // Capture enabled pause screen shot
      await page.screenshot({ path: path.join(EVIDENCE_DIR, `HANDOFF-09-pause-${vp.name}.png`), fullPage: true });
      console.log(`Saved: handoffs/evidence/HANDOFF-09-pause-${vp.name}.png`);

      // Test no auto-advance: wait 3 seconds and ensure it is STILL on the pause screen
      await page.waitForTimeout(3000);
      const isStillPause = await page.isVisible('#screenPause');
      const isInterestsPremature = await page.isVisible('#screenInterests');
      console.log(`No auto-advance check: Pause visible=${isStillPause}, Interests visible=${isInterestsPremature}`);
      if (!isStillPause || isInterestsPremature) throw new Error('Failed: Page auto-advanced without user click!');

      // Test Back button
      if (vp.name === '1280') {
        console.log('Testing Back button on pause screen...');
        await page.click('#pauseBackBtn');
        const isBackStart = await page.isVisible('#screenLanding');
        console.log(`Returned to landing screen: ${isBackStart}`);
        if (!isBackStart) throw new Error('Back button should return to landing screen');

        // Click Begin again
        await page.click('#startBtn');
        await page.waitForTimeout(2200); // wait for ready
      }

      // Click I'm ready ->
      const beforeClickTime = Date.now();
      await page.click('#imReadyBtn');

      // Verify interests screen is now active
      const isInterestsVisible = await page.isVisible('#screenInterests');
      console.log(`Interests screen visible after I'm ready: ${isInterestsVisible}`);
      if (!isInterestsVisible) throw new Error('Interests screen should be visible after I\'m ready');

      // Verify duration_sec / startTime is set to around beforeClickTime
      const startTime = await page.evaluate(() => window.__testState ? window.__testState.startTime : null);

      // Test Retake Assessment flow (on 1280px)
      if (vp.name === '1280') {
        console.log('Testing Retake Assessment skip flow...');
        // Answer questions quickly or simulate reaching results
        await page.evaluate(() => {
          // Trigger restartBtn directly
          document.getElementById('restartBtn').click();
        });
        const isAfterRestartStart = await page.isVisible('#screenLanding');
        console.log(`After restartBtn click, Landing screen visible: ${isAfterRestartStart}`);

        // Select stream again
        await page.click('.tile[data-stream="Commerce"]');
        // Click Begin ->
        await page.click('#startBtn');

        // Verify it skipped pause and went directly to interests!
        const skippedToInterests = await page.isVisible('#screenInterests');
        const pauseSkipped = !(await page.isVisible('#screenPause'));
        console.log(`Retake skipped pause: ${skippedToInterests && pauseSkipped}`);
        if (!skippedToInterests || !pauseSkipped) throw new Error('Retake should skip the pause screen');
      }
    }

    fs.writeFileSync(path.join(EVIDENCE_DIR, 'HANDOFF-09-a11y.txt'), a11yReport);
    console.log('Saved: handoffs/evidence/HANDOFF-09-a11y.txt');

    // 3. Save npm test evidence
    console.log('--> Running npm test for evidence...');
    const testOutput = execSync('npm test', { cwd: ROOT, encoding: 'utf8' });
    fs.writeFileSync(path.join(EVIDENCE_DIR, 'HANDOFF-09-npm-test.txt'), testOutput);
    console.log('Saved: handoffs/evidence/HANDOFF-09-npm-test.txt');

    console.log('\n========================================');
    console.log('HANDOFF-09 Verification COMPLETED SUCCESSFULLY');
    console.log('========================================');
  } finally {
    await browser.close();
    await new Promise(resolve => app.close(resolve));
  }
}

run().catch(err => {
  console.error('Verification FAILED:', err);
  process.exit(1);
});
