// scripts/deploy-demo.mjs — Secure deployment helper for Netlify DEMO
// Adheres strictly to Rule P4, W2, and HANDOFF-03 key handling rules:
// The Gemini key is NEVER printed, logged, or placed in git/chat.

import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const PROPS_PATH = path.join(ROOT_DIR, "local", "data", "properties.json");

// 1. Verify build
console.log("==> Building dist/...");
execFileSync(process.execPath, [path.join(ROOT_DIR, "scripts", "build-dist.js")], { stdio: "inherit" });

// 2. Read key securely from local/data/properties.json (never printed or logged)
let geminiKey = "";
if (fs.existsSync(PROPS_PATH)) {
  try {
    const props = JSON.parse(fs.readFileSync(PROPS_PATH, "utf8"));
    geminiKey = props.GEMINI_API_KEY || "";
  } catch (e) {}
}

if (!geminiKey && process.env.GEMINI_API_KEY) {
  geminiKey = process.env.GEMINI_API_KEY;
}

const keyPrefix = (geminiKey && geminiKey.length >= 8) ? geminiKey.slice(0, 8) : "";

// Redactor function: removes full key and its 8-char prefix from any output
function redact(text) {
  if (!text) return "";
  let out = String(text);
  if (geminiKey) {
    out = out.split(geminiKey).join("[REDACTED_API_KEY]");
  }
  if (keyPrefix) {
    out = out.split(keyPrefix).join("[REDACTED_PREFIX]");
  }
  return out;
}

// 3. Target site configuration
let siteId = process.env.NETLIFY_SITE_ID || "";
let teamSlug = process.env.NETLIFY_TEAM_SLUG || "";

if (!siteId) {
  console.log("==> Checking Netlify login status...");
  const statusCheck = spawnSync("npx", ["netlify", "status"], { encoding: "utf8", shell: true, timeout: 15000 });
  if (statusCheck.stdout && statusCheck.stdout.includes("Not logged in")) {
    console.error("\n[ACTION REQUIRED] You are not logged in to Netlify.");
    console.error("Please run `npx netlify login` in your terminal to authenticate your personal Netlify account.\n");
    process.exit(1);
  }

  console.log("==> Checking available Netlify sites...");
  try {
    const sitesListRes = spawnSync("npx", ["netlify", "sites:list", "--json"], { encoding: "utf8", shell: true, timeout: 20000 });
    if (sitesListRes.stdout) {
      const sites = JSON.parse(sitesListRes.stdout);
      if (Array.isArray(sites)) {
        const found = sites.find(s => s.name === "bvm-skill-compass-demo") || sites.find(s => s.name === "bvmskillcompass");
        if (found) {
          siteId = found.id || found.site_id;
          console.log(`Found target Netlify site: ${found.name} (${siteId})`);
        }
        if (sites.length > 0 && sites[0].account_slug) {
          teamSlug = sites[0].account_slug;
        }
      }
    }
  } catch (e) {}
} else {
  console.log(`Using target Netlify site: ${siteId}`);
}

// 5. Deploy (Draft deploy by default; --prod only when explicitly passed)
const isProd = process.argv.includes("--prod");
console.log(isProd ? "==> Deploying to PRODUCTION on Netlify (--prod)..." : "==> Deploying draft to Netlify...");
const deployArgs = [
  "netlify", "deploy",
  "--no-build",
  "--dir", "dist",
  "--functions", "netlify/functions",
  "--message", isProd ? "HANDOFF-15 prod" : "HANDOFF-15 draft",
  "--env", "ENV=DEMO",
  "--env", "GEMINI_MODE=live",
  "--env", "LIVE_NETWORK=1",
  "--env", "MAX_DAILY_GEMINI_CALLS=100",
  "--env", "MAX_TOTAL_SPEND_INR=200"
];

if (isProd) {
  deployArgs.push("--prod");
}

if (siteId) {
  deployArgs.push("--site", siteId);
} else {
  deployArgs.push("--site-name", "bvm-skill-compass-demo");
  if (teamSlug) deployArgs.push("--team", teamSlug);
}

if (geminiKey) {
  deployArgs.push("--secret-env", `GEMINI_API_KEY=${geminiKey}`);
}

const deployRes = spawnSync("npx", deployArgs, { encoding: "utf8", shell: true });

// Always redact output before printing
if (deployRes.stdout) {
  console.log(redact(deployRes.stdout));
}
if (deployRes.stderr) {
  console.error(redact(deployRes.stderr));
}

if (deployRes.status !== 0) {
  console.error(`Deploy process exited with code ${deployRes.status}`);
  process.exit(deployRes.status || 1);
}

// 6. Security verification: recursively walk directories and check for key prefix
if (keyPrefix) {
  console.log("==> Running security audit for key leaks across files...");

  function scanDirectory(dirPath) {
    if (!fs.existsSync(dirPath)) return 0;
    let leaks = 0;
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        leaks += scanDirectory(fullPath);
      } else if (entry.isFile()) {
        if (/\.(woff2|png|ico|jpg|jpeg|webp)$/i.test(entry.name)) continue;
        try {
          const content = fs.readFileSync(fullPath, "utf8");
          if (content.includes(keyPrefix)) {
            console.error(`FATAL: Key prefix detected in ${fullPath}!`);
            leaks++;
          }
        } catch (e) {}
      }
    }
    return leaks;
  }

  const dirsToScan = [
    path.join(ROOT_DIR, "dist"),
    path.join(ROOT_DIR, "netlify", "functions"),
    path.join(ROOT_DIR, "backend", "src")
  ];

  let totalLeaks = 0;
  for (const dir of dirsToScan) {
    totalLeaks += scanDirectory(dir);
  }

  if (totalLeaks > 0) {
    console.error(`Security audit FAILED: ${totalLeaks} leak(s) found!`);
    process.exit(1);
  }
  console.log("Security audit passed: 0 key occurrences found in scan.");
}
