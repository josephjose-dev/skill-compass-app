// scripts/check-bvm-links.js — Polite link checker for BVM offerings
// Rule W11: read-only, public pages only, 3s between requests
// Node 18+ (zero npm dependencies: uses global fetch)

const fs = require("node:fs");
const path = require("node:path");

const offeringsPath = path.join(__dirname, "..", "bvm-offerings.js");
if (!fs.existsSync(offeringsPath)) {
  console.error("Error: bvm-offerings.js not found. Run 'npm run sync' first.");
  process.exit(1);
}

const offerings = require(offeringsPath);

// Collect all unique URLs from bvm-offerings.js
const urls = new Set();

function extractUrls(obj) {
  if (!obj || typeof obj !== "object") return;
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    if (key === "url" && typeof val === "string" && val.startsWith("http")) {
      urls.add(val);
    } else if (typeof val === "object") {
      extractUrls(val);
    }
  }
}

extractUrls(offerings);

const urlList = Array.from(urls);
console.log(`Found ${urlList.length} unique URLs in bvm-offerings.js to verify.`);

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function checkUrl(url) {
  const timestamp = new Date().toISOString();
  try {
    const resp = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": "BVM-Skill-Compass-LinkChecker/1.0 (+https://bvmcollege.com; admissions-tech)"
      },
      redirect: "follow"
    });
    console.log(`[${timestamp}] GET ${url} -> HTTP ${resp.status} ${resp.statusText}`);
    return resp.status === 200;
  } catch (err) {
    console.error(`[${timestamp}] GET ${url} -> ERROR: ${err.message}`);
    return false;
  }
}

async function run() {
  const startTime = Date.now();
  let failures = 0;

  for (let i = 0; i < urlList.length; i++) {
    if (i > 0) {
      // 3000ms delay between consecutive requests
      await sleep(3000);
    }
    const ok = await checkUrl(urlList[i]);
    if (!ok) {
      failures++;
    }
  }

  const durationSec = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`\nLink check complete in ${durationSec}s. ${urlList.length - failures}/${urlList.length} links passed.`);

  if (failures > 0) {
    console.error(`FAILED: ${failures} link(s) returned non-200 or errored.`);
    process.exit(1);
  } else {
    console.log("SUCCESS: All links returned HTTP 200.");
  }
}

run();
