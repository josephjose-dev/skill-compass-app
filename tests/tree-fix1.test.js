// tests/tree-fix1.test.js
// Tests for Fix Round 1 (Ticket #69): HIGH-1 to HIGH-4, MEDIUM-5 to MEDIUM-7, LOW-8 to LOW-11.
const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const Scoring = require("../scoring.js");
const CATALOG = require("../catalog.js");
const { fakeStore } = require("./ai/fixtures.js");

function request(body, ip = "192.0.2.1") {
  return new Request("http://localhost/submit", {
    method: "POST",
    headers: { "content-type": "application/json", "x-nf-client-connection-ip": ip },
    body: JSON.stringify(body)
  });
}

test("HIGH-1: tree score includes dynamicAnswers and written adjustments; sectionSession ranking matches client", async () => {
  const { sectionSession } = await import("../netlify/functions/lib/fallback.mjs");

  // Create a cs_math Yes tree session
  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["cs_math"], CATALOG, { streamFit: "yes" });
  while (!session.treeDone()) {
    const q = session.nextTreeQuestion();
    if (!q) break;
    session.answerTree(q.id, q.options[0].id);
  }
  const treeAnswers = session.treeAnswers();
  const initialResult = session.result();

  // Add dynamic answers strongly favouring puresci and stats
  const dyn = [
    { questionId: "N1", optionId: "N1_opt", kind: "choice", w: { puresci: 3, stats: 3 }, max: { puresci: 3, stats: 3 } },
    { questionId: "N2", optionId: "N2_opt", kind: "choice", w: { puresci: 3, stats: 3 }, max: { puresci: 3, stats: 3 } }
  ];
  session.addDynamicAnswers(dyn);

  const afterResult = session.result();
  const puresciBefore = initialResult.find(r => r.id === "puresci")?.rawScore || 0;
  const puresciAfter = afterResult.find(r => r.id === "puresci")?.rawScore || 0;
  assert.ok(puresciAfter > puresciBefore, `puresci rawScore must increase (was ${puresciBefore}, now ${puresciAfter})`);

  // Server replay via sectionSession
  const fakeAiRow = {
    source: "ai",
    stream_group: "math",
    subject_group: "math",
    subjects: Scoring.SUBJECT_COMBINATIONS["cs_math"],
    fixed_context: {
      subjects: Scoring.SUBJECT_COMBINATIONS["cs_math"],
      stream_fit: "yes",
      tree_answers: treeAnswers
    },
    questions: [
      { id: "N1", type: "choice", options: [{ id: "N1_opt", w: { puresci: 3, stats: 3 } }] },
      { id: "N2", type: "choice", options: [{ id: "N2_opt", w: { puresci: 3, stats: 3 } }] }
    ]
  };
  const { session: serverSession } = sectionSession(fakeAiRow, { N1: "N1_opt", N2: "N2_opt" }, [], CATALOG);
  const serverResult = serverSession.result();
  assert.deepEqual(
    serverResult.map(r => ({ id: r.id, rawScore: r.rawScore })),
    afterResult.map(r => ({ id: r.id, rawScore: r.rawScore })),
    "Server replay (fallback.mjs sectionSession) must give the exact same ranking and scores as client"
  );
});

test("HIGH-2: submit tree path runs shared validations (written key blocklist, stream_fit, answers shape)", async () => {
  const { createMemoryStore } = await import("../netlify/functions/lib/db.mjs");
  const { createSubmitHandler } = await import("../netlify/functions/submit.mjs");

  const store = { ...createMemoryStore(), ...fakeStore() };
  await store.putSchool({ code: "101", active: true });
  const handler = createSubmitHandler({ store });

  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["cs_math"], CATALOG, { streamFit: "yes" });
  while (!session.treeDone()) {
    const q = session.nextTreeQuestion();
    if (!q) break;
    session.answerTree(q.id, q.options[0].id);
  }
  const treeAnswers = session.treeAnswers();

  const baseTreePayload = {
    school_code: "101",
    submission_key: randomUUID(),
    source: "real",
    grade: 12,
    stream_group: "math",
    subjects: Scoring.SUBJECT_COMBINATIONS["cs_math"],
    quiz_version: "2",
    question_set_id: "fixed-v2",
    stream_fit: "yes",
    tree_answers: treeAnswers
  };

  // 1. written key 'phone' -> 400
  const resPhone = await handler(request({ ...baseTreePayload, submission_key: randomUUID(), written: { phone: "9876543210" } }));
  assert.equal(resPhone.status, 400, "written key 'phone' must return 400");

  // 2. written key '__proto__' -> 400
  const resProto = await handler(request({ ...baseTreePayload, submission_key: randomUUID(), written: JSON.parse('{"__proto__": "malicious"}') }));
  assert.equal(resProto.status, 400, "written key '__proto__' must return 400");

  // 3. invalid stream_fit -> 400
  const resFit = await handler(request({ ...baseTreePayload, submission_key: randomUUID(), stream_fit: "invalid_fit" }));
  assert.equal(resFit.status, 400, "invalid stream_fit must return 400");

  // 4. answers invalid shape -> 400
  const resBadAnswers = await handler(request({ ...baseTreePayload, submission_key: randomUUID(), answers: { activities: { m_code: 1 } } }));
  assert.equal(resBadAnswers.status, 400, "non-empty answers in tree session must return 400");

  // 5. missing answers (absent) -> handled, not 503
  const resMissingAnswers = await handler(request({ ...baseTreePayload, submission_key: randomUUID() }));
  assert.notEqual(resMissingAnswers.status, 503, "missing answers must not throw 503");
  assert.equal(resMissingAnswers.status, 201, "valid tree payload with missing answers should succeed (201)");
});

test("HIGH-3: AI submit compares against server-cleaned tree answers (e.g. phone redacted)", async () => {
  const { createMemoryStore } = await import("../netlify/functions/lib/db.mjs");
  const { createSubmitHandler } = await import("../netlify/functions/submit.mjs");
  const { fixedContext } = await import("../netlify/functions/lib/fallback.mjs");

  const store = { ...createMemoryStore(), ...fakeStore() };
  await store.putSchool({ code: "101", active: true });
  const handler = createSubmitHandler({ store });

  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["cs_math"], CATALOG, { streamFit: "yes" });
  let count = 0;
  let writtenNodeId = null;
  while (!session.treeDone()) {
    const q = session.nextTreeQuestion();
    if (!q) break;
    count++;
    if (count === 3) {
      writtenNodeId = q.id;
      session.answerTree(q.id, { written: "call me 9876543210" });
    } else {
      session.answerTree(q.id, q.options[0].id);
    }
  }
  // Client's raw tree answers with unredacted phone number
  const rawTreeAnswers = session.treeAnswers().map(a => a.nodeId === writtenNodeId ? { nodeId: a.nodeId, written: "call me 9876543210" } : a);

  // fixedContext cleans the tree answers
  const fixed = fixedContext({
    grade: 12,
    subject_group: "math",
    subjects: Scoring.SUBJECT_COMBINATIONS["cs_math"],
    stream_fit: "yes",
    tree_answers: rawTreeAnswers
  });

  const sessionId = randomUUID();
  await store.insertAiSession({
    session_id: sessionId,
    school_code: "101",
    grade: 12,
    stream_group: "math",
    status: "reasoned",
    source: "ai",
    questions: [],
    section_answers: {},
    fixed_context: fixed.context,
    written: {}
  });

  const payload = {
    school_code: "101",
    submission_key: randomUUID(),
    source: "real",
    grade: 12,
    stream_group: "math",
    subjects: Scoring.SUBJECT_COMBINATIONS["cs_math"],
    quiz_version: "2",
    question_set_id: "fixed-v2",
    stream_fit: "yes",
    ai_session_id: sessionId,
    tree_answers: rawTreeAnswers
  };

  const response = await handler(request(payload));
  assert.equal(response.status, 201, "AI submit with raw PII tree_answers should match server-cleaned context and return 201");
  const jsonRes = await response.json();
  const row = await store.getResponse(jsonRes.report_id);
  const writtenItem = (row.tree_answers || []).find(a => a.nodeId === writtenNodeId);
  assert.ok(writtenItem, "Written answer item must exist");
  assert.equal(writtenItem.written, "call me [removed]", "Stored tree answer must be cleaned/redacted");
});

test("HIGH-4: eval-tree-gate picks tree answers blindly without expected_top3 and includes commerce_ca", () => {
  const evalScript = fs.readFileSync(path.join(__dirname, "../scripts/eval-tree-gate.js"), "utf8");
  assert.doesNotMatch(evalScript, /expectedWeights|expected_top3.*score/i, "eval-tree-gate must not use expected_top3 to choose answers");
  assert.match(evalScript, /commerce_ca/, "eval-tree-gate must include commerce_ca persona");
});

test("MEDIUM-5: generator ships slim shape with 18 keys under 350 KB and validates catalog course IDs", () => {
  const { build, generate } = require("../scripts/gen-question-trees.js");
  const draftPath = path.join(__dirname, "../data/research/question-trees.draft.json");
  const draft = JSON.parse(fs.readFileSync(draftPath, "utf8"));

  const data = build(CATALOG, draft);
  const keys = Object.keys(data).sort();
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
  assert.deepEqual(keys, expectedKeys);

  for (const k of keys) {
    const t = data[k];
    assert.deepEqual(Object.keys(t).sort(), ["nodes", "root"]);
    for (const n of t.nodes) {
      assert.deepEqual(Object.keys(n).sort(), ["id", "notSureNext", "options", "text"]);
      for (const opt of n.options) {
        assert.deepEqual(Object.keys(opt).sort(), ["evidence", "id", "next", "text"]);
      }
    }
  }

  // Bad catalog ID check
  const badDraft = JSON.parse(JSON.stringify(draft));
  badDraft.trees[0].nodes[0].options[0].evidence = { non_existent_course_12345: 3 };
  assert.throws(() => build(CATALOG, badDraft), /Course ID.*catalog/i);

  generate(path.join(__dirname, ".."));
  const outPath = path.join(__dirname, "../question-trees-data.js");
  const stat = fs.statSync(outPath);
  assert.ok(stat.size < 350 * 1024, `question-trees-data.js size (${stat.size} bytes) must be under 350 KB`);
});

test("MEDIUM-6: explain() for tree sessions returns parts array compatible with SchoolReasons and fallback.mjs", async () => {
  const SchoolReasons = require("../school-reasons.js");
  const { explainSection } = await import("../netlify/functions/lib/fallback.mjs");

  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["cs_math"], CATALOG, { streamFit: "yes" });
  while (!session.treeDone()) {
    const q = session.nextTreeQuestion();
    if (!q) break;
    session.answerTree(q.id, q.options[0].id);
  }

  const exp = session.explain(3);
  assert.ok(Array.isArray(exp), "explain() must return array");
  for (const row of exp) {
    assert.ok(Array.isArray(row.parts), `parts must be an array for ${row.id}`);
    for (const p of row.parts) {
      assert.equal(typeof p.kind, "string");
      assert.ok(Number.isFinite(p.points));
      assert.ok(Number.isFinite(p.gap));
    }
  }

  // SchoolReasons.build test
  const reasons = SchoolReasons.build({
    ranking: session.result().slice(0, 3),
    explain: exp,
    catalog: CATALOG
  });
  assert.ok(reasons, "SchoolReasons.build must succeed and not return null");
  assert.ok(reasons.courses.length >= 2, "Reasons must render for top courses");

  // fallback.mjs explainSection test
  const aiRow = {
    source: "ai",
    stream_group: "math",
    subject_group: "math",
    subjects: Scoring.SUBJECT_COMBINATIONS["cs_math"],
    fixed_context: {
      subjects: Scoring.SUBJECT_COMBINATIONS["cs_math"],
      stream_fit: "yes",
      tree_answers: session.treeAnswers()
    },
    questions: []
  };
  const sectionExp = explainSection(aiRow, {}, [], CATALOG);
  assert.ok(Array.isArray(sectionExp));
  assert.ok(Array.isArray(sectionExp[0].parts));
});

test("MEDIUM-7: early-stop without if, 8 cap on deep tree, submit treeDone enforcement", async () => {
  const { createMemoryStore } = await import("../netlify/functions/lib/db.mjs");
  const { createSubmitHandler } = await import("../netlify/functions/submit.mjs");

  // Case A: early stop stops at 5
  const sStop = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["cs_math"], CATALOG, { streamFit: "yes" });
  for (let i = 0; i < 5; i++) {
    const q = sStop.nextTreeQuestion();
    sStop.answerTree(q.id, q.options[0].id);
  }
  assert.equal(sStop.treeDone(), true, "Must stop at 5 with clear lead");

  // Case B: early stop continues after 5 when lead < margin
  const evTied = { bca: 1, coreeng: 1, aiml: 1, cyber: 1 };
  const tiedTree = {
    root: "q1",
    nodes: [
      { id: "q1", text: "Q1", notSureNext: "q2", options: [{ id: "o1", text: "O1", evidence: evTied, next: "q2" }] },
      { id: "q2", text: "Q2", notSureNext: "q3", options: [{ id: "o2", text: "O2", evidence: evTied, next: "q3" }] },
      { id: "q3", text: "Q3", notSureNext: "q4", options: [{ id: "o3", text: "O3", evidence: evTied, next: "q4" }] },
      { id: "q4", text: "Q4", notSureNext: "q5", options: [{ id: "o4", text: "O4", evidence: evTied, next: "q5" }] },
      { id: "q5", text: "Q5", notSureNext: "q6", options: [{ id: "o5", text: "O5", evidence: evTied, next: "q6" }] },
      { id: "q6", text: "Q6", notSureNext: "q7", options: [{ id: "o6", text: "O6", evidence: evTied, next: "q7" }] },
      { id: "q7", text: "Q7", notSureNext: "q8", options: [{ id: "o7", text: "O7", evidence: evTied, next: "q8" }] },
      { id: "q8", text: "Q8", notSureNext: "q9", options: [{ id: "o8", text: "O8", evidence: evTied, next: "q9" }] },
      { id: "q9", text: "Q9", notSureNext: null, options: [{ id: "o9", text: "O9", evidence: evTied, next: null }] }
    ]
  };
  const sTied = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["cs_math"], CATALOG, {
    streamFit: "yes",
    questionTrees: { cs_math: tiedTree }
  });
  for (let i = 0; i < 5; i++) {
    const q = sTied.nextTreeQuestion();
    sTied.answerTree(q.id, q.options[0].id);
  }
  assert.equal(sTied.treeDone(), false, "Must not stop at 5 when courses are tied (lead < margin)");

  // Continue to 8 cap
  for (let i = 5; i < 8; i++) {
    const q = sTied.nextTreeQuestion();
    sTied.answerTree(q.id, q.options[0].id);
  }
  assert.equal(sTied.treeAnswers().length, 8);
  assert.equal(sTied.treeDone(), true, "Must hit 8 cap and mark treeDone true");

  // Server submit: 4 answers rejected, incomplete tree rejected
  const store = { ...createMemoryStore(), ...fakeStore() };
  await store.putSchool({ code: "101", active: true });
  const handler = createSubmitHandler({ store });
  const basePayload = {
    school_code: "101", submission_key: randomUUID(), source: "real", grade: 12, stream_group: "math",
    subjects: Scoring.SUBJECT_COMBINATIONS["cs_math"], quiz_version: "2", question_set_id: "fixed-v2", stream_fit: "yes"
  };

  const res4 = await handler(request({ ...basePayload, submission_key: randomUUID(), tree_answers: sStop.treeAnswers().slice(0, 4) }));
  assert.equal(res4.status, 400, "4 answers must be rejected");

  // A shipped cs_math path (options 0,0,1,0,0) gives 5 valid answers with treeDone() false.
  const sShort = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["cs_math"], CATALOG, { streamFit: "yes" });
  for (const o of [0, 0, 1, 0, 0]) { const q = sShort.nextTreeQuestion(); sShort.answerTree(q.id, q.options[o].id); }
  assert.equal(sShort.treeAnswers().length, 5);
  assert.equal(sShort.treeDone(), false, "shipped path must be genuinely incomplete");
  const resIncomplete = await handler(request({ ...basePayload, submission_key: randomUUID(), tree_answers: sShort.treeAnswers() }));
  assert.equal(resIncomplete.status, 400, "Incomplete tree must be rejected if treeDone is false");

  // Repeated node
  const repeated = [sStop.treeAnswers()[0], sStop.treeAnswers()[0], ...sStop.treeAnswers().slice(1, 4)];
  const resRepeated = await handler(request({ ...basePayload, submission_key: randomUUID(), tree_answers: repeated }));
  assert.equal(resRepeated.status, 400, "Repeated node must be rejected");

  // Unreachable node
  const unreachable = [...sStop.treeAnswers().slice(0, 4), { nodeId: "some_unreachable_node", optionId: "opt" }];
  const resUnreachable = await handler(request({ ...basePayload, submission_key: randomUUID(), tree_answers: unreachable }));
  assert.equal(resUnreachable.status, 400, "Unreachable node must be rejected");

  // Written > 300 capped
  const longText = "a".repeat(350);
  const sWritten = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["cs_math"], CATALOG, { streamFit: "yes" });
  for (let i = 0; i < 4; i++) {
    const q = sWritten.nextTreeQuestion();
    sWritten.answerTree(q.id, q.options[0].id);
  }
  const lastQ = sWritten.nextTreeQuestion();
  const treeAnswersWithLongWritten = [
    ...sWritten.treeAnswers(),
    { nodeId: lastQ.id, written: longText }
  ];
  const resLong = await handler(request({ ...basePayload, submission_key: randomUUID(), tree_answers: treeAnswersWithLongWritten }));
  assert.equal(resLong.status, 201, "Long written answer must be accepted (and capped)");
  const jsonLong = await resLong.json();
  const savedRow = await store.getResponse(jsonLong.report_id);
  const savedWritten = (savedRow.tree_answers || []).find(a => a.nodeId === lastQ.id);
  assert.ok(savedWritten);
  assert.equal(savedWritten.written.length, 300, "Stored written answer must be capped to 300 characters");
});

test("LOW-8: popTreeAnswer resets treeDone and allows navigation back without infinite loop", () => {
  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["cs_math"], CATALOG, { streamFit: "yes" });
  while (!session.treeDone()) {
    const q = session.nextTreeQuestion();
    if (!q) break;
    session.answerTree(q.id, q.options[0].id);
  }
  assert.equal(session.treeDone(), true);
  const popped = session.popTreeAnswer();
  assert.ok(popped);
  assert.equal(session.treeDone(), false, "After popTreeAnswer, treeDone must be false");
  assert.ok(session.nextTreeQuestion(), "nextTreeQuestion must return the last question, not null");
});

test("LOW-9: blank or whitespace-only written tree answer rejected on server", async () => {
  const { createMemoryStore } = await import("../netlify/functions/lib/db.mjs");
  const { createSubmitHandler } = await import("../netlify/functions/submit.mjs");

  const store = { ...createMemoryStore(), ...fakeStore() };
  await store.putSchool({ code: "101", active: true });
  const handler = createSubmitHandler({ store });

  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS["cs_math"], CATALOG, { streamFit: "yes" });
  // Answer 4 valid options, then 5th with whitespace
  for (let i = 0; i < 4; i++) {
    const q = session.nextTreeQuestion();
    session.answerTree(q.id, q.options[0].id);
  }
  const q4 = session.nextTreeQuestion();
  const treeAnswers = [
    ...session.treeAnswers(),
    { nodeId: q4.id, written: "    " }
  ];

  const payload = {
    school_code: "101", submission_key: randomUUID(), source: "real", grade: 12, stream_group: "math",
    subjects: Scoring.SUBJECT_COMBINATIONS["cs_math"], quiz_version: "2", question_set_id: "fixed-v2", stream_fit: "yes",
    tree_answers: treeAnswers
  };
  const res = await handler(request(payload));
  assert.equal(res.status, 400, "Whitespace-only written answer must return 400");
});

test("LOW-10: generate-section reads tree option evidence, populating scores", async () => {
  const genScript = fs.readFileSync(path.join(__dirname, "../netlify/functions/generate-section.mjs"), "utf8");
  assert.doesNotMatch(genScript, /scores:\s*opt\?\.w/, "generate-section must not read opt?.w for tree questions");
  assert.match(genScript, /scores:\s*opt\?\.evidence/, "generate-section must read opt?.evidence for tree questions");
});

test("LOW-11: TREE_SUBJECT_BONUS constant named and equals 0.03", () => {
  assert.equal(Scoring.TREE_SUBJECT_BONUS, 0.03);
});
