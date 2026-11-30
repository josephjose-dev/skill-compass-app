const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const CATALOG = require("../catalog.js");
const Scoring = require("../scoring.js");
const Text = require("../school-text.js");
const { fakeStore, output, spend } = require("./ai/fixtures.js");
const { enterSchoolCode } = require("./helpers/school-code.js");

const root = path.resolve(__dirname, "..");

test("M1: submit handler stores filled_places and preserves filled_from in det_ranking and final_top3 for commerce_ca + yes", async () => {
  const { createSubmitHandler } = await import("../netlify/functions/submit.mjs");
  const { createMemoryStore } = await import("../netlify/functions/lib/db.mjs");

  const store = { ...createMemoryStore(), ...fakeStore() };
  await store.putSchool({ code: "100", active: true, name: "Test School" });
  const handler = createSubmitHandler({ store });

  const session = Scoring.createSession("commerce", undefined, {
    subjects: Scoring.SUBJECT_COMBINATIONS.commerce_ca,
    mathsAnswer: "no"
  });
  const ratings = Object.fromEntries(session.activities().map(id => [id, 2]));
  for (const [id, val] of Object.entries(ratings)) session.rate(id, val);
  session.pickField("business");
  const tie_answers = {};
  for (const q of session.questions("business")) tie_answers[q.id] = q.options[0].id;

  const submissionBody = {
    school_code: "100",
    submission_key: "00000000-0000-4000-8000-000000000051",
    source: "real",
    grade: 12,
    stream_group: "commerce",
    maths_answer: "no",
    subjects: Scoring.SUBJECT_COMBINATIONS.commerce_ca,
    quiz_version: "2",
    question_set_id: "fixed-v2",
    answers: {
      activities: ratings,
      tie_answers,
      field_pick: "business"
    },
    stream_fit: "yes"
  };

  const makeReq = (body) => new Request("http://localhost/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  const res = await handler(makeReq(submissionBody));
  assert.equal(res.status, 201);
  const data = await res.json();
  const saved = await store.getResponse(data.report_id);

  // commerce_ca Yes list has only bcom and bba. The 3rd place is filled from partly!
  assert.ok(saved.filled_places && saved.filled_places.length > 0, "filled_places should be stored on the Response");
  assert.ok(saved.det_ranking.some(r => r.filled_from), "det_ranking should preserve filled_from");
  assert.ok(saved.final_top3.some(r => r.filled_from), "final_top3 should preserve filled_from");
});

test("M1: fallback scoreSection preserves filled_from", async () => {
  const { scoreSection } = await import("../netlify/functions/lib/fallback.mjs");
  const row = {
    stream_group: "commerce",
    fixed_context: {
      subjects: Scoring.SUBJECT_COMBINATIONS.commerce_ca,
      maths_answer: "no",
      stream_fit: "yes",
      ratings: { a1: 3 },
      answers: {},
      field_pick: null
    },
    questions: { questions: [] },
    section_answers: {}
  };
  const ranking = scoreSection(row, {});
  assert.ok(ranking.some(r => r.filled_from), "scoreSection should preserve filled_from");
});

test("M1: result page shows plain labels for filled courses", () => {
  globalThis.SchoolText = Text;
  globalThis.CATALOG = CATALOG;
  globalThis.document = { title: "" };
  globalThis.window = { addEventListener() {} };
  require("../school-report.js");
  const SchoolReport = globalThis.window.SchoolReport;

  // Check text keys exist
  assert.equal(Text.t("report.filled.partly"), "Close to your subjects");
  assert.equal(Text.t("report.filled.eligible"), "Another option you can study");

  // Render report HTML with filled course
  const ranking = [
    { id: "bcom", pct: 90 },
    { id: "bba", pct: 85 },
    { id: "bhm", pct: 70, filledFrom: "partly" }
  ];
  const html = SchoolReport.base({ ranking, reportId: "REP-100" });
  assert.ok(html.includes("Close to your subjects"), "Result HTML must include 'Close to your subjects'");
});

test("M2: generate-section candidate lists never offer BBA to cs_math + yes", async () => {
  const { createGenerateSectionHandler } = await import("../netlify/functions/generate-section.mjs");

  let capturedBody = null;
  const gemini = async (body) => {
    capturedBody = body;
    return { output: output(), tokensIn: 10, tokensOut: 10 };
  };

  const store = fakeStore();
  const handler = createGenerateSectionHandler({ store, gemini, spend: spend(), mode: "ai", log() {} });

  const session = Scoring.createSession("math", undefined, {
    subjects: Scoring.SUBJECT_COMBINATIONS.cs_math,
    mathsAnswer: "yes"
  });
  const ratings = Object.fromEntries(session.activities().map(id => [id, 2]));
  for (const [id, val] of Object.entries(ratings)) session.rate(id, val);
  session.pickField("tech");
  const answers = {};
  for (const q of session.questions("tech")) answers[q.id] = q.options[0].id;

  const reqBody = {
    grade: 12,
    school_code: "100",
    subject_group: "math",
    subjects: Scoring.SUBJECT_COMBINATIONS.cs_math,
    ratings,
    answers,
    written: {},
    stream_fit: "yes",
    wait_budget_ms: 45000
  };

  await handler(new Request("http://localhost/generate-section", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(reqBody)
  }));

  assert.ok(capturedBody, "Gemini should have been called");
  const promptText = capturedBody.contents[0].parts[0].text;
  assert.ok(!promptText.includes('"id":"bba"'), "open_courses and allowed_courses must not contain BBA for cs_math + yes");
});

test("M2: reason candidate lists never offer BBA to cs_math + yes", async () => {
  const { createReasonHandler } = await import("../netlify/functions/reason.mjs");

  let capturedBody = null;
  const gemini = async (body) => {
    capturedBody = body;
    return {
      output: {
        labels: {},
        adjustments: [],
        note: "You did well and this fits your path."
      },
      tokensIn: 10,
      tokensOut: 10
    };
  };

  const store = fakeStore();
  const sessionId = "00000000-0000-4000-8000-000000000099";

  const session = Scoring.createSession("math", undefined, {
    subjects: Scoring.SUBJECT_COMBINATIONS.cs_math,
    mathsAnswer: "yes"
  });
  const ratings = Object.fromEntries(session.activities().map(id => [id, 2]));
  for (const [id, val] of Object.entries(ratings)) session.rate(id, val);
  session.pickField("tech");
  const answers = {};
  for (const q of session.questions("tech")) answers[q.id] = q.options[0].id;

  await store.insertAiSession({
    session_id: sessionId,
    school_code: "100",
    grade: 12,
    stream_group: "math",
    status: "generated",
    fixed_context: {
      subjects: Scoring.SUBJECT_COMBINATIONS.cs_math,
      maths_answer: "yes",
      stream_fit: "yes",
      ratings,
      answers,
      field_pick: "tech"
    },
    questions: { questions: [] },
    written: {}
  });

  const handler = createReasonHandler({ store, gemini, spend: spend(), mode: "ai", log() {} });
  await handler(new Request("http://localhost/reason", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ai_session_id: sessionId, section_answers: {}, wait_budget_ms: 45000 })
  }));

  assert.ok(capturedBody, "Gemini should have been called");
  const promptText = capturedBody.contents[0].parts[0].text;
  assert.ok(!promptText.includes('"id":"bba"'), "allowed_courses in reason must not contain BBA for cs_math + yes");
});

test("L1: submitting unmatched subjects with stream_fit 'yes' stores 'no'", async () => {
  const { createSubmitHandler } = await import("../netlify/functions/submit.mjs");
  const { createMemoryStore } = await import("../netlify/functions/lib/db.mjs");

  const store = { ...createMemoryStore(), ...fakeStore() };
  await store.putSchool({ code: "100", active: true, name: "Test School" });
  const handler = createSubmitHandler({ store });

  const session = Scoring.createSession("math", undefined, {
    subjects: ["physics", "history", "art"],
    mathsAnswer: "no"
  });
  const ratings = Object.fromEntries(session.activities().map(id => [id, 2]));
  for (const [id, val] of Object.entries(ratings)) session.rate(id, val);
  session.pickField("business");
  const tie_answers = {};
  for (const q of session.questions("business")) tie_answers[q.id] = q.options[0].id;

  const submissionBody = {
    school_code: "100",
    submission_key: "00000000-0000-4000-8000-000000000052",
    source: "real",
    grade: 12,
    stream_group: "math",
    maths_answer: "no",
    subjects: ["physics", "history", "art"], // unmatched
    quiz_version: "2",
    question_set_id: "fixed-v2",
    answers: {
      activities: ratings,
      tie_answers,
      field_pick: "business"
    },
    stream_fit: "yes" // client sent 'yes'
  };

  const makeReq = (body) => new Request("http://localhost/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  const res = await handler(makeReq(submissionBody));
  assert.equal(res.status, 201);
  const data = await res.json();
  const saved = await store.getResponse(data.report_id);
  assert.equal(saved.stream_fit, "no", "Effective stream_fit for unmatched subjects must be 'no'");
});

test("L2 + L3: gen-stream-lists fails on unknown course ID", () => {
  const { build } = require("../scripts/gen-stream-lists.js");
  const fakeDraft = {
    groups: [
      {
        id: "cs_math",
        yes: [{ courseId: "unknown_course_xyz" }]
      }
    ]
  };
  assert.throws(() => build(CATALOG, fakeDraft, Scoring), /Unknown Course ID/);
});

test("L2: Netlify functions and Scoring load stream lists and throw if unavailable under yes", () => {
  // Test netlify.toml included_files includes stream-lists-data.js
  const toml = fs.readFileSync(path.join(root, "netlify.toml"), "utf8");
  assert.ok(toml.includes('"stream-lists-data.js"'), "netlify.toml must include stream-lists-data.js in functions.included_files");

  // Scoring with yes throws if stream lists unavailable
  assert.throws(() => {
    Scoring.applyStreamFit([{ id: "aiml", pct: 90 }], "cs_math", "yes", {});
  }, /Stream fit lists unavailable/);
});

test("L4: stream_fit never appears in Gemini request body", async () => {
  const { createGenerateSectionHandler } = await import("../netlify/functions/generate-section.mjs");
  const { createReasonHandler } = await import("../netlify/functions/reason.mjs");

  let generatePayload = null;
  let reasonPayload = null;
  const genGemini = async (body) => {
    generatePayload = body;
    return { output: output(), tokensIn: 10, tokensOut: 10 };
  };
  const reasonGemini = async (body) => {
    reasonPayload = body;
    return { output: { labels: {}, adjustments: [], note: "You are doing well in your studies." }, tokensIn: 10, tokensOut: 10 };
  };

  const store = fakeStore();
  const genHandler = createGenerateSectionHandler({ store, gemini: genGemini, spend: spend(), mode: "ai", log() {} });
  const session = Scoring.createSession("math", undefined, {
    subjects: Scoring.SUBJECT_COMBINATIONS.cs_math,
    mathsAnswer: "yes"
  });
  const ratings = Object.fromEntries(session.activities().map(id => [id, 2]));
  for (const [id, val] of Object.entries(ratings)) session.rate(id, val);
  session.pickField("tech");
  const answers = {};
  for (const q of session.questions("tech")) answers[q.id] = q.options[0].id;

  await genHandler(new Request("http://localhost/generate-section", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grade: 12,
      school_code: "100",
      subject_group: "math",
      subjects: Scoring.SUBJECT_COMBINATIONS.cs_math,
      ratings,
      answers,
      written: {},
      stream_fit: "yes",
      wait_budget_ms: 45000
    })
  }));

  const sessionId = "00000000-0000-4000-8000-000000000098";
  await store.insertAiSession({
    session_id: sessionId,
    school_code: "100",
    grade: 12,
    stream_group: "math",
    status: "generated",
    fixed_context: {
      subjects: Scoring.SUBJECT_COMBINATIONS.cs_math,
      stream_fit: "yes",
      ratings,
      answers,
      field_pick: "tech"
    },
    questions: { questions: [] },
    written: {}
  });

  const reasonHandler = createReasonHandler({ store, gemini: reasonGemini, spend: spend(), mode: "ai", log() {} });
  await reasonHandler(new Request("http://localhost/reason", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ai_session_id: sessionId, section_answers: {}, wait_budget_ms: 45000 })
  }));

  assert.ok(generatePayload);
  assert.ok(reasonPayload);
  assert.ok(!JSON.stringify(generatePayload).includes("stream_fit"), "generate payload must not include stream_fit");
  assert.ok(!JSON.stringify(reasonPayload).includes("stream_fit"), "reason payload must not include stream_fit");
});

test("L6: going back to Stream fit screen shows earlier choice selected", async () => {
  const nodes = new Map();
  const node = id => {
    if (!nodes.has(id)) nodes.set(id, { innerHTML: '', value: '', textContent: '', focus() {}, removeAttribute() {}, dataset: {},
      querySelectorAll: selector => selector === '[data-combination]' ? ['cs_math'].map(id => node('combo-' + id)) : selector === '[data-stream-fit]' ? ['yes', 'partly', 'no'].map(id => node('stream-fit-' + id)) : [] });
    return nodes.get(id);
  };
  ['cs_math'].forEach(id => { node('combo-' + id).dataset = { combination: id }; });
  ['yes', 'partly', 'no'].forEach(id => { node('stream-fit-' + id).dataset = { streamFit: id }; });
  const StreamListsData = require('../stream-lists-data');
  const context = vm.createContext({ SchoolText: Text, CATALOG, Scoring, StreamListsData,
    SchoolContract: require('../school-contract'), SkillCompassAiMode: { resolve: () => 'fallback' },
    document: { getElementById: node }, window: { scrollTo() {} },
    URLSearchParams, location: { search: '' }, AbortSignal, performance,
    FormData: class { constructor(data) { this.data = data; } get(k) { return this.data[k] || null; } getAll(k) { return this.data[k] || []; } },
    fetch: async () => ({ ok: true, json: async () => ({ active: true }) }) });
  for (const file of ['../school-written', '../school-plans', '../school-section', '../school-plan-screen', '../school-personalised', '../school-report']) {
    try { vm.runInContext(fs.readFileSync(require.resolve(file), 'utf8'), context); Object.assign(context, context.window); } catch {}
  }
  vm.runInContext(fs.readFileSync(require.resolve('../school-quiz'), 'utf8'), context);

  // Start journey
  await enterSchoolCode(node);
  await node('start').onclick();
  node('promiseContinue').onclick();
  node('class12').onclick();
  node('combo-cs_math').onclick();
  node('subjects').onsubmit({ preventDefault() {}, target: { strongest: ['maths'], enjoyed: 'computer_science' } });

  // Stream fit screen rendered: pick 'partly'
  node('stream-fit-partly').onclick();

  // Ratings screen rendered: click back
  node('back').onclick();

  // Stream fit screen should show partly selected
  const html = node('quizMain').innerHTML;
  assert.ok(html.includes('data-stream-fit="partly" aria-pressed="true"') || html.includes('data-stream-fit="partly" class="combo selected"'), "Back to stream fit screen must show earlier choice selected");
});
