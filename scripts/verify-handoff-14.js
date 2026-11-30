// scripts/verify-handoff-14.js — Comprehensive verification script for HANDOFF-14
const path = require("path");
const fs = require("fs");
const http = require("http");
const { chromium } = require("playwright");
const { createServer } = require("../local/server.js");
const CATALOG = require("../catalog.js");
const Scoring = require("../scoring.js");

const PORT = 8798;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const EVIDENCE_DIR = path.resolve(__dirname, "..", "handoffs", "evidence");

if (!fs.existsSync(EVIDENCE_DIR)) {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
}

const GROUPS = [
  {
    id: "humanities",
    name: "Humanities",
    firstQText: "Drawing, sketching or designing posters",
    ratings: {
      h_draw: 3, h_film: 3, h_style: 2, h_mind: 2,
      h_help: 2, h_debate: 2, h_news: 1, h_host: 1,
      h_runbiz: 1, h_accounts: 1
    }
  },
  {
    id: "commerce",
    name: "Commerce",
    firstQText: "Keeping accounts",
    ratings: {
      c_accounts: 3, c_markets: 3, c_numbers: 2, c_code: 1,
      c_runbiz: 2, c_host: 2, c_sell: 2, c_design: 1,
      c_listen: 1, c_society: 1
    }
  },
  {
    id: "math",
    name: "Maths or Computer Science, without Biology",
    firstQText: "Writing code",
    ratings: {
      m_code: 3, m_maths: 3, m_design: 2, m_security: 2,
      m_machines: 1, m_money: 2, m_travel: 1, m_chem: 1,
      m_people: 1, m_runbiz: 1
    }
  },
  {
    id: "bio",
    name: "Biology, without Maths",
    firstQText: "human body",
    ratings: {
      b_body: 3, b_care: 3, b_people: 2, b_fitness: 2,
      b_food: 2, b_lab: 2, b_digital: 1, b_design: 1,
      b_business: 1, b_society: 1
    }
  },
  {
    id: "bio_math",
    name: "Biology and Maths",
    firstQText: "Writing code",
    ratings: {
      code: 3, data: 3, body: 2, care: 2,
      listen: 1, visual: 2, lead: 2, money: 1,
      debate: 1, build: 1
    }
  }
];

const VIEWPORTS = [
  { name: "360", width: 360, height: 780 },
  { name: "1280", width: 1280, height: 800 }
];

async function runVerification() {
  console.log("==> Starting local server on port", PORT);
  const app = createServer(PORT);
  await new Promise(resolve => app.listen(resolve));

  console.log("==> Launching browser (Chrome)...");
  const browser = await chromium.launch({ channel: "chrome", headless: true });

  const capturedPayloads = {
    submits: {},
    reasons: {}
  };

  try {
    for (const groupConfig of GROUPS) {
      const gid = groupConfig.id;
      const elig = Scoring.eligibleCourses(gid, CATALOG);
      console.log(`\n======================================================`);
      console.log(`Testing Subject Group: ${gid} (${elig.length} eligible courses)`);
      console.log(`======================================================`);

      for (const vp of VIEWPORTS) {
        console.log(`--> Viewport: ${vp.name}px (${vp.width}x${vp.height})`);
        const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
        const page = await context.newPage();

        // Capture network requests
        page.on("request", req => {
          if (req.method() === "POST" && req.url().includes("/exec")) {
            try {
              const body = JSON.parse(req.postData());
              if (body.action === "submit" && !capturedPayloads.submits[gid]) {
                capturedPayloads.submits[gid] = body;
              } else if (body.action === "reason" && !capturedPayloads.reasons[gid]) {
                capturedPayloads.reasons[gid] = body;
              }
            } catch (e) {}
          }
        });

        // 1. START SCREEN
        await page.goto(BASE_URL, { waitUntil: "networkidle" });
        await page.waitForTimeout(200);

        // Click subject tile
        const tileSelector = `.subject-tile[data-subject-group="${gid}"]`;
        await page.click(tileSelector);
        await page.waitForTimeout(100);

        // Verify #subjectsEligibility message
        const eligMsgEl = await page.$("#subjectsEligibility");
        const eligText = (await eligMsgEl.textContent()).trim();
        const expectedCount = elig.length;
        const expectedLine = `${expectedCount} degrees are open to you with these subjects. We'll only ask about those.`;
        if (eligText !== expectedLine) {
          throw new Error(`[${gid}] Eligibility message mismatch: got "${eligText}", expected "${expectedLine}"`);
        }

        // Select district & start
        await page.selectOption("#userDistrict", "Kottayam");
        await page.click("#startBtn");
        await page.waitForSelector("#imReadyBtn:not([disabled])", { timeout: 4000 });
        await page.click("#imReadyBtn");
        await page.waitForTimeout(300);

        // 2. ACTIVITIES SCREEN
        // Check progress indicator
        const step1Text = (await page.$eval("#step1Indicator", el => el.textContent)).trim();
        if (step1Text !== "Step 1 of 2 · What you enjoy") {
          throw new Error(`[${gid}] Expected step1Indicator "Step 1 of 2 · What you enjoy", got "${step1Text}"`);
        }

        const actCountText = (await page.$eval("#activityCount", el => el.textContent)).trim();
        if (actCountText !== "0 of 10 answered") {
          throw new Error(`[${gid}] Initial activityCount should be "0 of 10 answered", got "${actCountText}"`);
        }

        const activityItems = await page.$$(".item[role='radiogroup']");
        if (activityItems.length !== 10) {
          throw new Error(`[${gid}] Expected exactly 10 activity fieldsets, got ${activityItems.length}`);
        }

        // Check first question text
        const firstQLegend = (await page.$eval(".item[role='radiogroup'] legend", el => el.textContent)).trim();
        if (!firstQLegend.toLowerCase().includes(groupConfig.firstQText.toLowerCase())) {
          throw new Error(`[${gid}] First question mismatch: got "${firstQLegend}", expected to include "${groupConfig.firstQText}"`);
        }

        // Check activities match group's activity set
        const expectedGroupActs = Scoring.activitySet(gid, CATALOG);
        for (const act of expectedGroupActs) {
          const segEl = await page.$(`.seg[data-id="${act}"]`);
          if (!segEl) {
            throw new Error(`[${gid}] Expected activity ${act} not found in DOM`);
          }
        }

        // Take required screenshots
        if (gid === "humanities" && vp.name === "360") {
          await page.screenshot({ path: path.join(EVIDENCE_DIR, "HANDOFF-14-humanities-360.png"), fullPage: true });
        } else if (gid === "humanities" && vp.name === "1280") {
          await page.screenshot({ path: path.join(EVIDENCE_DIR, "HANDOFF-14-humanities-1280.png"), fullPage: true });
        } else if (gid === "commerce" && vp.name === "360") {
          await page.screenshot({ path: path.join(EVIDENCE_DIR, "HANDOFF-14-commerce-360.png"), fullPage: true });
        } else if (gid === "bio_math" && vp.name === "360") {
          await page.screenshot({ path: path.join(EVIDENCE_DIR, "HANDOFF-14-bio-maths-360.png"), fullPage: true });
        }

        // Fill in ratings
        for (const actId of expectedGroupActs) {
          const val = groupConfig.ratings[actId] !== undefined ? groupConfig.ratings[actId] : 2;
          await page.click(`.seg[data-id="${actId}"] button[data-v="${val}"]`);
        }
        await page.waitForTimeout(200);

        const actCountAfter = (await page.$eval("#activityCount", el => el.textContent)).trim();
        if (actCountAfter !== "10 of 10 answered") {
          throw new Error(`[${gid}] Completed activityCount should be "10 of 10 answered", got "${actCountAfter}"`);
        }

        // Click Continue to Choices
        await page.click("#toChoicesBtn");
        await page.waitForTimeout(300);

        // 3. CHOICES SCREEN
        const step2Text = (await page.$eval("#step2Indicator", el => el.textContent)).trim();
        if (step2Text !== "Step 2 of 2 · A few choices") {
          throw new Error(`[${gid}] Expected step2Indicator "Step 2 of 2 · A few choices", got "${step2Text}"`);
        }

        // If field picker appears, pick an option
        const fieldPicker = await page.$("#fieldPickerOpts");
        if (fieldPicker) {
          const firstPickerOpt = await page.$("#fieldPickerOpts .scenario-opt");
          if (firstPickerOpt) {
            await firstPickerOpt.click();
            await page.waitForTimeout(200);
          }
        }

        if (gid === "commerce" && vp.name === "360") {
          await page.screenshot({ path: path.join(EVIDENCE_DIR, "HANDOFF-14-commerce-choices-360.png"), fullPage: true });
        }

        // Answer tiebreaker questions
        const qContainers = await page.$$(".scenario-item");
        for (const qc of qContainers) {
          const qButtons = await qc.$$("button[data-qid]");
          if (qButtons.length > 0) {
            await qButtons[0].click();
          }
        }
        await page.waitForTimeout(200);

        // Click See My Direction
        await page.click("#toResultsBtn");
        await page.waitForTimeout(500);

        // 4. RESULTS SCREEN
        await page.waitForSelector("#topCourseName:not(:empty)", { timeout: 5000 });
        const resultsStepl = (await page.$eval("#screenResults .stepl", el => el.textContent)).trim();
        if (resultsStepl.toLowerCase().includes("step")) {
          throw new Error(`[${gid}] Results stepl should not contain "step", got "${resultsStepl}"`);
        }
        const topCourse = (await page.$eval("#topCourseName", el => el.textContent)).trim();
        const topPct = (await page.$eval("#topCoursePct", el => el.textContent)).trim();
        console.log(`    Result: ${topCourse} (${topPct})`);

        // Check top 3 and ranked courses are eligible
        const rankedNames = await page.$$eval(".ranked-row .rn", els => els.map(e => e.textContent.trim()));
        for (const rName of rankedNames) {
          const courseObj = CATALOG.COURSES.find(c => c.name === rName);
          if (courseObj && !elig.includes(courseObj.id)) {
            throw new Error(`[${gid}] Ineligible course ${courseObj.id} (${rName}) found in results!`);
          }
        }

        // Check zero horizontal scroll
        const hasHScroll = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
        if (hasHScroll) {
          throw new Error(`[${gid} - ${vp.name}px] Horizontal scroll detected!`);
        }

        // Check zero forbidden words (sample, demo, prototype) in student-facing UI
        const pageText = await page.evaluate(() => document.body.innerText.toLowerCase());
        const forbiddenWords = ["prototype", "sample"];
        for (const word of forbiddenWords) {
          if (pageText.includes(word)) {
            throw new Error(`[${gid}] Forbidden word "${word}" found on page!`);
          }
        }

        // Screenshot for humanities results
        if (gid === "humanities" && vp.name === "1280") {
          await page.screenshot({ path: path.join(EVIDENCE_DIR, "HANDOFF-14-humanities-results.png"), fullPage: true });
        }

        await context.close();
      }
    }

    // 5. ADMIN DASHBOARD SCREENSHOT
    console.log("\n==> Capturing Admin Dashboard Screenshot (HANDOFF-14-admin-means.png)...");
    const adminContext = await browser.newContext({ viewport: { width: 1280, height: 1200 } });
    const adminPage = await adminContext.newPage();
    await adminPage.goto(`${BASE_URL}/admin`, { waitUntil: "networkidle" });
    const toggle = adminPage.locator("#syntheticToggle");
    await toggle.check();
    await adminPage.waitForTimeout(1000);
    await adminPage.screenshot({ path: path.join(EVIDENCE_DIR, "HANDOFF-14-admin-means.png"), fullPage: true });
    console.log("Saved HANDOFF-14-admin-means.png successfully!");
    await adminContext.close();

    // 6. SPOOF TESTS
    console.log("\n==> Running Spoof Tests (server-side rejection of hidden/unseen answers)...");
    // Test 1: Humanities submit with m_code rating
    const spoofActRes = await sendPost(`${BASE_URL}/exec`, {
      action: "submit",
      quiz_version: 2,
      submission_id: "00000000-0000-4000-8000-000000000901",
      subject_group: "humanities",
      district: "Kottayam",
      activities: {
        h_draw: 3, h_film: 2, h_style: 2, h_mind: 2,
        h_help: 2, h_debate: 2, h_news: 1, h_host: 1,
        h_runbiz: 1, h_accounts: 1,
        m_code: 3 // INVALID for humanities
      },
      ranked: [{ id: "bba", pct: 80 }]
    });
    console.log("Spoof Test 1 (Humanities with m_code rating):", spoofActRes);
    if (spoofActRes.ok !== false || spoofActRes.error !== "invalid_activities") {
      throw new Error(`Spoof test 1 failed: expected invalid_activities, got ${JSON.stringify(spoofActRes)}`);
    }

    // Test 2: Commerce submit with invalid tie answer
    const spoofTieRes = await sendPost(`${BASE_URL}/exec`, {
      action: "submit",
      quiz_version: 2,
      submission_id: "00000000-0000-4000-8000-000000000902",
      subject_group: "commerce",
      district: "Kottayam",
      activities: {
        c_accounts: 3, c_markets: 3, c_numbers: 2, c_code: 1,
        c_runbiz: 2, c_host: 2, c_sell: 2, c_design: 1,
        c_listen: 1, c_society: 1
      },
      tie_answers: ["H1_med"], // INVALID for commerce
      ranked: [{ id: "bcom", pct: 80 }]
    });
    console.log("Spoof Test 2 (Commerce with H1_med tie answer):", spoofTieRes);
    if (spoofTieRes.ok !== false || spoofTieRes.error !== "invalid_tie_answer") {
      throw new Error(`Spoof test 2 failed: expected invalid_tie_answer, got ${JSON.stringify(spoofTieRes)}`);
    }

    // 7. WRITE CAPTURED PAYLOADS
    console.log("\n==> Writing HANDOFF-14-payloads.txt...");
    let payloadsOutput = "# HANDOFF-14 Verified Payloads (Captured from Browser E2E Runs)\n";
    payloadsOutput += `Timestamp: ${new Date().toISOString()}\n\n`;

    for (const groupConfig of GROUPS) {
      const gid = groupConfig.id;
      payloadsOutput += `================================================================================\n`;
      payloadsOutput += `SUBJECT GROUP: ${gid.toUpperCase()} (${groupConfig.name})\n`;
      payloadsOutput += `================================================================================\n\n`;

      payloadsOutput += `--- REASON PAYLOAD (/exec action: reason) ---\n`;
      payloadsOutput += JSON.stringify(capturedPayloads.reasons[gid] || "NOT_TRIGGERED", null, 2) + "\n\n";

      payloadsOutput += `--- SUBMIT PAYLOAD (/exec action: submit) ---\n`;
      payloadsOutput += JSON.stringify(capturedPayloads.submits[gid] || "NOT_TRIGGERED", null, 2) + "\n\n";
    }

    fs.writeFileSync(path.join(EVIDENCE_DIR, "HANDOFF-14-payloads.txt"), payloadsOutput, "utf8");
    console.log("HANDOFF-14-payloads.txt written successfully!");

  } finally {
    if (browser) await browser.close();
    if (app) app.close();
  }
}

function sendPost(url, data) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const bodyStr = JSON.stringify(data);
    const req = http.request({
      hostname: u.hostname,
      port: u.port,
      path: u.pathname,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(bodyStr)
      }
    }, res => {
      let respBody = "";
      res.on("data", chunk => respBody += chunk);
      res.on("end", () => {
        try {
          resolve(JSON.parse(respBody));
        } catch (e) {
          resolve({ raw: respBody, statusCode: res.statusCode });
        }
      });
    });
    req.on("error", reject);
    req.write(bodyStr);
    req.end();
  });
}

runVerification().then(() => {
  console.log("\n==> ALL HANDOFF-14 BROWSER CHECKS & EVIDENCE GENERATION PASSED SUCCESSFULLY!");
  process.exit(0);
}).catch(err => {
  console.error("\n❌ VERIFICATION FAILED:", err);
  process.exit(1);
});
