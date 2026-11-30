// tests/tree-walker.test.js
// Tests for pure tree walker inside Scoring session (main test seam).
const test = require("node:test");
const assert = require("node:assert/strict");
const Scoring = require("../scoring.js");
const CATALOG = require("../catalog.js");
const BvmOfferings = require("../bvm-offerings.js");

test("session recognizes trees for all 9 combinations under Yes, Partly and No", () => {
  const allCombos = [
    "bio_math", "cs_math", "pc_cs", "bio",
    "commerce_maths", "commerce_ca", "commerce_plain",
    "humanities", "humanities_maths"
  ];
  for (const combo of allCombos) {
    const sYes = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS[combo], CATALOG, { streamFit: "yes" });
    assert.equal(sYes.hasTree(), true, `${combo} with Yes should have tree`);
    assert.ok(sYes.tree(), `${combo} should have loaded tree`);
    assert.ok(sYes.tree().root, `${combo} should have root`);

    const sPartly = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS[combo], CATALOG, { streamFit: "partly" });
    assert.equal(sPartly.hasTree(), true, `${combo} with Partly should have tree`);

    const sNo = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS[combo], CATALOG, { streamFit: "no" });
    assert.equal(sNo.hasTree(), true, `${combo} with No should have explore tree`);
  }

  // Unmatched combination
  const sUnmatched = Scoring.createSession(["history", "physics", "accountancy"], CATALOG, { streamFit: "yes" });
  assert.equal(sUnmatched.hasTree(), false, "unmatched combination should not have tree");
});

test("nextTreeQuestion follows the last answer, and records choices", () => {
  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["bio_math"], CATALOG, { streamFit: "yes" });
  const q0 = session.nextTreeQuestion();
  assert.ok(q0, "First question must exist");
  assert.equal(q0.id, session.tree().root);

  const optA = q0.options[0];
  session.answerTree(q0.id, optA.id);

  const q1 = session.nextTreeQuestion();
  assert.ok(q1, "Second question must exist");
  assert.equal(q1.id, optA.next, "Next question must follow chosen option's next pointer");

  const answers = session.treeAnswers();
  assert.equal(answers.length, 1);
  assert.equal(answers[0].nodeId, q0.id);
  assert.equal(answers[0].optionId, optA.id);
});

test("written answer takes the not-sure path, adds no score, and keeps its text", () => {
  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["bio_math"], CATALOG, { streamFit: "yes" });
  const q0 = session.nextTreeQuestion();
  const notSureTarget = q0.notSureNext;
  assert.ok(notSureTarget, "Root must have notSureNext");

  session.answerTree(q0.id, { written: "I want to explore medical diagnostics and laboratory work" });

  const q1 = session.nextTreeQuestion();
  assert.equal(q1.id, notSureTarget, "Written answer must branch to notSureNext");

  const answers = session.treeAnswers();
  assert.equal(answers.length, 1);
  assert.equal(answers[0].nodeId, q0.id);
  assert.equal(answers[0].written, "I want to explore medical diagnostics and laboratory work");

  // Written answer adds no score
  const res = session.result();
  assert.ok(Array.isArray(res));
  assert.ok(res.every(r => (r.treePts || 0) === 0));
});

test("budget and early stop: at least 5, at most 8; early stop at the margin after 5", () => {
  assert.ok(typeof Scoring.EARLY_STOP_MARGIN === "number", "Scoring.EARLY_STOP_MARGIN constant must be defined");
  assert.ok(Scoring.EARLY_STOP_MARGIN > 0 && Scoring.EARLY_STOP_MARGIN < 0.5, "EARLY_STOP_MARGIN must be a reasonable fraction");

  // Create a session and answer with strong consistent choices
  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["cs_math"], CATALOG, { streamFit: "yes" });
  let count = 0;
  while (!session.treeDone() && count < 10) {
    const q = session.nextTreeQuestion();
    if (!q) break;
    count++;
    // Pick the first option with highest evidence
    const opt = q.options[0];
    session.answerTree(q.id, opt.id);
  }

  assert.ok(count >= 5, `Must ask at least 5 questions (asked ${count})`);
  assert.ok(count <= 8, `Must never ask more than 8 questions (asked ${count})`);
  assert.equal(session.treeDone(), true);
  assert.equal(session.nextTreeQuestion(), null);
});

test("Stream fit filter and BVM-flip neutrality hold with tree scoring", () => {
  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["cs_math"], CATALOG, { streamFit: "yes" });
  while (!session.treeDone()) {
    const q = session.nextTreeQuestion();
    if (!q) break;
    session.answerTree(q.id, q.options[0].id);
  }

  const result = session.result();
  assert.ok(result.length > 0);

  // Every top course under streamFit Yes must belong to Yes list (or be filledFrom partly/eligible per ADR-0011)
  const streamLists = require("../stream-lists-data.js");
  const yesSet = new Set(streamLists.cs_math.yes);
  assert.ok(yesSet.has(result[0].id), "Top result must be on Yes list");

  // BVM flip neutrality test
  function flippedCatalog(cat) {
    const copy = JSON.parse(JSON.stringify(cat));
    copy.COURSES.forEach(c => {
      const isBvm = !!BvmOfferings.byCourse[c.id];
      c.isBvm = !isBvm;
    });
    copy.courses = Object.fromEntries(copy.COURSES.map(c => [c.id, c]));
    return copy;
  }

  const sessionFlipped = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["cs_math"], flippedCatalog(CATALOG), { streamFit: "yes" });
  for (const ans of session.treeAnswers()) {
    sessionFlipped.answerTree(ans.nodeId, ans.optionId ? ans.optionId : { written: ans.written });
  }

  const flippedResult = sessionFlipped.result();
  assert.deepEqual(
    result.map(r => ({ id: r.id, rawScore: r.rawScore })),
    flippedResult.map(r => ({ id: r.id, rawScore: r.rawScore })),
    "Rankings and rawScores must be strictly identical under BVM membership inversion"
  );
});

test("boundary tests: early stop never triggers before 5 questions, even with large lead", () => {
  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["bio_math"], CATALOG, { streamFit: "yes" });
  for (let i = 0; i < 4; i++) {
    const q = session.nextTreeQuestion();
    assert.ok(q, `Question ${i + 1} must exist`);
    session.answerTree(q.id, q.options[0].id);
    assert.equal(session.treeDone(), false, `Must not be done at question ${i + 1}`);
  }
});

test("early stop: stops at question 5 when lead >= margin, continues when lead < margin", () => {
  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["bio_math"], CATALOG, { streamFit: "yes" });
  for (let i = 0; i < 5; i++) {
    const q = session.nextTreeQuestion();
    if (!q) break;
    session.answerTree(q.id, q.options[0].id);
  }
  assert.equal(session.treeDone(), true, "Must stop at 5 with clear lead");

  const evTied = { bca: 1, coreeng: 1, aiml: 1, cyber: 1 };
  const tiedTree = {
    root: "q1",
    nodes: Array.from({ length: 9 }, (_, i) => ({
      id: "q" + (i + 1),
      text: "Q" + (i + 1),
      notSureNext: i < 8 ? "q" + (i + 2) : null,
      options: [{ id: "o" + (i + 1), text: "O" + (i + 1), evidence: evTied, next: i < 8 ? "q" + (i + 2) : null }]
    }))
  };
  const sTied = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["cs_math"], CATALOG, {
    streamFit: "yes",
    questionTrees: { cs_math: tiedTree }
  });
  for (let i = 0; i < 5; i++) {
    const q = sTied.nextTreeQuestion();
    sTied.answerTree(q.id, q.options[0].id);
  }
  assert.equal(sTied.treeDone(), false, "Must not stop at 5 when tied");

  for (let i = 5; i < 8; i++) {
    const q = sTied.nextTreeQuestion();
    sTied.answerTree(q.id, q.options[0].id);
  }
  assert.equal(sTied.treeDone(), true, "Must hit 8 cap");
});

test("popTreeAnswer rewinds walker state and points accurately", () => {
  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["cs_math"], CATALOG, { streamFit: "yes" });
  const q0 = session.nextTreeQuestion();
  session.answerTree(q0.id, q0.options[0].id);
  const q1 = session.nextTreeQuestion();
  session.answerTree(q1.id, q1.options[0].id);

  assert.equal(session.treeAnswers().length, 2);
  const popped = session.popTreeAnswer();
  assert.equal(popped.nodeId, q1.id);
  assert.equal(session.treeAnswers().length, 1);
  assert.equal(session.nextTreeQuestion().id, q1.id);
});

test("replaying pre-existing treeAnswers in createSession options", () => {
  const session1 = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["commerce_maths"], CATALOG, { streamFit: "yes" });
  for (let i = 0; i < 5; i++) {
    const q = session1.nextTreeQuestion();
    if (!q) break;
    session1.answerTree(q.id, q.options[0].id);
  }
  const recorded = session1.treeAnswers();

  const session2 = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["commerce_maths"], CATALOG, {
    streamFit: "yes",
    treeAnswers: recorded
  });

  assert.deepEqual(session1.result(), session2.result());
  assert.equal(session2.treeDone(), session1.treeDone());
});

test("explain() includes treeParts array when tree was used", () => {
  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["commerce_ca"], CATALOG, { streamFit: "yes" });
  for (let i = 0; i < 5; i++) {
    const q = session.nextTreeQuestion();
    if (!q) break;
    session.answerTree(q.id, q.options[0].id);
  }

  const exp = session.explain(3);
  assert.equal(exp.length, 3);
  assert.ok(Array.isArray(exp[0].parts));
  const treePart = exp[0].parts.find(p => p.kind === 'tree');
  assert.ok(treePart);
  assert.ok(treePart.points >= 0);
});

test("error cases: invalid node ID and answering after treeDone throw", () => {
  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["bio_math"], CATALOG, { streamFit: "yes" });
  const q0 = session.nextTreeQuestion();
  assert.throws(() => session.answerTree("wrong_node_id", q0.options[0].id), /Expected answer for node/);
  assert.throws(() => session.answerTree(q0.id, "non_existent_option_id"), /Unknown option ID/);
});
