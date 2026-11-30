const test = require("node:test");
const assert = require("node:assert/strict");
const Submission = require("../submission.js");
const Scoring = require("../scoring.js");
const { payload, fakeStore } = require("./ai/fixtures.js");

function baseInput(overrides) {
  return {
    submissionId: 'sub-1',
    appVersion: '2.2',
    consentTextVersion: 'v2',
    features: { leadCapture: true },
    subjectGroup: 'cs_math',
    subjects: ['english', 'physics', 'chemistry', 'maths', 'computer_science'],
    ratings: { a1: 3, a2: 2 },
    answerIds: ['T1_aiml'],
    fieldPick: 'tech',
    results: [
      { c: { id: 'aiml', name: 'AI & ML' }, pct: 90 },
      { c: { id: 'cyber', name: 'Cyber' }, pct: 84 },
      { c: { id: 'bca', name: 'BCA' }, pct: 60 }
    ],
    offerings: null,
    aiRequested: false,
    feedback: {},
    lead: { consentReport: false, consentContact: false },
    env: { search: '', width: 1280, startTime: 1000, now: 2000, district: null, website: '' },
    ...overrides
  };
}

test("Submission.build accepts and validates streamFit", () => {
  const pYes = Submission.build(baseInput({ streamFit: "yes" }));
  assert.equal(pYes.stream_fit, "yes");

  const pPartly = Submission.build(baseInput({ streamFit: "partly" }));
  assert.equal(pPartly.stream_fit, "partly");

  const pNo = Submission.build(baseInput({ streamFit: "no" }));
  assert.equal(pNo.stream_fit, "no");

  const pSnake = Submission.build(baseInput({ stream_fit: "yes" }));
  assert.equal(pSnake.stream_fit, "yes");

  const pNone = Submission.build(baseInput());
  assert.equal(pNone.stream_fit, null);

  assert.throws(() => Submission.build(baseInput({ streamFit: "invalid" })), /Invalid Stream fit/);
});

test("fixedContext accepts and validates stream_fit and preserves it in context", async () => {
  const { fixedContext } = await import("../netlify/functions/lib/fallback.mjs");
  const base = payload("math");

  // stream_fit yes
  const ctxYes = fixedContext({ ...base, stream_fit: "yes" });
  assert.ok(ctxYes, "fixedContext should accept stream_fit yes");
  assert.equal(ctxYes.context.stream_fit, "yes");
  assert.equal(ctxYes.session.streamFit(), "yes");

  // stream_fit partly
  const ctxPartly = fixedContext({ ...base, stream_fit: "partly" });
  assert.ok(ctxPartly);
  assert.equal(ctxPartly.context.stream_fit, "partly");
  assert.equal(ctxPartly.session.streamFit(), "partly");

  // stream_fit no
  const ctxNo = fixedContext({ ...base, stream_fit: "no" });
  assert.ok(ctxNo);
  assert.equal(ctxNo.context.stream_fit, "no");
  assert.equal(ctxNo.session.streamFit(), "no");

  // stream_fit omitted (backward compatibility)
  const ctxOmitted = fixedContext(base);
  assert.ok(ctxOmitted);
  assert.equal(ctxOmitted.context.stream_fit, null);

  // invalid stream_fit rejected
  const ctxInvalid = fixedContext({ ...base, stream_fit: "unknown" });
  assert.equal(ctxInvalid, null);
});

test("submit handler validates and stores stream_fit, and handles legacy payloads without it", async () => {
  const { createSubmitHandler } = await import("../netlify/functions/submit.mjs");
  const { createMemoryStore } = await import("../netlify/functions/lib/db.mjs");
  const base = payload("math");

  const store = { ...createMemoryStore(), ...fakeStore() };
  await store.putSchool({ code: "100", active: true, name: "Test School" });

  const handler = createSubmitHandler({ store });

  const makeReq = (body) => new Request("http://localhost/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  const validSubmissionBody = {
    school_code: "100",
    submission_key: "00000000-0000-4000-8000-000000000001",
    source: "real",
    grade: 12,
    stream_group: "math",
    subjects: Scoring.SUBJECT_COMBINATIONS.cs_math,
    maths_answer: "yes",
    quiz_version: "2",
    question_set_id: "fixed-v2",
    answers: {
      activities: base.ratings,
      tie_answers: base.answers,
      field_pick: Object.keys(base.answers)[0] ? "tech" : null
    },
    stream_fit: "yes"
  };

  // 1. Submit with stream_fit = yes
  const res1 = await handler(makeReq(validSubmissionBody));
  assert.equal(res1.status, 201);
  const data1 = await res1.json();
  const saved1 = await store.getResponse(data1.report_id);
  assert.equal(saved1.stream_fit, "yes");

  // 2. Submit with invalid stream_fit should return 400
  const resInvalid = await handler(makeReq({
    ...validSubmissionBody,
    submission_key: "00000000-0000-4000-8000-000000000002",
    stream_fit: "invalid"
  }));
  assert.equal(resInvalid.status, 400);

  // 3. Legacy payload without stream_fit should succeed and have stream_fit: null
  const { stream_fit, ...legacyBody } = validSubmissionBody;
  legacyBody.submission_key = "00000000-0000-4000-8000-000000000003";
  const resLegacy = await handler(makeReq(legacyBody));
  assert.equal(resLegacy.status, 201);
  const dataLegacy = await resLegacy.json();
  const savedLegacy = await store.getResponse(dataLegacy.report_id);
  assert.equal(savedLegacy.stream_fit, null);
});
