const test = require("node:test");
const assert = require("node:assert/strict");

test("validator accepts five-question paths and rejects early stops", async () => {
  const { validateQuestionTrees } = await import("../scripts/check-question-trees.mjs");
  const nodes = ["interest", "work_style", "values", "strength", "doubt"].map((dimension, i) => ({
    id: `q${i}`, combination: "bio_math", route: "deep_dive", dimension,
    text: "At home, which activity would you enjoy?", board: "both", allowsWritten: true,
    why: "Separates preferred activities.", notSureNext: i === 4 ? null : `q${i + 1}`,
    options: ["a", "b", "c"].map(id => ({ id: `q${i}${id}`, text: "Make something useful", evidence: { coreeng: 2 }, next: i === 4 ? null : `q${i + 1}` }))
  }));
  const data = { trees: [{ combination: "bio_math", route: "deep_dive", root: "q0", nodes }] };
  assert.deepEqual(validateQuestionTrees(data, { requireCoverage: false, requireCourseCoverage: false }), []);
  nodes[0].options[0].next = null;
  assert.match(validateQuestionTrees(data, { requireCoverage: false }).join("\n"), /path length/);
});

test("validator rejects unsafe content, broken graphs and ineligible Course evidence", async () => {
  const { validateQuestionTrees } = await import("../scripts/check-question-trees.mjs");
  function fixture() {
    return { trees: [{ combination: "pc_cs", route: "deep_dive", root: "n0", nodes:
      ["interest", "work_style", "values", "strength", "doubt"].map((dimension, i) => ({
        id: `n${i}`, combination: "pc_cs", route: "deep_dive", dimension,
        text: "At home, which activity would you enjoy?", board: "both", allowsWritten: true,
        why: "Separates preferences.", notSureNext: i === 4 ? null : `n${i + 1}`,
        options: ["a", "b", "c"].map(id => ({ id: `n${i}${id}`, text: "Build a useful tool", evidence: { bca: 2 }, next: i === 4 ? null : `n${i + 1}` }))
      })) }] };
  }
  const cases = [
    ["unknown Course", n => { n.options[0].evidence = { invented: 2 }; }],
    ["ineligible Course", n => { n.options[0].evidence = { med: 2 }; }],
    ["ineligible Course", n => { n.options[0].evidence = { coreeng: 2 }; }],
    ["weight", n => { n.options[0].evidence = { bca: 4 }; }],
    ["at most 2", n => { n.options[0].evidence = { bca: 1, cyber: 1, bba: 1 }; }],
    ["30 words", n => { n.text = Array(31).fill("word").join(" "); }],
    ["100 characters", n => { n.options[0].text = "x".repeat(101); }],
    ["3 or 4", n => { n.options.pop(); }],
    ["banned word", n => { n.options[0].text = "Visit a UNIVERSITY"; }],
    ["banned word", n => { n.text = "Consider college"; }],
    ["allowsWritten", n => { n.allowsWritten = false; }],
    ["dimension", n => { n.dimension = "aptitude"; }],
    ["missing next", n => { n.options[0].next = "absent"; }],
    ["cycle", n => { n.options[0].next = "n0"; }],
    ["same dimension", (n, data) => { data.trees[0].nodes[1].dimension = n.dimension; }],
    ["unreachable", (n, data) => { data.trees[0].nodes.push({ ...n, id: "orphan" }); }],
    ["duplicate node", (n, data) => { data.trees[0].nodes.push({ ...n }); }],
    ["path length", (n, data) => { data.trees[0].nodes[3].notSureNext = null; }],
    ["combination", n => { n.combination = "bio"; }],
    ["option id", n => { n.options[1].id = n.options[0].id; }],
    ["notSureNext", n => { delete n.notSureNext; }]
  ];
  for (const [message, mutate] of cases) {
    const data = fixture();
    mutate(data.trees[0].nodes[0], data);
    assert.ok(validateQuestionTrees(data, { requireCoverage: false, requireCourseCoverage: false }).some(error => error.includes(message)), message);
  }
  assert.match(validateQuestionTrees(fixture()).join("\n"), /coverage/);
});

test("all draft routes pass the validator CLI as reached by npm test", () => {
  const { spawnSync } = require("node:child_process");
  const path = require("node:path");
  const result = spawnSync(process.execPath, [path.join(__dirname, "../scripts/check-question-trees.mjs")], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /18 trees, \d+ nodes/);
});

test("validator checks every banned word and both path-length boundaries", async () => {
  const { validateQuestionTrees } = await import("../scripts/check-question-trees.mjs");
  const dimensions = ["interest", "work_style", "values", "strength", "doubt", "admired_model", "lived_experience"];
  const data = { trees: [{ combination: "bio_math", route: "explore", root: "p0", nodes:
    dimensions.map((dimension, i) => ({
      id: `p${i}`, combination: "bio_math", route: "explore", dimension,
      text: "At home, what would you choose?", board: "both", allowsWritten: true, why: "Preference.",
      notSureNext: i === 6 ? null : `p${i + 1}`,
      options: ["a", "b", "c", "d"].map(id => ({ id: `p${i}${id}`, text: "Try an activity", evidence: { bca: 1 }, next: i === 6 ? null : `p${i + 1}` }))
    })) }] };
  const check = value => validateQuestionTrees(value, { requireCoverage: false, requireCourseCoverage: false });
  assert.deepEqual(check(data), [], "seven distinct dimensions and four options are valid");
  for (const word of ["college", "university", "BVM", "IIT", "IIM", "fees", "salary"]) {
    const bad = structuredClone(data);
    bad.trees[0].nodes[0].options[0].text = `Explore ${word}`;
    assert.ok(check(bad).some(error => error.includes("banned word")), word);
  }
  const long = structuredClone(data);
  const nodes = long.trees[0].nodes;
  for (let i = 6; i < 9; i++) {
    if (i > 6) nodes.push({ ...structuredClone(nodes[0]), id: `p${i}` });
    nodes[i].notSureNext = i === 8 ? null : `p${i + 1}`;
    nodes[i].options = nodes[i].options.map(option => ({ ...option, id: `p${i}${option.id}`, next: nodes[i].notSureNext }));
  }
  assert.ok(check(long).some(error => error.includes("path length 9")));
});

function signalFixture() {
  return { trees: [{ combination: "pc_cs", route: "deep_dive", root: "s0", nodes:
    ["interest", "work_style", "values", "strength", "lived_experience"].map((dimension, i) => ({
      id: `s${i}`, combination: "pc_cs", route: "deep_dive", dimension,
      text: "For a class activity, which task would you choose?", board: "both", allowsWritten: true,
      why: "Draft activity preferences.", notSureNext: i === 4 ? null : `s${i + 1}`,
      options: ["a", "b", "c"].map(id => ({ id: `s${i}${id}`, text: "Sketch an animated character",
        evidence: { vfx: 2 }, next: i === 4 ? null : `s${i + 1}` }))
    })) }] };
}

test("every question needs Course signal and at most one neutral option", async () => {
  const { validateQuestionTrees } = await import("../scripts/check-question-trees.mjs");
  const data = signalFixture();
  const check = () => validateQuestionTrees(data, { requireCoverage: false, requireCourseCoverage: false }).join("\n");
  assert.equal(check(), "");
  data.trees[0].nodes[0].options[0].evidence = {};
  assert.equal(check(), "", "one neutral continuation remains honest");
  data.trees[0].nodes[0].options[1].evidence = {};
  assert.match(check(), /at most one option without Course evidence/);
  data.trees[0].nodes[0].options[2].evidence = {};
  assert.match(check(), /question has no Course evidence/);
});

test("neutral options must continue to a question", async () => {
  const { validateQuestionTrees } = await import("../scripts/check-question-trees.mjs");
  const data = signalFixture();
  data.trees[0].nodes[4].options[0].evidence = {};
  const check = () => validateQuestionTrees(data, { requireCoverage: false, requireCourseCoverage: false }).join("\n");
  assert.match(check(), /option without Course evidence must have a next node/);
  data.trees[0].nodes[4].options[0].evidence = { vfx: 0 };
  assert.match(check(), /option without Course evidence must have a next node/, "zero weights are not reachable signal");
});

test("Explore rejects any eligible Course with no reachable positive evidence", async () => {
  const { validateQuestionTrees } = await import("../scripts/check-question-trees.mjs");
  const data = signalFixture();
  data.trees[0].route = "explore";
  for (const node of data.trees[0].nodes) node.route = "explore";
  assert.match(validateQuestionTrees(data, { requireCoverage: false }).join("\n"), /eligible Course bca unreachable from Explore/);
});

test("Deep-dive requires both Yes and Partly Courses from its pinned lists", async () => {
  const { validateQuestionTrees } = await import("../scripts/check-question-trees.mjs");
  const data = signalFixture();
  data.courseCoverage = { deepDive: { pc_cs: { yes: ["vfx"], partly: ["vfx", "uiux", "vc"] } } };
  const check = () => validateQuestionTrees(data, { requireCoverage: false }).join("\n");
  assert.match(check(), /Yes\/Partly Course uiux unreachable from Deep-dive/);
  for (const node of data.trees[0].nodes) {
    node.options[1].evidence = { uiux: 2 };
    node.options[2].evidence = { vc: 1 };
  }
  assert.equal(check(), "");
  for (const node of data.trees[0].nodes) node.options[0].evidence = { uiux: 1 };
  assert.match(check(), /Yes\/Partly Course vfx unreachable from Deep-dive/);
  data.courseCoverage.deepDive.pc_cs.yes = ["vfx", "invented"];
  assert.match(check(), /unknown required Course invented/);
  delete data.courseCoverage;
  assert.match(check(), /missing pinned Yes\/Partly lists/);
});

test("draft coverage counts only positive evidence in reachable nodes", async () => {
  const { validateQuestionTrees } = await import("../scripts/check-question-trees.mjs");
  const { readFileSync } = require("node:fs");
  const draft = JSON.parse(readFileSync(require("node:path").join(__dirname, "../data/research/question-trees.draft.json"), "utf8"));
  const explore = structuredClone(draft.trees.find(tree => tree.combination === "bio_math" && tree.route === "explore"));
  const data = { trees: [explore] };
  assert.deepEqual(validateQuestionTrees(data, { requireCoverage: false }), []);
  for (const node of explore.nodes) for (const option of node.options) if (Object.hasOwn(option.evidence, "med")) option.evidence.med = 0;
  // A disconnected node cannot rescue a missing Course.
  const orphan = structuredClone(explore.nodes[1]);
  orphan.id = "disconnected";
  orphan.options[0].evidence = { med: 3 };
  explore.nodes.push(orphan);
  assert.match(validateQuestionTrees(data, { requireCoverage: false }).join("\n"), /eligible Course med unreachable from Explore/);

  const deep = structuredClone(draft.trees.find(tree => tree.combination === "commerce_maths" && tree.route === "deep_dive"));
  const partly = { trees: [deep], courseCoverage: draft.courseCoverage };
  assert.deepEqual(validateQuestionTrees(partly, { requireCoverage: false }), []);
  for (const node of deep.nodes) for (const option of node.options) delete option.evidence.aviation;
  assert.match(validateQuestionTrees(partly, { requireCoverage: false }).join("\n"), /Yes\/Partly Course aviation unreachable from Deep-dive/);
});
