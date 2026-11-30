// tests/quiz-v2-backend.test.js — Tests for Quiz v2 backend validation, server rescoring, persistence, and KPI filtering
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

const { buildEmulatorContext } = require("../local/server.js");
const { calculateKPIs } = require("../runtime/kpis.js");

test("Quiz v2 Backend, Database, and Analytics (HANDOFF-12 Part B)", async (t) => {
  const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "bvm-h12-partb-"));
  const em = buildEmulatorContext(tmpDataDir);

  const validActivities = {
    code: 3, data: 3, body: 0, care: 0, listen: 0,
    visual: 0, lead: 0, money: 0, debate: 0, build: 0
  };
  const validTieAnswers = ["T1_aiml", "T2_data"];

  await t.test("v2 submit: valid payload undergoes server-side rescoring and stores all v2 columns", () => {
    const payload = {
      action: "submit",
      submission_id: "00000000-0000-4000-8000-000000000101",
      quiz_version: 2,
      subject_group: "bio_math",
      district: "Kottayam",
      src: "test-campaign",
      device: "mobile",
      duration_sec: 120,
      activities: validActivities,
      tie_answers: validTieAnswers,
      feel_right: "Yes",
      ranked: [
        { id: "wrong_client_course", pct: 99 } // Client lies
      ]
    };

    const out = em.doPost({ postData: { contents: JSON.stringify(payload), type: "text/plain" } });
    const res = JSON.parse(out.getContent());
    assert.strictEqual(res.ok, true, "Submit should succeed");

    const db = em.spreadsheetApp._getDb();
    const row = db.prepare("SELECT * FROM responses WHERE submission_id = ?").get(payload.submission_id);
    assert.ok(row, "Row must exist in responses table");

    // Check v2 columns
    assert.strictEqual(row.quiz_version, 2);
    assert.strictEqual(row.subject_group, "bio_math");
    assert.strictEqual(row.act_code, 3);
    assert.strictEqual(row.act_data, 3);
    assert.strictEqual(row.act_body, 0);
    assert.strictEqual(row.feel_right, "Yes");
    assert.ok(row.tie_answers.includes("T1_aiml"));

    // Check activities_json column
    assert.ok(row.activities_json, "activities_json must be populated");
    const parsedAct = JSON.parse(row.activities_json);
    assert.strictEqual(parsedAct.code, 3);
    assert.strictEqual(parsedAct.data, 3);

    // Verify server-side ranking recalculated and client's lie ignored
    assert.notStrictEqual(row.top1_id, "wrong_client_course", "Server must override lying client");
    assert.strictEqual(row.top1_id, "aiml", "Server-computed top1 must be aiml for math + code/data");
    assert.ok(row.rank_aiml > 0, "rank_aiml must be populated");
    assert.strictEqual(row.rank_aiml, row.top1_pct);

    // Verify 0 PII in Responses and 0 Contacts row
    assert.strictEqual(row.name, undefined);
    const contactRow = db.prepare("SELECT * FROM contacts WHERE submission_id = ?").get(payload.submission_id);
    assert.strictEqual(contactRow, undefined, "Anonymous submit must not create a Contacts row");
  });

  await t.test("v2 validation: rejects invalid subject_group", () => {
    const payload = {
      action: "submit",
      submission_id: "00000000-0000-4000-8000-000000000102",
      quiz_version: 2,
      subject_group: "invalid_group_xyz",
      activities: validActivities,
      tie_answers: validTieAnswers
    };
    const out = em.doPost({ postData: { contents: JSON.stringify(payload), type: "text/plain" } });
    const res = JSON.parse(out.getContent());
    assert.strictEqual(res.ok, false);
    assert.strictEqual(res.error, "invalid_subject_group");
  });

  await t.test("v2 validation: rejects missing or out-of-range activity rating", () => {
    // Missing activity
    const incompleteActs = { ...validActivities };
    delete incompleteActs.build;
    const payload1 = {
      action: "submit",
      submission_id: "00000000-0000-4000-8000-000000000103",
      quiz_version: 2,
      subject_group: "bio_math",
      activities: incompleteActs,
      tie_answers: validTieAnswers
    };
    const out1 = em.doPost({ postData: { contents: JSON.stringify(payload1), type: "text/plain" } });
    const res1 = JSON.parse(out1.getContent());
    assert.strictEqual(res1.ok, false);
    assert.strictEqual(res1.error, "missing_activity_build");

    // Out of range activity
    const outOfRangeActs = { ...validActivities, code: 5 };
    const payload2 = {
      action: "submit",
      submission_id: "00000000-0000-4000-8000-000000000104",
      quiz_version: 2,
      subject_group: "bio_math",
      activities: outOfRangeActs,
      tie_answers: validTieAnswers
    };
    const out2 = em.doPost({ postData: { contents: JSON.stringify(payload2), type: "text/plain" } });
    const res2 = JSON.parse(out2.getContent());
    assert.strictEqual(res2.ok, false);
    assert.strictEqual(res2.error, "invalid_activity_value");

    // Activity not in group's set (invalid_activities)
    const extraActs = { ...validActivities, extra_fake: 2 };
    const payload3 = {
      action: "submit",
      submission_id: "00000000-0000-4000-8000-000000000108",
      quiz_version: 2,
      subject_group: "bio_math",
      activities: extraActs,
      tie_answers: validTieAnswers
    };
    const out3 = em.doPost({ postData: { contents: JSON.stringify(payload3), type: "text/plain" } });
    const res3 = JSON.parse(out3.getContent());
    assert.strictEqual(res3.ok, false);
    assert.strictEqual(res3.error, "invalid_activities");
  });

  await t.test("v2 validation: rejects invalid tie_answers", () => {
    // Unknown option ID
    const payload1 = {
      action: "submit",
      submission_id: "00000000-0000-4000-8000-000000000105",
      quiz_version: 2,
      subject_group: "bio_math",
      activities: validActivities,
      tie_answers: ["fake_tie_option_xyz"]
    };
    const out1 = em.doPost({ postData: { contents: JSON.stringify(payload1), type: "text/plain" } });
    const res1 = JSON.parse(out1.getContent());
    assert.strictEqual(res1.ok, false);
    assert.strictEqual(res1.error, "invalid_tie_answer");

    // Numeric index in tie_answers (security rule Part 0.1)
    const payload2 = {
      action: "submit",
      submission_id: "00000000-0000-4000-8000-000000000106",
      quiz_version: 2,
      subject_group: "bio_math",
      activities: validActivities,
      tie_answers: [0, 1]
    };
    const out2 = em.doPost({ postData: { contents: JSON.stringify(payload2), type: "text/plain" } });
    const res2 = JSON.parse(out2.getContent());
    assert.strictEqual(res2.ok, false);
    assert.strictEqual(res2.error, "invalid_tie_answer");
  });

  await t.test("v2 validation: rejects invalid feel_right", () => {
    const payload = {
      action: "submit",
      submission_id: "00000000-0000-4000-8000-000000000107",
      quiz_version: 2,
      subject_group: "bio_math",
      activities: validActivities,
      tie_answers: validTieAnswers,
      feel_right: "TotallyAwesome" // Invalid
    };
    const out = em.doPost({ postData: { contents: JSON.stringify(payload), type: "text/plain" } });
    const res = JSON.parse(out.getContent());
    assert.strictEqual(res.ok, false);
    assert.strictEqual(res.error, "invalid_feel_right");
  });

  await t.test("backward compatibility: legacy v1 submit still succeeds and marks quiz_version = 1", () => {
    const v1Payload = {
      action: "submit",
      submission_id: "00000000-0000-4000-8000-000000000108",
      app_version: "2026-09-25.1",
      stream: "Commerce",
      top1_id: "bcom",
      top1_pct: 85,
      top2_id: "bba",
      top2_pct: 80,
      top3_id: "fintech",
      top3_pct: 75
    };

    const out = em.doPost({ postData: { contents: JSON.stringify(v1Payload), type: "text/plain" } });
    const res = JSON.parse(out.getContent());
    assert.strictEqual(res.ok, true);

    const db = em.spreadsheetApp._getDb();
    const row = db.prepare("SELECT * FROM responses WHERE submission_id = ?").get(v1Payload.submission_id);
    assert.ok(row);
    assert.strictEqual(row.quiz_version, 1, "Legacy row must have quiz_version = 1");
    assert.strictEqual(row.top1_id, "bcom");
  });

  await t.test("calculateKPIs: version filtering, feel-right panel, and subject-group mix", () => {
    const db = em.spreadsheetApp._getDb();
    const responses = db.prepare("SELECT * FROM responses").all();

    // 1. Filter by version 2
    const kpisV2 = calculateKPIs({
      responses,
      catalog: em.context.CATALOG,
      bvmOfferings: em.context.BVM_OFFERINGS,
      quiz_version: 2
    });
    assert.strictEqual(kpisV2.totalSubmissions, 1, "Only 1 v2 submission was made");
    assert.strictEqual(kpisV2.quizVersion, 2);

    // 2. Filter by version 1
    const kpisV1 = calculateKPIs({
      responses,
      catalog: em.context.CATALOG,
      bvmOfferings: em.context.BVM_OFFERINGS,
      quiz_version: 1
    });
    assert.strictEqual(kpisV1.totalSubmissions, 1, "Only 1 v1 submission was made");
    assert.strictEqual(kpisV1.quizVersion, 1);

    // 3. Filter "all"
    const kpisAll = calculateKPIs({
      responses,
      catalog: em.context.CATALOG,
      bvmOfferings: em.context.BVM_OFFERINGS,
      quiz_version: "all"
    });
    assert.strictEqual(kpisAll.totalSubmissions, 2);

    // 4. Verify feel-right panel structure and n < 10 suppression
    assert.ok(kpisV2.feelRight);
    assert.strictEqual(typeof kpisV2.feelRight.total, "number");
    assert.ok(Array.isArray(kpisV2.feelRight.stats));
    for (const stat of kpisV2.feelRight.stats) {
      assert.ok(stat.field);
      assert.ok(stat.label);
      // Since total < 10, suppression must be applied
      assert.strictEqual(stat.suppressed, true, "Total < 10 must be suppressed");
      assert.strictEqual(stat.displayTotal, "< 10");
    }

    // 5. Verify subject-group mix structure and n < 10 suppression
    assert.ok(Array.isArray(kpisV2.subjectGroupMix));
    for (const group of kpisV2.subjectGroupMix) {
      assert.ok(group.id);
      assert.ok(group.label);
      assert.strictEqual(group.suppressed, true, "Counts < 10 must be suppressed");
      assert.strictEqual(group.displayCount, "< 10");
    }

    // 6. Verify activityMeans structure
    assert.ok(kpisV2.activityMeans);
    assert.ok(kpisV2.activityMeans.bio_math);
    assert.ok(kpisV2.activityMeans.humanities);
    assert.strictEqual(kpisV2.activityMeans.bio_math.activities.length, 10);
    assert.strictEqual(kpisV2.activityMeans.humanities.activities.length, 10);
  });

  await t.test("v2 submit: payloads for all 5 groups are accepted when activities match their set", () => {
    const groups = ["bio_math", "bio", "math", "commerce", "humanities"];
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      const acts = em.context.Scoring.activitySet(g, em.context.CATALOG);
      const actObj = {};
      acts.forEach(a => { actObj[a] = 2; });
      const askInfo = em.context.Scoring.fieldsToAsk(g, actObj, null, em.context.CATALOG);
      const p = {
        action: "submit",
        submission_id: `00000000-0000-4000-8000-00000000020${i}`,
        quiz_version: 2,
        subject_group: g,
        activities: actObj,
        field_pick: askInfo.needsPicker ? askInfo.pickerOptions[0].id : null,
        tie_answers: []
      };
      const out = em.doPost({ postData: { contents: JSON.stringify(p), type: "text/plain" } });
      const res = JSON.parse(out.getContent());
      assert.strictEqual(res.ok, true, `Submit for group ${g} should succeed: ${res.error}`);
    }
  });

  // Cleanup
  if (em && em.spreadsheetApp && typeof em.spreadsheetApp._getDb === "function") {
    try { em.spreadsheetApp._getDb().close(); } catch(e) {}
  }
  if (fs.existsSync(tmpDataDir)) {
    try { fs.rmSync(tmpDataDir, { recursive: true, force: true }); } catch(e) {}
  }
});
