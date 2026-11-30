// tests/breaker.test.js
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { buildEmulatorContext } = require("../local/server.js");

test("circuit breaker and price tier calculations", async (t) => {
  const tmpDataDir = path.join(os.tmpdir(), "tmp_breaker_data_" + Date.now() + "_" + process.pid);
  const em = buildEmulatorContext(tmpDataDir);

  await t.test("daily calls cap: 3 allowed, next calls become unavailable", () => {
    em.propertiesService.getScriptProperties().setProperty("MAX_DAILY_GEMINI_CALLS", "3");
    const todayKey = "GEMINI_CALLS_" + em.utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd");
    em.propertiesService.getScriptProperties().setProperty(todayKey, "0");
    em.propertiesService.getScriptProperties().setProperty("GEMINI_SPEND_INR_MILLI", "0");

    const payload = {
      action: "reason",
      app_version: "2026-09-25.1",
      stream: "Science",
      ranked: [
        { id: "aiml", pct: 90 },
        { id: "cyber", pct: 85 } // spread = 5 <= 15
      ]
    };

    const results = [];
    for (let i = 0; i < 5; i++) {
      payload.submission_id = `aaaaaaaa-aaaa-4aaa-8aaa-${String(i).padStart(12, "0")}`;
      const out = em.doPost({
        postData: { contents: JSON.stringify(payload), type: "text/plain" }
      });
      results.push(JSON.parse(out.getContent()));
    }

    const noteCount = results.filter(r => r.status === "note").length;
    const unavailCount = results.filter(r => r.status === "unavailable").length;

    assert.strictEqual(noteCount, 3);
    assert.strictEqual(unavailCount, 2);
  });

  await t.test("spend cap: MAX_TOTAL_SPEND_INR below worst case -> unavailable", () => {
    // Reset daily count high enough
    const todayKey = "GEMINI_CALLS_" + em.utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd");
    em.propertiesService.getScriptProperties().setProperty(todayKey, "0");
    em.propertiesService.getScriptProperties().setProperty("MAX_DAILY_GEMINI_CALLS", "100");

    // Worst case cost in 2026: (1500 * 0.75 + 400 * 3.75)/1M USD = 0.002625 USD
    // In INR: 0.002625 * 95.5 * 1.215 = ~0.30458 INR (~305 milli)
    // Set max spend to 0.10 INR (100 milli), which is below worst-case cost
    em.propertiesService.getScriptProperties().setProperty("MAX_TOTAL_SPEND_INR", "0.10");
    em.propertiesService.getScriptProperties().setProperty("GEMINI_SPEND_INR_MILLI", "0");

    const payload = {
      action: "reason",
      submission_id: "bbbbbbbb-bbbb-4bbb-8bbb-000000000001",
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
    assert.strictEqual(res.status, "unavailable");
  });

  await t.test("price switch: 2026-12-31 23:59 IST vs 2027-01-01 00:00 IST gives exactly 2x cost", () => {
    // 2026-12-31 23:59:00 IST is 2026-12-31T18:29:00Z
    const date2026 = new Date("2026-12-31T18:29:00Z");
    // 2027-01-01 00:00:00 IST is 2026-12-31T18:30:00Z
    const date2027 = new Date("2026-12-31T18:30:00Z");

    const pricing2026 = em.context.getPricingForDate(date2026);
    const pricing2027 = em.context.getPricingForDate(date2027);

    assert.strictEqual(pricing2026.in, 0.75);
    assert.strictEqual(pricing2026.out, 3.75);

    assert.strictEqual(pricing2027.in, 1.50);
    assert.strictEqual(pricing2027.out, 7.50);

    const tokens = { input: 200000, output: 100000, thinking: 0 };
    const cost2026 = em.context.Breaker.calculateCostMilli(tokens.input, tokens.output, tokens.thinking, pricing2026);
    const cost2027 = em.context.Breaker.calculateCostMilli(tokens.input, tokens.output, tokens.thinking, pricing2027);

    assert.strictEqual(cost2027, cost2026 * 2);
  });

  // Cleanup tmp dir
  if (em && em.spreadsheetApp && typeof em.spreadsheetApp._getDb === "function") {
    try { em.spreadsheetApp._getDb().close(); } catch(e) {}
  }
  if (fs.existsSync(tmpDataDir)) {
    try { fs.rmSync(tmpDataDir, { recursive: true, force: true }); } catch(e) {}
  }
});
