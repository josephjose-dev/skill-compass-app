const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('npm test discovers every admin regression test and npm check invokes that suite', () => {
  const { scripts } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  const args = scripts.test.split(/\s+/);
  assert.deepEqual(args.slice(0, 2), ['node', '--test']);
  const discovered = new Set(args.slice(2).flatMap((pattern) => [...fs.globSync(pattern)])
    .map((file) => file.replace(/\\/g, '/')));
  for (const file of fs.readdirSync('tests/admin').filter((file) => file.endsWith('.test.js'))) {
    assert.ok(discovered.has(`tests/admin/${file}`), `${file} missing from npm test`);
  }
  assert.ok(discovered.has('tests/submit.test.js'), 'existing root tests must still run');
  assert.equal(scripts.check, 'node scripts/check.js');
  assert.match(fs.readFileSync('scripts/check.js', 'utf8'), /spawnSync\('npm', \['test'\]/);
});
