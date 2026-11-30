// scripts/capture-handoff-05.js
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const ROOT_DIR = path.resolve(__dirname, "..");
const EVIDENCE_DIR = path.join(ROOT_DIR, "handoffs", "evidence");

if (!fs.existsSync(EVIDENCE_DIR)) {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
}

async function capture() {
  console.log("Launching browser to capture HANDOFF-05 evidence...");
  const browser = await chromium.launch({ channel: "msedge", headless: true });

  try {
    // 1. Capture /admin AI Performance Panel
    const contextAdmin = await browser.newContext({ viewport: { width: 1280, height: 1200 } });
    const pageAdmin = await contextAdmin.newPage();
    await pageAdmin.goto("http://127.0.0.1:8787/admin");
    await pageAdmin.waitForSelector("#aiDeliveredKpi");
    await pageAdmin.waitForTimeout(1000); // Allow render

    // Scroll to AI panel
    const aiPanel = await pageAdmin.locator("text=AI Counselor Note Performance").locator("xpath=ancestor::div[contains(@class, 'card')][1]");
    await aiPanel.scrollIntoViewIfNeeded();
    await pageAdmin.waitForTimeout(500);

    const adminPanelImgPath = path.join(EVIDENCE_DIR, "HANDOFF-05-admin-ai-panel.png");
    await aiPanel.screenshot({ path: adminPanelImgPath });
    console.log(`Saved screenshot: ${adminPanelImgPath}`);

    // 2. Capture AI Note Card with meta line on index.html
    const contextQuiz = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const pageQuiz = await contextQuiz.newPage();
    await pageQuiz.goto("http://127.0.0.1:8787/");

    // Step 0: Stream
    await pageQuiz.click('button[data-stream="Commerce"]');
    await pageQuiz.click("#startBtn");

    // Screen 1: Interests
    await pageQuiz.waitForSelector("#interestList");
    for (const seg of await pageQuiz.$$("#interestList .seg")) {
      const btn = await seg.$('button[data-v="2"]');
      if (btn) await btn.click();
    }
    await pageQuiz.click("#toSkillsBtn");

    // Screen 2: Skills
    await pageQuiz.waitForSelector("#skillList");
    for (const seg of await pageQuiz.$$("#skillList .seg")) {
      const btn = await seg.$('button[data-v="2"]');
      if (btn) await btn.click();
    }
    await pageQuiz.click("#toScenariosBtn");

    // Screen 3: Scenarios
    await pageQuiz.waitForSelector("#scenarioList");
    for (const s of await pageQuiz.$$(".scenario-opts")) {
      const opts = await s.$$(".scenario-opt");
      if (opts[0]) await opts[0].click();
    }
    await pageQuiz.click("#toGateBtn");

    // Screen 4: Results & AI Note Card
    await pageQuiz.waitForSelector("#aiNoteCard", { state: "visible", timeout: 10000 });
    console.log("Waiting for AI note and meta to render...");
    await pageQuiz.waitForSelector("#aiNoteMeta", { state: "visible", timeout: 30000 });
    await pageQuiz.waitForTimeout(1000);

    const metaText = await pageQuiz.textContent("#aiNoteMeta");
    console.log(`AI Card Meta Text: "${metaText}"`);

    const aiCard = await pageQuiz.$("#aiNoteCard");
    const aiCardImgPath = path.join(EVIDENCE_DIR, "HANDOFF-05-ai-card-meta.png");
    await aiCard.screenshot({ path: aiCardImgPath });
    console.log(`Saved screenshot: ${aiCardImgPath}`);

  } finally {
    await browser.close();
  }
}

capture().catch(err => {
  console.error("Capture error:", err);
  process.exit(1);
});
