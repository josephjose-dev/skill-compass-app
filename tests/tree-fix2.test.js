// tests/tree-fix2.test.js: Fix Round 2 (Ticket #69): MEDIUM-A reasons for tree parts, MEDIUM-B stale written.
const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const Scoring = require("../scoring.js");
const CATALOG = require("../catalog.js");
const SchoolReasons = require("../school-reasons.js");
const { fakeStore } = require("./ai/fixtures.js");

const group = Scoring.SUBJECT_COMBINATIONS["cs_math"];
function walk(path, extra = {}) {
  const s = Scoring.createSession(group, CATALOG, { streamFit: "yes", ...extra });
  for (const o of path) { const q = s.nextTreeQuestion(); s.answerTree(q.id, q.options[o].id); }
  return s;
}
function reasonsFor(s) {
  const ranking = s.result().slice(0, 3);
  return { ranking, reasons: SchoolReasons.build({ ranking, explain: s.explain(3), catalog: CATALOG }) };
}

test("MEDIUM-A: tree students get a reason line per top Course, in their own option words", () => {
  const s = walk([0, 0, 0, 0, 0]);
  const { reasons } = reasonsFor(s);
  assert.ok(reasons);
  for (const c of reasons.courses) assert.ok(c.lines.length >= 1, `no reason line for ${c.id}`);
  const q = s.nextTreeQuestion; // answered options appear by their text
  const first = Scoring.createSession(group, CATALOG, { streamFit: "yes" }).nextTreeQuestion().options[0].text;
  assert.ok(reasons.courses[0].lines.join(" ").includes(first), "top Course reasons quote the chosen option");
  assert.ok(!/[₹%]|\bLPA\b|\brank\b/i.test(JSON.stringify(reasons)), "no salary/fee/rank figures");
});

test("MEDIUM-A: a real score gap is not called level for tree students", () => {
  const { ranking, reasons } = reasonsFor(walk([0, 0, 0, 0, 0]));
  assert.ok(ranking[0].rawScore - ranking[1].rawScore > 0.1);
  assert.equal(reasons.compare[0].level, false, "67 vs 33 must not be 'level'");
  assert.ok(reasons.compare[0].items.length >= 1);
});

test("MEDIUM-A: genuinely equal scores are still level", () => {
  const rank = [{ id: "bca" }, { id: "aiml" }];
  const mk = id => ({ id, parts: [{ kind: "tree", id: "tree", points: 0.5, gap: 0, picks: [{ choice: "Same", points: 1 }] }] });
  const r = SchoolReasons.build({ ranking: rank, explain: [mk("bca"), mk("aiml")], catalog: CATALOG });
  assert.equal(r.compare[0].level, true);
});

test("MEDIUM-A: tree option text is shown as data (escaped by the renderer, no markup added here)", () => {
  const rank = [{ id: "bca" }, { id: "aiml" }];
  const ex = [{ id: "bca", parts: [{ kind: "tree", id: "tree", points: 0.9, gap: 0, picks: [{ choice: "<b>x</b>", points: 1 }] }] },
    { id: "aiml", parts: [{ kind: "tree", id: "tree", points: 0.1, gap: 0, picks: [] }] }];
  const r = SchoolReasons.build({ ranking: rank, explain: ex, catalog: CATALOG });
  assert.ok(r.courses[0].lines[0].includes("<b>x</b>"), "kept as plain text for escapeHtml at render");
});

test("MEDIUM-B: Back pops written; client source deletes it", () => {
  const src = require("node:fs").readFileSync(require("node:path").join(__dirname, "../school-quiz.js"), "utf8");
  const pops = src.match(/popTreeAnswer\(\)/g) || [];
  assert.ok(pops.length >= 1);
  assert.ok(/popTreeAnswer\(\)[^;]*;[\s\S]{0,200}delete state\.written\[/.test(src) || /const popped = [\s\S]{0,200}delete state\.written\[popped/.test(src),
    "popped node's written answer must be deleted");
});

test("MEDIUM-B: stale written for a node answered by option is rejected by submit (why the client must delete it)", async () => {
  const { createMemoryStore } = await import("../netlify/functions/lib/db.mjs");
  const { createSubmitHandler } = await import("../netlify/functions/submit.mjs");
  const store = { ...createMemoryStore(), ...fakeStore() };
  await store.putSchool({ code: "101", active: true });
  const handler = createSubmitHandler({ store });
  const s = walk([0, 0, 0, 0, 0]);
  const base = { school_code: "101", source: "real", grade: 12, stream_group: "math", subjects: group, quiz_version: "2",
    question_set_id: "fixed-v2", stream_fit: "yes", tree_answers: s.treeAnswers() };
  const mk = body => handler(new Request("http://localhost/submit", { method: "POST",
    headers: { "content-type": "application/json", "x-nf-client-connection-ip": "192.0.2.9" }, body: JSON.stringify(body) }));
  assert.equal((await mk({ ...base, submission_key: randomUUID() })).status, 201);
  const stale = await mk({ ...base, submission_key: randomUUID(), written: { [s.treeAnswers()[0].nodeId]: "old text" } });
  assert.equal(stale.status, 400);
});

test("Minor: fixedContext rejects blank/whitespace written tree answers", async () => {
  const { fixedContext } = await import("../netlify/functions/lib/fallback.mjs");
  const s = walk([0, 0, 0, 0, 0]);
  const answers = s.treeAnswers();
  const body = { grade: 12, subject_group: "math", subjects: group, stream_fit: "yes" };
  assert.ok(fixedContext({ ...body, tree_answers: answers }));
  for (const bad of ["   ", "\n\t", ""]) {
    assert.equal(fixedContext({ ...body, tree_answers: [{ nodeId: answers[0].nodeId, written: bad }, ...answers.slice(1)] }), null);
  }
});
