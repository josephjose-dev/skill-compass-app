const test = require("node:test");
const assert = require("node:assert/strict");
const Scoring = require("../scoring.js");
const { attempt, note, payload } = require("./ai/fixtures.js");

const promptAllowed = (body) => JSON.parse(body.contents[0].parts[0].text.match(/<allowed_courses>(.*?)<\/allowed_courses>/s)[1]).map((c) => c.id);

// A persona whose tie answers change the filled #3 place under commerce_ca + Yes.
function commercePersona() {
  const subjects = Scoring.SUBJECT_COMBINATIONS.commerce_ca;
  const s = Scoring.createSession("commerce", undefined, { subjects, mathsAnswer: "no", streamFit: "yes" });
  const ratings = {};
  s.activities().forEach((id, i) => { ratings[id] = (i * 7) % 4; s.rate(id, ratings[id]); });
  const info = s.nextQuestions();
  const field = info.needsPicker ? info.pickerOptions[0].id : null;
  s.pickField(field);
  const answers = {};
  for (const f of field ? [field] : info.fields) for (const q of s.questions(f)) answers[q.id] = q.options[Math.min(2, q.options.length - 1)].id;
  const bare = Scoring.createSession("commerce", undefined, { subjects, mathsAnswer: "no", streamFit: "yes" });
  for (const [id, v] of Object.entries(ratings)) bare.rate(id, v);
  bare.pickField(field);
  return { subjects, ratings, answers, field, bareIds: bare.result().map((c) => c.id) };
}

test("M-a: reason allowed_courses equal the ranking the student sees (commerce_ca + Yes, tie answers change #3)", async () => {
  const p = commercePersona();
  const fixed = { ...payload("commerce"), subjects: p.subjects, maths_answer: "no", stream_fit: "yes", ratings: p.ratings, answers: p.answers };
  let received;
  const a = await attempt({ fixed, output: { labels: { N7: "genuine" }, adjustments: [], note }, provider: async (body) => {
    received = body; return { output: { labels: { N7: "genuine" }, adjustments: [], note }, tokensIn: 10, tokensOut: 10 };
  } });
  assert.ok(received, "model must be called, got " + JSON.stringify(a.result));
  const allowed = promptAllowed(received);
  const text = JSON.parse(received.contents[0].parts[0].text.match(/<student_text>(.*)<\/student_text>/s)[1]);
  const rankIds = text.ranking.map((c) => c.id);
  assert.notDeepEqual(rankIds.slice(0, 3), p.bareIds.slice(0, 3), "persona must differ from the tie-less session");
  assert.deepEqual([...allowed].sort(), [...rankIds].sort());
});

test("L-a: a model returning BBA for CS+Maths Yes is rejected in reason", async () => {
  const fixed = { ...payload("math"), subjects: Scoring.SUBJECT_COMBINATIONS.cs_math, maths_answer: "yes", stream_fit: "yes" };
  const a = await attempt({ fixed, output: { labels: { N7: "genuine" }, adjustments: [
    { answer_id: "N7", course_id: "bba", delta: 6, quote: "I built an app", others_wish: false }], note } });
  assert.deepEqual(a.saved.adjustments, []);
  assert.ok(!a.result.ranking.some((c) => c.id === "bba"));
});

test("L-a: generate-section drops an extra BBA for CS+Maths Yes", async () => {
  const { createGenerateSectionHandler } = await import("../netlify/functions/generate-section.mjs");
  const { output, spend, request, fakeStore } = require("./ai/fixtures.js");
  const fixed = { ...payload("math"), subjects: Scoring.SUBJECT_COMBINATIONS.cs_math, maths_answer: "yes", stream_fit: "yes" };
  const id = Object.keys(fixed.answers)[0], text = "I like running a small shop with my cousins";
  fixed.answers[id] = "other"; fixed.written[id] = text;
  const store = fakeStore();
  const res = await createGenerateSectionHandler({ store, mode: "ai", spend: spend(), gemini: async () => {
    const o = output(); for (const q of o.questions) for (const op of q.options || []) op.w = {}; o.labels[id] = "genuine"; o.extra_courses = [{ course_id: "bba", answer_id: id, quote: text }];
    return { output: o, tokensIn: 10, tokensOut: 10 };
  } })(request(fixed));
  assert.equal(res.status, 200);
  const row = await store.getAiSession((await res.json()).ai_session_id);
  assert.equal(row.source, "ai");
  assert.ok(!(row.extra_courses || []).some((e) => e.course_id === "bba"));
});

test("L-b: a request without subjects stores stream_fit 'no'", async () => {
  const { createSubmitHandler } = await import("../netlify/functions/submit.mjs");
  const { createMemoryStore } = await import("../netlify/functions/lib/db.mjs");
  const { fakeStore } = require("./ai/fixtures.js");
  const store = { ...createMemoryStore(), ...fakeStore() };
  await store.putSchool({ code: "100", active: true, name: "Test School" });
  const handler = createSubmitHandler({ store });
  const s = Scoring.createSession("math", undefined, { mathsAnswer: "yes" });
  const ratings = Object.fromEntries(s.activities().map((id) => [id, 2]));
  for (const [id, v] of Object.entries(ratings)) s.rate(id, v);
  const info = s.nextQuestions();
  const field = info.needsPicker ? info.pickerOptions[0].id : null; s.pickField(field);
  const tie_answers = {};
  for (const f of field ? [field] : info.fields) for (const q of s.questions(f)) tie_answers[q.id] = q.options[0].id;
  const res = await handler(new Request("http://localhost/submit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
    school_code: "100", submission_key: "00000000-0000-4000-8000-000000000068", source: "real", grade: 12, stream_group: "math", maths_answer: "yes",
    quiz_version: "2", question_set_id: "fixed-v2", answers: { activities: ratings, tie_answers, ...(field ? { field_pick: field } : {}) }, stream_fit: "yes" }) }));
  assert.equal(res.status, 201, await res.clone().text());
  const saved = await store.getResponse((await res.json()).report_id);
  assert.equal(saved.stream_fit, "no");
});

test("L-d: migration comment says unmatched stores 'no'", () => {
  const sql = require("node:fs").readFileSync(require("node:path").join(__dirname, "../supabase/migrations/0025_stream_fit.sql"), "utf8");
  assert.ok(!/null means an older Response or unmatched/.test(sql));
  assert.match(sql, /unmatched subjects store ''no''/);
});

test("L-e: filled_places check also validates each entry", () => {
  const sql = require("node:fs").readFileSync(require("node:path").join(__dirname, "../supabase/migrations/0025_stream_fit.sql"), "utf8");
  assert.match(sql, /jsonb_array_elements\(j\)/);
  assert.match(sql, /'partly'/);
  assert.match(sql, /'eligible'/);
});
