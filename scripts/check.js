// scripts/check.js — the one command to run before a commit, a handoff or a push.
// 1. Regenerates the synced copies and fails if any of them changed (stale .gs copy).
// 2. Runs the whole test suite.
// 3. Runs the offline persona gate with its fixed thresholds.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { sync, SOURCES } = require('./sync.js');
const { validateCollegeDataset, validateDistrictCentroids } = require('../college-dataset.js');

const root = path.join(__dirname, '..');
const collegeErrors = validateCollegeDataset(
  JSON.parse(fs.readFileSync(path.join(root, 'data', 'kerala-colleges.json'), 'utf8')),
  require('../catalog.js').COURSES.map(course => course.id)
);
if (collegeErrors.length) {
  console.error('check failed: Kerala college dataset:\n' + collegeErrors.join('\n'));
  process.exit(1);
}
const centroidErrors = validateDistrictCentroids(JSON.parse(fs.readFileSync(path.join(root, 'data', 'kerala-district-centroids.json'), 'utf8')));
if (centroidErrors.length) {
  console.error(['check failed: Kerala district centres:', ...centroidErrors].join('\n'));
  process.exit(1);
}
console.log('college dataset: every record validated');
const thinkingCheck = spawnSync(process.execPath, [path.join(__dirname, 'check-thinking-questions.mjs')], { cwd: root, stdio: 'inherit' });
if (thinkingCheck.status !== 0) process.exit(thinkingCheck.status === null ? 1 : thinkingCheck.status);
const tracked = [
  'bvm-offerings.js',
  'course-options-data.js',
  'stream-lists-data.js',
  'question-trees-data.js',
  ...SOURCES.map(({ gs }) => path.join('backend', 'src', gs))
];

function snapshot() {
  return tracked.map((f) => {
    const p = path.join(root, f);
    return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
  });
}

const before = snapshot();
const log = console.log;
console.log = () => {};
try {
  sync(root);
} finally {
  console.log = log;
}
const after = snapshot();
const stale = tracked.filter((_, i) => before[i] !== after[i]);
if (stale.length) {
  console.error('check failed: these generated files were out of date and have been regenerated:');
  stale.forEach((f) => console.error('  ' + f));
  console.error('Review and commit them, then run `npm run check` again.');
  process.exit(1);
}
console.log('sync: generated copies are up to date');

const result = spawnSync('npm', ['test'], { cwd: root, stdio: 'inherit', shell: true });
if (result.status !== 0) process.exit(result.status === null ? 1 : result.status);
const gate = spawnSync('npm', ['run', 'eval:gate'], { cwd: root, stdio: 'inherit', shell: true });
process.exit(gate.status === null ? 1 : gate.status);
