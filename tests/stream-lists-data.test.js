const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const { build, generate } = require("../scripts/gen-stream-lists.js");
const catalog = require("../catalog.js");
const draft = require("../data/research/stream-lists.draft.json");
const Scoring = require("../scoring.js");

test("build stream lists data from draft and catalog", () => {
  const data = build(catalog, draft, Scoring);
  const combinations = Object.keys(Scoring.SUBJECT_COMBINATIONS);
  assert.equal(Object.keys(data).length, combinations.length);

  const courseIds = new Set(catalog.COURSES.map(c => c.id));

  for (const comboId of combinations) {
    const entry = data[comboId];
    assert.ok(entry, `Missing combo ${comboId}`);
    assert.ok(Array.isArray(entry.yes), `${comboId}.yes must be an array`);
    assert.ok(Array.isArray(entry.partly), `${comboId}.partly must be an array`);
    assert.ok(entry.yes.length > 0, `${comboId}.yes must not be empty`);
    assert.ok(entry.partly.length >= entry.yes.length, `${comboId}.partly must contain at least yes items`);

    const eligible = new Set(Scoring.eligibleFromSubjects(Scoring.SUBJECT_COMBINATIONS[comboId], catalog));

    // Every course must be a valid catalog course and eligible
    for (const cid of entry.yes) {
      assert.ok(courseIds.has(cid), `Unknown course ${cid} in ${comboId}.yes`);
      assert.ok(eligible.has(cid), `Ineligible course ${cid} in ${comboId}.yes`);
    }
    for (const cid of entry.partly) {
      assert.ok(courseIds.has(cid), `Unknown course ${cid} in ${comboId}.partly`);
      assert.ok(eligible.has(cid), `Ineligible course ${cid} in ${comboId}.partly`);
    }

    // partly must include all yes courses
    const partlySet = new Set(entry.partly);
    for (const cid of entry.yes) {
      assert.ok(partlySet.has(cid), `${comboId}: partly must contain yes course ${cid}`);
    }
  }

  // Specific owner-approved decisions
  // Commerce with Maths: Statistics is in Partly, not Yes
  assert.equal(data.commerce_maths.yes.includes("stats"), false);
  assert.equal(data.commerce_maths.partly.includes("stats"), true);

  // CS with Maths: BBA is neither in Yes nor Partly
  assert.equal(data.cs_math.yes.includes("bba"), false);
  assert.equal(data.cs_math.partly.includes("bba"), false);

  // pc_cs has only 1 Yes course (vfx) and 3 partly courses
  assert.deepEqual(data.pc_cs.yes, ["vfx"]);
  assert.equal(data.pc_cs.partly.length, 3);
});

test("generate produces stream-lists-data.js UMD file", () => {
  const root = path.join(__dirname, "..");
  generate(root);
  const filePath = path.join(root, "stream-lists-data.js");
  assert.ok(fs.existsSync(filePath), "stream-lists-data.js must exist");
  const StreamListsData = require("../stream-lists-data.js");
  assert.ok(StreamListsData.cs_math);
  assert.deepEqual(StreamListsData.cs_math.yes, ["aiml", "cyber", "bca", "coreeng", "puresci", "stats"]);
});
