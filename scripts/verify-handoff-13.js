// scripts/verify-handoff-13.js — Comprehensive verification script for HANDOFF-13
const path = require("path");
const fs = require("fs");
const http = require("http");
const { chromium } = require("playwright");
const { createServer } = require("../local/server.js");
const CATALOG = require("../catalog.js");
const Scoring = require("../scoring.js");

const PORT = 8799;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const EVIDENCE_DIR = path.resolve(__dirname, "..", "handoffs", "evidence");

if (!fs.existsSync(EVIDENCE_DIR)) {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
}

const GROUPS = [
  {
    id: "bio_math",
    name: "Biology and Maths",
    ratings: { code: 3, data: 3, body: 2, care: 2, listen: 2, visual: 2, lead: 2, money: 2, debate: 2, build: 2 },
    tieAnswers: { T1: "T1_bca", T2: "T2_workshop" }
  },
  {
    id: "math",
    name: "Maths or CS without Bio",
    ratings: { code: 3, data: 3, body: 2, care: 2, listen: 2, visual: 2, lead: 2, money: 2, debate: 2, build: 2 },
    tieAnswers: { T1: "T1_bca", T2: "T2_workshop" }
  },
  {
    id: "bio",
    name: "Biology without Maths",
    ratings: { code: 2, data: 2, body: 3, care: 2, listen: 2, visual: 2, lead: 2, money: 2, debate: 2, lab: 3 },
    tieAnswers: { H1: "H1_med", H2: "H2_clinic" }
  },
  {
    id: "commerce",
    name: "Commerce",
    ratings: { code: 2, data: 3, acct: 3, care: 1, listen: 2, visual: 1, lead: 2, money: 3, debate: 2, host: 2 },
    tieAnswers: { B1: "B1_bba", B2: "B2_spreadsheets", T1: "T1_bca", T2: "T2_desk" }
  },
  {
    id: "humanities",
    name: "Humanities",
    ratings: { code: 1, data: 1, sport: 3, care: 2, listen: 2, visual: 2, lead: 3, money: 2, debate: 2, host: 3 },
    tieAnswers: { B1: "B1_bba", B2: "B2_spreadsheets" }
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
        const ariaLive = await eligMsgEl.getAttribute("aria-live");
        if (ariaLive !== "polite") {
          throw new Error(`[${gid}] #subjectsEligibility aria-live should be polite, got "${ariaLive}"`);
        }

        // Select district & start
        await page.selectOption("#userDistrict", "Kottayam");
        await page.click("#startBtn");
        await page.waitForSelector("#imReadyBtn:not([disabled])", { timeout: 4000 });
        await page.click("#imReadyBtn");
        await page.waitForTimeout(300);

        // 2. ACTIVITIES SCREEN
        const actCountText = (await page.$eval("#activityCount", el => el.textContent)).trim();
        if (actCountText !== "0 of 10 answered") {
          throw new Error(`[${gid}] Initial activityCount should be "0 of 10 answered", got "${actCountText}"`);
        }

        const activityItems = await page.$$(".item[role='radiogroup']");
        if (activityItems.length !== 10) {
          throw new Error(`[${gid}] Expected exactly 10 activity fieldsets, got ${activityItems.length}`);
        }

        const expectedGroupActs = Scoring.activitySet(gid, CATALOG);
        for (const act of expectedGroupActs) {
          const segEl = await page.$(`.seg[data-id="${act}"]`);
          if (!segEl) {
            throw new Error(`[${gid}] Expected activity ${act} not found in DOM`);
          }
        }

        if (gid === "commerce" || gid === "humanities") {
          const bodyEl = await page.$(`.seg[data-id="body"]`);
          const buildEl = await page.$(`.seg[data-id="build"]`);
          if (bodyEl || buildEl) {
            throw new Error(`[${gid}] Forbidden activities (body/build) found in DOM for ${gid}`);
          }
        }
        if (gid === "bio") {
          const buildEl = await page.$(`.seg[data-id="build"]`);
          const labEl = await page.$(`.seg[data-id="lab"]`);
          if (buildEl) throw new Error(`[bio] build found in DOM for bio`);
          if (!labEl) throw new Error(`[bio] lab missing from DOM for bio`);
        }

        // Take Activities screenshot
        const actScreenshotPath = path.join(EVIDENCE_DIR, `HANDOFF-13-${gid}-${vp.name}-activities.png`);
        await page.screenshot({ path: actScreenshotPath, fullPage: true });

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
        // If field picker appears, pick an option
        const fieldPicker = await page.$("#fieldPickerOpts");
        if (fieldPicker) {
          const firstPickerOpt = await page.$("#fieldPickerOpts .scenario-opt");
          if (firstPickerOpt) {
            await firstPickerOpt.click();
            await page.waitForTimeout(200);
          }
        }

        // Check tiebreaker questions
        const tieQuestions = await page.$$(".scenario-opts");
        for (const qEl of tieQuestions) {
          const opts = await qEl.$$(".scenario-opt");
          if (opts.length < 2) {
            throw new Error(`[${gid}] Tiebreaker question has < 2 options in DOM`);
          }
        }

        // Take Choices screenshot
        const choicesScreenshotPath = path.join(EVIDENCE_DIR, `HANDOFF-13-${gid}-${vp.name}-choices.png`);
        await page.screenshot({ path: choicesScreenshotPath, fullPage: true });

        // Answer tiebreaker questions
        const qContainers = await page.$$(".scenario-item");
        for (const qc of qContainers) {
          const qButtons = await qc.$$("button[data-qid]");
          if (qButtons.length > 0) {
            const qid = await qButtons[0].getAttribute("data-qid");
            const targetOid = groupConfig.tieAnswers[qid];
            let clicked = false;
            if (targetOid) {
              const targetBtn = await qc.$(`button[data-qid="${qid}"][data-oid="${targetOid}"]`);
              if (targetBtn) {
                await targetBtn.click();
                clicked = true;
              }
            }
            if (!clicked) {
              await qButtons[0].click();
            }
          }
        }
        await page.waitForTimeout(200);

        // Click See My Direction
        await page.click("#toResultsBtn");
        await page.waitForTimeout(500);

        // 4. RESULTS SCREEN
        await page.waitForSelector("#topCourseName:not(:empty)", { timeout: 5000 });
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

        // Wait for AI note to load
        await page.waitForTimeout(1000);
        const aiCard = await page.$("#aiNoteCard");
        const aiCardDisplay = await aiCard.evaluate(el => window.getComputedStyle(el).display);
        if (aiCardDisplay !== "none") {
          const aiNoteText = await page.$eval("#aiNoteContent", el => el.textContent);
          const aiMetaDisplay = await page.$eval("#aiNoteMeta", el => window.getComputedStyle(el).display);
          const pCount = aiNoteText.split("\n\n").filter(p => p.trim().length > 0).length;
          console.log(`    AI Note loaded (${pCount} paragraphs, meta: ${aiMetaDisplay})`);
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
        // For "demo", ensure no student-facing copy says demo
        const matchDemo = pageText.match(/\bdemo\b/g);
        if (matchDemo && matchDemo.length > 0) {
          throw new Error(`[${gid}] Forbidden word "demo" found in page text!`);
        }

        // Take Results screenshot
        const resultsScreenshotPath = path.join(EVIDENCE_DIR, `HANDOFF-13-${gid}-${vp.name}-results.png`);
        await page.screenshot({ path: resultsScreenshotPath, fullPage: true });

        await context.close();
      }
    }

    console.log("\n==> Running Spoof Tests (server-side rejection of hidden/unseen answers)...");
    // Test 1: Commerce submit with body rating
    const spoofBodyRes = await sendPost(`${BASE_URL}/exec`, {
      action: "submit",
      quiz_version: 2,
      submission_id: "00000000-0000-4000-8000-000000000901",
      subject_group: "commerce",
      district: "Kottayam",
      activities: {
        code: 2, data: 2, acct: 2, care: 2, listen: 2, visual: 2, lead: 2, money: 2, debate: 2, host: 2,
        body: 3 // INVALID for commerce
      },
      ranked: [{ id: "bcom", pct: 80 }]
    });
    console.log("Spoof Test 1 (Commerce with body rating):", spoofBodyRes);
    if (spoofBodyRes.ok !== false || spoofBodyRes.error !== "invalid_activities") {
      throw new Error(`Spoof test 1 failed: expected invalid_activities, got ${JSON.stringify(spoofBodyRes)}`);
    }

    // Test 2: Commerce submit with H1_med tie answer
    const spoofTieRes = await sendPost(`${BASE_URL}/exec`, {
      action: "submit",
      quiz_version: 2,
      submission_id: "00000000-0000-4000-8000-000000000902",
      subject_group: "commerce",
      district: "Kottayam",
      activities: {
        code: 2, data: 2, acct: 2, care: 2, listen: 2, visual: 2, lead: 2, money: 2, debate: 2, host: 2
      },
      tie_answers: ["H1_med"], // INVALID for commerce
      ranked: [{ id: "bcom", pct: 80 }]
    });
    console.log("Spoof Test 2 (Commerce with H1_med tie answer):", spoofTieRes);
    if (spoofTieRes.ok !== false || spoofTieRes.error !== "invalid_tie_answer") {
      throw new Error(`Spoof test 2 failed: expected invalid_tie_answer, got ${JSON.stringify(spoofTieRes)}`);
    }

    // Write captured payloads to handoffs/evidence/HANDOFF-13-payloads.txt
    console.log("\n==> Writing HANDOFF-13-payloads.txt...");
    let payloadsOutput = "# HANDOFF-13 Verified Payloads (Captured from Browser E2E Runs)\n";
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

    fs.writeFileSync(path.join(EVIDENCE_DIR, "HANDOFF-13-payloads.txt"), payloadsOutput, "utf8");
    console.log("HANDOFF-13-payloads.txt written successfully!");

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
  console.log("\n==> ALL HANDOFF-13 BROWSER CHECKS & EVIDENCE GENERATION PASSED SUCCESSFULLY!");
  process.exit(0);
}).catch(err => {
  console.error("\n❌ VERIFICATION FAILED:", err);
  process.exit(1);
});
