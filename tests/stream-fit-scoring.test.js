const test = require("node:test");
const assert = require("node:assert/strict");
const Scoring = require("../scoring.js");
const CATALOG = require("../catalog.js");
const StreamListsData = require("../stream-lists-data.js");
const BvmOfferings = require("../bvm-offerings.js");

function membershipCatalog(catalog, inverse = false) {
  const assigned = JSON.parse(JSON.stringify(catalog));
  assigned.COURSES.forEach(course => {
    const isBvm = !!BvmOfferings.byCourse[course.id];
    course.isBvm = inverse ? !isBvm : isBvm;
  });
  assigned.courses = Object.fromEntries(assigned.COURSES.map(course => [course.id, course]));
  return assigned;
}

test("applyStreamFit filters ranked courses and preserves scores", () => {
  assert.equal(typeof Scoring.applyStreamFit, "function");

  const ranked = [
    { id: "aiml", rawScore: 0.9, pct: 90 },
    { id: "bba", rawScore: 0.85, pct: 85 },
    { id: "bca", rawScore: 0.8, pct: 80 },
    { id: "cyber", rawScore: 0.75, pct: 75 }
  ];

  // cs_math: Yes includes aiml, bca, cyber (not bba)
  const yesResult = Scoring.applyStreamFit(ranked, "cs_math", "yes", StreamListsData, CATALOG);
  assert.deepEqual(yesResult.map(c => c.id), ["aiml", "bca", "cyber"]);
  assert.equal(yesResult[0].rawScore, 0.9);
  assert.equal(yesResult[0].pct, 90);

  // cs_math: No allows all
  const noResult = Scoring.applyStreamFit(ranked, "cs_math", "no", StreamListsData, CATALOG);
  assert.deepEqual(noResult.map(c => c.id), ["aiml", "bba", "bca", "cyber"]);

  // Unmatched combination (null) allows all
  const unmatchedResult = Scoring.applyStreamFit(ranked, null, "yes", StreamListsData, CATALOG);
  assert.deepEqual(unmatchedResult.map(c => c.id), ["aiml", "bba", "bca", "cyber"]);
});

test("fewer-than-3 rule: fills remaining places from partly, then all eligible, recording filledFrom", () => {
  // pc_cs Yes list only has 'vfx'. Partly has 'vfx', 'uiux', 'vc'.
  const ranked = [
    { id: "vfx", rawScore: 0.8, pct: 80 },
    { id: "coreeng", rawScore: 0.75, pct: 75 }, // eligible, not partly
    { id: "uiux", rawScore: 0.7, pct: 70 }, // partly
    { id: "vc", rawScore: 0.65, pct: 65 }, // partly
    { id: "bba", rawScore: 0.6, pct: 60 }
  ];

  const result = Scoring.applyStreamFit(ranked, "pc_cs", "yes", StreamListsData, CATALOG);
  assert.equal(result.length, 3);
  assert.equal(result[0].id, "vfx");
  assert.equal(result[0].filledFrom, undefined);
  assert.equal(result[1].id, "uiux");
  assert.equal(result[1].filledFrom, "partly");
  assert.equal(result[2].id, "vc");
  assert.equal(result[2].filledFrom, "partly");

  // Simulated synthetic lists where partly doesn't have enough courses
  const syntheticLists = {
    test_combo: {
      yes: ["c1"],
      partly: ["c1"] // partly has no extra courses
    }
  };
  const syntheticRanked = [
    { id: "c1", rawScore: 0.9, pct: 90 },
    { id: "c2", rawScore: 0.8, pct: 80 },
    { id: "c3", rawScore: 0.7, pct: 70 }
  ];
  const syntheticResult = Scoring.applyStreamFit(syntheticRanked, "test_combo", "yes", syntheticLists, CATALOG);
  assert.equal(syntheticResult.length, 3);
  assert.equal(syntheticResult[0].id, "c1");
  assert.equal(syntheticResult[0].filledFrom, undefined);
  assert.equal(syntheticResult[1].id, "c2");
  assert.equal(syntheticResult[1].filledFrom, "eligible");
  assert.equal(syntheticResult[2].id, "c3");
  assert.equal(syntheticResult[2].filledFrom, "eligible");
});

test("session options, streamFit getter and setter", () => {
  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS.cs_math, CATALOG, { streamFit: "yes" });
  assert.equal(session.streamFit(), "yes");

  session.setStreamFit("partly");
  assert.equal(session.streamFit(), "partly");

  session.setStreamFit("no");
  assert.equal(session.streamFit(), "no");

  assert.throws(() => session.setStreamFit("invalid"), /Invalid Stream fit/);
  assert.throws(() => Scoring.createSession(Scoring.SUBJECT_COMBINATIONS.cs_math, CATALOG, { streamFit: "invalid" }), /Invalid Stream fit/);

  // Unmatched subjects combination defaults to 'no'
  const unmatchedSession = Scoring.createSession(["physics", "history", "art"], CATALOG, { streamFit: "yes" });
  assert.equal(unmatchedSession.combinationId, null);
  assert.equal(unmatchedSession.streamFit(), "no");
});

test("acceptance criterion: Computer Science + Maths with Yes never ranks BBA; with No it may", () => {
  // Rate activities to give high score to business/commerce
  const yesSession = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS.cs_math, CATALOG, { streamFit: "yes" });
  yesSession.activities().forEach(id => yesSession.rate(id, 3));
  const yesRanked = yesSession.result();
  assert.equal(yesRanked.some(c => c.id === "bba"), false, "CS+Maths with Yes must NEVER rank BBA");

  const noSession = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS.cs_math, CATALOG, { streamFit: "no" });
  noSession.activities().forEach(id => noSession.rate(id, 3));
  const noRanked = noSession.result();
  // With No, BBA is eligible for cs_math so it can appear in ranked courses
  const bbaInNo = noRanked.find(c => c.id === "bba");
  assert.ok(bbaInNo, "CS+Maths with No may rank BBA");
});

test("acceptance criterion: for every combination and each answer, ranked courses are a subset of allowed list; scores identical to unfiltered session", () => {
  for (const comboId of Object.keys(Scoring.SUBJECT_COMBINATIONS)) {
    const subjects = Scoring.SUBJECT_COMBINATIONS[comboId];
    const lists = StreamListsData[comboId];

    for (const answer of ["yes", "partly", "no"]) {
      const session = Scoring.createSession(subjects, CATALOG, { streamFit: answer });
      // Give varied ratings
      session.activities().forEach((id, idx) => session.rate(id, idx % 4));

      const unfilteredSession = Scoring.createSession(subjects, CATALOG, { streamFit: "no" });
      session.activities().forEach((id, idx) => unfilteredSession.rate(id, idx % 4));
      const unfilteredScores = new Map(unfilteredSession.result().map(c => [c.id, c.rawScore]));

      const ranked = session.result();
      assert.ok(ranked.length >= 3, `${comboId} ${answer} must produce at least 3 courses`);

      // Check scores are identical to unfiltered session
      for (const course of ranked) {
        assert.equal(course.rawScore, unfilteredScores.get(course.id), `Score for ${course.id} must be identical to unfiltered session`);
      }

      // Check subset of allowed list (taking into account fewer-than-3 backfill)
      const allowedSet = answer === "yes" ? new Set(lists.yes) :
        answer === "partly" ? new Set(lists.partly) :
        new Set(unfilteredSession.eligibleCourses());

      for (let i = 0; i < ranked.length; i++) {
        const course = ranked[i];
        if (course.filledFrom) {
          // Must be backfilled only if initial allowed < 3
          assert.ok(i < 3, "filledFrom courses must only be in top 3");
          if (course.filledFrom === "partly") {
            assert.ok(new Set(lists.partly).has(course.id));
          }
        } else {
          assert.ok(allowedSet.has(course.id), `Course ${course.id} must be in allowedSet for ${comboId} ${answer}`);
        }
      }
    }
  }
});

test("acceptance criterion: BVM-flip neutrality holds under each answer", () => {
  const normalCat = membershipCatalog(CATALOG, false);
  const flippedCat = membershipCatalog(CATALOG, true);

  for (const comboId of Object.keys(Scoring.SUBJECT_COMBINATIONS)) {
    const subjects = Scoring.SUBJECT_COMBINATIONS[comboId];
    for (const answer of ["yes", "partly", "no"]) {
      const sess1 = Scoring.createSession(subjects, normalCat, { streamFit: answer });
      const sess2 = Scoring.createSession(subjects, flippedCat, { streamFit: answer });
      sess1.activities().forEach((id, idx) => {
        sess1.rate(id, idx % 4);
        sess2.rate(id, idx % 4);
      });

      const r1 = sess1.result().map(c => c.id);
      const r2 = sess2.result().map(c => c.id);
      assert.deepEqual(r1, r2, `Neutrality failed for ${comboId} ${answer}`);
    }
  }
});
