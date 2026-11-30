#!/usr/bin/env node
// Manual liveness check for data/kerala-colleges.json officialUrl values. NOT part of `npm run check`
// (CI has no network). Run it by hand and again before every deploy: expired domains get bought and hijacked.
//   node scripts/check-college-urls.js [--apply] [--out report.json]
// --apply sets every failing officialUrl to null (the UI then falls back to `source`) and stamps
// officialUrlCheckedOn on every record.
const fs = require('node:fs');
const path = require('node:path');

const DATASET = path.join(__dirname, '..', 'data', 'kerala-colleges.json');
const TIMEOUT_MS = 10000;
const USER_AGENT = 'SkillCompassCollegeDataset/1.0 (link liveness check; see project README)';
const DNS_CODES = new Set(['ENOTFOUND', 'EAI_AGAIN', 'ENODATA']);
const SPAM = /\b(judi|slot\s*gacor|gacor|togel|aviator|casino|sbobet|slot\s*online|situs\s*slot|poker|betting|sportsbook|sex\s*video|porn|viagra)\b/i;
const GENERIC = new Set(['college', 'colleges', 'arts', 'science', 'sciences', 'commerce', 'institute', 'school', 'education', 'advanced', 'studies', 'technology', 'applied', 'memorial', 'govt', 'government', 'women', 'management', 'engineering', 'catering', 'hotel', 'legal', 'thought', 'indian', 'research', 'higher', 'learning', 'centre', 'center', 'campus', 'sree', 'university', 'with', 'and', 'the']);
const SECOND_LEVEL = new Set(['ac', 'co', 'edu', 'org', 'gov', 'nic', 'res', 'net', 'com']);

function baseDomain(host) {
  const labels = host.toLowerCase().replace(/^www\./, '').split('.');
  if (labels.length >= 3 && SECOND_LEVEL.has(labels[labels.length - 2])) return labels.slice(-3).join('.');
  return labels.slice(-2).join('.');
}

function nameTokens(name) {
  return String(name).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(t => t.length >= 4 && !GENERIC.has(t));
}

// Pure: turns one fetch outcome into a verdict. Any reason means the URL must not be shown to students.
function classifyUrlCheck({ url, name, status, errorCode, finalUrl, body }) {
  const reasons = [];
  if (status === null || status === undefined) {
    if (DNS_CODES.has(errorCode)) reasons.push('dns-failure');
    else if (errorCode === 'ABORT_TIMEOUT') reasons.push('timeout');
    else if (/CERT|TLS|SSL|ALTNAME|SELF_SIGNED|UNABLE_TO_VERIFY/i.test(String(errorCode))) reasons.push('tls-error');
    else reasons.push('network-error:' + errorCode);
    return { ok: false, reasons };
  }
  if (status >= 400) reasons.push('http-' + status);
  try {
    if (finalUrl && baseDomain(new URL(finalUrl).hostname) !== baseDomain(new URL(url).hostname)) reasons.push('redirect-to-unrelated-domain');
  } catch { reasons.push('bad-final-url'); }
  if (status < 400) {
    const raw = String(body || '');
    if (SPAM.test(raw)) reasons.push('spam-content');
    // Visible text only: a hijacked site still carries the old domain in its links and scripts.
    const visible = raw.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/https?:\/\/\S+/gi, ' ').toLowerCase();
    const tokens = nameTokens(name);
    if (tokens.length && !tokens.some(token => visible.includes(token))) reasons.push('content-does-not-name-college');
  }
  return { ok: reasons.length === 0, reasons };
}

async function fetchWithTimeout(url, method) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { method, redirect: 'follow', signal: controller.signal, headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,*/*' } });
  } finally { clearTimeout(timer); }
}

function errorCodeOf(error) {
  if (error && error.name === 'AbortError') return 'ABORT_TIMEOUT';
  const cause = error && error.cause;
  return (cause && (cause.code || cause.name)) || (error && error.code) || String(error && error.message);
}

async function checkOne(college) {
  const out = { name: college.name, url: college.officialUrl, status: null, finalUrl: null, errorCode: null, body: '' };
  try {
    const head = await fetchWithTimeout(college.officialUrl, 'HEAD').catch(error => ({ error }));
    if (head.error && ['ENOTFOUND', 'EAI_AGAIN', 'ABORT_TIMEOUT'].includes(errorCodeOf(head.error)) || head.error && /CERT|TLS|SSL|ALTNAME|SELF_SIGNED|UNABLE_TO_VERIFY/i.test(errorCodeOf(head.error))) {
      out.errorCode = errorCodeOf(head.error);
      return out;
    }
    const res = await fetchWithTimeout(college.officialUrl, 'GET');
    out.status = res.status;
    out.finalUrl = res.url;
    out.body = (await res.text()).slice(0, 300000);
  } catch (error) {
    out.status = null;
    out.errorCode = errorCodeOf(error);
  }
  return out;
}

async function main() {
  const apply = process.argv.includes('--apply');
  const outIndex = process.argv.indexOf('--out');
  const outFile = outIndex > -1 ? process.argv[outIndex + 1] : null;
  const today = new Date().toISOString().slice(0, 10);
  const dataset = JSON.parse(fs.readFileSync(DATASET, 'utf8'));
  const report = [];
  const cache = new Map();
  for (const college of dataset.colleges) {
    if (!college.officialUrl) continue;
    const key = college.officialUrl + '|' + college.name;
    if (!cache.has(key)) {
      let result = await checkOne(college);
      // One retry for transient network trouble, so a flaky moment does not null a good site.
      if (['ABORT_TIMEOUT', 'ECONNRESET', 'EAI_AGAIN', 'ETIMEDOUT'].includes(result.errorCode)) result = await checkOne(college);
      cache.set(key, result);
    }
    const raw = cache.get(key);
    const verdict = classifyUrlCheck(raw);
    report.push({ name: college.name, url: college.officialUrl, status: raw.status, finalUrl: raw.finalUrl, errorCode: raw.errorCode, ...verdict });
    console.log(`${verdict.ok ? 'OK  ' : 'FAIL'} ${college.name} ${college.officialUrl} -> ${raw.status ?? raw.errorCode} ${raw.finalUrl || ''} ${verdict.reasons.join(',')}`);
  }
  const failing = new Set(report.filter(r => !r.ok).map(r => r.name + '|' + r.url));
  console.log(`\nChecked ${report.length}: ${report.length - failing.size} kept, ${failing.size} to null.`);
  if (outFile) fs.writeFileSync(outFile, JSON.stringify({ checkedOn: today, report }, null, 2) + '\n');
  if (apply) {
    for (const college of dataset.colleges) {
      if (college.officialUrl && failing.has(college.name + '|' + college.officialUrl)) college.officialUrl = null;
      college.officialUrlCheckedOn = today;
    }
    fs.writeFileSync(DATASET, JSON.stringify(dataset, null, 2) + '\n');
    console.log('Applied: failing URLs set to null; officialUrlCheckedOn stamped on every record.');
  }
}

if (require.main === module) main().catch(error => { console.error(error); process.exit(1); });

module.exports = { classifyUrlCheck, baseDomain };
