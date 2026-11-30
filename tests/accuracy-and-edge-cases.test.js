// tests/accuracy-and-edge-cases.test.js
// Comprehensive test suite for accuracy benchmarks, statistical gates, and exhaustive edge cases.

const test = require('node:test');
const assert = require('node:assert');
const scoring = require('../scoring.js');
const CATALOG = require('../catalog.js');

const GROUPS = Object.keys(CATALOG.ACTIVITY_SETS);
const courseById = id => CATALOG.COURSES.find(c => c.id === id);

function makePrng(initialSeed = 4242) {
  let s = initialSeed;
  return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
}

function createPersona(group, courseId, rnd) {
  const c = courseById(courseId);
  const actSet = CATALOG.ACTIVITY_SETS[group];
  const ratings = {};
  for (const act of actSet) {
    const w = (c.activityW && c.activityW[act]) || 0;
    if (w >= 2) {
      ratings[act] = 3;
    } else if (w === 1) {
      ratings[act] = 2;
    } else {
      ratings[act] = rnd ? Math.floor(rnd() * 2) : 0;
    }
  }
  return ratings;
}

function solveTiebreakers(group, ratings, targetCourseId, noise = false, rnd = Math.random) {
  const askInfo = scoring.fieldsToAsk(group, ratings, null, CATALOG);
  let fieldPick = null;
  let fields = askInfo.fields || [];

  if (askInfo.needsPicker) {
    const pickerOpts = askInfo.pickerOptions.map(o => o.id);
    const targetCourse = courseById(targetCourseId);
    let targetField = targetCourse ? targetCourse.field : null;
    if (CATALOG.FIELD_JOINS && CATALOG.FIELD_JOINS[group] && CATALOG.FIELD_JOINS[group][targetCourseId]) {
      targetField = CATALOG.FIELD_JOINS[group][targetCourseId];
    }

    if ((!noise || rnd() > 0.2) && targetField && pickerOpts.includes(targetField)) {
      fieldPick = targetField;
    } else {
      fieldPick = pickerOpts[Math.floor(rnd() * pickerOpts.length)];
    }
    fields = scoring.fieldsToAsk(group, ratings, fieldPick, CATALOG).fields;
  }

  const tieAnswers = {};
  for (const field of fields) {
    const questions = scoring.visibleTiebreakers(group, field, CATALOG);
    for (const q of questions) {
      let bestOpt = null;
      let maxW = 0;
      for (const opt of q.options) {
        const w = (opt.w && opt.w[targetCourseId]) || 0;
        if (w > maxW) {
          maxW = w;
          bestOpt = opt;
        }
      }
      if (bestOpt && !(noise && rnd() < 0.2)) {
        tieAnswers[q.id] = bestOpt.id;
      } else {
        const fallbackOpt = q.options[Math.floor(rnd() * q.options.length)];
        tieAnswers[q.id] = fallbackOpt.id;
      }
    }
  }

  return { tieAnswers, fieldPick };
}

// =========================================================================
// SUITE 1: Comprehensive Accuracy & Persona Benchmarks
// =========================================================================
test('Comprehensive Accuracy Benchmark Suite', async (t) => {
  const rnd = makePrng(4242);
  let totalCombinations = 0;
  let top1Hits = 0;
  let top3Hits = 0;
  let mrrSum = 0;
  let spreads = [];

  for (const group of GROUPS) {
    const eligible = scoring.eligibleCourses(group, CATALOG);
    for (const cid of eligible) {
      totalCombinations++;
      const ratings = createPersona(group, cid, rnd);
      const { tieAnswers, fieldPick } = solveTiebreakers(group, ratings, cid, false, rnd);
      const ranked = scoring.score(group, ratings, tieAnswers, fieldPick, CATALOG);

      const rank = ranked.findIndex(r => r.id === cid) + 1;
      assert.ok(rank > 0, `Target course ${cid} in ${group} must be in ranked results`);
      mrrSum += (1 / rank);

      if (rank === 1) top1Hits++;
      if (rank <= 3) top3Hits++;

      const spread = ranked.length >= 2 ? (ranked[0].pct - ranked[1].pct) : 100;
      spreads.push(spread);
    }
  }

  await t.test('all 100 (stream, course) pairs tested', () => {
    assert.strictEqual(totalCombinations, 100, 'Must evaluate exactly 100 combinations across all 5 streams');
  });

  await t.test('top-1 accuracy gate: >= 97/100', () => {
    assert.ok(top1Hits >= 97, `Top-1 accuracy was ${top1Hits}/100, expected >= 97`);
  });

  await t.test('top-3 accuracy gate: exactly 100/100', () => {
    assert.strictEqual(top3Hits, 100, `Top-3 accuracy was ${top3Hits}/100, expected 100/100`);
  });

  await t.test('Mean Reciprocal Rank (MRR) >= 0.98', () => {
    const mrr = mrrSum / totalCombinations;
    assert.ok(mrr >= 0.98, `MRR was ${mrr.toFixed(4)}, expected >= 0.98`);
  });

  await t.test('average score spread for clear profiles >= 25 percentage points', () => {
    const avgSpread = spreads.reduce((a, b) => a + b, 0) / spreads.length;
    assert.ok(avgSpread >= 25, `Average spread was ${avgSpread.toFixed(1)}%, expected >= 25%`);
  });
});

// =========================================================================
// SUITE 2: Degenerate & Extreme Rating Boundary Edge Cases
// =========================================================================
test('Degenerate and Extreme Rating Boundary Edge Cases', async (t) => {
  await t.test('boundary rating: all 0s (no interests) across all streams produces valid scores', () => {
    for (const group of GROUPS) {
      const actSet = CATALOG.ACTIVITY_SETS[group];
      const allZeros = {};
      actSet.forEach(a => { allZeros[a] = 0; });

      const ranked = scoring.score(group, allZeros, {}, null, CATALOG);
      const eligible = scoring.eligibleCourses(group, CATALOG);

      assert.strictEqual(ranked.length, eligible.length, `Group ${group} result count must match eligible count`);
      ranked.forEach(r => {
        assert.strictEqual(r.pct, 0, `All-zeros should yield pct 0, got ${r.pct} for ${r.id}`);
        assert.strictEqual(r.rawScore, 0, `All-zeros should yield rawScore 0`);
        assert.ok(!Number.isNaN(r.pct), `pct must not be NaN`);
        assert.ok(!Number.isNaN(r.rawScore), `rawScore must not be NaN`);
      });

      // All tied at 0 must have joint flag
      assert.strictEqual(ranked[0].joint, true, 'Tied courses at score 0 must have joint: true');
    }
  });

  await t.test('boundary rating: all 3s (loves everything) triggers field picker cleanly', () => {
    for (const group of GROUPS) {
      const actSet = CATALOG.ACTIVITY_SETS[group];
      const allThrees = {};
      actSet.forEach(a => { allThrees[a] = 3; });

      // In Step 1, all eligible courses will have base = 1.0 (100%)
      const askInfo = scoring.fieldsToAsk(group, allThrees, null, CATALOG);
      assert.strictEqual(askInfo.needsPicker, true, `All-threes in ${group} must trigger field picker`);
      // Groups with courses across fields will offer their open fields (at least 3 fields)
      assert.ok(askInfo.pickerOptions.length >= 3, `Picker must offer available fields (>= 3)`);

      // Providing a valid field pick allows clean tiebreaker resolution
      const pickedField = askInfo.pickerOptions[0].id;
      const resolvedAsk = scoring.fieldsToAsk(group, allThrees, pickedField, CATALOG);
      assert.deepStrictEqual(resolvedAsk.fields, [pickedField]);

      // Scoring with picker and tiebreaker completes cleanly
      const questions = scoring.visibleTiebreakers(group, pickedField, CATALOG);
      const tieAns = {};
      if (questions.length > 0 && questions[0].options.length > 0) {
        tieAns[questions[0].id] = questions[0].options[0].id;
      }
      const ranked = scoring.score(group, allThrees, tieAns, pickedField, CATALOG);
      assert.ok(ranked.length > 0);
      assert.ok(ranked[0].pct <= 100 && ranked[0].pct >= 0);
    }
  });

  await t.test('boundary rating: uniform 1s and uniform 2s produce consistent base calculations', () => {
    const actSet = CATALOG.ACTIVITY_SETS['math'];
    const allOnes = {};
    const allTwos = {};
    actSet.forEach(a => { allOnes[a] = 1; allTwos[a] = 2; });

    // Stage 1 base score check
    const aimlBase1 = scoring.calculateStage1(allOnes, CATALOG.courses.aiml.activityW, actSet);
    const aimlBase2 = scoring.calculateStage1(allTwos, CATALOG.courses.aiml.activityW, actSet);
    assert.strictEqual(Math.round(aimlBase1 * 100), 33, 'Uniform 1s should give base = 33%');
    assert.strictEqual(Math.round(aimlBase2 * 100), 67, 'Uniform 2s should give base = 67%');

    // Overall scoring handles uniform ratings without crashing
    const ranked1 = scoring.score('math', allOnes, {}, null, CATALOG);
    const ranked2 = scoring.score('math', allTwos, {}, null, CATALOG);
    assert.strictEqual(ranked1.length, 23);
    assert.strictEqual(ranked2.length, 23);
  });

  await t.test('single non-zero activity dominance correctly elevates matching domain', () => {
    // In commerce, ONLY c_accounts is 3, all other 9 activities are 0
    const commerceRatings = {
      c_accounts: 3, c_markets: 0, c_numbers: 0, c_code: 0, c_runbiz: 0,
      c_host: 0, c_sell: 0, c_design: 0, c_listen: 0, c_society: 0
    };
    const comRanked = scoring.score('commerce', commerceRatings, {}, null, CATALOG);
    assert.strictEqual(comRanked[0].id, 'bcom', 'B.Com must rank #1 for pure accounts');

    // In math, ONLY m_code is 3, with tech tiebreaker answered
    const mathRatings = {
      m_code: 3, m_security: 0, m_machines: 0, m_maths: 0, m_travel: 0,
      m_design: 0, m_chem: 0, m_money: 0, m_runbiz: 0, m_people: 0
    };
    const mathTie = { T1: 'T1_aiml', T2: 'T2_desk' };
    const mathRanked = scoring.score('math', mathRatings, mathTie, 'tech', CATALOG);
    const top3Math = mathRanked.slice(0, 3).map(r => r.id);
    assert.ok(top3Math.includes('aiml') || top3Math.includes('bca') || top3Math.includes('cyber'), 'Coding must elevate tech degrees');

    // In bio, ONLY b_care is 3, with health tiebreaker answered
    const bioRatings = {
      b_body: 0, b_care: 3, b_fitness: 0, b_food: 0, b_lab: 0,
      b_digital: 0, b_design: 0, b_people: 0, b_society: 0, b_business: 0
    };
    const bioTie = { H1: 'H1_nursing', H2: 'H2_hospital' };
    const bioRanked = scoring.score('bio', bioRatings, bioTie, 'health', CATALOG);
    const top3Bio = bioRanked.slice(0, 3).map(r => r.id);
    assert.ok(top3Bio.includes('nursing') || top3Bio.includes('med'), 'Care must elevate Nursing/MBBS in Bio');
  });

  await t.test('sparse or missing activity keys handled gracefully without throwing', () => {
    // Empty object
    const emptyRanked = scoring.score('bio_math', {}, {}, null, CATALOG);
    assert.strictEqual(emptyRanked.length, 28);
    assert.strictEqual(emptyRanked[0].pct, 0);

    // Partial object with only 1 activity in humanities (h_draw: 3 elevates creative degrees)
    const partialRanked = scoring.score('humanities', { h_draw: 3 }, {}, null, CATALOG);
    assert.strictEqual(partialRanked.length, 13);
    assert.ok(partialRanked[0].pct > 0);
    const topCreative = ['vfx', 'uiux', 'viscom', 'fashion'];
    assert.ok(topCreative.includes(partialRanked[0].id), 'h_draw=3 elevates creative degrees in humanities');
  });

  await t.test('string format ratings and numeric normalization', () => {
    // 10-char string rating
    const strRatings = "3300000000";
    const norm = scoring.normalizeRatings(strRatings, CATALOG);
    assert.strictEqual(norm.code, 3);
    assert.strictEqual(norm.data, 3);
    assert.strictEqual(norm.body, 0);

    // Object with string values
    const objWithStrings = { code: "3", data: "2" };
    const baseScore = scoring.calculateStage1(objWithStrings, CATALOG.courses.aiml.activityW);
    assert.ok(!Number.isNaN(baseScore));
    assert.ok(baseScore > 0);
  });
});

// =========================================================================
// SUITE 3: Tie-Breakers, Field Picker & Option Selection Edge Cases
// =========================================================================
test('Tie-Breakers and Field Picker Edge Cases', async (t) => {
  await t.test('second field margin exact threshold boundary (0.10)', () => {
    // 2 fields within 0.10 margin
    const ratings2Fields = { code: 3, data: 2, body: 3, care: 2, visual: 0, lead: 0, money: 0, debate: 0, build: 0 };
    const askInfo = scoring.fieldsToAsk('bio_math', ratings2Fields, null, CATALOG);
    assert.strictEqual(askInfo.needsPicker, false);
    assert.strictEqual(askInfo.fields.length, 2);
    assert.ok(askInfo.fields.includes('health') && askInfo.fields.includes('tech'));
  });

  await t.test('field picker triggers if and only if >= 3 fields within margin', () => {
    // 3 fields close (e.g. tech, health, creative all at 1.0)
    const ratings3Fields = { code: 3, data: 3, body: 3, care: 3, visual: 3, lead: 0, money: 0, debate: 0, build: 0 };
    const ask3 = scoring.fieldsToAsk('bio_math', ratings3Fields, null, CATALOG);
    assert.strictEqual(ask3.needsPicker, true);
    assert.ok(ask3.pickerOptions.length >= 3);
  });

  await t.test('fieldPick validation: valid picks succeed, invalid picks throw', () => {
    const ratings = { code: 2, data: 2, body: 2, care: 2, visual: 2, lead: 2, money: 2, debate: 2, build: 2 };
    const validAsk = scoring.fieldsToAsk('bio_math', ratings, 'tech', CATALOG);
    assert.deepStrictEqual(validAsk.fields, ['tech']);

    assert.throws(() => {
      scoring.fieldsToAsk('bio_math', ratings, 'space_exploration', CATALOG);
    }, /invalid_field_pick: space_exploration/);

    // Top field is clearly tech; trying to pick health throws
    const clearTechRatings = { code: 3, data: 3, body: 0, care: 0, visual: 0, lead: 0, money: 0, debate: 0, build: 0 };
    assert.throws(() => {
      scoring.fieldsToAsk('bio_math', clearTechRatings, 'health', CATALOG);
    }, /invalid_field_pick: health/);
  });

  await t.test('custom write-in "_other" tie-breaker option behaves safely', () => {
    const allVisible = scoring.allVisibleOptionIds('bio_math', CATALOG);
    assert.ok(allVisible['T1_other'], 'T1_other must be recognized as valid option ID');
    assert.ok(allVisible['H1_other'], 'H1_other must be recognized as valid option ID');

    const ratings = { code: 3, data: 3, body: 0, care: 0, visual: 0, lead: 0, money: 0, debate: 0, build: 0 };
    // Choose T1_other
    const rankedWithOther = scoring.score('bio_math', ratings, { T1: 'T1_other', T2: 'T2_desk' }, null, CATALOG);
    assert.ok(Array.isArray(rankedWithOther));
    assert.strictEqual(rankedWithOther.length, 28);
    assert.ok(!Number.isNaN(rankedWithOther[0].pct));
  });

  await t.test('partial tie answers (answered 1 of 2 questions) calculates without crashing', () => {
    const ratings = { code: 3, data: 3, body: 0, care: 0, visual: 0, lead: 0, money: 0, debate: 0, build: 0 };
    const rankedPartial = scoring.score('bio_math', ratings, { T1: 'T1_aiml' }, null, CATALOG);
    assert.strictEqual(rankedPartial.length, 28);
    const aimlResult = rankedPartial.find(r => r.id === 'aiml');
    assert.ok(aimlResult.tiePts > 0, 'Answered question adds tie points');
  });

  await t.test('empty tie answers fallback to base score without penalty', () => {
    const ratings = { code: 3, data: 3, body: 0, care: 0, visual: 0, lead: 0, money: 0, debate: 0, build: 0 };
    const rankedEmpty = scoring.score('bio_math', ratings, {}, null, CATALOG);
    assert.strictEqual(rankedEmpty.length, 28);
    assert.ok(!Number.isNaN(rankedEmpty[0].pct));
  });

  await t.test('tie answer array format matches object format', () => {
    const ratings = { code: 3, data: 3, body: 0, care: 0, visual: 0, lead: 0, money: 0, debate: 0, build: 0 };
    const objScore = scoring.score('bio_math', ratings, { T1: 'T1_aiml', T2: 'T2_desk' }, null, CATALOG);
    const arrScore = scoring.score('bio_math', ratings, ['T1_aiml', 'T2_desk'], null, CATALOG);
    assert.deepStrictEqual(objScore, arrScore, 'Array of tie answers must match object mapping');
  });

  await t.test('security defense: invalid, numeric, and object tie-breaker values throw', () => {
    const ratings = { code: 3, data: 3 };
    assert.throws(() => {
      scoring.score('bio_math', ratings, { T1: 'non_existent_id' }, null, CATALOG);
    }, /Unknown option ID: non_existent_id/);

    assert.throws(() => {
      scoring.score('bio_math', ratings, { T1: 0 }, null, CATALOG);
    }, /Invalid option type: option must be an option ID string/);

    assert.throws(() => {
      scoring.score('bio_math', ratings, { T1: { w: { aiml: 100 } } }, null, CATALOG);
    }, /Invalid option type: option must be an option ID string/);
  });

  await t.test('cross-field single-course joins and dynamic tieMax calculation', () => {
    // 1. Math stream: bpharm (health) joins tech
    const mathJoin = CATALOG.FIELD_JOINS.math.bpharm;
    assert.strictEqual(mathJoin, 'tech', 'bpharm in math must join tech');
    const mathT1Questions = scoring.visibleTiebreakers('math', 'tech', CATALOG);
    const t1Q = mathT1Questions.find(q => q.id === 'T1');
    assert.ok(t1Q.options.some(o => o.id === 'T1_bpharm'), 'T1 in math must include T1_bpharm option');

    // 2. Bio stream: cyber (tech) joins health
    const bioJoin = CATALOG.FIELD_JOINS.bio.cyber;
    assert.strictEqual(bioJoin, 'health', 'cyber in bio must join health');
    const bioH1Questions = scoring.visibleTiebreakers('bio', 'health', CATALOG);
    const h1Q = bioH1Questions.find(q => q.id === 'H1');
    assert.ok(h1Q.options.some(o => o.id === 'H1_cyber'), 'H1 in bio must include H1_cyber option');

    // 3. Dynamic tieMax calculation
    const bioTieMax = scoring.getTieMax('bio', CATALOG);
    assert.strictEqual(bioTieMax['cyber'], 3, 'Dynamic tieMax for cyber in bio must be 3, not 4');
  });
});

// =========================================================================
// SUITE 4: Hard Stream Invariance Gates (Negative Testing)
// =========================================================================
test('Hard Stream Invariance and Zero Leakage (Negative Testing)', async (t) => {
  const rnd = makePrng(12345);

  const FORBIDDEN_COURSES = {
    humanities: ['med', 'nursing', 'bpt', 'nutrition', 'biotech', 'bpharm', 'aiml', 'coreeng', 'barch', 'marine', 'stats', 'bca', 'fintech', 'physics'],
    commerce: ['med', 'nursing', 'bpt', 'nutrition', 'biotech', 'bpharm', 'aiml', 'coreeng', 'barch', 'marine', 'physics'],
    bio: ['aiml', 'coreeng', 'barch', 'marine', 'bca', 'stats', 'fintech', 'physics'],
    math: ['med', 'nursing', 'bpt', 'nutrition', 'biotech']
  };

  await t.test('eligibleCourses strictly excludes forbidden degrees for every stream', () => {
    for (const group in FORBIDDEN_COURSES) {
      const eligible = scoring.eligibleCourses(group, CATALOG);
      const forbidden = FORBIDDEN_COURSES[group];
      forbidden.forEach(fc => {
        assert.ok(!eligible.includes(fc), `Stream ${group} must NEVER include forbidden course ${fc}`);
      });
    }
  });

  await t.test('scoring.score NEVER returns forbidden courses across 5,000 random rating vectors', () => {
    for (let i = 0; i < 5000; i++) {
      const group = GROUPS[i % GROUPS.length];
      if (group === 'bio_math') continue; // bio_math has all 28 open

      const actSet = CATALOG.ACTIVITY_SETS[group];
      const randomRatings = {};
      actSet.forEach(a => { randomRatings[a] = Math.floor(rnd() * 4); });

      const ranked = scoring.score(group, randomRatings, {}, null, CATALOG);
      const forbidden = FORBIDDEN_COURSES[group];

      ranked.forEach(r => {
        assert.ok(!forbidden.includes(r.id), `Stream ${group} leaked forbidden course ${r.id} into scored results!`);
      });
    }
  });

  await t.test('invalid stream name returns empty array and does not crash', () => {
    const invalidElig = scoring.eligibleCourses('invalid_stream', CATALOG);
    assert.deepStrictEqual(invalidElig, []);

    const invalidRanked = scoring.score('invalid_stream', {}, {}, null, CATALOG);
    assert.deepStrictEqual(invalidRanked, []);
  });
});

// =========================================================================
// SUITE 5: Ambiguity Detector Edge Cases
// =========================================================================
test('Ambiguity Detector Edge Cases', async (t) => {
  await t.test('exact spread boundary values', () => {
    assert.strictEqual(scoring.isAmbiguous([{ pct: 90 }, { pct: 85 }], CATALOG), true, 'Spread 5 is ambiguous');
    assert.strictEqual(scoring.isAmbiguous([{ pct: 90 }, { pct: 86 }], CATALOG), true, 'Spread 4 is ambiguous');
    assert.strictEqual(scoring.isAmbiguous([{ pct: 90 }, { pct: 90 }], CATALOG), true, 'Spread 0 is ambiguous');
    assert.strictEqual(scoring.isAmbiguous([{ pct: 90 }, { pct: 84 }], CATALOG), false, 'Spread 6 is NOT ambiguous');
    assert.strictEqual(scoring.isAmbiguous([{ pct: 90 }, { pct: 70 }], CATALOG), false, 'Spread 20 is NOT ambiguous');
  });

  await t.test('empty, single item, and degenerate inputs to isAmbiguous', () => {
    assert.strictEqual(scoring.isAmbiguous([], CATALOG), false);
    assert.strictEqual(scoring.isAmbiguous([{ pct: 90 }], CATALOG), false);
    assert.strictEqual(scoring.isAmbiguous(null, CATALOG), false);
    assert.strictEqual(scoring.isAmbiguous(undefined, CATALOG), false);
  });
});

// =========================================================================
// SUITE 6: PII Sanitizer & Input Security Edge Cases (Rule W5)
// =========================================================================
test('PII Sanitizer & Input Security Edge Cases (Rule W5)', async (t) => {
  const sanitize = scoring.sanitizeStudentInput;

  await t.test('Indian phone numbers across variations', () => {
    assert.strictEqual(sanitize('Call 9876543210 please'), 'Call (contact-removed) please');
    assert.strictEqual(sanitize('+91 9876543210 now'), '(contact-removed) now');
    assert.strictEqual(sanitize('+919876543210 test'), '(contact-removed) test');
    assert.strictEqual(sanitize('Tel: 9876543210'), 'Tel: (contact-removed)');
  });

  await t.test('international phone numbers with brackets and hyphens', () => {
    assert.strictEqual(sanitize('(555) 123-4567'), '(contact-removed)');
    assert.strictEqual(sanitize('+1-555-123-4567'), '(contact-removed)');
  });

  await t.test('complex email formats', () => {
    assert.strictEqual(sanitize('student.name+tag@subdomain.college.edu.in'), '(email-removed)');
    assert.strictEqual(sanitize('info@bvm.ac.in is college email'), '(email-removed) is college email');
  });

  await t.test('malicious script, HTML injection, and brackets', () => {
    assert.strictEqual(sanitize('<script>alert("hack")</script>'), 'scriptalert("hack")/script');
    assert.strictEqual(sanitize('<img src=x onerror=alert(1)>'), 'img src=x onerror=alert(1)');
    assert.strictEqual(sanitize('{ [ ] } < > \\'), '');
  });

  await t.test('length truncation at 100 characters', () => {
    const long150 = 'a'.repeat(150);
    const cleaned = sanitize(long150);
    assert.strictEqual(cleaned.length, 100);
  });

  await t.test('legitimate career text is preserved intact', () => {
    const valid = 'I want to build machine learning models and study robotics';
    assert.strictEqual(sanitize(valid), valid);
  });

  await t.test('non-string, null, and empty inputs return empty string', () => {
    assert.strictEqual(sanitize(''), '');
    assert.strictEqual(sanitize(null), '');
    assert.strictEqual(sanitize(undefined), '');
    assert.strictEqual(sanitize(12345), '');
    assert.strictEqual(sanitize({}), '');
  });
});
