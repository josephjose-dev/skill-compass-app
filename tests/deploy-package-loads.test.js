// School run 2026-11-03: a hosted draft crashed every AI request with ENOENT because files added for #73/#78
// (data/research/eligibility-rules.json, question-trees-data.js, stream-lists-data.js) were not in the deploy's
// function package. Copy ONLY the packaged files into an empty folder and load every function from there.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '..');

test('every Netlify function module loads from the deploy package alone', async () => {
  const { functionPackageFiles, tripFunctionNames } = await import('../scripts/deploy-trip.mjs');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'pkg-'));
  try {
    for (const file of functionPackageFiles(root)) {
      const target = path.join(out, file);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(path.join(root, file), target);
    }
    const failures = [];
    for (const name of tripFunctionNames(root)) {
      try { await import(pathToFileURL(path.join(out, 'netlify/functions', name + '.mjs')).href); }
      catch (error) { failures.push(name + ': ' + String(error.message).split(out).join('<pkg>').slice(0, 200)); }
    }
    assert.deepEqual(failures, [], 'functions that cannot load from the package');
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
});
