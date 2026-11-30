// tests/bvm-offerings.test.js — Tests for HANDOFF-04 BVM offerings from Knowledge Base
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { buildEmulatorContext } = require("../local/server.js");
const CATALOG = require("../catalog.js");
const BVM_OFFERINGS = require("../bvm-offerings.js");
const { validateKb } = require("../scripts/sync-kb.js");

test("HANDOFF-04 BVM offerings integrity, sync validation, and server match_type", async (t) => {
  const tmpDataDir = path.join(os.tmpdir(), "tmp_bvm_test_data_" + Date.now() + "_" + process.pid);
  const em = buildEmulatorContext(tmpDataDir);

  await t.test("BvmOfferings.gs is identical to bvm-offerings.js", () => {
    const rootPath = path.resolve(__dirname, "..");
    const jsPath = path.join(rootPath, "bvm-offerings.js");
    const gsPath = path.join(rootPath, "backend", "src", "BvmOfferings.gs");

    assert.strictEqual(fs.existsSync(jsPath), true, "bvm-offerings.js must exist");
    assert.strictEqual(fs.existsSync(gsPath), true, "backend/src/BvmOfferings.gs must exist");

    const jsContent = fs.readFileSync(jsPath, "utf8");
    const gsContent = fs.readFileSync(gsPath, "utf8");
    assert.strictEqual(jsContent, gsContent, "BvmOfferings.gs must equal bvm-offerings.js byte-for-byte. Run `npm run sync`");
  });

  await t.test("sync validation refuses KB when listedTotal does not equal semester sum", () => {
    const snapshotPath = path.join(__dirname, "..", "data", "bvm-college.snapshot.json");
    const validKb = JSON.parse(fs.readFileSync(snapshotPath, "utf8"));

    // Verify valid KB passes validation
    const validErrors = validateKb(validKb);
    assert.strictEqual(validErrors.length, 0, "Valid KB must have zero validation errors");

    // Create broken copy where listedTotal != sum
    const brokenKb = JSON.parse(JSON.stringify(validKb));
    const firstFeeKey = Object.keys(brokenKb.fees.structures)[0];
    brokenKb.fees.structures[firstFeeKey].listedTotal = 9999999; // Corrupted sum

    const brokenErrors = validateKb(brokenKb);
    assert.ok(
      brokenErrors.some(e => e.includes("does not match sum")),
      "validateKb must report sum mismatch when listedTotal != sum"
    );
  });

  await t.test("generator includes only direct and subject-to-approval courses", () => {
    const byCourse = BVM_OFFERINGS.byCourse;
    // Featured direct courses (10 owner-confirmed programmes map to 9 catalog courses)
    assert.ok(byCourse["bca"], "bca should be featured");
    assert.ok(byCourse["aiml"], "aiml should be featured");
    assert.ok(byCourse["bba"], "bba should be featured");
    assert.ok(byCourse["bcom"], "bcom should be featured");
    assert.ok(byCourse["vc"], "vc should be featured");
    assert.ok(byCourse["vfx"], "vfx should be featured");
    assert.ok(byCourse["bsw"], "bsw should be featured");
    assert.ok(byCourse["cyber"], "cyber should be featured");
    assert.ok(byCourse["nutr"], "nutr should be featured");

    // Removed courses: stats, actuarial, mca must NOT be in byCourse (Rule P1, HANDOFF-10)
    assert.strictEqual(byCourse["stats"], undefined, "stats must NOT be featured (removed)");
    assert.strictEqual(byCourse["fintech"], undefined, "fintech must NOT be featured");
    assert.strictEqual(byCourse["psych"], undefined, "psych must NOT be featured");
    assert.strictEqual(byCourse["coreeng"], undefined, "coreeng must NOT be featured");
    assert.strictEqual(byCourse["civilservices"], undefined, "civilservices must NOT be featured");
    assert.strictEqual(byCourse["med"], undefined, "med must NOT be featured");

    // No bvm-mca or bvm-msc-actuarial anywhere in offerings
    const allOfferings = Object.values(byCourse).flat();
    for (const off of allOfferings) {
      assert.notStrictEqual(off.id, "bvm-mca", "bvm-mca must not be in offerings");
      assert.notStrictEqual(off.id, "bvm-msc-actuarial", "bvm-msc-actuarial must not be in offerings");
      assert.notStrictEqual(off.id, "bvm-bsc-statistics", "bvm-bsc-statistics must not be in offerings");
      // Every offering has seats === null and feeText === "" (HANDOFF-10)
      assert.strictEqual(off.seats, null, `${off.id} seats must be null`);
      assert.strictEqual(off.feeText, "", `${off.id} feeText must be empty string`);
      assert.strictEqual(off.feeSource, undefined, `${off.id} feeSource must be undefined`);
    }

    // aiml must map to exactly two programmes (BCA Hons and Integrated M.Sc)
    assert.strictEqual(byCourse["aiml"].length, 2, "aiml must map to 2 offerings");
    const aimlIds = byCourse["aiml"].map(o => o.id).sort();
    assert.deepStrictEqual(aimlIds, ["bvm-bca-hons", "bvm-int-msc-cs-aiml"]);

    // BSW card still lists MSW as a PG pathway
    assert.ok(byCourse["bsw"][0].extras.pgPathwaysAtBvm, "bsw should have pgPathwaysAtBvm");
    assert.strictEqual(byCourse["bsw"][0].extras.pgPathwaysAtBvm.length, 1, "bsw should have 1 PG pathway");
    assert.strictEqual(byCourse["bsw"][0].extras.pgPathwaysAtBvm[0].name, "MSW (Master of Social Work)");

    // BCA card has no PG pathway (MCA was removed)
    assert.ok(
      !byCourse["bca"][0].extras.pgPathwaysAtBvm || byCourse["bca"][0].extras.pgPathwaysAtBvm.length === 0,
      "bca must have no PG pathway since MCA was removed"
    );
  });

  await t.test("server match_type in Store.gs overrides a lying client", () => {
    // 1. Client claims DIRECT_BVM_MATCH for non-BVM course 'coreeng'
    const lyingClientPayload1 = {
      action: "submit",
      submission_id: "aaaaaaaa-0001-4000-8000-000000000001",
      app_version: CATALOG.version,
      stream: "Science",
      top1_id: "coreeng",
      top1_pct: 95,
      match_type: "DIRECT_BVM_MATCH", // LIE
      consent_report: false,
      consent_contact: false
    };

    const out1 = em.doPost({ postData: { contents: JSON.stringify(lyingClientPayload1), type: "text/plain" } });
    assert.strictEqual(JSON.parse(out1.getContent()).ok, true);

    // 2. Client claims NATIONAL_MATCH for BVM course 'bca'
    const lyingClientPayload2 = {
      action: "submit",
      submission_id: "aaaaaaaa-0002-4000-8000-000000000002",
      app_version: CATALOG.version,
      stream: "Science",
      top1_id: "bca",
      top1_pct: 92,
      match_type: "NATIONAL_MATCH", // LIE
      consent_report: false,
      consent_contact: false
    };

    const out2 = em.doPost({ postData: { contents: JSON.stringify(lyingClientPayload2), type: "text/plain" } });
    assert.strictEqual(JSON.parse(out2.getContent()).ok, true);

    // Check Responses.csv
    const respCsv = fs.readFileSync(path.join(tmpDataDir, "Responses.csv"), "utf8");
    const lines = respCsv.trim().split(/\r?\n/);
    const line1 = lines.find(l => l.includes("aaaaaaaa-0001-4000-8000-000000000001"));
    const line2 = lines.find(l => l.includes("aaaaaaaa-0002-4000-8000-000000000002"));

    assert.ok(line1, "Row 1 must exist");
    assert.ok(line2, "Row 2 must exist");

    // line1 top1_id is coreeng -> server must persist NATIONAL_MATCH
    assert.match(line1, /NATIONAL_MATCH/);
    assert.doesNotMatch(line1, /DIRECT_BVM_MATCH/);

    // line2 top1_id is bca -> server must persist DIRECT_BVM_MATCH
    assert.match(line2, /DIRECT_BVM_MATCH/);
  });

  await t.test("Validate.gs rejects unknown interest and skill IDs in submit", () => {
    const badInterestPayload = {
      action: "submit",
      submission_id: "bbbbbbbb-0001-4000-8000-000000000001",
      app_version: CATALOG.version,
      stream: "Science",
      top1_id: "bca",
      top1_pct: 90,
      top_interest_ids: ["invalid_interest_id"]
    };
    const out1 = em.doPost({ postData: { contents: JSON.stringify(badInterestPayload), type: "text/plain" } });
    const res1 = JSON.parse(out1.getContent());
    assert.strictEqual(res1.ok, false);
    assert.strictEqual(res1.error, "invalid_payload");

    const badSkillPayload = {
      action: "submit",
      submission_id: "bbbbbbbb-0002-4000-8000-000000000002",
      app_version: CATALOG.version,
      stream: "Science",
      top1_id: "bca",
      top1_pct: 90,
      top_skill_ids: "invalid_skill_id"
    };
    const out2 = em.doPost({ postData: { contents: JSON.stringify(badSkillPayload), type: "text/plain" } });
    const res2 = JSON.parse(out2.getContent());
    assert.strictEqual(res2.ok, false);
    assert.strictEqual(res2.error, "invalid_payload");
  });

  await t.test("app_version is unified across frontend and backend", () => {
    assert.strictEqual(CATALOG.version, em.context.CONFIG.APP_VERSION, "CATALOG.version must match CONFIG.APP_VERSION");
    const indexHtml = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
    assert.match(indexHtml, /APP_VERSION\s*=\s*\(typeof CATALOG !== "undefined" && CATALOG\.version\) \? CATALOG\.version : "\d{4}-\d{2}-\d{2}\.\d+"/);
  });

  await t.test("top-1 results for HANDOFF-01 3 archetypes are unchanged", () => {
    const catalogV1 = require("../docs/quiz-v2/catalog-v1.frozen.js");
    function computeArchetype(stream, interestScores, skillScores, scenarioAnswers) {
      return catalogV1.COURSES.map(c => {
        let score = 0, max = 0;
        Object.keys(c.interestW).forEach(k => {
          const w = c.interestW[k];
          score += w * (interestScores[k] || 0);
          max += w * 3;
        });
        Object.keys(c.skillW).forEach(k => {
          const w = c.skillW[k];
          score += w * (skillScores[k] || 0);
          max += w * 3;
        });
        const streamIdx = c.streams.indexOf(stream);
        const streamBonus = streamIdx === 0 ? 5 : streamIdx === 1 ? 3 : streamIdx >= 2 ? 2 : 0;
        score += streamBonus;
        max += 5;

        catalogV1.SCENARIOS.forEach((scen, sidx) => {
          let maxForC = 0;
          scen.opts.forEach(o => {
            if (o.w && o.w[c.id] && o.w[c.id] > maxForC) maxForC = o.w[c.id];
          });
          if (maxForC > 0) {
            max += maxForC;
            const chosenOidx = scenarioAnswers[sidx];
            if (chosenOidx !== undefined && scen.opts[chosenOidx] && scen.opts[chosenOidx].w && scen.opts[chosenOidx].w[c.id]) {
              score += scen.opts[chosenOidx].w[c.id];
            }
          }
        });

        const pct = Math.round((score / max) * 100);
        return { c: c, pct: pct };
      }).sort((a, b) => b.pct - a.pct);
    }

    // Archetype 1: Tech / AI leaning
    const arch1 = computeArchetype(
      "Science",
      { tech: 3, numbers: 3, science: 3, research: 3 },
      { code: 3, logic: 3, curiosity: 3 },
      { 0: 1, 1: 0, 2: 3, 3: 3, 4: 0, 5: 0 }
    );
    assert.strictEqual(arch1[0].c.id, "aiml", "Archetype 1 #1 course must be aiml");

    // Archetype 2: Business / Commerce leaning
    const arch2 = computeArchetype(
      "Commerce",
      { biz: 3, numbers: 3, speak: 2 },
      { bizsense: 3, lead: 3, comm: 2 },
      { 0: 3, 1: 3, 2: 0, 3: 2, 4: 2, 5: 2 }
    );
    assert.strictEqual(arch2[0].c.id, "bba", "Archetype 2 #1 course must be bba");

    // Archetype 3: Creative / Media leaning
    const arch3 = computeArchetype(
      "Humanities",
      { media: 3, art: 3, reading: 3, people: 3, service: 3 },
      { creative: 3, comm: 3, empathy: 3 },
      { 0: 0, 1: 1, 2: 2, 3: 0, 4: 1, 5: 1 }
    );
    assert.strictEqual(arch3[0].c.id, "vc", "Archetype 3 #1 course must be vc");
  });

  // Cleanup tmp dir
  if (em && typeof em.close === "function") {
    em.close();
  }
  if (fs.existsSync(tmpDataDir)) {
    fs.rmSync(tmpDataDir, { recursive: true, force: true });
  }
});
