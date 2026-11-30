// tests/question-trees-data.test.js
// Tests for Question Trees shipping generator and data module.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");

test("scripts/gen-question-trees.js exists and exports build and generate", () => {
  const genPath = path.join(root, "scripts/gen-question-trees.js");
  assert.ok(fs.existsSync(genPath), "scripts/gen-question-trees.js must exist");
  const { build, generate } = require(genPath);
  assert.equal(typeof build, "function");
  assert.equal(typeof generate, "function");
});

test("build produces deep dive and explore trees for all 9 combinations enforcing validator rules", () => {
  const { build } = require("../scripts/gen-question-trees.js");
  const catalog = require("../catalog.js");
  const draft = JSON.parse(fs.readFileSync(path.join(root, "data/research/question-trees.draft.json"), "utf8"));
  const data = build(catalog, draft);

  const combinations = [
    "bio_math", "cs_math", "pc_cs", "bio",
    "commerce_maths", "commerce_ca", "commerce_plain",
    "humanities", "humanities_maths"
  ];
  const expectedKeys = [];
  for (const combo of combinations) {
    expectedKeys.push(`${combo}/deep_dive`);
    expectedKeys.push(`${combo}/explore`);
  }
  expectedKeys.sort();

  assert.deepEqual(Object.keys(data).sort(), expectedKeys);
  for (const key of expectedKeys) {
    const tree = data[key];
    assert.ok(tree, `Tree must exist for ${key}`);
    assert.deepEqual(Object.keys(tree).sort(), ["nodes", "root"]);
    assert.ok(Array.isArray(tree.nodes) && tree.nodes.length >= 5);
    assert.ok(typeof tree.root === "string" && tree.root.length > 0);
  }
});

test("build throws if draft contains an unknown course ID", () => {
  const { build } = require("../scripts/gen-question-trees.js");
  const catalog = require("../catalog.js");
  const draft = JSON.parse(fs.readFileSync(path.join(root, "data/research/question-trees.draft.json"), "utf8"));
  const badDraft = JSON.parse(JSON.stringify(draft));
  badDraft.trees[0].nodes[0].options[0].evidence = { invented_course_xyz: 2 };
  assert.throws(() => build(catalog, badDraft), /Course ID.*catalog/i);
});

test("generate produces question-trees-data.js UMD module", () => {
  const { generate } = require("../scripts/gen-question-trees.js");
  generate(root);
  const outPath = path.join(root, "question-trees-data.js");
  assert.ok(fs.existsSync(outPath), "question-trees-data.js must exist");
  const loaded = require(outPath);
  assert.ok(loaded.bio_math || loaded["bio_math/deep_dive"]);
});
