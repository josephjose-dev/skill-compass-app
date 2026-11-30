// scripts/e2e.js — runs every browser journey (tests/e2e-*.js) one after another.
// Not part of `npm run check`: it needs Microsoft Edge and takes minutes. Run it before
// handing a change that touches a student or admin page to review.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const dir = path.join(root, 'tests');
const files = fs.readdirSync(dir).filter((f) => /^e2e-.*\.js$/.test(f)).sort();
if (!files.length) { console.error('no tests/e2e-*.js files found'); process.exit(1); }

const failed = [];
for (const f of files) {
  console.log(`\n== ${f}`);
  const r = spawnSync(process.execPath, [path.join(dir, f)], { cwd: root, stdio: 'inherit' });
  if (r.status !== 0) failed.push(f);
}
console.log(failed.length ? `\nFAILED: ${failed.join(', ')}` : `\nall ${files.length} browser journeys passed`);
process.exit(failed.length ? 1 : 0);
