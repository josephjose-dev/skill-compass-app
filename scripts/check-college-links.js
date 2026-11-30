// Read-only, sequential GETs, three seconds apart; Node 18+, normal TLS validation.
const fs = require('node:fs');
const path = require('node:path');
const catalog = require('../catalog.js');

function collectUrls(courses) {
  return [...new Set(courses.flatMap(course => (course.collegeLinks || [])
    .flatMap(link => [link.url, link.source])))].sort();
}

async function checkUrl(url, fetchUrl = fetch) {
  const stamp = new Date().toISOString();
  try {
    const response = await fetchUrl(url, {
      method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(20000),
      headers: { 'User-Agent': 'BVM-Skill-Compass-link-check/1.0', Accept: 'text/html,application/xhtml+xml' }
    });
    const secure = new URL(response.url).protocol === 'https:';
    const logLine = `[${stamp}] GET ${url} -> HTTP ${response.status}; final=${response.url}; type=${response.headers.get('content-type')}; https=${secure}`;
    if (response.body) await response.body.cancel();
    return { ok: response.ok && secure, logLine };
  } catch (error) {
    return { ok: false, logLine: `[${stamp}] GET ${url} -> ERROR: ${error.message}; ${error.cause?.code || ''}` };
  }
}

async function run() {
  const urls = collectUrls(catalog.COURSES);
  const logs = [`HANDOFF-17 official college link check`, `Run: ${new Date().toISOString()}`, `Unique destinations and sources: ${urls.length}`];
  let failures = 0;
  for (let i = 0; i < urls.length; i++) {
    if (i) await new Promise(resolve => setTimeout(resolve, 3000));
    const result = await checkUrl(urls[i]);
    logs.push(result.logLine);
    console.log(result.logLine);
    if (!result.ok) failures++;
  }
  logs.push(`Result: ${urls.length - failures}/${urls.length} passed; ${failures} failed.`);
  const outIndex = process.argv.indexOf('--out');
  if (outIndex > -1 && process.argv[outIndex + 1]) {
    fs.writeFileSync(path.resolve(process.argv[outIndex + 1]), logs.join('\n') + '\n', 'utf8');
  }
  console.log(logs.at(-1));
  if (failures || !urls.length) process.exitCode = 1;
}

if (require.main === module) run().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { collectUrls, checkUrl };
