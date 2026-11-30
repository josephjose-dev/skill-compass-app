// scripts/verify-handoff-14-prod.js — Live production verification for HANDOFF-14
const fs = require("fs");
const path = require("path");
const https = require("https");
const { chromium } = require("playwright");

const PROD_URL = "https://bvm-skill-compass-demo.netlify.app";
const EVIDENCE_FILE = path.resolve(__dirname, "..", "handoffs", "evidence", "HANDOFF-14-prod-check.txt");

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
  log(`HANDOFF-14 PRODUCTION VERIFICATION`);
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
  const hasVersion = catalogRes.body.includes('"version": "2026-09-28.1"') || catalogRes.body.includes('"version":"2026-09-28.1"');
  log(`- Contains CATALOG.version "2026-09-28.1": ${hasVersion}`);
  if (!hasVersion) throw new Error("Production catalog.js missing version 2026-09-28.1");

  const hasPsychHostHack = catalogRes.body.includes('"host"') && catalogRes.body.includes('"psych"');
  const hasFieldJoins = catalogRes.body.includes("FIELD_JOINS");
  const hasJoinOptions = catalogRes.body.includes("JOIN_OPTIONS");
  log(`- Contains FIELD_JOINS: ${hasFieldJoins}`);
  log(`- Contains JOIN_OPTIONS: ${hasJoinOptions}`);
  if (!hasFieldJoins || !hasJoinOptions) throw new Error("Production catalog.js missing FIELD_JOINS or JOIN_OPTIONS");
  log(`  -> catalog.js check: PASS\n`);

  // 3. Playwright browser journey on live production (Humanities)
  log(`[Step 3] Executing Humanities student journey in browser on production...`);
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({ viewport: { width: 360, height: 780 } });
  const page = await context.newPage();

  let capturedSubmit = null;
  let capturedSubmitResponse = null;

  page.on("request", req => {
    if (req.method() === "POST" && req.url().includes("/exec")) {
      try {
        const body = JSON.parse(req.postData());
        if (body.action === "submit") capturedSubmit = body;
      } catch (e) {}
    }
  });

  page.on("response", async resp => {
    if (resp.url().includes("/exec") && resp.request().method() === "POST") {
      try {
        const text = await resp.text();
        const json = JSON.parse(text);
        if (capturedSubmit && !capturedSubmitResponse) capturedSubmitResponse = json;
      } catch (e) {}
    }
  });

  // Navigate to production
  await page.goto(PROD_URL, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);

  // Subject Selection
  log(`- Selecting Humanities subject tile...`);
  await page.click('.subject-tile[data-subject-group="humanities"]');
  await page.waitForTimeout(200);

  const eligText = (await page.$eval("#subjectsEligibility", el => el.textContent)).trim();
  log(`- Eligibility message: "${eligText}"`);
  if (!eligText.includes("13 degrees are open to you with these subjects")) {
    throw new Error(`Expected 13 degrees message, got: ${eligText}`);
  }

  // Start & Honesty Pause
  await page.selectOption("#userDistrict", "Kottayam");
  await page.click("#startBtn");
  await page.waitForSelector("#imReadyBtn:not([disabled])", { timeout: 6000 });
  await page.click("#imReadyBtn");
  await page.waitForTimeout(500);

  // Step 1: Activities
  log(`[Step 4] Checking Step 1 activities screen...`);
  const step1Text = (await page.$eval("#step1Indicator", el => el.textContent)).trim();
  log(`- Step 1 indicator: "${step1Text}"`);
  if (step1Text !== "Step 1 of 2 · What you enjoy") {
    throw new Error(`Expected "Step 1 of 2 · What you enjoy", got: "${step1Text}"`);
  }

  const legends = await page.$$eval(".item[role='radiogroup'] legend", els => els.map(e => e.textContent.trim()));
  log(`- Number of activities: ${legends.length}`);
  if (legends.length !== 10) throw new Error(`Expected exactly 10 activities, got ${legends.length}`);

  log(`- First question: "${legends[0]}"`);
  if (!legends[0].toLowerCase().includes("drawing, sketching or designing posters")) {
    throw new Error(`Humanities first question mismatch: "${legends[0]}"`);
  }

  log(`- Second question: "${legends[1]}"`);
  if (!legends[1].toLowerCase().includes("shooting and editing videos or photos")) {
    throw new Error(`Humanities second question mismatch: "${legends[1]}"`);
  }

  // Ensure no coding or maths question
  for (const leg of legends) {
    if (leg.toLowerCase().includes("writing code") || leg.toLowerCase().includes("maths problems")) {
      throw new Error(`Forbidden question for Humanities found: "${leg}"`);
    }
  }
  log(`- Confirmed no coding or maths questions for Humanities.`);

  // Answer activities favoring Law & Media
  // h_draw: 2, h_film: 2, h_style: 1, h_mind: 2, h_help: 3, h_debate: 3, h_news: 3, h_host: 1, h_runbiz: 1, h_accounts: 1
  const humRatings = {
    h_draw: 2, h_film: 2, h_style: 1, h_mind: 2,
    h_help: 3, h_debate: 3, h_news: 3, h_host: 1,
    h_runbiz: 1, h_accounts: 1
  };
  for (const [actId, val] of Object.entries(humRatings)) {
    await page.click(`.seg[data-id="${actId}"] button[data-v="${val}"]`);
  }
  await page.waitForTimeout(200);

  // Continue to Choices
  await page.click("#toChoicesBtn");
  await page.waitForTimeout(500);

  // Step 2: Choices
  log(`[Step 5] Checking Step 2 choices screen...`);
  const step2Text = (await page.$eval("#step2Indicator", el => el.textContent)).trim();
  log(`- Step 2 indicator: "${step2Text}"`);
  if (step2Text !== "Step 2 of 2 · A few choices") {
    throw new Error(`Expected "Step 2 of 2 · A few choices", got: "${step2Text}"`);
  }

  // If field picker appears
  const fieldPicker = await page.$("#fieldPickerOpts");
  if (fieldPicker) {
    const firstPickerOpt = await page.$("#fieldPickerOpts .scenario-opt");
    if (firstPickerOpt) {
      await firstPickerOpt.click();
      await page.waitForTimeout(200);
    }
  }

  // Answer scenario questions
  const qContainers = await page.$$(".scenario-item");
  for (const qc of qContainers) {
    const qButtons = await qc.$$("button[data-qid]");
    if (qButtons.length > 0) {
      // Pick law if available
      const lawBtn = await qc.$('button[data-oid="S1_law"], button[data-oid="S2_arguing"]');
      if (lawBtn) {
        await lawBtn.click();
      } else {
        await qButtons[0].click();
      }
    }
  }
  await page.waitForTimeout(200);

  // Calculate Results
  await page.click("#toResultsBtn");
  await page.waitForTimeout(1000);

  // Results Screen
  log(`[Step 6] Checking Results screen...`);
  await page.waitForSelector("#topCourseName:not(:empty)", { timeout: 6000 });
  const resultsStepl = (await page.$eval("#screenResults .stepl", el => el.textContent)).trim();
  log(`- Results screen label: "${resultsStepl}"`);
  if (resultsStepl.toLowerCase().includes("step")) {
    throw new Error(`Results label should not contain "step", got "${resultsStepl}"`);
  }

  const topCourse = (await page.$eval("#topCourseName", el => el.textContent)).trim();
  const topPct = (await page.$eval("#topCoursePct", el => el.textContent)).trim();
  log(`- Top Course: ${topCourse} (${topPct})`);

  // Verify horizontal scroll & demo words
  const hasHScroll = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  log(`- Horizontal scroll detected: ${hasHScroll}`);
  if (hasHScroll) throw new Error("Horizontal scroll detected on results screen");

  const pageText = await page.evaluate(() => document.body.innerText.toLowerCase());
  const matchDemo = pageText.match(/\bdemo\b/g);
  if (matchDemo && matchDemo.length > 0) throw new Error("Forbidden word 'demo' found in student-facing text");

  // Check submit payload
  log(`[Step 7] Checking server submission payload and response...`);
  await page.waitForTimeout(1500);
  if (!capturedSubmit) throw new Error("No submit request captured!");
  log(`- Submit captured with quiz_version: ${capturedSubmit.quiz_version}`);
  log(`- Submit has activities_json: ${!!capturedSubmit.activities_json}`);
  log(`- activities_json keys: ${Object.keys(capturedSubmit.activities_json || {}).join(", ")}`);
  if (!capturedSubmit.activities_json || Object.keys(capturedSubmit.activities_json).length !== 10) {
    throw new Error("Invalid activities_json in submit payload");
  }

  if (capturedSubmitResponse) {
    log(`- Server response: ${JSON.stringify(capturedSubmitResponse)}`);
    if (capturedSubmitResponse.ok !== true) throw new Error("Server submission did not return ok: true");
  }

  await browser.close();

  log(`\n================================================================================`);
  log(`ALL PRODUCTION VERIFICATION CHECKS PASSED SUCCESSFULLY!`);
  log(`================================================================================\n`);

  fs.writeFileSync(EVIDENCE_FILE, logLines.join("\n"), "utf8");
  console.log(`Saved verification log to ${EVIDENCE_FILE}`);
}

verify().catch(err => {
  console.error("\n❌ PRODUCTION VERIFICATION FAILED:", err);
  process.exit(1);
});
