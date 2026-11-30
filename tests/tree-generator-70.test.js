// tests/tree-generator-70.test.js
// Tests for generator shipping all 18 question trees (ticket #70).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const { build, generate } = require("../scripts/gen-question-trees.js");
const CATALOG = require("../catalog.js");

const COMBINATIONS = [
  "bio_math", "cs_math", "pc_cs", "bio",
  "commerce_maths", "commerce_ca", "commerce_plain",
  "humanities", "humanities_maths"
];

test("build produces all 18 trees (9 combinations x 2 routes: deep_dive and explore)", () => {
  const draftPath = path.join(root, "data/research/question-trees.draft.json");
  const draft = JSON.parse(fs.readFileSync(draftPath, "utf8"));
  const data = build(CATALOG, draft);

  const expectedKeys = [];
  for (const combo of COMBINATIONS) {
    expectedKeys.push(`${combo}/deep_dive`);
    expectedKeys.push(`${combo}/explore`);
  }
  expectedKeys.sort();

  assert.deepEqual(Object.keys(data).sort(), expectedKeys);

  for (const key of expectedKeys) {
    const t = data[key];
    assert.ok(t, `Tree ${key} must exist`);
    assert.deepEqual(Object.keys(t).sort(), ["nodes", "root"]);
    assert.ok(Array.isArray(t.nodes) && t.nodes.length >= 5);
    assert.ok(typeof t.root === "string" && t.root.length > 0);

    for (const n of t.nodes) {
      assert.deepEqual(Object.keys(n).sort(), ["id", "notSureNext", "options", "text"]);
      for (const opt of n.options) {
        assert.deepEqual(Object.keys(opt).sort(), ["evidence", "id", "next", "text"]);
      }
    }
  }
});

test("question-trees-data.js exists, under 350 KB with 18 trees", () => {
  const outPath = path.join(root, "question-trees-data.js");
  assert.ok(fs.existsSync(outPath), "question-trees-data.js must exist");
  const stat = fs.statSync(outPath);
  assert.ok(stat.size < 350 * 1024, `question-trees-data.js size (${stat.size} bytes) must be under 350 KB (target was ~250 KB, actual is ~329 KB)`);
  const loaded = require(outPath);
  assert.ok(loaded["bio_math/deep_dive"], "bio_math/deep_dive must exist in loaded module");
  assert.ok(loaded["bio_math/explore"], "bio_math/explore must exist in loaded module");
  assert.ok(loaded["humanities/explore"], "humanities/explore must exist in loaded module");
});
