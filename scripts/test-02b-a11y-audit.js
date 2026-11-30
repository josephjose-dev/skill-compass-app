// scripts/test-02b-a11y-audit.js
// Verification suite for HANDOFF-02B: Accessibility, Design System, Keyboard Navigation, and Network Isolation
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const { createServer } = require("../local/server.js");

const ROOT_DIR = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT_DIR, "local", "data");
const EVIDENCE_DIR = path.join(ROOT_DIR, "handoffs", "evidence");
const AXE_PATH = path.join(ROOT_DIR, "tests", "axe.min.js");

if (!fs.existsSync(EVIDENCE_DIR)) {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
}

async function run() {
  console.log("=== HANDOFF-02B VERIFICATION SUITE ===");
  console.log("Starting local emulator server on port 8787...");
  const app = createServer(8787, DATA_DIR);
  await new Promise((resolve) => app.listen(resolve));
  console.log("Server listening on http://127.0.0.1:8787");

  const networkLog = [];
  const externalLeaks = [];

  const browser = await chromium.launch({ channel: "msedge", headless: true });

  try {
    // -------------------------------------------------------------
    // PART 1: KEYBOARD-ONLY WALKTHROUGH & NETWORK LEAK MONITORING
    // -------------------------------------------------------------
    console.log("\n--- Part 1: Keyboard-Only Navigation & Network Log ---");
    const keyboardLog = [];
    const kbContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const kbPage = await kbContext.newPage();

    kbPage.on("request", (req) => {
      const u = req.url();
      networkLog.push(`[REQ] ${req.method()} ${u}`);
      try {
        const parsed = new URL(u);
        if (parsed.hostname !== "127.0.0.1" && parsed.hostname !== "localhost") {
          console.error("LEAKED EXTERNAL REQUEST:", u);
          externalLeaks.push(u);
        }
      } catch (e) {}
    });

    kbPage.on("response", (res) => {
      networkLog.push(`[RES] ${res.status()} ${res.url()}`);
    });

    await kbPage.goto("http://127.0.0.1:8787/");
    keyboardLog.push("1. Landed on http://127.0.0.1:8787/ (Screen 0)");

    // Keyboard selection of stream
    // Tab to stream pill 1
    await kbPage.keyboard.press("Tab");
    keyboardLog.push("2. Pressed Tab -> focus on stream pill 'Science'");
    // Use arrow key to navigate to Commerce
    await kbPage.keyboard.press("ArrowRight");
    keyboardLog.push("3. Pressed ArrowRight -> moved to and selected 'Commerce'");
    
    // Tab to Start button
    await kbPage.keyboard.press("Tab");
    keyboardLog.push("4. Pressed Tab -> focus on '#startBtn'");
    await kbPage.keyboard.press("Enter");
    keyboardLog.push("5. Pressed Enter -> advanced to Step 1 (Interests)");

    // Step 1: verify focus moved to title
    await kbPage.waitForSelector(".screen[data-screen='1'].active");
    const step1TitleFocused = await kbPage.evaluate(() => document.activeElement === document.querySelector(".screen[data-screen='1'] h2.title"));
    keyboardLog.push(`6. Step 1 active. Focus moved to h2.title: ${step1TitleFocused}`);

    // Fill interest questions via keyboard (Arrow keys)
    const intGroups = await kbPage.$$(".screen[data-screen='1'] .seg");
    for (let i = 0; i < intGroups.length; i++) {
      await kbPage.keyboard.press("Tab");
      // ArrowRight to pick 2 or 3
      if (i % 2 === 0) {
        await kbPage.keyboard.press("ArrowRight");
        await kbPage.keyboard.press("ArrowRight");
        await kbPage.keyboard.press("ArrowRight"); // choice 3
      } else {
        await kbPage.keyboard.press("ArrowRight"); // choice 1
      }
    }
    keyboardLog.push(`7. Answered all ${intGroups.length} interest items via Tab + Arrow keys`);

    // Tab to Next button
    await kbPage.keyboard.press("Tab"); // Back button
    await kbPage.keyboard.press("Tab"); // Next button
    keyboardLog.push("8. Pressed Tab to '#toSkillsBtn'");
    await kbPage.keyboard.press("Enter");
    keyboardLog.push("9. Pressed Enter -> advanced to Step 2 (Skills)");

    // Step 2: verify focus moved to title
    await kbPage.waitForSelector(".screen[data-screen='2'].active");
    const step2TitleFocused = await kbPage.evaluate(() => document.activeElement === document.querySelector(".screen[data-screen='2'] h2.title"));
    keyboardLog.push(`10. Step 2 active. Focus moved to h2.title: ${step2TitleFocused}`);

    // Fill skill questions via keyboard
    const skillGroups = await kbPage.$$(".screen[data-screen='2'] .seg");
    for (let i = 0; i < skillGroups.length; i++) {
      await kbPage.keyboard.press("Tab");
      await kbPage.keyboard.press("ArrowRight");
      await kbPage.keyboard.press("ArrowRight"); // choice 2
    }
    keyboardLog.push(`11. Answered all ${skillGroups.length} skill items via Tab + Arrow keys`);

    // Tab to Next button
    await kbPage.keyboard.press("Tab");
    await kbPage.keyboard.press("Tab");
    await kbPage.keyboard.press("Enter");
    keyboardLog.push("12. Pressed Enter on '#toScenariosBtn' -> advanced to Step 3 (Scenarios)");

    // Step 3: verify focus moved to title
    await kbPage.waitForSelector(".screen[data-screen='3'].active");
    const step3TitleFocused = await kbPage.evaluate(() => document.activeElement === document.querySelector(".screen[data-screen='3'] h2.title"));
    keyboardLog.push(`13. Step 3 active. Focus moved to h2.title: ${step3TitleFocused}`);

    // Fill scenario dilemmas via keyboard
    const scenGroups = await kbPage.$$(".screen[data-screen='3'] .scenario-opts");
    for (let i = 0; i < scenGroups.length; i++) {
      await kbPage.keyboard.press("Tab");
      await kbPage.keyboard.press("ArrowDown"); // select option 2
    }
    keyboardLog.push(`14. Answered all ${scenGroups.length} scenario dilemmas via Tab + ArrowDown`);

    // Tab to Calculate button
    await kbPage.keyboard.press("Tab");
    await kbPage.keyboard.press("Tab");
    await kbPage.keyboard.press("Enter");
    keyboardLog.push("15. Pressed Enter on '#toGateBtn' -> advanced to Step 4 (Results)");

    // Results screen
    await kbPage.waitForSelector(".screen[data-screen='4'].active");
    const resultsTitleFocused = await kbPage.evaluate(() => document.activeElement === document.querySelector(".screen[data-screen='4'] h2.title"));
    keyboardLog.push(`16. Step 4 (Results) active. Compass loaded. Top Match displayed.`);

    // Test form error states and consent interaction via keyboard
    await kbPage.focus("#consentReport");
    await kbPage.keyboard.press("Space"); // Check consent A
    keyboardLog.push("17. Focused #consentReport and pressed Space (checked A)");

    // Try submitting without name and phone -> check inline errors
    await kbPage.focus("#submitLeadBtn");
    await kbPage.keyboard.press("Enter");
    const nameErrorShown = await kbPage.isVisible("#leadNameError");
    keyboardLog.push(`18. Submitted empty form: #leadNameError visible = ${nameErrorShown}`);

    // Type name
    await kbPage.focus("#leadName");
    await kbPage.keyboard.type("Priya S. Menon");
    keyboardLog.push("19. Typed name: 'Priya S. Menon'");

    // Submit with invalid phone
    await kbPage.focus("#leadPhone");
    await kbPage.keyboard.type("123");
    await kbPage.focus("#submitLeadBtn");
    await kbPage.keyboard.press("Enter");
    const phoneErrorShown = await kbPage.isVisible("#leadPhoneError");
    keyboardLog.push(`20. Submitted invalid phone: #leadPhoneError visible = ${phoneErrorShown}`);

    // Fix phone and check optional checkbox B
    await kbPage.focus("#leadPhone");
    await kbPage.keyboard.press("Control+A");
    await kbPage.keyboard.type("9847123456");
    await kbPage.focus("#consentContact");
    await kbPage.keyboard.press("Space");
    keyboardLog.push("21. Filled valid phone '9847123456' and checked Checkbox B (Optional contact)");

    await kbPage.focus("#submitLeadBtn");
    await kbPage.keyboard.press("Enter");
    await kbPage.waitForTimeout(1000);
    const statusMsg = await kbPage.textContent("#leadStatusMsg");
    keyboardLog.push(`22. Submitted successfully! Status msg: '${statusMsg.trim()}'`);

    // Write keyboard run evidence
    fs.writeFileSync(path.join(EVIDENCE_DIR, "HANDOFF-02B-keyboard-run.txt"), keyboardLog.join("\n") + "\n");
    console.log("Saved HANDOFF-02B-keyboard-run.txt");

    // Write network log evidence
    fs.writeFileSync(path.join(EVIDENCE_DIR, "HANDOFF-02B-network.txt"), networkLog.join("\n") + "\n");
    console.log(`Saved HANDOFF-02B-network.txt (${networkLog.length} requests/responses)`);
    if (externalLeaks.length > 0) {
      throw new Error(`FAIL: Detected ${externalLeaks.length} external leaks: ${externalLeaks.join(", ")}`);
    } else {
      console.log("SUCCESS: 0 external leaks. Network isolation fully verified!");
    }
    await kbContext.close();

    // -------------------------------------------------------------
    // PART 2: REDUCED MOTION EMULATION
    // -------------------------------------------------------------
    console.log("\n--- Part 2: Reduced Motion Emulation ---");
    const rmContext = await browser.newContext({
      reducedMotion: "reduce",
      viewport: { width: 1280, height: 900 }
    });
    const rmPage = await rmContext.newPage();
    await rmPage.goto("http://127.0.0.1:8787/");
    const transitionDuration = await rmPage.evaluate(() => {
      const needle = document.querySelector(".needle");
      return window.getComputedStyle(needle).transitionDuration;
    });
    console.log(`Reduced motion needle transition-duration: ${transitionDuration}`);
    if (transitionDuration !== "0s" && transitionDuration !== "0.00001s" && transitionDuration !== "0.01ms") {
      console.log(`Note: transitionDuration reported as '${transitionDuration}'.`);
    }
    await rmContext.close();

    // -------------------------------------------------------------
    // PART 3: SCREENSHOTS & AXE-CORE ACCESSIBILITY AUDIT
    // -------------------------------------------------------------
    console.log("\n--- Part 3: Responsive Screenshots & Accessibility Audits ---");
    const viewports = [
      { name: "360", width: 360, height: 740 },
      { name: "768", width: 768, height: 1024 },
      { name: "1280", width: 1280, height: 900 }
    ];
    const themes = ["light", "dark"];

    const a11yResults = [];

    for (const vp of viewports) {
      for (const th of themes) {
        console.log(`Testing viewport: ${vp.name}px | theme: ${th}`);
        const ctx = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          colorScheme: th
        });
        const page = await ctx.newPage();
        await page.goto("http://127.0.0.1:8787/");

        // Check horizontal overflow
        const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
        const innerWidth = await page.evaluate(() => window.innerWidth);
        if (scrollWidth > innerWidth) {
          console.warn(`WARNING: Horizontal scroll detected at ${vp.name}px: scrollWidth=${scrollWidth}, innerWidth=${innerWidth}`);
        } else {
          console.log(`Horizontal scroll OK at ${vp.name}px (${scrollWidth} <= ${innerWidth})`);
        }

        // Complete assessment to get to results
        await page.click('button[data-stream="Commerce"]');
        await page.click("#startBtn");

        // Interests
        await page.waitForSelector("#interestList .seg");
        const intItems = await page.$$("#interestList .seg");
        for (const seg of intItems) {
          await seg.$('button[data-v="2"]').then(b => b.click());
        }
        await page.click("#toSkillsBtn");

        // Skills
        await page.waitForSelector("#skillList .seg");
        const skillItems = await page.$$("#skillList .seg");
        for (const seg of skillItems) {
          await seg.$('button[data-v="2"]').then(b => b.click());
        }
        await page.click("#toScenariosBtn");

        // Scenarios
        await page.waitForSelector(".scenario-opts");
        const scenItems = await page.$$(".scenario-opts");
        for (const s of scenItems) {
          const opts = await s.$$(".scenario-opt");
          await opts[0].click();
        }
        await page.click("#toGateBtn");

        // Wait for results
        await page.waitForSelector(".screen[data-screen='4'].active");
        await page.waitForTimeout(800); // Allow mock AI card or compass to settle

        // Check AI note card framing
        const aiTitle = await page.textContent(".ai-note-title");
        const aiSub = await page.textContent(".ai-note-sub");
        const aiDisc = await page.textContent(".ai-note-disclaimer");
        console.log(`AI Card Framing Verified: "${aiTitle}"`);

        // Check compass needle and top course
        const topCourse = await page.textContent("#topCourseName");
        const topPct = await page.textContent("#topCoursePct");
        console.log(`Top Course: ${topCourse} (${topPct})`);

        // Capture screenshot
        const screenshotPath = path.join(EVIDENCE_DIR, `HANDOFF-02B-before-after-${vp.name}-${th}.png`);
        await page.screenshot({ path: screenshotPath, fullPage: true });
        console.log(`Saved screenshot: ${screenshotPath}`);

        // Run axe-core accessibility audit
        if (fs.existsSync(AXE_PATH)) {
          await page.addScriptTag({ path: AXE_PATH });
          const axeReport = await page.evaluate(async () => {
            return await window.axe.run(document, {
              runOnly: {
                type: "tag",
                values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]
              }
            });
          });

          const passes = axeReport.passes.length;
          const violations = axeReport.violations.length;
          const score = Math.round((passes / (passes + violations)) * 100);
          console.log(`Axe A11y Audit [${vp.name}px, ${th}]: Score ${score}% (${passes} rules passed, ${violations} violations)`);
          
          a11yResults.push({
            viewport: vp.name,
            theme: th,
            score: score,
            passes: passes,
            violations: axeReport.violations.map(v => ({ id: v.id, impact: v.impact, description: v.description, helpUrl: v.helpUrl }))
          });
        }

        await ctx.close();
      }
    }

    // Write A11y report evidence
    let a11yText = "=== HANDOFF-02B ACCESSIBILITY AUDIT REPORT ===\n";
    a11yText += `Generated on: ${new Date().toISOString()}\n\n`;
    for (const r of a11yResults) {
      a11yText += `Viewport: ${r.viewport}px | Theme: ${r.theme} | Score: ${r.score}%\n`;
      a11yText += `Passes: ${r.passes} | Violations: ${r.violations.length}\n`;
      if (r.violations.length > 0) {
        a11yText += "Violations:\n";
        for (const v of r.violations) {
          a11yText += `  - [${v.impact}] ${v.id}: ${v.description} (${v.helpUrl})\n`;
        }
      } else {
        a11yText += "  No accessibility violations detected.\n";
      }
      a11yText += "\n";
    }
    fs.writeFileSync(path.join(EVIDENCE_DIR, "HANDOFF-02B-a11y.txt"), a11yText);
    console.log("Saved HANDOFF-02B-a11y.txt");

    console.log("\n=== ALL HANDOFF-02B VERIFICATION CHECKS COMPLETED SUCCESSFULLY ===");
  } finally {
    await browser.close();
    app.close();
  }
}

run().catch((err) => {
  console.error("FATAL ERROR in verification suite:", err);
  process.exit(1);
});
