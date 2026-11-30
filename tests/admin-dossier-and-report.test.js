// tests/admin-dossier-and-report.test.js — TDD Suite for Admin Dossier, Feedback Loop, and Principal Report
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const { buildEmulatorContext, createServer } = require("../local/server.js");

const ROOT_DIR = path.resolve(__dirname, "..");
const TEST_DATA_DIR = path.join(ROOT_DIR, "scratch", "test-dossier-data");

function setupCleanTestDir() {
  if (fs.existsSync(TEST_DATA_DIR)) {
    fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true });
  }
  fs.mkdirSync(TEST_DATA_DIR, { recursive: true });
}

test.describe("Admin Dossier, Career Doubts AI, and Principal Report Suite", () => {
  setupCleanTestDir();

  test("1. Backend Validation & Storage: accepts feedback fields, strips PII from questions", () => {
    const emulator = buildEmulatorContext(TEST_DATA_DIR);

    const subId = "11111111-2222-3333-4444-555555555555";
    const acts = emulator.context.Scoring.activitySet("commerce", emulator.context.CATALOG);
    const actObj = {};
    acts.forEach(a => { actObj[a] = 2; });

    const submitPayload = {
      action: "submit",
      submission_id: subId,
      app_version: "2026-09-28.1",
      quiz_version: 2,
      subject_group: "commerce",
      stream: "commerce",
      top1_id: "fintech",
      top1_pct: 85,
      top2_id: "bcom",
      top2_pct: 82,
      top3_id: "bba",
      top3_pct: 78,
      spread: 3,
      topCourse: "B.Com FinTech",
      match_type: "DIRECT_BVM_MATCH",
      bvm_featured_ids: "bcom_fintech",
      ai_requested: 0,
      activities: actObj,
      activities_json: actObj,
      tie_answers: [],
      field_pick: "business",
      feel_right: "Partly",
      feedback_satisfaction: "partly",
      feedback_wished_course: "bca",
      feedback_unaligned_interest: "Technology & Software Coding",
      student_question: "Can I take BCA after Commerce? My phone is 9876543210 and email test@gmail.com",
      custom_other: "Fintech Startups",
      device: "desktop",
      duration_sec: 140
    };

    const res = emulator.doPost({
      postData: { contents: JSON.stringify(submitPayload), type: "text/plain" }
    });

    const parsed = JSON.parse(res.getContent());
    assert.strictEqual(parsed.ok, true, "Submit should succeed");

    // Verify in SQLite database
    const dbPath = path.join(TEST_DATA_DIR, "skill-compass.db");
    const db = new DatabaseSync(dbPath);
    const row = db.prepare("SELECT * FROM responses WHERE submission_id = ?").get(subId);
    db.close();

    assert.ok(row, "Row must be persisted in SQLite");
    assert.strictEqual(row.feedback_satisfaction, "partly");
    assert.strictEqual(row.feedback_wished_course, "bca");
    assert.strictEqual(row.feedback_unaligned_interest, "Technology & Software Coding");
    assert.strictEqual(row.custom_other, "Fintech Startups");

    // Rule W5: PII Sanitizer strips phone number and email from student question
    assert.ok(!row.student_question.includes("9876543210"), "Phone number must be scrubbed");
    assert.ok(!row.student_question.includes("test@gmail.com"), "Email address must be scrubbed");
    assert.ok(row.student_question.includes("Can I take BCA after Commerce"), "Career question preserved");
  });

  test("2. AI Counselor Career Doubt Consultation: generates data-driven guidance and logs session", () => {
    const emulator = buildEmulatorContext(TEST_DATA_DIR);
    const subId = "22222222-3333-4444-5555-666666666666";

    const actsBio = emulator.context.Scoring.activitySet("bio_math", emulator.context.CATALOG);
    const actBioObj = {};
    actsBio.forEach(a => { actBioObj[a] = 2; });
    const askInfoBio = emulator.context.Scoring.fieldsToAsk("bio_math", actBioObj, null, emulator.context.CATALOG);

    // First save the baseline submission
    const baselineRes = emulator.doPost({
      postData: {
        contents: JSON.stringify({
          action: "submit",
          submission_id: subId,
          app_version: "2026-09-28.1",
          quiz_version: 2,
          subject_group: "bio_math",
          top1_id: "biotech",
          top1_pct: 88,
          top2_id: "bpharm",
          top2_pct: 85,
          top3_id: "nutr",
          top3_pct: 70,
          activities: actBioObj,
          activities_json: actBioObj,
          field_pick: askInfoBio.needsPicker ? askInfoBio.pickerOptions[0].id : null,
          tie_answers: [],
          device: "mobile",
          duration_sec: 180
        }),
        type: "text/plain"
      }
    });
    const baselineParsed = JSON.parse(baselineRes.getContent());
    assert.strictEqual(baselineParsed.ok, true, "Baseline submit must succeed");

    // Consult AI Career Counselor with a career doubt
    const consultPayload = {
      action: "consult",
      submission_id: subId,
      student_question: "What is the real difference between Biotechnology and B.Pharm in terms of research vs clinical practice?",
      subject_group: "bio_math",
      top3: [
        { id: "biotech", pct: 88 },
        { id: "bpharm", pct: 85 },
        { id: "nutr", pct: 70 }
      ],
      activities: { lab: 3, care: 2 }
    };

    const res = emulator.doPost({
      postData: { contents: JSON.stringify(consultPayload), type: "text/plain" }
    });

    const parsed = JSON.parse(res.getContent());
    assert.strictEqual(parsed.ok, true, "Consultation must succeed");
    assert.ok(parsed.answer && parsed.answer.length > 50, "Answer must be substantive guidance");
    assert.ok(!parsed.answer.includes("undefined"), "Answer must not contain undefined placeholders");

    // Verify AI log has entry
    const dbPath = path.join(TEST_DATA_DIR, "skill-compass.db");
    const db = new DatabaseSync(dbPath);
    const aiRows = db.prepare("SELECT * FROM ai_log WHERE submission_id = ?").all(subId);
    const updatedResp = db.prepare("SELECT counselor_answer, student_question FROM responses WHERE submission_id = ?").get(subId);
    db.close();

    assert.ok(aiRows.length > 0, "AI log must record consultation");
    assert.strictEqual(aiRows[0].status, "counselor_consult");
    assert.ok(updatedResp.counselor_answer, "Response row must store counselor answer for dossier");
    assert.strictEqual(updatedResp.student_question, consultPayload.student_question);
  });

  test("3. Server Endpoints: /api/submissions, /api/submission/:id, and /api/diagnostics", async () => {
    const s = createServer(0, TEST_DATA_DIR);
    await new Promise(resolve => s.listen(resolve));
    const port = s.server.address().port;

    try {
      // Test /api/submissions
      const resSubmissions = await fetch(`http://127.0.0.1:${port}/api/submissions?limit=10`);
      assert.strictEqual(resSubmissions.status, 200);
      const listData = await resSubmissions.json();
      assert.ok(Array.isArray(listData.submissions), "Must return array of submissions");
      assert.ok(listData.total >= 2, "Must contain at least the 2 submitted test rows");

      // Verify row projection
      const first = listData.submissions[0];
      assert.ok(first.submission_id, "Projected submission must have ID");
      assert.ok(first.top1_id, "Projected submission must have top1_id");

      // Test /api/submission/:id
      const subId = "11111111-2222-3333-4444-555555555555";
      const resDetail = await fetch(`http://127.0.0.1:${port}/api/submission/${subId}`);
      assert.strictEqual(resDetail.status, 200);
      const detailData = await resDetail.json();
      assert.strictEqual(detailData.submission.submission_id, subId);
      assert.strictEqual(detailData.submission.feedback_satisfaction, "partly");
      assert.strictEqual(detailData.submission.feedback_wished_course, "bca");
      assert.ok(detailData.submission.activities_json, "Must include activity ratings");
      assert.ok(Array.isArray(detailData.rankings), "Must include 28 rankings leaderboard");

      // Test /api/diagnostics?window=all
      const resDiag = await fetch(`http://127.0.0.1:${port}/api/diagnostics?window=all`);
      assert.strictEqual(resDiag.status, 200);
      const diagData = await resDiag.json();
      assert.ok(diagData.uxScore !== undefined, "Must compute UX score");
      assert.ok(diagData.feedbackSummary !== undefined, "Must return feedback summary");
      assert.ok(diagData.errorsCount !== undefined, "Must return error/failure count");
    } finally {
      await new Promise(resolve => s.close(resolve));
    }
  });

  test("4. Principal Confidential Report Generator: guarantees strict anonymity and n >= 10 suppression", () => {
    const { generatePrincipalReport } = require("../runtime/principalReport.js");

    // Sample data with both real entries and small cohorts
    const sampleResponses = [
      {
        submission_id: "sub-1",
        stream: "Science",
        subject_group: "bio_math",
        top1_id: "biotech",
        top1_pct: 88,
        match_type: "DIRECT_BVM_MATCH",
        district: "Kottayam",
        feedback_satisfaction: "satisfied",
        feedback_wished_course: "biotech",
        student_question: "What lab equipment do we use in semester 1?"
      },
      {
        submission_id: "sub-2",
        stream: "Commerce",
        subject_group: "commerce",
        top1_id: "fintech",
        top1_pct: 85,
        match_type: "DIRECT_BVM_MATCH",
        district: "Idukki", // cohort of 1 (< 10)
        feedback_satisfaction: "unaligned",
        feedback_wished_course: "bca",
        student_question: "Can commerce students get IT jobs?"
      }
    ];

    const report = generatePrincipalReport({
      responses: sampleResponses,
      aiLogs: []
    });

    // Anonymity assertions (Rule W5 & W14)
    const jsonStr = JSON.stringify(report);
    assert.ok(!jsonStr.includes("sub-1"), "Raw submission IDs must never appear in report");
    assert.ok(!jsonStr.includes("sub-2"), "Raw submission IDs must never appear in report");

    // Check 3-page standard structure
    assert.ok(report.page1 && report.page1.bigNumbers, "Page 1 must contain big numbers");
    assert.ok(report.page1.trafficLights, "Page 1 must contain traffic light findings");
    assert.ok(report.page2 && report.page2.qualitativeVoices, "Page 2 must contain In Their Own Words");
    assert.ok(report.page3 && report.page3.actionPlan, "Page 3 must contain action plan & initiatives");
    assert.ok(report.page3.youSaidWeWill, "Page 3 must contain You Said, We Will card");

    // Suppression assertion: Idukki has n = 1, so must be suppressed
    const idukkiEntry = report.page1.districtBreakdown.find(d => d.district === "Idukki");
    if (idukkiEntry) {
      assert.strictEqual(idukkiEntry.suppressed, true, "Small cohort n < 10 must be marked suppressed");
    }
  });

  test("5. Admin Functional Endpoints: counselor notes, activity feed, wipe, and csv import", async () => {
    const s = createServer(0, TEST_DATA_DIR);
    await new Promise(resolve => s.listen(resolve));
    const port = s.server.address().port;

    try {
      const subId = "11111111-2222-3333-4444-555555555555";

      // 1. Save counselor notes
      const noteRes = await fetch(`http://127.0.0.1:${port}/api/submission/${subId}/note`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: "Student interested in CA + FinTech crossover. Follow up next week." })
      });
      assert.strictEqual(noteRes.status, 200);
      const noteData = await noteRes.json();
      assert.strictEqual(noteData.ok, true);
      assert.ok(noteData.counselor_notes.includes("FinTech crossover"));

      // Verify in submission detail
      const detailRes = await fetch(`http://127.0.0.1:${port}/api/submission/${subId}`);
      const detailData = await detailRes.json();
      assert.ok(detailData.submission.counselor_notes.includes("FinTech crossover"));

      // 2. Activity feed
      const actRes = await fetch(`http://127.0.0.1:${port}/api/activity`);
      assert.strictEqual(actRes.status, 200);
      const actData = await actRes.json();
      assert.strictEqual(actData.ok, true);
      assert.ok(Array.isArray(actData.activities));
      assert.ok(actData.activities.length > 0);

      // 3. Batch CSV import
      const csvContent = "submission_id,submitted_at,stream,subject_group,top1_id,top1_pct,student_question\nimport-sub-99,2026-10-08T10:00:00.000Z,commerce,commerce,bcom,90,Can I prepare for CA?";
      const importRes = await fetch(`http://127.0.0.1:${port}/api/admin/import-csv`, {
        method: "POST",
        headers: { "Content-Type": "text/csv" },
        body: csvContent
      });
      assert.strictEqual(importRes.status, 200);
      const importData = await importRes.json();
      assert.strictEqual(importData.ok, true);
      assert.strictEqual(importData.imported, 1);

      // 4. Wipe synthetic rows
      const wipeRes = await fetch(`http://127.0.0.1:${port}/api/admin/wipe-synthetic`, {
        method: "POST"
      });
      assert.strictEqual(wipeRes.status, 200);
      const wipeData = await wipeRes.json();
      assert.strictEqual(wipeData.ok, true);
      assert.ok(wipeData.deletedResponses >= 1);
    } finally {
      await new Promise(resolve => s.close(resolve));
    }
  });
});
