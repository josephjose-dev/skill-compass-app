// tests/handoff-06.test.js — HANDOFF-06 anonymous answers, 75-col schema, exports & KPIs
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { buildEmulatorContext, computeKPIs } = require("../local/server.js");

test("HANDOFF-06 anonymous analytics, full 75-column schema, validation and exports", async (t) => {
  const tmpDataDir = path.join(os.tmpdir(), "tmp_h06_data_" + Date.now() + "_" + process.pid);
  const em = buildEmulatorContext(tmpDataDir);

  await t.test("full 75-column quiz response is stored accurately in responses table", () => {
    const payload = {
      action: "submit",
      submission_id: "12345678-1234-4234-8234-123456789abc",
      app_version: "2026-09-25.1",
      stream: "Science",
      district: "Kottayam",
      src: "school-pala-2026-10",
      device: "mobile",
      duration_sec: 145,
      top1_id: "bca",
      top1_pct: 88,
      top2_id: "aiml",
      top2_pct: 82,
      top3_id: "cyber",
      top3_pct: 75,
      spread: 6,
      topCourse: "BCA (Bachelor of Computer Applications)",
      match_type: "DIRECT_BVM_MATCH",
      bvm_featured_ids: "bca",
      ai_requested: 1,
      interests: {
        reading: 2, numbers: 3, science: 3, tech: 3,
        art: 0, media: 1, speak: 1, people: 1,
        biz: 1, nature: 0, service: 1, research: 2
      },
      skills: {
        logic: 3, code: 3, creative: 1, comm: 2,
        lead: 1, empathy: 1, bizsense: 1, detail: 2, curiosity: 3
      },
      scenario_answers: ["s0_o0", "s1_o0", "s2_o0", "s3_o0", "s4_o0", "s5_o0"],
      course_scores: {
        aiml: 82, cyber: 75, bca: 88, stats: 70, coreeng: 65, bba: 45, bcom: 40, fintech: 50,
        vc: 30, vfx: 35, uiux: 55, barch: 40, fashion: 20, bsw: 30, psych: 35, law: 40,
        sports: 25, aviation: 30, marine: 35, bhm: 25, nutr: 30, med: 50, bpharm: 45,
        nursing: 35, bpt: 35, biotech: 55, puresci: 40, civilservices: 45
      }
    };

    const out = em.doPost({
      postData: { contents: JSON.stringify(payload), type: "text/plain" }
    });
    const res = JSON.parse(out.getContent());
    assert.strictEqual(res.ok, true, `Submit failed with error: ${res.error}`);

    const db = em.spreadsheetApp._getDb();
    const row = db.prepare("SELECT * FROM responses WHERE submission_id = ?").get(payload.submission_id);

    assert.ok(row, "Row must exist in responses table");
    assert.strictEqual(row.submission_id, payload.submission_id);
    assert.strictEqual(row.stream, "Science");
    assert.strictEqual(row.district, "Kottayam");
    assert.strictEqual(row.src, "school-pala-2026-10");
    assert.strictEqual(row.device, "mobile");
    assert.strictEqual(row.duration_sec, 145);
    assert.strictEqual(row.top1_id, "bca");
    assert.strictEqual(row.top1_pct, 88);
    assert.strictEqual(row.interest_tech, 3);
    assert.strictEqual(row.skill_code, 3);
    assert.strictEqual(row.scenario_0, "s0_o0");
    assert.strictEqual(row.score_bca, 88);
    assert.strictEqual(row.match_type, "DIRECT_BVM_MATCH");
    assert.strictEqual(row.is_synthetic, 0);

    // Verify Contacts table has 0 rows for this submission
    const cRow = db.prepare("SELECT COUNT(*) AS c FROM contacts WHERE submission_id = ?").get(payload.submission_id);
    assert.strictEqual(cRow.c, 0);
  });

  await t.test("validation rules: invalid district, out-of-range duration, and unknown IDs", () => {
    // 1. Invalid district
    const badDistrict = {
      action: "submit",
      submission_id: "00000000-0000-4000-8000-000000000001",
      app_version: "2026-09-25.1",
      stream: "Commerce",
      top1_id: "bba",
      top1_pct: 80,
      district: "InvalidCityXYZ"
    };
    const out1 = em.doPost({ postData: { contents: JSON.stringify(badDistrict), type: "text/plain" } });
    const res1 = JSON.parse(out1.getContent());
    assert.strictEqual(res1.ok, false);
    assert.strictEqual(res1.error, "invalid_district");

    // 2. Duration out of range (< 15 or > 3600) -> stored as NULL
    const outOfRangeDuration = {
      action: "submit",
      submission_id: "00000000-0000-4000-8000-000000000002",
      app_version: "2026-09-25.1",
      stream: "Humanities",
      top1_id: "vc",
      top1_pct: 85,
      district: "Thrissur",
      duration_sec: 5000 // > 3600
    };
    const out2 = em.doPost({ postData: { contents: JSON.stringify(outOfRangeDuration), type: "text/plain" } });
    const res2 = JSON.parse(out2.getContent());
    assert.strictEqual(res2.ok, true);

    const db = em.spreadsheetApp._getDb();
    const r2 = db.prepare("SELECT duration_sec FROM responses WHERE submission_id = ?").get(outOfRangeDuration.submission_id);
    assert.strictEqual(r2.duration_sec, null, "Out-of-range duration must be stored as null");

    // 3. Invalid src parameter -> dropped to empty string / null
    const badSrc = {
      action: "submit",
      submission_id: "00000000-0000-4000-8000-000000000003",
      app_version: "2026-09-25.1",
      stream: "Commerce",
      top1_id: "bcom",
      top1_pct: 80,
      src: "invalid source with spaces & symbols!"
    };
    const out3 = em.doPost({ postData: { contents: JSON.stringify(badSrc), type: "text/plain" } });
    const res3 = JSON.parse(out3.getContent());
    assert.strictEqual(res3.ok, true);

    const r3 = db.prepare("SELECT src FROM responses WHERE submission_id = ?").get(badSrc.submission_id);
    assert.strictEqual(r3.src, "", "Invalid src must be dropped");

    // 4. Unknown interest ID
    const badInterest = {
      action: "submit",
      submission_id: "00000000-0000-4000-8000-000000000004",
      app_version: "2026-09-25.1",
      stream: "Science",
      top1_id: "aiml",
      top1_pct: 80,
      interests: { fake_interest_xyz: 3 }
    };
    const out4 = em.doPost({ postData: { contents: JSON.stringify(badInterest), type: "text/plain" } });
    const res4 = JSON.parse(out4.getContent());
    assert.strictEqual(res4.ok, false);
    assert.strictEqual(res4.error, "invalid_payload");
  });

  await t.test("computeKPIs correctly calculates BVM match rate, demand gap, and median duration", () => {
    const kpis = computeKPIs(tmpDataDir, em.context, false);
    assert.ok(kpis.totalSubmissions >= 2);
    assert.strictEqual(typeof kpis.bvmMatchRate, "number");
    assert.strictEqual(typeof kpis.medianDuration, "number");
    assert.ok(Array.isArray(kpis.demandGap));
    assert.ok(Array.isArray(kpis.districts));

    // Verify demandGap contains non-BVM courses only
    for (const d of kpis.demandGap) {
      assert.strictEqual(em.context.BVM_OFFERINGS.byCourse[d.id], undefined, `${d.id} should not be in BVM offerings`);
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
