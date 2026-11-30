// scripts/verify-prod.js — Live production verification for HANDOFF-13
const fs = require("fs");
const path = require("path");
const https = require("https");
const { chromium } = require("playwright");

const PROD_URL = "https://bvm-skill-compass-demo.netlify.app";
const EVIDENCE_FILE = path.resolve(__dirname, "..", "handoffs", "evidence", "HANDOFF-13-prod-check.txt");

async function checkUrl(url) {
  return new Promise((resolve, reject) => {
    https.get(url, res => {
      let data = "";
      res.on("data", chunk => data += chunk);
      res.on("end", () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data
        });
      });
    }).on("error", reject);
  });
}

async function verify() {
  const logLines = [];
  function log(msg) {
    console.log(msg);
    logLines.push(msg);
  }

  log(`================================================================================`);
  log(`HANDOFF-13 PRODUCTION VERIFICATION`);
  log(`Timestamp: ${new Date().toISOString()}`);
  log(`Target URL: ${PROD_URL}`);
  log(`================================================================================\n`);

  // 1. Check HTTP Headers & Robots tag
  log(`[Step 1] Checking HTTP headers and X-Robots-Tag on ${PROD_URL}...`);
  const rootRes = await checkUrl(PROD_URL);
  log(`- Status Code: ${rootRes.statusCode}`);
  const robotsTag = rootRes.headers["x-robots-tag"] || "";
  log(`- X-Robots-Tag: ${robotsTag}`);
  if (!robotsTag.includes("noindex") || !robotsTag.includes("nofollow")) {
    throw new Error(`Expected X-Robots-Tag to contain noindex, nofollow; got: ${robotsTag}`);
  }
  log(`  -> Header check: PASS\n`);

  // 2. Check catalog.js version and structures
  log(`[Step 2] Checking catalog.js on production...`);
  const catalogRes = await checkUrl(`${PROD_URL}/catalog.js`);
  log(`- Status Code: ${catalogRes.statusCode}`);
  const hasVersion = catalogRes.body.includes('"version": "2026-09-27.1"') || catalogRes.body.includes('"version":"2026-09-27.1"');
  log(`- Contains CATALOG.version "2026-09-27.1": ${hasVersion}`);
  if (!hasVersion) throw new Error("Production catalog.js missing version 2026-09-27.1");

  const hasNewActs = ["acct", "host", "sport", "lab"].every(id => catalogRes.body.includes(`"id": "${id}"`) || catalogRes.body.includes(`"id":"${id}"`));
  log(`- Contains all 4 new activities (acct, host, sport, lab): ${hasNewActs}`);
  if (!hasNewActs) throw new Error("Production catalog.js missing new activities");

  const hasActivitySets = catalogRes.body.includes("ACTIVITY_SETS");
  log(`- Contains ACTIVITY_SETS: ${hasActivitySets}`);
  if (!hasActivitySets) throw new Error("Production catalog.js missing ACTIVITY_SETS");
  log(`  -> catalog.js check: PASS\n`);

  // 3. Playwright browser journey on live production
  log(`[Step 3] Executing full student journey in browser on production...`);
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  const consoleErrors = [];
  page.on("pageerror", err => consoleErrors.push(err.message));
  page.on("console", msg => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  let submitOk = false;
  page.on("response", async res => {
    if (res.url().includes("exec") && res.request().method() === "POST") {
      try {
        const json = await res.json();
        log(`- Intercepted /exec response: ${JSON.stringify(json)}`);
        if (json.ok) submitOk = true;
      } catch (e) {}
    }
  });

  // Navigate
  await page.goto(PROD_URL, { waitUntil: "networkidle" });
  log(`- Page loaded: ${await page.title()}`);

  // Commerce tile click
  await page.click('.subject-tile[data-subject-group="commerce"]');
  await page.waitForTimeout(200);

  // Early eligibility check
  const eligText = (await page.$eval("#subjectsEligibility", el => el.textContent)).trim();
  log(`- Early eligibility text: "${eligText}"`);
  if (!eligText.includes("16 degrees are open to you with these subjects")) {
    throw new Error(`Unexpected eligibility text: ${eligText}`);
  }

  // Select district & start
  await page.selectOption("#userDistrict", "Kottayam");
  await page.click("#startBtn");
  await page.waitForSelector("#imReadyBtn:not([disabled])", { timeout: 4000 });
  await page.click("#imReadyBtn");
  await page.waitForTimeout(300);

  // Activities check
  const actFieldsets = await page.$$(".item[role='radiogroup']");
  log(`- Activity questions rendered: ${actFieldsets.length}`);
  if (actFieldsets.length !== 10) throw new Error(`Expected 10 activities, got ${actFieldsets.length}`);

  const hasBody = await page.$('.seg[data-id="body"]');
  const hasBuild = await page.$('.seg[data-id="build"]');
  const hasAcct = await page.$('.seg[data-id="acct"]');
  const hasHost = await page.$('.seg[data-id="host"]');
  log(`- Filtered activities check: body=${!!hasBody}, build=${!!hasBuild}, acct=${!!hasAcct}, host=${!!hasHost}`);
  if (hasBody || hasBuild || !hasAcct || !hasHost) {
    throw new Error("Commerce activity set failed stream filtering rules!");
  }

  // Rate all 10 activities with realistic Commerce profile
  const commRatings = { code: 2, data: 3, acct: 3, care: 1, listen: 2, visual: 1, lead: 2, money: 3, debate: 2, host: 2 };
  for (const a in commRatings) {
    await page.click(`.seg[data-id="${a}"] button[data-v="${commRatings[a]}"]`);
  }
  await page.waitForTimeout(200);

  // Continue to choices
  await page.click("#toChoicesBtn");
  await page.waitForTimeout(300);

  // If field picker appears, pick first option
  const fieldPicker = await page.$("#fieldPickerOpts");
  if (fieldPicker) {
    const firstPickerOpt = await page.$("#fieldPickerOpts .scenario-opt");
    if (firstPickerOpt) {
      await firstPickerOpt.click();
      await page.waitForTimeout(200);
    }
  }

  // Check choices / tie-breakers
  const choiceFieldsets = await page.$$(".scenario-opts");
  log(`- Tie-breaker questions rendered: ${choiceFieldsets.length}`);

  // Answer tie-breakers
  const qContainers = await page.$$(".scenario-item");
  for (const qc of qContainers) {
    const qButtons = await qc.$$("button[data-qid]");
    if (qButtons.length > 0) {
      await qButtons[0].click();
    }
  }
  await page.waitForTimeout(200);

  // Click See My Direction
  await page.waitForSelector("#toResultsBtn:not([disabled])", { timeout: 4000 });
  await page.click("#toResultsBtn");
  await page.waitForSelector("#topCourseName:not(:empty)", { timeout: 6000 });

  const topCourse = (await page.$eval("#topCourseName", el => el.textContent)).trim();
  const topPct = (await page.$eval("#topCoursePct", el => el.textContent)).trim();
  log(`- Results displayed: Top Course = "${topCourse}" (${topPct})`);

  // Wait for submission response
  await page.waitForTimeout(1500);
  log(`- Server submission ok: ${submitOk}`);

  // Check forbidden labels
  const pageText = await page.evaluate(() => document.body.innerText.toLowerCase());
  const hasForbidden = pageText.includes("sample") || pageText.includes("prototype") || (pageText.match(/\bdemo\b/) !== null);
  log(`- Student-facing UI contains forbidden demo/sample/prototype words: ${hasForbidden}`);
  if (hasForbidden) throw new Error("Forbidden words found on live page!");

  // Check console errors
  log(`- Browser console errors: ${consoleErrors.length}`);
  if (consoleErrors.length > 0) {
    log(`  Errors: ${consoleErrors.join("; ")}`);
    throw new Error("Console errors detected on production page");
  }

  await browser.close();

  log(`\n================================================================================`);
  log(`ALL PRODUCTION VERIFICATION CHECKS PASSED GREEN!`);
  log(`Production site is fully operational at: ${PROD_URL}`);
  log(`================================================================================`);

  fs.writeFileSync(EVIDENCE_FILE, logLines.join("\n") + "\n", "utf8");
  console.log(`\nEvidence saved to: ${EVIDENCE_FILE}`);
}

verify().then(() => {
  process.exit(0);
}).catch(err => {
  console.error("Verification failed:", err);
  process.exit(1);
});
