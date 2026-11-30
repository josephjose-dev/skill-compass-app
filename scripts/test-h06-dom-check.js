// scripts/test-h06-dom-check.js — Verify 0 visible WhatsApp/contact inputs in DOM + capture admin screenshots
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const { createServer } = require("../local/server.js");

const ROOT_DIR = path.resolve(__dirname, "..");

async function run() {
  const PORT = 8788;
  const s = createServer(PORT);
  await new Promise(resolve => s.listen(resolve));
  console.log(`Server listening on http://127.0.0.1:${PORT}`);

  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  const evidenceLines = [];
  evidenceLines.push("HANDOFF-06 — DOM Privacy & WhatsApp Verification");
  evidenceLines.push(`Date: ${new Date().toISOString()}`);
  evidenceLines.push("URL: http://127.0.0.1:" + PORT);
  evidenceLines.push("");

  // 1. Check Screen 0 (Intro)
  await page.goto(`http://127.0.0.1:${PORT}/`);
  await page.waitForSelector(".screen[data-screen='0']");

  // Check for visible elements mentioning WhatsApp
  const waOnScreen0 = await page.locator(':visible:text-matches("whatsapp", "i")').count();
  const phoneOnScreen0 = await page.locator('input[type="tel"]:visible').count();
  const checkOnScreen0 = await page.locator('input[type="checkbox"]:visible').count();
  const linkWaOnScreen0 = await page.locator('a[href*="wa.me"]:visible').count();

  evidenceLines.push(`[Screen 0] Visible elements with text "WhatsApp": ${waOnScreen0}`);
  evidenceLines.push(`[Screen 0] Visible phone inputs: ${phoneOnScreen0}`);
  evidenceLines.push(`[Screen 0] Visible checkboxes: ${checkOnScreen0}`);
  evidenceLines.push(`[Screen 0] Visible wa.me links: ${linkWaOnScreen0}`);

  // Select stream: Science
  await page.click('button[data-stream="Science"]');
  // Select optional district: Kottayam
  await page.selectOption('#userDistrict', 'Kottayam');
  await page.click('#startBtn');

  // Step 1: Interests
  await page.waitForSelector(".screen[data-screen='1'].active");
  const fieldsets1 = await page.locator('#interestList fieldset').all();
  for (const fsItem of fieldsets1) {
    await fsItem.locator('button[data-v="2"]').click();
  }
  await page.click('#toSkillsBtn');

  // Step 2: Skills
  await page.waitForSelector(".screen[data-screen='2'].active");
  const fieldsets2 = await page.locator('#skillList fieldset').all();
  for (const fsItem of fieldsets2) {
    await fsItem.locator('button[data-v="2"]').click();
  }
  await page.click('#toScenariosBtn');

  // Step 3: Scenarios
  await page.waitForSelector(".screen[data-screen='3'].active");
  const scenItems = await page.locator('#scenarioList .scenario-item').all();
  for (const scItem of scenItems) {
    await scItem.locator('.scenario-opt').first().click();
  }
  await page.click('#toGateBtn');

  // Step 4: Results
  await page.waitForSelector(".screen[data-screen='4'].active");
  await page.waitForTimeout(600); // allow DOM to settle

  const waOnScreen4 = await page.locator(':visible:text-matches("whatsapp", "i")').count();
  const phoneOnScreen4 = await page.locator('input[type="tel"]:visible').count();
  const checkOnScreen4 = await page.locator('input[type="checkbox"]:visible').count();
  const linkWaOnScreen4 = await page.locator('a[href*="wa.me"]:visible').count();
  const nameInputOnScreen4 = await page.locator('#leadName:visible').count();
  const reportCardVisible = await page.locator('#reportCard:visible').count();
  const shareBtnVisible = await page.locator('#shareBtn:visible').count();

  evidenceLines.push(`[Screen 4] Visible elements with text "WhatsApp": ${waOnScreen4}`);
  evidenceLines.push(`[Screen 4] Visible phone inputs: ${phoneOnScreen4}`);
  evidenceLines.push(`[Screen 4] Visible checkboxes: ${checkOnScreen4}`);
  evidenceLines.push(`[Screen 4] Visible wa.me links: ${linkWaOnScreen4}`);
  evidenceLines.push(`[Screen 4] Visible name inputs: ${nameInputOnScreen4}`);
  evidenceLines.push(`[Screen 4] Visible #reportCard: ${reportCardVisible}`);
  evidenceLines.push(`[Screen 4] Visible #shareBtn: ${shareBtnVisible}`);

  const totalVisibleViolations = waOnScreen0 + phoneOnScreen0 + checkOnScreen0 + linkWaOnScreen0 +
    waOnScreen4 + phoneOnScreen4 + checkOnScreen4 + linkWaOnScreen4 + nameInputOnScreen4 + reportCardVisible + shareBtnVisible;

  evidenceLines.push("");
  evidenceLines.push(`Total visible violations found: ${totalVisibleViolations}`);
  evidenceLines.push(`Result: ${totalVisibleViolations === 0 ? "PASSED (100% anonymous, zero visible contact or WhatsApp UI)" : "FAILED"}`);

  const evidencePath = path.join(ROOT_DIR, "handoffs", "evidence", "HANDOFF-06-no-whatsapp-dom.txt");
  fs.writeFileSync(evidencePath, evidenceLines.join("\n"), "utf8");
  console.log(`Saved DOM check report to ${evidencePath}`);

  // 2. Admin dashboard screenshots: Real only vs Synthetic included
  const adminPage = await context.newPage();
  await adminPage.goto(`http://127.0.0.1:${PORT}/admin`);
  await adminPage.waitForTimeout(800);

  // Unchecked (Real data only)
  const realImgPath = path.join(ROOT_DIR, "handoffs", "evidence", "HANDOFF-06-admin-real.png");
  await adminPage.screenshot({ path: realImgPath, fullPage: true });
  console.log(`Saved screenshot: ${realImgPath}`);

  // Check the synthetic data toggle
  await adminPage.click("#syntheticToggle");
  await adminPage.waitForTimeout(800);

  const synthImgPath = path.join(ROOT_DIR, "handoffs", "evidence", "HANDOFF-06-admin-synthetic.png");
  await adminPage.screenshot({ path: synthImgPath, fullPage: true });
  console.log(`Saved screenshot: ${synthImgPath}`);

  await browser.close();
  await new Promise(resolve => s.close(resolve));
  console.log("Server stopped. Verification complete.");
}

run().catch(err => {
  console.error("Error in run:", err);
  process.exit(1);
});
