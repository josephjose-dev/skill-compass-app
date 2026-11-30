// scripts/verify-handoff-10.js — Evidence generator and verification for HANDOFF-10
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { createServer } = require('../local/server.js');

const PORT = 8798;
const ROOT = path.resolve(__dirname, '..');
const EVIDENCE_DIR = path.join(ROOT, 'handoffs', 'evidence');

if (!fs.existsSync(EVIDENCE_DIR)) {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
}

async function run() {
  console.log('==> Starting HANDOFF-10 Verification Script...');

  // 1. Grep verification evidence
  console.log('--> Step 1: Generating grep evidence for removed terms...');
  const filesToCheck = ['bvm-offerings.js', 'backend/src/BvmOfferings.gs', 'dist/bvm-offerings.js'];
  let grepEvidence = 'HANDOFF-10 — Grep Verification Evidence\n=========================================\n\n';
  grepEvidence += 'Check for removed terms (₹ | Actuarial | bvm-mca | bvm-bsc-statistics) across:\n';
  filesToCheck.forEach(f => grepEvidence += ` - ${f}\n`);
  grepEvidence += '\n';

  let totalHits = 0;
  for (const f of filesToCheck) {
    const fullP = path.join(ROOT, f);
    if (!fs.existsSync(fullP)) {
      grepEvidence += `[MISSING] ${f} not found!\n`;
      totalHits++;
      continue;
    }
    const lines = fs.readFileSync(fullP, 'utf8').split('\n');
    let fileHits = 0;
    lines.forEach((l, idx) => {
      if (/(₹|Actuarial|bvm-mca|bvm-bsc-statistics)/i.test(l)) {
        grepEvidence += `[HIT] ${f}:${idx + 1} — ${l.trim()}\n`;
        fileHits++;
        totalHits++;
      }
    });
    if (fileHits === 0) {
      grepEvidence += `[PASS] ${f} contains 0 hits for removed terms.\n`;
    }
  }

  grepEvidence += `\nVerdict: ${totalHits === 0 ? 'PASSED (0 hits)' : 'FAILED'}\n`;
  fs.writeFileSync(path.join(EVIDENCE_DIR, 'HANDOFF-10-grep.txt'), grepEvidence);
  console.log('Saved: handoffs/evidence/HANDOFF-10-grep.txt');

  // 2. npm test evidence
  console.log('--> Step 2: Running npm test for evidence...');
  const testOut = execSync('npm test', { cwd: ROOT, encoding: 'utf8' });
  fs.writeFileSync(path.join(EVIDENCE_DIR, 'HANDOFF-10-npm-test.txt'), testOut);
  console.log('Saved: handoffs/evidence/HANDOFF-10-npm-test.txt');

  // 3. Browser screenshots for BCA, BSW, and Statistics
  console.log('--> Step 3: Launching browser for BVM card verification...');
  const app = createServer(PORT);
  await new Promise(resolve => app.listen(resolve));

  const browser = await chromium.launch({ channel: 'chrome' });

  try {
    const page = await browser.newPage();
    await page.setViewportSize({ width: 1280, height: 900 });

    const allInterests = ["reading", "numbers", "science", "tech", "art", "media", "speak", "people", "biz", "nature", "service", "research"];
    const allSkills = ["code", "logic", "creative", "comm", "lead", "empathy", "bizsense", "detail", "curiosity"];

    // Helper to run assessment for a profile
    async function runProfile(stream, interestMap, skillMap, scenarioIndices, courseName) {
      console.log(`\nRunning assessment for ${courseName}...`);
      await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'networkidle' });

      // Select stream
      await page.click(`.tile[data-stream="${stream}"]`);
      await page.click('#startBtn');

      // If pause screen appears, wait for ready and click
      if (await page.isVisible('#screenPause')) {
        await page.waitForTimeout(2200);
        await page.click('#imReadyBtn');
      }

      // Step 2: Interests
      await page.waitForSelector('#screenInterests.active');
      for (const id of allInterests) {
        const val = interestMap[id] !== undefined ? interestMap[id] : 0;
        await page.click(`.seg[data-id="${id}"] button[data-v="${val}"]`);
      }
      await page.click('#toSkillsBtn');

      // Step 3: Skills
      await page.waitForSelector('#screenSkills.active');
      for (const id of allSkills) {
        const val = skillMap[id] !== undefined ? skillMap[id] : 0;
        await page.click(`.seg[data-id="${id}"] button[data-v="${val}"]`);
      }
      await page.click('#toScenariosBtn');

      // Step 4: Scenarios
      await page.waitForSelector('#screenScenarios.active');
      for (let sidx = 0; sidx < 6; sidx++) {
        const oidx = scenarioIndices[sidx] !== undefined ? scenarioIndices[sidx] : 0;
        await page.click(`.scenario-opt[data-sidx="${sidx}"][data-oidx="${oidx}"]`);
      }
      await page.click('#toGateBtn');

      // Step 5: Results
      await page.waitForSelector('#screenResults.active');
      await page.waitForTimeout(500);
    }

    // --- Profile 1: BCA ---
    await runProfile(
      'Science',
      { tech: 3, numbers: 2, research: 2 },
      { code: 3, logic: 3, curiosity: 1 },
      [1, 0, 3, 3, 0, 0],
      'BCA'
    );

    const bcaCard = await page.$('#bvmSpotlightCard');
    const bcaCardVisible = await page.isVisible('#bvmSpotlightCard');
    console.log(`BCA BVM card visible: ${bcaCardVisible}`);
    if (bcaCardVisible) {
      const cardText = await bcaCard.innerText();
      console.log('BCA BVM card content preview:\n' + cardText.slice(0, 150));
      if (cardText.includes('Seats') || cardText.includes('₹') || cardText.includes('Fees')) {
        throw new Error('BCA card must not contain Seats or Fees!');
      }
      await bcaCard.screenshot({ path: path.join(EVIDENCE_DIR, 'HANDOFF-10-card-bca.png') });
      console.log('Saved: handoffs/evidence/HANDOFF-10-card-bca.png');
    } else {
      throw new Error('BCA BVM card should be visible!');
    }

    // --- Profile 2: BSW ---
    await runProfile(
      'Humanities',
      { service: 3, people: 3, reading: 3 },
      { empathy: 3, comm: 3, lead: 2 },
      [0, 2, 2, 0, 2, 1],
      'BSW'
    );

    const bswCard = await page.$('#bvmSpotlightCard');
    const bswCardVisible = await page.isVisible('#bvmSpotlightCard');
    console.log(`BSW BVM card visible: ${bswCardVisible}`);
    if (bswCardVisible) {
      const cardText = await bswCard.innerText();
      console.log('BSW BVM card content preview:\n' + cardText.slice(0, 150));
      if (cardText.includes('Seats') || cardText.includes('₹') || cardText.includes('Fees')) {
        throw new Error('BSW card must not contain Seats or Fees!');
      }
      const linkHref = await page.getAttribute('#bvmSpotlightCard a', 'href');
      console.log('BSW card link href:', linkHref);
      if (!linkHref || !linkHref.includes('bvmcollege.com')) {
        throw new Error('BSW card should have official page link to bvmcollege.com');
      }
      await bswCard.screenshot({ path: path.join(EVIDENCE_DIR, 'HANDOFF-10-card-bsw.png') });
      console.log('Saved: handoffs/evidence/HANDOFF-10-card-bsw.png');
    } else {
      throw new Error('BSW BVM card should be visible!');
    }

    // --- Profile 3: Statistics (Data Analytics) ---
    await runProfile(
      'Science',
      { numbers: 3, research: 3, tech: 1 },
      { logic: 3, detail: 3, curiosity: 2 },
      [2, 2, 0, 3, 2, 0],
      'Statistics'
    );

    const statsCardVisible = await page.isVisible('#bvmSpotlightCard');
    console.log(`Statistics BVM card visible: ${statsCardVisible}`);
    if (statsCardVisible) {
      throw new Error('Statistics must NOT show a BVM card (Rule P1, stats removed from BVM offerings)!');
    }
    // Screenshot of the results where study card is shown with NO BVM card
    await page.screenshot({ path: path.join(EVIDENCE_DIR, 'HANDOFF-10-card-stats.png'), fullPage: false });
    console.log('Saved: handoffs/evidence/HANDOFF-10-card-stats.png (verified 0 BVM card)');

    console.log('\n========================================');
    console.log('HANDOFF-10 Verification COMPLETED SUCCESSFULLY');
    console.log('========================================');
  } finally {
    await browser.close();
    await new Promise(resolve => app.close(resolve));
  }
}

run().catch(err => {
  console.error('HANDOFF-10 Verification FAILED:', err);
  process.exit(1);
});
