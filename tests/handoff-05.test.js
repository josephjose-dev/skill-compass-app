// tests/handoff-05.test.js — Unit tests for HANDOFF-05 AI Performance Tracking
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { buildEmulatorContext, computeKPIs } = require("../local/server.js");

test("HANDOFF-05: AI performance tracking and logging", async (t) => {
  const tmpDataDir = path.join(os.tmpdir(), "tmp_h05_data_" + Date.now() + "_" + process.pid);
  const em = buildEmulatorContext(tmpDataDir);

  const ambiguousPayload = (subId = "11111111-1111-4111-8111-111111111111") => ({
    action: "reason",
    submission_id: subId,
    app_version: "2026-09-25.1",
    stream: "Science",
    ranked: [
      { id: "aiml", pct: 88 },
      { id: "bca", pct: 84 },
      { id: "cyber", pct: 79 }
    ],
    scenario_answers: ["s0_o0"],
    top_interest_ids: ["tech"],
    top_skill_ids: ["code"]
  });

  const wideSpreadPayload = (subId = "22222222-2222-4222-8222-222222222222") => ({
    action: "reason",
    submission_id: subId,
    app_version: "2026-09-25.1",
    stream: "Science",
    ranked: [
      { id: "aiml", pct: 90 },
      { id: "bca", pct: 70 } // spread = 20 > 15
    ],
    scenario_answers: ["s0_o0"],
    top_interest_ids: ["tech"],
    top_skill_ids: ["code"]
  });

  await t.test("not_ambiguous writes exactly one AiLog row with status 'not_ambiguous'", () => {
    const out = em.doPost({
      postData: { contents: JSON.stringify(wideSpreadPayload()), type: "text/plain" }
    });
    const res = JSON.parse(out.getContent());
    assert.strictEqual(res.ok, true);
    assert.strictEqual(res.status, "not_ambiguous");

    const db = em.spreadsheetApp._getDb();
    const rows = db.prepare("SELECT * FROM ai_log WHERE submission_id = ?;").all("22222222-2222-4222-8222-222222222222");
    assert.strictEqual(rows.length, 1);
    assert.strictEqual(rows[0].status, "not_ambiguous");
    assert.strictEqual(rows[0].attempts, 0);
    assert.strictEqual(rows[0].cost_inr_milli, 0);
  });

  await t.test("mock note writes exactly one AiLog row with status 'note' and meta in response", () => {
    em.propertiesService.getScriptProperties().setProperties({
      ENV: "DEV",
      GEMINI_MODE: "mock"
    });

    const out = em.doPost({
      postData: { contents: JSON.stringify(ambiguousPayload("33333333-3333-4333-8333-333333333333")), type: "text/plain" }
    });
    const res = JSON.parse(out.getContent());
    assert.strictEqual(res.ok, true);
    assert.strictEqual(res.status, "note");
    assert.ok(res.meta);
    assert.strictEqual(res.meta.model, "sample note");
    assert.strictEqual(res.meta.attempts, 1);
    assert.ok(typeof res.meta.latencyMs === "number");

    const db = em.spreadsheetApp._getDb();
    const rows = db.prepare("SELECT * FROM ai_log WHERE submission_id = ?;").all("33333333-3333-4333-8333-333333333333");
    assert.strictEqual(rows.length, 1);
    assert.strictEqual(rows[0].status, "note");
    assert.strictEqual(rows[0].model_used, "mock");
    assert.strictEqual(rows[0].attempts, 1);
    assert.strictEqual(rows[0].cost_inr_milli, 0); // 0 for mock per spec
  });

  await t.test("breaker_daily: daily limit reached logs 'breaker_daily'", () => {
    const dateStr = em.utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd");
    em.propertiesService.getScriptProperties().setProperties({
      [`GEMINI_CALLS_${dateStr}`]: "300",
      MAX_DAILY_GEMINI_CALLS: "300"
    });

    const out = em.doPost({
      postData: { contents: JSON.stringify(ambiguousPayload("44444444-4444-4444-8444-444444444444")), type: "text/plain" }
    });
    const res = JSON.parse(out.getContent());
    assert.strictEqual(res.ok, true);
    assert.strictEqual(res.status, "unavailable");

    const db = em.spreadsheetApp._getDb();
    const rows = db.prepare("SELECT * FROM ai_log WHERE submission_id = ?;").all("44444444-4444-4444-8444-444444444444");
    assert.strictEqual(rows.length, 1);
    assert.strictEqual(rows[0].status, "breaker_daily");
    assert.strictEqual(rows[0].attempts, 0);

    // Reset calls for subsequent tests
    em.propertiesService.getScriptProperties().setProperty(`GEMINI_CALLS_${dateStr}`, "0");
  });

  await t.test("live path: 503->200 fallback records attempts: 2 and attempt_codes: '503,200'", () => {
    em.propertiesService.getScriptProperties().setProperties({
      ENV: "DEV",
      GEMINI_MODE: "live",
      GEMINI_API_KEY: "AIzaSyFakeKeyForTest",
      MAX_DAILY_GEMINI_CALLS: "300",
      GEMINI_SPEND_INR_MILLI: "0"
    });

    const calls = [];
    em.urlFetchApp._setCustomHandler((url, options, HTTPResponse) => {
      calls.push(url);
      if (calls.length === 1) {
        return new HTTPResponse(503, '{"error":{"code":503,"message":"Model overloaded"}}', {});
      }
      const geminiSuccess = {
        candidates: [{
          content: { parts: [{ text: "Fallback model live note." }] },
          finishReason: "STOP"
        }],
        usageMetadata: { promptTokenCount: 1100, candidatesTokenCount: 200, thoughtsTokenCount: 0 }
      };
      return new HTTPResponse(200, JSON.stringify(geminiSuccess), {});
    });

    const out = em.doPost({
      postData: { contents: JSON.stringify(ambiguousPayload("55555555-5555-4555-8555-555555555555")), type: "text/plain" }
    });
    const res = JSON.parse(out.getContent());
    assert.strictEqual(res.ok, true);
    assert.strictEqual(res.status, "note");
    assert.strictEqual(res.meta.model, "gemini-3.1-flash-lite");
    assert.strictEqual(res.meta.attempts, 2);

    const db = em.spreadsheetApp._getDb();
    const rows = db.prepare("SELECT * FROM ai_log WHERE submission_id = ?;").all("55555555-5555-4555-8555-555555555555");
    assert.strictEqual(rows.length, 1);
    assert.strictEqual(rows[0].status, "note");
    assert.strictEqual(rows[0].model_used, "gemini-3.1-flash-lite");
    assert.strictEqual(rows[0].attempts, 2);
    assert.strictEqual(rows[0].attempt_codes, "503,200");
    assert.ok(rows[0].cost_inr_milli > 0);
  });

  await t.test("ENV=PROD omits meta in response", () => {
    em.propertiesService.getScriptProperties().setProperties({
      ENV: "PROD",
      GEMINI_MODE: "mock"
    });

    const out = em.doPost({
      postData: { contents: JSON.stringify(ambiguousPayload("66666666-6666-4666-8666-666666666666")), type: "text/plain" }
    });
    const res = JSON.parse(out.getContent());
    assert.strictEqual(res.ok, true);
    assert.strictEqual(res.status, "note");
    assert.strictEqual(res.meta, undefined, "meta must be undefined in PROD");
  });

  await t.test("no AiLog cell contains any contact field value from parallel submit", () => {
    // 1. Submit with contact
    em.context.CONFIG.FEATURES.leadCapture = true;
    const submitPayload = {
      action: "submit",
      submission_id: "77777777-7777-4777-8777-777777777777",
      app_version: "2026-09-25.1",
      stream: "Commerce",
      contact: {
        name: "Confidential Student",
        phone: "+919988776655",
        district: "Kottayam",
        consent_contact: true,
        consent_text_version: "v1-2026-09-25"
      },
      consent_report: true,
      consent_contact: true,
      course_scores: { bcom: 85, bba: 80 },
      top1_id: "bcom",
      top1_pct: 85
    };
    em.doPost({ postData: { contents: JSON.stringify(submitPayload), type: "text/plain" } });
    em.context.CONFIG.FEATURES.leadCapture = false;

    // 2. Reason request with same ID
    em.propertiesService.getScriptProperties().setProperties({
      ENV: "DEV",
      GEMINI_MODE: "mock"
    });
    em.doPost({
      postData: { contents: JSON.stringify(ambiguousPayload("77777777-7777-4777-8777-777777777777")), type: "text/plain" }
    });

    // 3. Inspect all values in ai_log
    const db = em.spreadsheetApp._getDb();
    const allAiLogs = db.prepare("SELECT * FROM ai_log;").all();
    for (const r of allAiLogs) {
      for (const val of Object.values(r)) {
        const valStr = String(val);
        assert.doesNotMatch(valStr, /Confidential Student/);
        assert.doesNotMatch(valStr, /9988776655/);
      }
    }
  });

  await t.test("computeKPIs returns valid aiPerf telemetry", () => {
    const kpis = computeKPIs(tmpDataDir, em.context, false);
    assert.ok(kpis.aiPerf);
    assert.ok(typeof kpis.aiPerf.totalRequests === "number");
    assert.ok(typeof kpis.aiPerf.delivered === "number");
    assert.ok(typeof kpis.aiPerf.successRate === "number");
    assert.ok(typeof kpis.aiPerf.latencyP50 === "number");
    assert.ok(typeof kpis.aiPerf.latencyP95 === "number");
    assert.ok(typeof kpis.aiPerf.fallbackRate === "number");
    assert.ok(kpis.aiPerf.last10Attempts.length > 0);

    // Verify last10Attempts contains no submission IDs
    for (const att of kpis.aiPerf.last10Attempts) {
      assert.strictEqual(att.submission_id, undefined);
      assert.strictEqual(att.submissionId, undefined);
    }
  });

  // Teardown
  if (em && typeof em.close === "function") {
    em.close();
  }
  if (fs.existsSync(tmpDataDir)) {
    fs.rmSync(tmpDataDir, { recursive: true, force: true });
  }
});
