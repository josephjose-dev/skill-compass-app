// scripts/verify-e2e.js — Playwright E2E verification for HANDOFF-02
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const { createServer } = require("../local/server.js");

const ROOT_DIR = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT_DIR, "local", "data");
const EVIDENCE_DIR = path.join(ROOT_DIR, "handoffs", "evidence");

if (!fs.existsSync(EVIDENCE_DIR)) {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
}

// Clean local/data before running
if (fs.existsSync(DATA_DIR)) {
  fs.rmSync(DATA_DIR, { recursive: true, force: true });
}
fs.mkdirSync(DATA_DIR, { recursive: true });

async function run() {
  console.log("Starting local emulator server on port 8787...");
  const app = createServer(8787, DATA_DIR);

  await new Promise((resolve) => app.listen(resolve));
  console.log("Server listening on http://127.0.0.1:8787");

  const networkLog = [];
  let leakedExternal = false;

  const browser = await chromium.launch({ channel: "msedge", headless: true });

  try {
    // ---------------------------------------------------------
    // ARCHETYPE 1: Science / AIML (High spread, no AI card, no consent)
    // ---------------------------------------------------------
    console.log("\n--- Testing Archetype 1 (AI/ML Developer, High Spread, No Consent) ---");
    const context1 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page1 = await context1.newPage();

    page1.on("request", (req) => {
      const u = req.url();
      networkLog.push(`[REQ] ${req.method()} ${u}`);
      try {
        const parsed = new URL(u);
        if (parsed.hostname !== "127.0.0.1" && parsed.hostname !== "localhost") {
          console.error("LEAKED EXTERNAL REQUEST:", u);
          leakedExternal = true;
        }
      } catch (e) {}
    });

    page1.on("response", (res) => {
      networkLog.push(`[RES] ${res.status()} ${res.url()}`);
    });

    await page1.goto("http://127.0.0.1:8787/");
    await page1.click('button[data-stream="Humanities"]');
    await page1.click("#startBtn");

    // Screen 1: Interests (art, media = 3, others = 0)
    await page1.waitForSelector("#interestList");
    const intItems = await page1.$$("#interestList .seg");
    for (const seg of intItems) {
      const id = await seg.getAttribute("data-id");
      const val = (id === "art" || id === "media") ? "3" : "0";
      await seg.$(`button[data-v="${val}"]`).then(b => b.click());
    }
    await page1.click("#toSkillsBtn");

    // Screen 2: Skills (creative = 3, others = 0)
    await page1.waitForSelector("#skillList");
    const skillItems = await page1.$$("#skillList .seg");
    for (const seg of skillItems) {
      const id = await seg.getAttribute("data-id");
      const val = (id === "creative") ? "3" : "0";
      await seg.$(`button[data-v="${val}"]`).then(b => b.click());
    }
    await page1.click("#toScenariosBtn");

    // Screen 3: Scenarios (all option 1)
    await page1.waitForSelector("#scenarioList");
    const scenItems = await page1.$$(".scenario-opts");
    for (const s of scenItems) {
      const opts = await s.$$(".scenario-opt");
      await opts[1].click();
    }
    await page1.click("#toGateBtn");

    // Screen 4: Results
    await page1.waitForSelector("#topCourseName");
    const topCourse1 = await page1.textContent("#topCourseName");
    const topPct1 = await page1.textContent("#topCoursePct");
    console.log(`Archetype 1 Top Match: ${topCourse1} (${topPct1})`);

    // High spread (17 > 15) -> AI note card should remain hidden
    const isAiCardVisible1 = await page1.isVisible("#aiNoteCard");
    console.log(`Archetype 1 AI Card Visible: ${isAiCardVisible1} (Expected: false)`);
    if (isAiCardVisible1) {
      throw new Error("FAIL: AI note card should be hidden when spread > 15!");
    }

    // Wait for submission request to complete
    await page1.waitForTimeout(1000);
    await context1.close();

    // ---------------------------------------------------------
    // ARCHETYPE 2: Ambiguous Case (Spread <= 15, AI Card shown, Consent A + B)
    // ---------------------------------------------------------
    console.log("\n--- Testing Archetype 2 (Ambiguous Case, Spread <= 15, Consent A + B) ---");
    const context2 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page2 = await context2.newPage();

    page2.on("request", (req) => {
      const u = req.url();
      networkLog.push(`[REQ] ${req.method()} ${u}`);
      try {
        const parsed = new URL(u);
        if (parsed.hostname !== "127.0.0.1" && parsed.hostname !== "localhost") {
          console.error("LEAKED EXTERNAL REQUEST:", u);
          leakedExternal = true;
        }
      } catch (e) {}
    });

    page2.on("response", (res) => {
      networkLog.push(`[RES] ${res.status()} ${res.url()}`);
    });

    await page2.goto("http://127.0.0.1:8787/");
    await page2.click('button[data-stream="Commerce"]');
    await page2.click("#startBtn");

    // Screen 1: All 2s
    await page2.waitForSelector("#interestList");
    for (const seg of await page2.$$("#interestList .seg")) {
      await seg.$('button[data-v="2"]').then(b => b.click());
    }
    await page2.click("#toSkillsBtn");

    // Screen 2: All 2s
    await page2.waitForSelector("#skillList");
    for (const seg of await page2.$$("#skillList .seg")) {
      await seg.$('button[data-v="2"]').then(b => b.click());
    }
    await page2.click("#toScenariosBtn");

    // Screen 3: All option 0
    await page2.waitForSelector("#scenarioList");
    for (const s of await page2.$$(".scenario-opts")) {
      const opts = await s.$$(".scenario-opt");
      await opts[0].click();
    }
    await page2.click("#toGateBtn");

    // Screen 4: Results
    await page2.waitForSelector("#topCourseName");
    const topCourse2 = await page2.textContent("#topCourseName");
    const topPct2 = await page2.textContent("#topCoursePct");
    console.log(`Archetype 2 Top Match: ${topCourse2} (${topPct2})`);

    // Ambiguous spread -> AI note card should become visible
    await page2.waitForSelector("#aiNoteCard", { state: "visible", timeout: 5000 });
    // Wait for note content to update from skeleton to text
    await page2.waitForFunction(() => {
      const el = document.getElementById("aiNoteContent");
      return el && el.textContent.includes("[Prototype — sample AI note]");
    }, { timeout: 5000 });

    const noteText = await page2.textContent("#aiNoteContent");
    console.log("Mock AI Note received:\n", noteText.trim());

    // Screenshot AI card
    const aiCardShot = path.join(EVIDENCE_DIR, "HANDOFF-02-results-ai-card.png");
    await page2.locator("#aiNoteCard").screenshot({ path: aiCardShot });
    console.log(`Saved screenshot: ${aiCardShot}`);

    // Fill consent form (Consent A + Consent B)
    await page2.fill("#leadName", "Thomas Joseph");
    await page2.fill("#leadPhone", "9847123456");
    await page2.fill("#leadDistrict", "Kottayam");
    await page2.click("#consentReport"); // Tick Consent A
    await page2.click("#consentContact"); // Tick Consent B
    await page2.click("#submitLeadBtn");

    await page2.waitForSelector("#leadStatusMsg", { state: "visible" });
    const statusMsg = await page2.textContent("#leadStatusMsg");
    console.log(`Lead submission status: ${statusMsg.trim()}`);

    await page2.waitForTimeout(1000);
    await context2.close();

    // ---------------------------------------------------------
    // ARCHETYPE 3: Mobile Viewport 375x812 (Humanities / VC, Consent A only)
    // ---------------------------------------------------------
    console.log("\n--- Testing Archetype 3 (Mobile Viewport 375x812, Consent A only) ---");
    const context3 = await browser.newContext({
      viewport: { width: 375, height: 812 },
      isMobile: true,
      hasTouch: true
    });
    const page3 = await context3.newPage();

    page3.on("request", (req) => {
      const u = req.url();
      networkLog.push(`[REQ] ${req.method()} ${u}`);
      try {
        const parsed = new URL(u);
        if (parsed.hostname !== "127.0.0.1" && parsed.hostname !== "localhost") {
          console.error("LEAKED EXTERNAL REQUEST:", u);
          leakedExternal = true;
        }
      } catch (e) {}
    });

    page3.on("response", (res) => {
      networkLog.push(`[RES] ${res.status()} ${res.url()}`);
    });

    await page3.goto("http://127.0.0.1:8787/");
    await page3.click('button[data-stream="Science"]');
    await page3.click("#startBtn");

    // Screen 1: numbers, tech, research = 3, others = 0
    await page3.waitForSelector("#interestList");
    for (const seg of await page3.$$("#interestList .seg")) {
      const id = await seg.getAttribute("data-id");
      const val = (id === "numbers" || id === "tech" || id === "research") ? "3" : "0";
      await seg.$(`button[data-v="${val}"]`).then(b => b.click());
    }
    await page3.click("#toSkillsBtn");

    // Screen 2: logic, code, curiosity = 3, others = 0
    await page3.waitForSelector("#skillList");
    for (const seg of await page3.$$("#skillList .seg")) {
      const id = await seg.getAttribute("data-id");
      const val = (id === "logic" || id === "code" || id === "curiosity") ? "3" : "0";
      await seg.$(`button[data-v="${val}"]`).then(b => b.click());
    }
    await page3.click("#toScenariosBtn");

    // Screen 3: option 0
    await page3.waitForSelector("#scenarioList");
    for (const s of await page3.$$(".scenario-opts")) {
      const opts = await s.$$(".scenario-opt");
      await opts[0].click();
    }
    await page3.click("#toGateBtn");

    // Screen 4: Results
    await page3.waitForSelector("#topCourseName");
    const topCourse3 = await page3.textContent("#topCourseName");
    console.log(`Archetype 3 Top Match: ${topCourse3}`);

    // Fill Consent A only
    await page3.fill("#leadName", "Maya R");
    await page3.fill("#leadPhone", "9847654321");
    await page3.fill("#leadDistrict", "Ernakulam");
    await page3.click("#consentReport");
    // Leave consentContact unchecked

    // Screenshot mobile contact form
    const mobileFormShot = path.join(EVIDENCE_DIR, "HANDOFF-02-contact-form-mobile.png");
    await page3.locator("#reportCard").screenshot({ path: mobileFormShot });
    console.log(`Saved screenshot: ${mobileFormShot}`);

    await page3.click("#submitLeadBtn");
    await page3.waitForSelector("#leadStatusMsg", { state: "visible" });
    await page3.waitForTimeout(1000);
    await context3.close();

    // ---------------------------------------------------------
    // ADMIN DASHBOARD: http://127.0.0.1:8787/admin
    // ---------------------------------------------------------
    console.log("\n--- Testing Admin Dashboard ---");
    const contextAdmin = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const pageAdmin = await contextAdmin.newPage();

    pageAdmin.on("request", (req) => {
      networkLog.push(`[REQ] ${req.method()} ${req.url()}`);
    });

    await pageAdmin.goto("http://127.0.0.1:8787/admin");
    await pageAdmin.waitForSelector("#totalSubmissions");
    // Wait until totalSubmissions is at least 3
    await pageAdmin.waitForFunction(() => {
      const el = document.getElementById("totalSubmissions");
      return el && parseInt(el.textContent, 10) >= 3;
    }, { timeout: 5000 });

    const totalSubs = await pageAdmin.textContent("#totalSubmissions");
    const bvmShare = await pageAdmin.textContent("#bvmShare");
    const consentRates = await pageAdmin.textContent("#consentRates");
    const ambiguityRate = await pageAdmin.textContent("#ambiguityRate");
    const aiCalls = await pageAdmin.textContent("#aiCallsToday");
    const aiSpend = await pageAdmin.textContent("#aiSpendInr");

    console.log("Admin Dashboard Metrics:");
    console.log(`- Total Submissions: ${totalSubs}`);
    console.log(`- BVM Share: ${bvmShare}`);
    console.log(`- Consent Rates: ${consentRates}`);
    console.log(`- Ambiguity Rate: ${ambiguityRate}`);
    console.log(`- AI Calls Today: ${aiCalls}`);
    console.log(`- AI Spend: ${aiSpend}`);

    const adminShot = path.join(EVIDENCE_DIR, "HANDOFF-02-admin.png");
    await pageAdmin.screenshot({ path: adminShot, fullPage: true });
    console.log(`Saved screenshot: ${adminShot}`);

    await contextAdmin.close();

    // ---------------------------------------------------------
    // WRITE EVIDENCE FILES
    // ---------------------------------------------------------
    console.log("\n--- Writing Evidence Files ---");
    // 1. Network Log
    const networkLogFile = path.join(EVIDENCE_DIR, "HANDOFF-02-network.txt");
    fs.writeFileSync(networkLogFile, networkLog.join("\n"), "utf8");
    console.log(`Saved network log: ${networkLogFile} (${networkLog.length} requests/responses)`);
    if (leakedExternal) {
      throw new Error("FAIL: External network request was made during testing!");
    } else {
      console.log("SUCCESS: 100% of network traffic stayed on 127.0.0.1 / localhost.");
    }

    // 2. CSV Data Sample
    const dataSampleFile = path.join(EVIDENCE_DIR, "HANDOFF-02-local-data-sample.txt");
    const respCsv = fs.readFileSync(path.join(DATA_DIR, "Responses.csv"), "utf8");
    const contCsv = fs.readFileSync(path.join(DATA_DIR, "Contacts.csv"), "utf8");
    const propJson = fs.readFileSync(path.join(DATA_DIR, "properties.json"), "utf8");

    const sampleContent = [
      "=== local/data/Responses.csv ===",
      respCsv,
      "",
      "=== local/data/Contacts.csv ===",
      contCsv,
      "",
      "=== local/data/properties.json ===",
      propJson
    ].join("\n");

    fs.writeFileSync(dataSampleFile, sampleContent, "utf8");
    console.log(`Saved data sample: ${dataSampleFile}`);

    // Verify Row 1 has no contact data
    const respLines = respCsv.trim().split("\n");
    const contLines = contCsv.trim().split("\n");
    console.log(`Responses rows: ${respLines.length - 1}, Contacts rows: ${contLines.length - 1}`);

    // Assertions on saved rows:
    // Row 1 (Science / AIML) had consent_report = false -> Contacts rows should NOT contain Row 1 submission_id
    const row1SubId = respLines[1].split(",")[1].replace(/"/g, "");
    if (contCsv.includes(row1SubId)) {
      throw new Error(`FAIL: Row 1 (${row1SubId}) with no consent found in Contacts.csv!`);
    }

    // Row 2 (Thomas Joseph, Consent A+B) should be NEW in Contacts
    if (!contCsv.includes("Thomas Joseph") || !contCsv.includes("NEW")) {
      throw new Error("FAIL: Row 2 (Thomas Joseph) not properly saved with NEW outreach status!");
    }

    // Row 3 (Maya R, Consent A only) should be DO_NOT_CONTACT in Contacts
    if (!contCsv.includes("Maya R") || !contCsv.includes("DO_NOT_CONTACT")) {
      throw new Error("FAIL: Row 3 (Maya R) not properly saved with DO_NOT_CONTACT outreach status!");
    }

    console.log("All data model assertions PASSED!");

  } finally {
    await browser.close();
    await new Promise((resolve) => app.close(resolve));
    console.log("Server closed.");
  }
}

run().catch((err) => {
  console.error("E2E Test Failed:", err);
  process.exit(1);
});
