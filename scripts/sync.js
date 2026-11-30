// scripts/sync.js — the only writer of backend/src/{SchoolText,Catalog,Scoring,BvmOfferings}.gs
// Sources of truth are the corresponding root .js files.
// bvm-offerings.js is itself generated from data/bvm-college.snapshot.json.
// Run: npm run sync
const fs = require('node:fs');
const path = require('node:path');
const { generateOfferings } = require('./gen-bvm-offerings.js');

const SOURCES = [
  { js: 'school-text.js', gs: 'SchoolText.gs' },
  { js: 'catalog.js', gs: 'Catalog.gs' },
  { js: 'scoring.js', gs: 'Scoring.gs' },
  { js: 'bvm-offerings.js', gs: 'BvmOfferings.gs' }
];

function sync(root = path.join(__dirname, '..')) {
  require('./gen-course-options.js').generate(root);
  require('./gen-stream-lists.js').generate(root);
  require('./gen-question-trees.js').generate(root);
  const snapshotPath = path.join(root, 'data', 'bvm-college.snapshot.json');
  if (!fs.existsSync(snapshotPath)) {
    throw new Error(`Snapshot not found at ${snapshotPath}. Run 'npm run sync:kb' first.`);
  }
  const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
  const { jsContent } = generateOfferings(snapshot);
  fs.writeFileSync(path.join(root, 'bvm-offerings.js'), jsContent, 'utf8');

  const destDir = path.join(root, 'backend', 'src');
  fs.mkdirSync(destDir, { recursive: true });
  for (const { js, gs } of SOURCES) {
    fs.copyFileSync(path.join(root, js), path.join(destDir, gs));
    console.log(`Synced ${js} -> backend/src/${gs}`);
  }
}

if (require.main === module) {
  try {
    sync();
  } catch (e) {
    console.error(`ERROR: ${e.message}`);
    process.exit(1);
  }
}

module.exports = { sync, SOURCES };
