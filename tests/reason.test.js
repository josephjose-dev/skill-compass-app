// tests/reason.test.js
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { buildEmulatorContext } = require("../local/server.js");

test("reason action validation and execution", async (t) => {
  const tmpDataDir = path.join(os.tmpdir(), "tmp_reason_data_" + Date.now() + "_" + process.pid);
  const em = buildEmulatorContext(tmpDataDir);

  await t.test("rejects when any PII or unwhitelisted key is present", () => {
    for (const forbiddenKey of ["name", "phone", "school"]) {
      const payloadWithPII = {
        action: "reason",
        submission_id: "c4b4a1b0-1a1a-4c1a-8c1a-1a1a1a1a1a1a",
        app_version: "2026-09-25.1",
        stream: "Science",
        [forbiddenKey]: "Sensitive Value",
        ranked: [
          { id: "aiml", pct: 90 },
          { id: "cyber", pct: 85 }
        ]
      };

      const out = em.doPost({
        postData: { contents: JSON.stringify(payloadWithPII), type: "text/plain" }
      });
      const res = JSON.parse(out.getContent());
      assert.strictEqual(res.ok, false);
      assert.strictEqual(res.error, "pii_not_allowed");
    }
  });

  // Regression: the page sends field_pick (null or a field id) and stream; these must not trip the PII whitelist.
  await t.test("reason payload exactly as index.html builds it is accepted; bad field_pick rejected", () => {
    const pagePayload = {
      action: "reason",
      submission_id: "c4b4a1b0-1a1a-4c1a-8c1a-1a1a1a1a1a1b",
      app_version: "2026-09-26.1",
      quiz_version: 2,
      subject_group: "math",
      stream: "math",
      activities: { code: 3, data: 2, body: 0, care: 0, listen: 1, visual: 3, lead: 1, money: 1, debate: 0, build: 3 },
      ranked: [{ id: "fashion", pct: 74 }, { id: "bca", pct: 72 }, { id: "puresci", pct: 69 }],
      tie_answers: ["C1_fashion", "C2_story", "T1_puresci", "T2_desk"],
      field_pick: null
    };
    const post = p => JSON.parse(em.doPost({ postData: { contents: JSON.stringify(p), type: "text/plain" } }).getContent());
    assert.notStrictEqual(post(pagePayload).error, "pii_not_allowed");
    assert.notStrictEqual(post({ ...pagePayload, field_pick: "creative" }).error, "pii_not_allowed");
    assert.strictEqual(post({ ...pagePayload, field_pick: "hacker" }).error, "invalid_field_pick");
  });

  await t.test("v2 reason payload with subject_group, activities, tie_answers works", () => {
    const v2Payload = {
      action: "reason",
      submission_id: "c4b4a1b0-1a1a-4c1a-8c1a-1a1a1a1a1a1a",
      app_version: "2026-09-26.1",
      quiz_version: 2,
      subject_group: "bio_math",
      ranked: [
        { id: "bca", pct: 85 },
        { id: "aiml", pct: 82 } // spread = 3 <= 5
      ],
      activities: {
        code: 3,
        data: 2,
        body: 0,
        care: 0,
        listen: 1,
        visual: 1,
        lead: 2,
        money: 1,
        debate: 0,
        build: 2
      },
      tie_answers: ["T1_coreeng", "T2_desk"]
    };

    const out = em.doPost({
      postData: { contents: JSON.stringify(v2Payload), type: "text/plain" }
    });
    const res = JSON.parse(out.getContent());
    assert.strictEqual(res.ok, true);
    assert.strictEqual(res.status, "note");
    assert.strictEqual(res.mock, true);
    assert.match(res.note, /^\[Prototype — sample AI note\]/);
  });

  await t.test("returns not_ambiguous when spread is 16 and provider is not called", () => {
    const payload = {
      action: "reason",
      submission_id: "c4b4a1b0-1a1a-4c1a-8c1a-1a1a1a1a1a1a",
      app_version: "2026-09-25.1",
      stream: "Science",
      ranked: [
        { id: "aiml", pct: 90 },
        { id: "cyber", pct: 74 } // spread = 16
      ]
    };

    const out = em.doPost({
      postData: { contents: JSON.stringify(payload), type: "text/plain" }
    });
    const res = JSON.parse(out.getContent());
    assert.strictEqual(res.ok, true);
    assert.strictEqual(res.status, "not_ambiguous");
    assert.strictEqual(res.note, undefined);
  });

  await t.test("returns mock note when spread is <= 15", () => {
    const payload = {
      action: "reason",
      submission_id: "c4b4a1b0-1a1a-4c1a-8c1a-1a1a1a1a1a1a",
      app_version: "2026-09-25.1",
      stream: "Science",
      ranked: [
        { id: "aiml", pct: 85 },
        { id: "cyber", pct: 80 }, // spread = 5
        { id: "bca", pct: 75 }
      ],
      scenario_answers: ["s0_o1"],
      top_interest_ids: ["tech", "numbers"],
      top_skill_ids: ["logic", "code"]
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

  await t.test("rejects unknown top_interest_ids", () => {
    const payload = {
      action: "reason",
      submission_id: "c4b4a1b0-1a1a-4c1a-8c1a-1a1a1a1a1a1a",
      app_version: "2026-09-25.1",
      stream: "Science",
      ranked: [{ id: "aiml", pct: 85 }, { id: "cyber", pct: 80 }],
      top_interest_ids: ["nonexistent_interest"]
    };
    const out = em.doPost({ postData: { contents: JSON.stringify(payload), type: "text/plain" } });
    const res = JSON.parse(out.getContent());
    assert.strictEqual(res.ok, false);
    assert.strictEqual(res.error, "invalid_payload");
  });

  await t.test("rejects unknown top_skill_ids", () => {
    const payload = {
      action: "reason",
      submission_id: "c4b4a1b0-1a1a-4c1a-8c1a-1a1a1a1a1a1a",
      app_version: "2026-09-25.1",
      stream: "Science",
      ranked: [{ id: "aiml", pct: 85 }, { id: "cyber", pct: 80 }],
      top_skill_ids: ["nonexistent_skill"]
    };
    const out = em.doPost({ postData: { contents: JSON.stringify(payload), type: "text/plain" } });
    const res = JSON.parse(out.getContent());
    assert.strictEqual(res.ok, false);
    assert.strictEqual(res.error, "invalid_payload");
  });

  await t.test("rejects invalid scenario_answers format and out-of-range indices", () => {
    const payloadBadFmt = {
      action: "reason",
      submission_id: "c4b4a1b0-1a1a-4c1a-8c1a-1a1a1a1a1a1a",
      app_version: "2026-09-25.1",
      stream: "Science",
      ranked: [{ id: "aiml", pct: 85 }, { id: "cyber", pct: 80 }],
      scenario_answers: ["random_answer"]
    };
    const out1 = em.doPost({ postData: { contents: JSON.stringify(payloadBadFmt), type: "text/plain" } });
    const res1 = JSON.parse(out1.getContent());
    assert.strictEqual(res1.ok, false);
    assert.strictEqual(res1.error, "invalid_payload");

    const payloadOutOfRange = {
      action: "reason",
      submission_id: "c4b4a1b0-1a1a-4c1a-8c1a-1a1a1a1a1a1a",
      app_version: "2026-09-25.1",
      stream: "Science",
      ranked: [{ id: "aiml", pct: 85 }, { id: "cyber", pct: 80 }],
      scenario_answers: ["s99_o99"]
    };
    const out2 = em.doPost({ postData: { contents: JSON.stringify(payloadOutOfRange), type: "text/plain" } });
    const res2 = JSON.parse(out2.getContent());
    assert.strictEqual(res2.ok, false);
    assert.strictEqual(res2.error, "invalid_payload");
  });

  await t.test("accepts valid custom_other and rejects custom_other > 100 chars", () => {
    const validPayload = {
      action: "reason",
      submission_id: "c4b4a1b0-1a1a-4c1a-8c1a-1a1a1a1a1a1a",
      app_version: "2026-09-25.1",
      quiz_version: 2,
      subject_group: "humanities",
      activities: {
        h_draw: 3, h_film: 3, h_style: 2, h_mind: 2, h_help: 1,
        h_debate: 1, h_news: 1, h_host: 0, h_runbiz: 0, h_accounts: 0
      },
      ranked: [{ id: "vfx", pct: 85 }, { id: "vc", pct: 82 }],
      tie_answers: ["C1_other"],
      custom_other: "I want to build 3D game models"
    };
    const outValid = em.doPost({ postData: { contents: JSON.stringify(validPayload), type: "text/plain" } });
    const resValid = JSON.parse(outValid.getContent());
    assert.strictEqual(resValid.ok, true);

    const longPayload = { ...validPayload, custom_other: "x".repeat(101) };
    const outLong = em.doPost({ postData: { contents: JSON.stringify(longPayload), type: "text/plain" } });
    const resLong = JSON.parse(outLong.getContent());
    assert.strictEqual(resLong.ok, false);
    assert.strictEqual(resLong.error, "invalid_custom_other");
  });

  // Cleanup tmp dir
  if (em && em.spreadsheetApp && typeof em.spreadsheetApp._getDb === "function") {
    try { em.spreadsheetApp._getDb().close(); } catch(e) {}
  }
  if (fs.existsSync(tmpDataDir)) {
    try { fs.rmSync(tmpDataDir, { recursive: true, force: true }); } catch(e) {}
  }
});
