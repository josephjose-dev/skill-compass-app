const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");

const root = path.join(__dirname, "..");
function check(draft) {
  return spawnSync(process.execPath, ["scripts/check-stream-lists.mjs", "--stdin"], {
    cwd: root, input: JSON.stringify(draft), encoding: "utf8"
  });
}

test("validator rejects a draft missing the nine Subject combinations", () => {
  const result = check({ groups: [] });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /missing combination: bio_math/);
});

function fixture() {
  return JSON.parse(require("node:fs").readFileSync(path.join(root, "data/research/stream-lists.draft.json"), "utf8"));
}

test("validator rejects invented Course IDs", () => {
  const draft = fixture();
  draft.groups[0].partly.push({ courseId: "invented", reason: "Invalid Course." });
  const result = check(draft);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /unknown Course: invented/);
});

test("validator enforces eligible, nonempty, nested Course lists with reasons", () => {
  const cases = [
    ["bio", "partly", { courseId: "coreeng", reason: "Invalid." }, /not open to bio: coreeng/],
    ["pc_cs", "partly", { courseId: "puresci", reason: "Invalid." }, /not open to pc_cs: puresci/],
    ["cs_math", "yes", { courseId: "bba", reason: "Invalid." }, /BBA forbidden in cs_math Yes/],
    ["pc_cs", "yes", { courseId: "bba", reason: "Invalid." }, /BBA forbidden in pc_cs Yes/],
    ["bio_math", "partly", { courseId: "psych", reason: " " }, /reason required/]
  ];
  for (const [id, list, entry, message] of cases) {
    const draft = fixture();
    draft.groups.find(group => group.id === id)[list].push(entry);
    const result = check(draft);
    assert.equal(result.status, 1);
    assert.match(result.stderr, message);
  }
  const empty = fixture();
  empty.groups[0].yes = [];
  assert.match(check(empty).stderr, /Yes must not be empty/);
  const unpaired = fixture();
  unpaired.groups[0].partly = [];
  assert.match(check(unpaired).stderr, /Yes must be a subset of Partly/);
});

test("validator quarantines every Q-027 eligibility change until ticket 64", () => {
  const affected = {
    pc_cs: ["bca", "cyber", "stats", "fintech", "bpharm"],
    bio: ["cyber"], commerce_ca: ["bca", "stats", "fintech"],
    commerce_plain: ["bca", "stats", "fintech"],
    humanities_maths: ["aiml", "barch", "coreeng", "puresci", "marine"]
  };
  for (const [id, courses] of Object.entries(affected)) {
    for (const courseId of courses) {
      const draft = fixture();
      draft.groups.find(group => group.id === id).partly.push({ courseId, reason: "Must await official rules." });
      const result = check(draft);
      assert.equal(result.status, 1);
      assert.match(result.stderr, new RegExp(`${id}/${courseId}: must be pendingEligibility`));
    }
  }
  const missing = fixture();
  missing.groups.find(group => group.id === "pc_cs").pendingEligibility.shift();
  assert.match(check(missing).stderr, /missing pendingEligibility: pc_cs\/bca/);
});

test("validator requires dated sources or explicit unknown reasons and rejects duplicate combinations", () => {
  const draft = fixture();
  draft.groups[0].yes[0].source = null;
  draft.groups[0].yes[0].fetchedOn = null;
  draft.groups[0].yes[0].notes = "";
  assert.match(check(draft).stderr, /null source needs a reason in notes/);
  const dated = fixture();
  dated.groups[0].yes[0].fetchedOn = null;
  dated.groups[0].yes[0].source = "https://www.ignou.ac.in/schools/programme/BCOMF";
  assert.match(check(dated).stderr, /source needs fetchedOn date/);
  const duplicate = fixture();
  duplicate.groups.push(duplicate.groups[0]);
  assert.match(check(duplicate).stderr, /duplicate combination: bio_math/);
});

test("validator rejects repeated Courses and unsupported pending exceptions", () => {
  const repeated = fixture();
  repeated.groups[0].yes.push({ courseId: "vfx", reason: "Duplicate." }, { courseId: "vfx", reason: "Duplicate." });
  assert.match(check(repeated).stderr, /duplicate Course in bio_math\/yes: vfx/);
  const pending = fixture();
  pending.groups[0].pendingEligibility.push({ courseId: "bba", note: "Not a Q-027 change." });
  assert.match(check(pending).stderr, /unsupported pendingEligibility: bio_math\/bba/);
});

test("the saved nine-combination draft passes the validator CLI", () => {
  const result = spawnSync(process.execPath, ["scripts/check-stream-lists.mjs"], { cwd: root, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /stream lists: 9 combinations valid/);
});

test("validator reports malformed lists without crashing and preserves saved subjects", () => {
  for (const list of ["yes", "partly", "pendingEligibility"]) {
    const draft = fixture();
    draft.groups[0][list] = {};
    const result = check(draft);
    assert.equal(result.status, 1);
    assert.match(result.stderr, new RegExp(`${list} must be an array`));
    assert.doesNotMatch(result.stderr, /TypeError/);
  }
  const altered = fixture();
  altered.groups.find(group => group.id === "pc_cs").subjects.push("maths");
  assert.match(check(altered).stderr, /subjects do not match pc_cs/);
});
