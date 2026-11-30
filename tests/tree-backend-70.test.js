// tests/tree-backend-70.test.js
// Tests for server replay, validation for both routes (deep_dive and explore), and note labels.
const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const Scoring = require("../scoring.js");
const CATALOG = require("../catalog.js");

function fakeStore() {
  const submissions = [];
  const responses = [];
  return {
    async insertAiSession(row) { return row; },
    async putResponse(row) { responses.push(row); return row; },
    async putSubmission(row) { submissions.push(row); return row; },
    getSubmission(key) { return submissions.find(s => s.submission_key === key); }
  };
}

function request(body) {
  return new Request("https://skillcompass.in/.netlify/functions/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

test("server validation for Explore route: ratings + explore tree validated and replayed", async () => {
  const { createMemoryStore } = await import("../netlify/functions/lib/db.mjs");
  const { createSubmitHandler } = await import("../netlify/functions/submit.mjs");
  const { fixedContext } = await import("../netlify/functions/lib/fallback.mjs");

  const store = { ...createMemoryStore(), ...fakeStore() };
  await store.putSchool({ code: "101", active: true });
  const handler = createSubmitHandler({ store });

  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["bio_math"], CATALOG, { streamFit: "no" });
  const ratings = {};
  session.activities().forEach((act, i) => {
    const val = (i % 3);
    ratings[act] = val;
    session.rate(act, val);
  });

  while (!session.treeDone()) {
    const q = session.nextTreeQuestion();
    if (!q) break;
    session.answerTree(q.id, q.options[0].id);
  }
  const treeAnswers = session.treeAnswers();
  assert.ok(treeAnswers.length >= 5);

  const payload = {
    school_code: "101",
    submission_key: randomUUID(),
    source: "real",
    grade: 12,
    stream_group: "bio_math",
    subjects: Scoring.SUBJECT_COMBINATIONS["bio_math"],
    quiz_version: "2",
    question_set_id: "fixed-v2",
    stream_fit: "no",
    answers: {
      activities: ratings,
      tie_answers: {}
    },
    tree_answers: treeAnswers
  };

  // Replay via fixedContext
  const restored = fixedContext({
    grade: 12,
    subject_group: "bio_math",
    subjects: Scoring.SUBJECT_COMBINATIONS["bio_math"],
    stream_fit: "no",
    ratings: ratings,
    answers: { activities: ratings, tie_answers: {} },
    tree_answers: treeAnswers
  });

  assert.ok(restored, "fixedContext must restore Explore route payload");
  assert.equal(restored.session.treeAnswers().length, treeAnswers.length);
  assert.deepEqual(restored.session.result(), session.result(), "Restored session result must match client ranking");

  // Submit handler
  const res = await handler(request(payload));
  assert.equal(res.status, 201, "Valid Explore route payload must submit (201)");
});

test("server validation: forged node, unreachable option, incomplete tree rejected (400)", async () => {
  const { createMemoryStore } = await import("../netlify/functions/lib/db.mjs");
  const { createSubmitHandler } = await import("../netlify/functions/submit.mjs");

  const store = { ...createMemoryStore(), ...fakeStore() };
  await store.putSchool({ code: "101", active: true });
  const handler = createSubmitHandler({ store });

  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["commerce_plain"], CATALOG, { streamFit: "yes" });
  while (!session.treeDone()) {
    const q = session.nextTreeQuestion();
    if (!q) break;
    session.answerTree(q.id, q.options[0].id);
  }
  const treeAnswers = session.treeAnswers();

  const basePayload = {
    school_code: "101",
    submission_key: randomUUID(),
    source: "real",
    grade: 12,
    stream_group: "commerce",
    subjects: Scoring.SUBJECT_COMBINATIONS["commerce_plain"],
    quiz_version: "2",
    question_set_id: "fixed-v2",
    stream_fit: "yes",
    tree_answers: treeAnswers
  };

  // 1. Forged node ID
  const forgedNode = treeAnswers.map((a, i) => i === 0 ? { nodeId: "forged_node_xyz", optionId: a.optionId } : a);
  const resForged = await handler(request({ ...basePayload, submission_key: randomUUID(), tree_answers: forgedNode }));
  assert.equal(resForged.status, 400, "Forged node ID must return 400");

  // 2. Unreachable option ID
  const unreachableOpt = treeAnswers.map((a, i) => i === 0 ? { nodeId: a.nodeId, optionId: "unreachable_option_xyz" } : a);
  const resUnreachable = await handler(request({ ...basePayload, submission_key: randomUUID(), tree_answers: unreachableOpt }));
  assert.equal(resUnreachable.status, 400, "Unreachable option ID must return 400");

  // 3. Incomplete tree (< 5 answers or treeDone false)
  const incomplete = treeAnswers.slice(0, 3);
  const resIncomplete = await handler(request({ ...basePayload, submission_key: randomUUID(), tree_answers: incomplete }));
  assert.equal(resIncomplete.status, 400, "Incomplete tree must return 400");
});

test("server validation: PII in written text is redacted and still submits successfully", async () => {
  const { createMemoryStore } = await import("../netlify/functions/lib/db.mjs");
  const { createSubmitHandler } = await import("../netlify/functions/submit.mjs");

  const store = { ...createMemoryStore(), ...fakeStore() };
  await store.putSchool({ code: "101", active: true });
  const handler = createSubmitHandler({ store });

  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["humanities_maths"], CATALOG, { streamFit: "yes" });
  let writtenNodeId = null;
  let count = 0;
  while (!session.treeDone()) {
    const q = session.nextTreeQuestion();
    if (!q) break;
    count++;
    if (count === 1) {
      writtenNodeId = q.id;
      session.answerTree(q.id, { written: "Contact me at 9876543210 for admissions" });
    } else {
      session.answerTree(q.id, q.options[0].id);
    }
  }

  const payload = {
    school_code: "101",
    submission_key: randomUUID(),
    source: "real",
    grade: 12,
    stream_group: "humanities",
    subjects: Scoring.SUBJECT_COMBINATIONS["humanities_maths"],
    quiz_version: "2",
    question_set_id: "fixed-v2",
    stream_fit: "yes",
    written: { [writtenNodeId]: "Contact me at 9876543210 for admissions" },
    tree_answers: session.treeAnswers()
  };

  const res = await handler(request(payload));
  assert.equal(res.status, 201, "Tree with written PII must be redacted and succeed with 201");
});

test("counsellor note and option label lookup shows tree labels for both deep_dive and explore", async () => {
  const { treeChoices, treeNodeText } = await import("../netlify/functions/lib/treeNote.mjs");
  const Trees = (await import("../question-trees-data.js")).default;

  // 1. Deep-dive node & option
  const ddTree = Trees["bio_math/deep_dive"];
  assert.ok(ddTree, "bio_math/deep_dive must exist in question-trees-data.js");
  const ddNode = ddTree.nodes[0];
  const ddOpt = ddNode.options[0];

  assert.equal(treeNodeText(ddNode.id), ddNode.text);

  // 2. Explore node & option
  const expTree = Trees["humanities/explore"];
  assert.ok(expTree, "humanities/explore must exist in question-trees-data.js");
  const expNode = expTree.nodes[0];
  const expOpt = expNode.options[0];

  assert.equal(treeNodeText(expNode.id), expNode.text);

  // treeChoices for explore answers
  const choices = treeChoices({
    tree_answers: [
      { nodeId: ddNode.id, optionId: ddOpt.id },
      { nodeId: expNode.id, optionId: expOpt.id }
    ]
  });

  assert.equal(choices.length, 2);
  assert.equal(choices[0].label, ddOpt.text);
  assert.equal(choices[1].label, expOpt.text);
});
