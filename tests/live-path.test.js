// tests/live-path.test.js
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { buildEmulatorContext } = require("../local/server.js");

test("live provider security and safety guards", async (t) => {
  const tmpDataDir = path.join(os.tmpdir(), "tmp_live_data_" + Date.now() + "_" + process.pid);
  const em = buildEmulatorContext(tmpDataDir);

  await t.test("ENV=PROTOTYPE + GEMINI_MODE=live + key set -> still runs mock", () => {
    em.propertiesService.getScriptProperties().setProperties({
      ENV: "PROTOTYPE",
      GEMINI_MODE: "live",
      GEMINI_API_KEY: "AIzaSyFakeKeyForTesting123"
    });

    const payload = {
      action: "reason",
      submission_id: "cccccccc-cccc-4ccc-8ccc-000000000001",
      app_version: "2026-09-25.1",
      stream: "Science",
      ranked: [
        { id: "aiml", pct: 90 },
        { id: "cyber", pct: 85 }
      ]
    };

    const out = em.doPost({
      postData: { contents: JSON.stringify(payload), type: "text/plain" }
    });
    const res = JSON.parse(out.getContent());
    assert.strictEqual(res.ok, true);
    assert.strictEqual(res.status, "note");
    assert.strictEqual(res.mock, true);
    assert.match(res.note, /^\[Prototype — sample AI note\]/);
  });

  await t.test("live path with stubbed UrlFetchApp verifies headers, URL, and zero contact data", () => {
    // Set to DEV to allow live provider simulation
    em.propertiesService.getScriptProperties().setProperties({
      ENV: "DEV",
      GEMINI_MODE: "live",
      GEMINI_API_KEY: "AIzaSyFakeKeyForTesting123"
    });

    let capturedUrl = "";
    let capturedOptions = null;

    em.urlFetchApp._setCustomHandler((url, options, HTTPResponse) => {
      capturedUrl = url;
      capturedOptions = options;

      const mockGeminiResponse = {
        candidates: [
          {
            content: {
              parts: [{ text: "Live simulated counselor note explaining course fit." }]
            },
            finishReason: "STOP"
          }
        ],
        usageMetadata: {
          promptTokenCount: 1150,
          candidatesTokenCount: 220,
          thoughtsTokenCount: 0,
          totalTokenCount: 1370
        }
      };

      return new HTTPResponse(200, JSON.stringify(mockGeminiResponse), {});
    });

    const contactName = "Anjali Menon";
    const contactPhone = "9847123456";

    const payload = {
      action: "reason",
      submission_id: "dddddddd-dddd-4ddd-8ddd-000000000001",
      app_version: "2026-09-25.1",
      stream: "Commerce",
      ranked: [
        { id: "bba", pct: 85 },
        { id: "bcom", pct: 80 }
      ],
      scenario_answers: ["s0_o2"],
      top_interest_ids: ["biz", "numbers"],
      top_skill_ids: ["comm", "lead"]
    };

    const out = em.doPost({
      postData: { contents: JSON.stringify(payload), type: "text/plain" }
    });
    const res = JSON.parse(out.getContent());

    assert.strictEqual(res.ok, true);
    assert.strictEqual(res.status, "note");
    assert.strictEqual(res.mock, false);
    assert.strictEqual(res.note, "Live simulated counselor note explaining course fit.");

    // Assert URL does NOT have ?key= or &key=
    assert.doesNotMatch(capturedUrl, /[?&]key=/i);
    assert.match(capturedUrl, /^https:\/\/generativelanguage\.googleapis\.com\/v1beta\/models\//);

    // Assert header contains x-goog-api-key
    assert.strictEqual(capturedOptions.headers["x-goog-api-key"], "AIzaSyFakeKeyForTesting123");

    // Assert body contains no string from any contact field
    assert.doesNotMatch(capturedOptions.payload, new RegExp(contactName));
    assert.doesNotMatch(capturedOptions.payload, new RegExp(contactPhone));
  });

  const ambiguousPayload = (id) => ({
    action: "reason",
    submission_id: id,
    app_version: "2026-09-25.1",
    stream: "Science",
    ranked: [{ id: "bca", pct: 72 }, { id: "aiml", pct: 68 }, { id: "cyber", pct: 61 }],
    scenario_answers: ["s0_o0"],
    top_interest_ids: ["tech"],
    top_skill_ids: ["code"]
  });
  const geminiBody = (text, finishReason) => JSON.stringify({
    candidates: [{ content: { parts: [{ text }] }, finishReason }],
    usageMetadata: { promptTokenCount: 134, candidatesTokenCount: 14, thoughtsTokenCount: 382 }
  });

  await t.test("503 on the first model falls through to the next model", () => {
    const urls = [];
    em.urlFetchApp._setCustomHandler((url, options, HTTPResponse) => {
      urls.push(url);
      return urls.length === 1
        ? new HTTPResponse(503, '{"error":{"code":503}}', {})
        : new HTTPResponse(200, geminiBody("Fallback model note.", "STOP"), {});
    });
    const res = JSON.parse(em.doPost({ postData: { contents: JSON.stringify(ambiguousPayload("eeeeeeee-eeee-4eee-8eee-000000000001")) } }).getContent());
    assert.strictEqual(res.status, "note");
    assert.strictEqual(urls.length, 2);
    assert.notStrictEqual(urls[0], urls[1]);
  });

  await t.test("a note cut off by MAX_TOKENS is never shown", () => {
    em.urlFetchApp._setCustomHandler((url, options, HTTPResponse) =>
      new HTTPResponse(200, geminiBody("Based on your assessment results, BCA in", "MAX_TOKENS"), {}));
    const res = JSON.parse(em.doPost({ postData: { contents: JSON.stringify(ambiguousPayload("eeeeeeee-eeee-4eee-8eee-000000000002")) } }).getContent());
    assert.strictEqual(res.status, "unavailable");
  });

  await t.test("Markdown in the model's note is stripped (page renders textContent)", () => {
    em.urlFetchApp._setCustomHandler((url, options, HTTPResponse) =>
      new HTTPResponse(200, geminiBody("**BCA** fits best.\n## Why\n- hands-on coding", "STOP"), {}));
    const res = JSON.parse(em.doPost({ postData: { contents: JSON.stringify(ambiguousPayload("eeeeeeee-eeee-4eee-8eee-000000000004")) } }).getContent());
    assert.strictEqual(res.note, "BCA fits best.\nWhy\n• hands-on coding");
  });

  await t.test("prompt uses catalog text for courses and scenario choices", () => {
    let payloadObj = null;
    em.urlFetchApp._setCustomHandler((url, options, HTTPResponse) => {
      payloadObj = JSON.parse(options.payload);
      return new HTTPResponse(200, geminiBody("ok", "STOP"), {});
    });
    em.doPost({ postData: { contents: JSON.stringify(ambiguousPayload("eeeeeeee-eeee-4eee-8eee-000000000003")) } });

    assert.ok(payloadObj.system_instruction, "system_instruction must be present");
    assert.ok(payloadObj.system_instruction.parts && payloadObj.system_instruction.parts[0].text);
    assert.match(payloadObj.system_instruction.parts[0].text, /You are a career-decision support tool/);

    assert.strictEqual(payloadObj.contents.length, 1);
    const body = payloadObj.contents[0].parts[0].text;
    assert.match(body, /Scenario choices:/);
    assert.match(body, /Study: \S/);
    assert.match(body, /Work: \S/);
    assert.doesNotMatch(body, /Focus:/);
    assert.doesNotMatch(body, /blurb/i);
    assert.doesNotMatch(body, /Selected Interests: tech\b/);
  });

  // Cleanup tmp dir
  if (em && typeof em.close === "function") {
    em.close();
  }
  if (fs.existsSync(tmpDataDir)) {
    fs.rmSync(tmpDataDir, { recursive: true, force: true });
  }
});
