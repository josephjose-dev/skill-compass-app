// scripts/check-eligibility-links.js — Polite link checker for Quiz v2 eligibility sources
// Rule W11: read-only, public pages only, >= 3s between requests
// Node 18+ (zero npm dependencies: uses global fetch)

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const catalogPath = path.join(root, 'catalog.js');
const eligibilityMdPath = path.join(root, 'docs', 'quiz-v2', 'ELIGIBILITY.md');
const evidencePath = path.join(root, 'handoffs', 'evidence', 'HANDOFF-12-eligibility-links.txt');

const urls = new Set();

// 1. Collect from catalog.js
if (fs.existsSync(catalogPath)) {
  const catalog = require(catalogPath);
  const courses = catalog.COURSES || [];
  courses.forEach(c => {
    if (c.eligibilitySource && c.eligibilitySource.startsWith('http')) {
      urls.add(c.eligibilitySource);
    }
  });
}

// 2. Collect from docs/quiz-v2/ELIGIBILITY.md
if (fs.existsSync(eligibilityMdPath)) {
  const content = fs.readFileSync(eligibilityMdPath, 'utf8');
  const linkRegex = /\[.*?\]\((https?:\/\/[^\s\)]+)\)/g;
  let match;
  while ((match = linkRegex.exec(content)) !== null) {
    urls.add(match[1]);
  }
}

const urlList = Array.from(urls).sort();
console.log(`Found ${urlList.length} unique eligibility URLs to verify.`);

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function checkUrl(url) {
  const timestamp = new Date().toISOString();
  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 (BVM-Skill-Compass; admissions-tech)',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(15000)
    });
    const contentType = resp.headers.get('content-type') || 'unknown';
    const logLine = `[${timestamp}] GET ${url} -> HTTP ${resp.status} ${resp.statusText} (${contentType})`;
    console.log(logLine);
    return { ok: resp.status === 200, status: resp.status, logLine };
  } catch (err) {
    const logLine = `[${timestamp}] GET ${url} -> ERROR: ${err.message}`;
    console.error(logLine);
    return { ok: false, status: 0, logLine };
  }
}

async function run() {
  const startTime = Date.now();
  let failures = 0;
  const logs = [];
  logs.push(`=== BVM SKILL COMPASS ELIGIBILITY LINK VERIFICATION ===`);
  logs.push(`Timestamp: ${new Date().toISOString()}`);
  logs.push(`Total Unique URLs to check: ${urlList.length}\n`);

  for (let i = 0; i < urlList.length; i++) {
    if (i > 0) {
      await sleep(3000); // 3000ms delay between consecutive requests (Rule W11)
    }
    const res = await checkUrl(urlList[i]);
    logs.push(res.logLine);
    if (!res.ok) {
      failures++;
    }
  }

  const durationSec = ((Date.now() - startTime) / 1000).toFixed(1);
  const summaryLine = `\nLink check complete in ${durationSec}s. ${urlList.length - failures}/${urlList.length} links passed.`;
  console.log(summaryLine);
  logs.push(summaryLine);

  if (failures > 0) {
    const failMsg = `FAILED: ${failures} link(s) returned non-200 or errored.`;
    console.error(failMsg);
    logs.push(failMsg);
  } else {
    const successMsg = `SUCCESS: All ${urlList.length} links returned HTTP 200.`;
    console.log(successMsg);
    logs.push(successMsg);
  }

  fs.mkdirSync(path.dirname(evidencePath), { recursive: true });
  fs.writeFileSync(evidencePath, logs.join('\n') + '\n', 'utf8');
  console.log(`Saved evidence to: ${evidencePath}`);

  if (failures > 0) {
    process.exit(1);
  }
}

run();
