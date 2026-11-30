const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { sync, SOURCES } = require('../scripts/sync.js');

const repoRoot = path.join(__dirname, '..');

function makeTempRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-test-'));
  fs.mkdirSync(path.join(root, 'data', 'research'), { recursive: true });
  for (const file of ['high-demand.draft.json', 'abroad-options.draft.json', 'stream-lists.draft.json', 'question-trees.draft.json']) {
    fs.copyFileSync(path.join(repoRoot, 'data', 'research', file), path.join(root, 'data', 'research', file));
  }
  for (const f of ['catalog.js', 'scoring.js', 'school-text.js']) {
    fs.copyFileSync(path.join(repoRoot, f), path.join(root, f));
  }
  fs.copyFileSync(
    path.join(repoRoot, 'data', 'bvm-college.snapshot.json'),
    path.join(root, 'data', 'bvm-college.snapshot.json')
  );
  return root;
}

test('sync writes every backend .gs copy from its root source', () => {
  const root = makeTempRoot();
  try {
    sync(root);
    for (const { js, gs } of SOURCES) {
      const src = fs.readFileSync(path.join(root, js), 'utf8');
      const dest = fs.readFileSync(path.join(root, 'backend', 'src', gs), 'utf8');
      assert.strictEqual(dest, src, `${gs} must equal ${js}`);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('sync regenerates bvm-offerings.js identical to the committed file', () => {
  const root = makeTempRoot();
  try {
    sync(root);
    const generated = fs.readFileSync(path.join(root, 'bvm-offerings.js'), 'utf8');
    const committed = fs.readFileSync(path.join(repoRoot, 'bvm-offerings.js'), 'utf8');
    assert.strictEqual(generated, committed, 'run `npm run sync` and commit the result');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('a second sync changes nothing', () => {
  const root = makeTempRoot();
  try {
    sync(root);
    const snapshot = SOURCES.map(({ js, gs }) => [
      fs.readFileSync(path.join(root, js), 'utf8'),
      fs.readFileSync(path.join(root, 'backend', 'src', gs), 'utf8')
    ]);
    sync(root);
    const again = SOURCES.map(({ js, gs }) => [
      fs.readFileSync(path.join(root, js), 'utf8'),
      fs.readFileSync(path.join(root, 'backend', 'src', gs), 'utf8')
    ]);
    assert.deepStrictEqual(again, snapshot);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
