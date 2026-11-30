// tests/tree-walker-70.test.js
// Tests for all 9 combinations: Deep-dive (Yes, Partly) and Explore (No), plus ratings+tree scoring.
const test = require("node:test");
const assert = require("node:assert/strict");
const Scoring = require("../scoring.js");
const CATALOG = require("../catalog.js");
const BvmOfferings = require("../bvm-offerings.js");
const StreamLists = require("../stream-lists-data.js");

const ALL_9_COMBOS = [
  "bio_math", "cs_math", "pc_cs", "bio",
  "commerce_maths", "commerce_ca", "commerce_plain",
  "humanities", "humanities_maths"
];

test("session recognizes deep dive trees (Yes, Partly) and explore trees (No) for all 9 combinations", () => {
  for (const combo of ALL_9_COMBOS) {
    const sYes = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS[combo], CATALOG, { streamFit: "yes" });
    assert.equal(sYes.hasTree(), true, `${combo} Yes must have tree`);
    assert.ok(sYes.tree().root, `${combo} Yes must have root`);

    const sPartly = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS[combo], CATALOG, { streamFit: "partly" });
    assert.equal(sPartly.hasTree(), true, `${combo} Partly must have tree`);
    assert.ok(sPartly.tree().root, `${combo} Partly must have root`);

    const sNo = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS[combo], CATALOG, { streamFit: "no" });
    assert.equal(sNo.hasTree(), true, `${combo} No must have explore tree`);
    assert.ok(sNo.tree().root, `${combo} No must have root`);
  }
});

test("unmatched subject sets (combinationId null) keep fixed questions and have hasTree() === false", () => {
  // A custom set of subjects that doesn't match any of the 9 combinations
  // e.g. ["history", "physics", "accountancy"]
  const sUnmatched = Scoring.createSession(["history", "physics", "accountancy"], CATALOG, { streamFit: "no" });
  assert.equal(sUnmatched.combinationId, null);
  assert.equal(sUnmatched.hasTree(), false);
  assert.equal(sUnmatched.tree(), null);
  assert.equal(sUnmatched.nextTreeQuestion(), null);
});

test("walker for remaining Deep-dive trees: bio, humanities, pc_cs, commerce_plain, humanities_maths", () => {
  const remaining = ["bio", "humanities", "pc_cs", "commerce_plain", "humanities_maths"];
  for (const combo of remaining) {
    const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS[combo], CATALOG, { streamFit: "yes" });
    assert.ok(session.hasTree(), `${combo} must have tree`);
    const q0 = session.nextTreeQuestion();
    assert.ok(q0, `First question for ${combo} must exist`);

    // Written answer branches to notSureNext and adds 0 score
    const sWritten = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS[combo], CATALOG, { streamFit: "yes" });
    const qw0 = sWritten.nextTreeQuestion();
    sWritten.answerTree(qw0.id, { written: "I am writing my own career thoughts" });
    assert.equal(sWritten.treeAnswers().length, 1);
    assert.equal(sWritten.treeAnswers()[0].written, "I am writing my own career thoughts");
    const qw1 = sWritten.nextTreeQuestion();
    assert.equal(qw1.id, qw0.notSureNext);
    const resWritten = sWritten.result();
    assert.ok(resWritten.every(r => (r.treePts || 0) === 0), `${combo} written answer adds no tree score`);

    // Complete walker: answers 5-8 questions, early stop or done
    let count = 0;
    while (!session.treeDone() && count < 10) {
      const q = session.nextTreeQuestion();
      if (!q) break;
      count++;
      session.answerTree(q.id, q.options[0].id);
    }
    assert.ok(count >= 5 && count <= 8, `${combo} asked ${count} questions (budget 5-8)`);
    assert.equal(session.treeDone(), true);
  }
});

test("explore route: activity ratings plus tree evidence both score and count in explain", () => {
  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["cs_math"], CATALOG, { streamFit: "no" });
  assert.ok(session.hasTree(), "cs_math with No must have explore tree");

  // Rate activities
  const acts = session.activities();
  assert.ok(acts.length > 0, "Activities must be available for stream fit No");
  acts.forEach((actId, idx) => {
    session.rate(actId, idx % 2 === 0 ? 3 : 0);
  });

  // Walk explore tree
  let count = 0;
  while (!session.treeDone() && count < 10) {
    const q = session.nextTreeQuestion();
    if (!q) break;
    count++;
    session.answerTree(q.id, q.options[0].id);
  }
  assert.ok(count >= 5 && count <= 8);

  const res = session.result();
  assert.ok(res.length > 0);

  // Stream fit No allows every eligible Course
  const eligible = session.eligibleCourses();
  assert.equal(res.length, eligible.length, "Stream fit No must allow all eligible courses");

  // Explain includes both activity parts and tree parts
  const exp = session.explain(3);
  assert.equal(exp.length, 3);
  const first = exp[0];
  assert.ok(Array.isArray(first.parts), "Parts must be an array");

  const hasActivityPart = first.parts.some(p => p.kind === "activity");
  const hasTreePart = first.parts.some(p => p.kind === "tree");
  assert.ok(hasActivityPart, "Explain for explore route must include activity parts");
  assert.ok(hasTreePart, "Explain for explore route must include tree part");

  // Changing an activity rating affects the score
  const session2 = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["cs_math"], CATALOG, { streamFit: "no" });
  acts.forEach(actId => session2.rate(actId, 0));
  for (const ans of session.treeAnswers()) {
    session2.answerTree(ans.nodeId, ans.optionId ? ans.optionId : { written: ans.written });
  }
  const res2 = session2.result();
  assert.notEqual(res[0].rawScore, res2[0].rawScore, "Activity ratings must affect final score in explore route");
});

test("explore route preserves BVM-flip neutrality", () => {
  function flippedCatalog(cat) {
    const copy = JSON.parse(JSON.stringify(cat));
    copy.COURSES.forEach(c => {
      const isBvm = !!BvmOfferings.byCourse[c.id];
      c.isBvm = !isBvm;
    });
    copy.courses = Object.fromEntries(copy.COURSES.map(c => [c.id, c]));
    return copy;
  }

  const s1 = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["humanities"], CATALOG, { streamFit: "no" });
  s1.activities().forEach(a => s1.rate(a, 2));
  while (!s1.treeDone()) {
    const q = s1.nextTreeQuestion();
    if (!q) break;
    s1.answerTree(q.id, q.options[0].id);
  }
  const r1 = s1.result();

  const sFlipped = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["humanities"], flippedCatalog(CATALOG), { streamFit: "no" });
  sFlipped.activities().forEach(a => sFlipped.rate(a, 2));
  for (const ans of s1.treeAnswers()) {
    sFlipped.answerTree(ans.nodeId, ans.optionId ? ans.optionId : { written: ans.written });
  }
  const rFlipped = sFlipped.result();

  assert.deepEqual(
    r1.map(r => ({ id: r.id, rawScore: r.rawScore })),
    rFlipped.map(r => ({ id: r.id, rawScore: r.rawScore })),
    "Rankings and raw scores must be identical under BVM flip"
  );
});
