// tests/tree-server-replay.test.js
// Tests for server replay of tree answers in fallback.mjs, validation, and migration 0027.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Scoring = require("../scoring.js");
const CATALOG = require("../catalog.js");

const root = path.resolve(__dirname, "..");

test("migration 0027_tree_answers.sql exists and defines checked jsonb column", () => {
  const migPath = path.join(root, "supabase/migrations/0027_tree_answers.sql");
  assert.ok(fs.existsSync(migPath), "0027_tree_answers.sql must exist");
  const sql = fs.readFileSync(migPath, "utf8");
  assert.match(sql, /alter table public\.submissions add column tree_answers jsonb/i);
  assert.match(sql, /check/i);
  assert.match(sql, /NEVER applied/i);
});

test("fixedContext accepts and replays valid tree_answers payload without requiring ratings", async () => {
  const { fixedContext } = await import("../netlify/functions/lib/fallback.mjs");
  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["cs_math"], CATALOG, { streamFit: "yes" });
  while (!session.treeDone()) {
    const q = session.nextTreeQuestion();
    if (!q) break;
    session.answerTree(q.id, q.options[0].id);
  }
  const treeAnswers = session.treeAnswers();
  assert.ok(treeAnswers.length >= 5 && treeAnswers.length <= 8);

  const payload = {
    grade: 12,
    subject_group: "math",
    subjects: Scoring.SUBJECT_COMBINATIONS["cs_math"],
    stream_fit: "yes",
    tree_answers: treeAnswers
  };

  const restored = fixedContext(payload);
  assert.ok(restored, "fixedContext should succeed with tree_answers");
  assert.ok(restored.session, "Session must be restored");
  assert.equal(restored.session.treeAnswers().length, treeAnswers.length);
  assert.deepEqual(restored.session.result(), session.result());
  assert.ok(Array.isArray(restored.context.tree_answers));
});

test("fixedContext accepts tree_answers with written answer and body.written", async () => {
  const { fixedContext } = await import("../netlify/functions/lib/fallback.mjs");
  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["cs_math"], CATALOG, { streamFit: "yes" });
  let count = 0;
  let writtenNodeId = null;
  while (!session.treeDone()) {
    const q = session.nextTreeQuestion();
    if (!q) break;
    count++;
    if (count === 3) {
      writtenNodeId = q.id;
      session.answerTree(q.id, { written: "Custom robotics interest" });
    } else {
      session.answerTree(q.id, q.options[0].id);
    }
  }
  const treeAnswers = session.treeAnswers();
  const payload = {
    grade: 12,
    subject_group: "math",
    subjects: Scoring.SUBJECT_COMBINATIONS["cs_math"],
    stream_fit: "yes",
    tree_answers: treeAnswers,
    written: { [writtenNodeId]: "Custom robotics interest" }
  };
  const restored = fixedContext(payload);
  assert.ok(restored, "fixedContext should succeed with written tree answer");
  assert.equal(restored.session.treeAnswers().length, treeAnswers.length);
});

test("fixedContext still accepts legacy payloads without tree_answers (backward compatibility)", async () => {
  const { fixedContext } = await import("../netlify/functions/lib/fallback.mjs");
  const fixture = require("./ai/personas-2026-10-12.json");
  const persona = fixture.personas[0];
  const payload = {
    grade: persona.grade,
    subject_group: persona.subject_group,
    ratings: persona.ratings,
    answers: persona.answers,
    written: persona.written || {},
    stream_fit: "no"
  };

  const restored = fixedContext(payload);
  assert.ok(restored, "Old payload must still be accepted");
  assert.ok(restored.session);
  assert.equal(restored.session.answeredActivityCount(), Object.keys(persona.ratings).length);
});

test("fixedContext rejects invalid tree_answers: unknown node, unknown option, or > 8 answers", async () => {
  const { fixedContext } = await import("../netlify/functions/lib/fallback.mjs");
  const basePayload = {
    grade: 12,
    subject_group: "math",
    subjects: Scoring.SUBJECT_COMBINATIONS["cs_math"],
    stream_fit: "yes"
  };

  // Unknown node ID
  assert.equal(fixedContext({ ...basePayload, tree_answers: [{ nodeId: "non_existent_node", optionId: "some_opt" }] }), null);

  // > 8 answers
  const tooMany = Array.from({ length: 9 }, (_, i) => ({ nodeId: `node_${i}`, optionId: `opt_${i}` }));
  assert.equal(fixedContext({ ...basePayload, tree_answers: tooMany }), null);

  // < 5 answers
  const tooFew = Array.from({ length: 4 }, (_, i) => ({ nodeId: `node_${i}`, optionId: `opt_${i}` }));
  assert.equal(fixedContext({ ...basePayload, tree_answers: tooFew }), null);
});
