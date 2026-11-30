// tests/handoff-16.test.js — ADR-0003: featured BVM Offerings come from the top 3 Courses,
// while match_type still describes the #1 Course only.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const Submission = require("../submission.js");
const personas = require("./fixtures/quiz-v2-personas.json");
const { buildEmulatorContext } = require("../local/server.js");

const OFFERED = { bca: "bvm-bca-hons", aiml: "bvm-bca-hons,bvm-int-msc-cs-aiml", cyber: "bvm-bsc-cyber-forensics-hons" };

function legacyPayload(id, ranks) {
  return {
    action: "submit",
    submission_id: id,
    app_version: "2026-09-25.1",
    stream: "Science",
    top1_id: ranks[0], top1_pct: 90,
    top2_id: ranks[1], top2_pct: 80,
    top3_id: ranks[2], top3_pct: 70,
    consent_report: false,
    consent_contact: false
  };
}

test("HANDOFF-16 featured offerings use the top 3 Courses; match_type stays about #1", async (t) => {
  const tmpDataDir = path.join(os.tmpdir(), "tmp_h16_data_" + Date.now() + "_" + process.pid);
  const em = buildEmulatorContext(tmpDataDir);
  t.after(() => { em.close(); });
  t.after(() => { try { fs.rmSync(tmpDataDir, { recursive: true, force: true }); } catch (e) {} });

  function post(payload) {
    const out = em.doPost({ postData: { contents: JSON.stringify(payload), type: "text/plain" } });
    const response = JSON.parse(out.getContent());
    assert.strictEqual(response.ok, true, JSON.stringify(response));
    const csv = fs.readFileSync(path.join(tmpDataDir, "Responses.csv"), "utf8");
    return csv.trim().split(/\r?\n/).find((l) => l.includes(payload.submission_id));
  }

  await t.test("helper: de-duplicated Offering ids in rank order, unknown courses ignored", () => {
    const ids = em.context.Validate.featuredOfferingIds(["unknown", "aiml", "bca", undefined]);
    assert.strictEqual(ids, "bvm-bca-hons,bvm-int-msc-cs-aiml");
    assert.strictEqual(em.context.Validate.featuredOfferingIds(["coreeng", "nursing", ""]), "");
    assert.strictEqual(em.context.Validate.featuredOfferingIds([]), "");
  });

  await t.test("#1 offered: DIRECT_BVM_MATCH and its Offerings are featured", () => {
    const line = post(legacyPayload("bbbbbbbb-0001-4000-8000-000000000001", ["bca", "coreeng", "nursing"]));
    assert.match(line, /DIRECT_BVM_MATCH/);
    assert.ok(line.includes(OFFERED.bca));
  });

  await t.test("#1 not offered, #3 offered: NATIONAL_MATCH but the #3 Offering is featured", () => {
    const line = post(legacyPayload("bbbbbbbb-0002-4000-8000-000000000002", ["coreeng", "nursing", "cyber"]));
    assert.match(line, /NATIONAL_MATCH/);
    assert.doesNotMatch(line, /DIRECT_BVM_MATCH/);
    assert.ok(line.includes(OFFERED.cyber));
  });

  await t.test("none of the top 3 offered: NATIONAL_MATCH and nothing featured", () => {
    const line = post(legacyPayload("bbbbbbbb-0003-4000-8000-000000000003", ["coreeng", "nursing", "bpharm"]));
    assert.match(line, /NATIONAL_MATCH/);
    assert.ok(!line.includes("bvm-"));
  });

  await t.test("legacy #1 and #2 offered: de-duplicated Offerings retain rank order", () => {
    const payload = legacyPayload("bbbbbbbb-0004-4000-8000-000000000004", ["cyber", "aiml", "bca"]);
    const validated = em.context.Validate.validateSubmit(payload);
    assert.strictEqual(validated.valid, true);
    assert.strictEqual(validated.data.match_type, "DIRECT_BVM_MATCH");
    assert.strictEqual(validated.data.bvm_featured_ids, OFFERED.cyber + "," + OFFERED.aiml);
  });

  await t.test("v2 browser and stored Response agree on top-3 Offerings after server rescoring", () => {
    const cases = [
      { subjectGroup: "math", ratings: { m_code: 1, m_security: 1, m_machines: 3, m_maths: 0, m_travel: 1, m_design: 2, m_chem: 2, m_money: 2, m_runbiz: 3, m_people: 1 }, answers: [], top3: ["coreeng", "marine", "bba"], featured: "bvm-bba-hons", match: "NATIONAL_MATCH" },
      { subjectGroup: "bio_math", ratings: personas.find((p) => p.id === "cyber").ratings, answers: ["T1_cyber", "T2_desk"], top3: ["cyber", "bca", "aiml"], featured: OFFERED.cyber + "," + OFFERED.aiml, match: "DIRECT_BVM_MATCH" },
      { subjectGroup: "bio_math", ratings: { code: 0, data: 0, body: 3, care: 3, listen: 0, visual: 0, lead: 0, money: 0, debate: 0, build: 0 }, answers: ["H1_nursing", "H2_hospital"], top3: ["nursing", "bpt", "med"], featured: "", match: "NATIONAL_MATCH" }
    ];
    cases.forEach((expected, index) => {
      const ranking = em.context.Scoring.score(expected.subjectGroup, expected.ratings, expected.answers, null, em.context.CATALOG);
      assert.deepStrictEqual(Array.from(ranking.slice(0, 3), (r) => r.id), expected.top3);
      const payload = Submission.build({
        submissionId: "bbbbbbbb-001" + index + "-4000-8000-000000000010",
        appVersion: em.context.CONFIG.APP_VERSION,
        subjectGroup: expected.subjectGroup,
        ratings: expected.ratings,
        answerIds: expected.answers,
        results: Array.from(ranking, (r) => ({ c: em.context.CATALOG.courses[r.id], pct: r.pct })),
        offerings: em.context.BVM_OFFERINGS
      });
      assert.strictEqual(payload.bvm_featured_ids, expected.featured);
      assert.strictEqual(payload.match_type, expected.match);
      post(payload);
      const row = em.spreadsheetApp._getDb().prepare("SELECT * FROM responses WHERE submission_id = ?").get(payload.submission_id);
      assert.strictEqual(row.bvm_featured_ids, payload.bvm_featured_ids);
      assert.strictEqual(row.match_type, payload.match_type);
      assert.deepStrictEqual([row.top1_id, row.top2_id, row.top3_id], expected.top3);

      // Client-supplied results and featured ids cannot promote a Course outside the server's top 3.
      const validated = em.context.Validate.validateSubmit({ ...payload, top1_id: "cyber", top2_id: "bca", top3_id: "aiml", bvm_featured_ids: "forged", ranked: [] });
      assert.strictEqual(validated.valid, true);
      assert.strictEqual(validated.data.bvm_featured_ids, expected.featured);
      assert.strictEqual(validated.data.match_type, expected.match);
    });
  });
});
