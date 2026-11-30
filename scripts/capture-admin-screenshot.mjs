// scripts/capture-admin-screenshot.mjs — Capture admin dashboard screenshot using Playwright
import { chromium } from "playwright";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

async function main() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 1200 }
  });
  const page = await context.newPage();

  console.log("Navigating to http://localhost:8787/admin...");
  await page.goto("http://localhost:8787/admin", { waitUntil: "networkidle" });

  // Check the synthetic data toggle
  const toggle = page.locator("#syntheticToggle");
  await toggle.check();

  // Wait for the tables to update with data
  await page.waitForTimeout(1000);

  const outPath = path.join(ROOT_DIR, "handoffs", "evidence", "HANDOFF-12-admin.png");
  await page.screenshot({ path: outPath, fullPage: true });
  console.log("Saved admin screenshot to:", outPath);

  await browser.close();
}

main().catch(err => {
  console.error("Screenshot capture failed:", err);
  process.exit(1);
});
