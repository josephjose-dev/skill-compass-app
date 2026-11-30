const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('demo seed script loads its Text-backed catalog in a bare VM', () => {
  const ROOT_DIR = path.join(__dirname, '..');
  const source = fs.readFileSync(path.join(ROOT_DIR, 'scripts/seed-demo.mjs'), 'utf8');
  // Exercise the script's actual loader, stopping before SQLite writes or seeding.
  const loader = source.slice(source.indexOf('// Load CATALOG'), source.indexOf('const COURSE_IDS'));
  const output = {};
  vm.runInNewContext(loader + '\noutput.catalog = CATALOG; output.scoring = Scoring;', { fs, path, vm, ROOT_DIR, output });
  assert.equal(output.catalog.SUBJECT_GROUPS[0].label, 'Biology and Maths');
  assert.equal(typeof output.scoring.createSession, 'function');
});
