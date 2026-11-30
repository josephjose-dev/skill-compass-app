/**
 * scripts/measure-accuracy.mjs
 * Comprehensive diagnostic & accuracy measurement engine for BVM Skill Compass.
 * Measures Top-1, Top-3, MRR, Perturbation Robustness, Fairness, Ambiguity, and Edge Cases.
 */

import scoring from '../scoring.js';
import CATALOG from '../catalog.js';

const GROUPS = Object.keys(CATALOG.ACTIVITY_SETS);
const courseById = id => CATALOG.COURSES.find(c => c.id === id);

// Deterministic PRNG for reproducible runs
function createPrng(seed = 4242) {
  let s = seed;
  return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
}

/**
 * Generate a canonical persona for a course in a given stream.
 */
function createPersona(group, courseId, rnd) {
  const c = courseById(courseId);
  const actSet = CATALOG.ACTIVITY_SETS[group];
  const ratings = {};
  for (const act of actSet) {
    const w = (c.activityW && c.activityW[act]) || 0;
    // Canonical persona: primary weights (>=2) -> 3, secondary (1) -> 2, irrelevant (0) -> low (0 or 1)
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

/**
 * Answer tiebreakers favorably for a target course.
 */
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

/**
 * Benchmark 1: Clean Personas Accuracy (All 100 stream-course pairs)
 */
export function measureCleanAccuracy(seed = 4242) {
  const rnd = createPrng(seed);
  let totalCombinations = 0;
  let top1Hits = 0;
  let top3Hits = 0;
  let reciprocalRankSum = 0;
  let totalSpread = 0;
  let ambiguousCount = 0;
  const misses = [];
  const resultsByStream = {};

  for (const group of GROUPS) {
    resultsByStream[group] = { total: 0, top1: 0, top3: 0, mrrSum: 0 };
    const eligible = scoring.eligibleCourses(group, CATALOG);

    for (const cid of eligible) {
      totalCombinations++;
      resultsByStream[group].total++;

      const ratings = createPersona(group, cid, rnd);
      const { tieAnswers, fieldPick } = solveTiebreakers(group, ratings, cid, false, rnd);
      const ranked = scoring.score(group, ratings, tieAnswers, fieldPick, CATALOG);

      const rank = ranked.findIndex(r => r.id === cid) + 1;
      const mrr = rank > 0 ? 1 / rank : 0;
      reciprocalRankSum += mrr;
      resultsByStream[group].mrrSum += mrr;

      if (rank === 1) {
        top1Hits++;
        resultsByStream[group].top1++;
      } else {
        misses.push({
          group,
          targetCourse: cid,
          rank,
          actualWinner: ranked[0].id,
          targetPct: ranked.find(r => r.id === cid)?.pct,
          winnerPct: ranked[0].pct
        });
      }

      if (rank > 0 && rank <= 3) {
        top3Hits++;
        resultsByStream[group].top3++;
      }

      const spread = ranked.length >= 2 ? (ranked[0].pct - ranked[1].pct) : 100;
      totalSpread += spread;
      if (spread <= 5) {
        ambiguousCount++;
      }
    }
  }

  return {
    totalCombinations,
    top1Hits,
    top1Pct: (top1Hits / totalCombinations) * 100,
    top3Hits,
    top3Pct: (top3Hits / totalCombinations) * 100,
    mrr: reciprocalRankSum / totalCombinations,
    avgSpread: totalSpread / totalCombinations,
    ambiguityRate: (ambiguousCount / totalCombinations) * 100,
    misses,
    resultsByStream
  };
}

/**
 * Benchmark 2: Perturbation & Noise Robustness (Monte Carlo Jitter)
 */
export function measureNoiseRobustness({ trialsPerCourse = 200, seed = 777 } = {}) {
  const rnd = createPrng(seed);
  let totalTrials = 0;
  let top1NoisyHits = 0;
  let top3NoisyHits = 0;
  const coursePerformance = [];

  for (const group of GROUPS) {
    const eligible = scoring.eligibleCourses(group, CATALOG);

    for (const cid of eligible) {
      let cTop1 = 0;
      let cTop3 = 0;

      for (let t = 0; t < trialsPerCourse; t++) {
        totalTrials++;
        const baseRatings = createPersona(group, cid, rnd);
        const noisyRatings = { ...baseRatings };

        // 30% chance per activity of +/- 1 jitter
        for (const act in noisyRatings) {
          if (rnd() < 0.3) {
            const delta = rnd() < 0.5 ? -1 : 1;
            noisyRatings[act] = Math.max(0, Math.min(3, noisyRatings[act] + delta));
          }
        }

        // Suboptimal tie selection with 20% probability
        const { tieAnswers, fieldPick } = solveTiebreakers(group, noisyRatings, cid, true, rnd);
        const ranked = scoring.score(group, noisyRatings, tieAnswers, fieldPick, CATALOG);

        const rank = ranked.findIndex(r => r.id === cid) + 1;
        if (rank === 1) {
          top1NoisyHits++;
          cTop1++;
        }
        if (rank > 0 && rank <= 3) {
          top3NoisyHits++;
          cTop3++;
        }
      }

      coursePerformance.push({
        group,
        courseId: cid,
        top1Rate: cTop1 / trialsPerCourse,
        top3Rate: cTop3 / trialsPerCourse
      });
    }
  }

  coursePerformance.sort((a, b) => a.top3Rate - b.top3Rate);

  const meanTop1 = (top1NoisyHits / totalTrials) * 100;
  const meanTop3 = (top3NoisyHits / totalTrials) * 100;
  const worst5 = coursePerformance.slice(0, 5);

  return {
    totalTrials,
    meanTop1,
    meanTop3,
    worstCourse: coursePerformance[0],
    worst5,
    coursePerformance
  };
}

/**
 * Benchmark 3: Hard Stream Invariance & Ineligibility Leakage Check
 */
export function measureIneligibilityLeakage({ numSamples = 25000, seed = 999 } = {}) {
  const rnd = createPrng(seed);
  let ineligibleHitsInTop3 = 0;
  let totalEvaluatedRecommendations = 0;

  for (let i = 0; i < numSamples; i++) {
    const group = GROUPS[i % GROUPS.length];
    const actSet = CATALOG.ACTIVITY_SETS[group];
    const eligible = scoring.eligibleCourses(group, CATALOG);

    const ratings = {};
    for (const act of actSet) {
      ratings[act] = Math.floor(rnd() * 4);
    }

    const { tieAnswers, fieldPick } = solveTiebreakers(group, ratings, null, true, rnd);
    const ranked = scoring.score(group, ratings, tieAnswers, fieldPick, CATALOG);

    const top3 = ranked.slice(0, 3);
    for (const r of top3) {
      totalEvaluatedRecommendations++;
      if (!eligible.includes(r.id)) {
        ineligibleHitsInTop3++;
      }
    }
  }

  return {
    numSamples,
    totalEvaluatedRecommendations,
    ineligibleHitsInTop3,
    leakageRate: (ineligibleHitsInTop3 / totalEvaluatedRecommendations) * 100
  };
}

/**
 * Benchmark 4: Fairness & Equal Opportunity Distribution
 */
export function measureFairness({ numSamples = 40000, seed = 555 } = {}) {
  const rnd = createPrng(seed);
  const wins = {};
  const expectedWins = {};

  for (const c of CATALOG.COURSES) {
    wins[c.id] = 0;
    expectedWins[c.id] = 0;
  }

  for (let i = 0; i < numSamples; i++) {
    const group = GROUPS[i % GROUPS.length];
    const actSet = CATALOG.ACTIVITY_SETS[group];
    const eligible = scoring.eligibleCourses(group, CATALOG);

    for (const cid of eligible) {
      expectedWins[cid] += 1 / eligible.length;
    }

    const ratings = {};
    for (const act of actSet) {
      ratings[act] = Math.floor(rnd() * 4);
    }

    const { tieAnswers, fieldPick } = solveTiebreakers(group, ratings, null, true, rnd);
    const ranked = scoring.score(group, ratings, tieAnswers, fieldPick, CATALOG);

    if (ranked.length > 0) {
      wins[ranked[0].id] = (wins[ranked[0].id] || 0) + 1;
    }
  }

  const ratios = CATALOG.COURSES.map(c => {
    const observed = wins[c.id] || 0;
    const expected = expectedWins[c.id] || 1;
    const ratio = observed / expected;
    return { id: c.id, name: c.name, observed, expected: Math.round(expected), ratio };
  }).sort((a, b) => b.ratio - a.ratio);

  const maxRatio = ratios[0].ratio;
  const minRatio = ratios[ratios.length - 1].ratio;
  const zeroWinCourses = ratios.filter(r => r.observed === 0).map(r => r.id);

  return {
    numSamples,
    maxRatio,
    minRatio,
    fairnessRatio: minRatio > 0 ? maxRatio / minRatio : Infinity,
    zeroWinCourses,
    highestFavored: ratios.slice(0, 3),
    lowestFavored: ratios.slice(-3),
    ratios
  };
}

/**
 * Run full battery and display formatted tables.
 */
export function runFullAccuracyAudit() {
  console.log('='.repeat(70));
  console.log('   BVM SKILL COMPASS v2.2 — ACCURACY & STATISTICAL AUDIT SUITE');
  console.log('='.repeat(70));

  console.log('\n[1/4] Measuring Clean Persona Accuracy (100 stream-course pairs)...');
  const clean = measureCleanAccuracy(4242);
  console.log(`  Top-1 Accuracy : ${clean.top1Hits}/${clean.totalCombinations} (${clean.top1Pct.toFixed(2)}%)`);
  console.log(`  Top-3 Accuracy : ${clean.top3Hits}/${clean.totalCombinations} (${clean.top3Pct.toFixed(2)}%)`);
  console.log(`  Mean Recip Rank: ${clean.mrr.toFixed(4)} (MRR)`);
  console.log(`  Average Spread : ${clean.avgSpread.toFixed(1)} percentage points`);
  console.log(`  Ambiguity Rate : ${clean.ambiguityRate.toFixed(1)}% (<= 5% spread)`);
  if (clean.misses.length > 0) {
    console.log(`  Non-Top-1 Personas:`);
    clean.misses.forEach(m => console.log(`    - [${m.group}] ${m.targetCourse}: Rank ${m.rank} (Winner: ${m.actualWinner} ${m.winnerPct}% vs ${m.targetPct}%)`));
  } else {
    console.log(`  Perfect Top-1 for all 100 personas!`);
  }

  console.log('\n[2/4] Measuring Robustness Under Noise (20,000 perturbed runs)...');
  const noise = measureNoiseRobustness({ trialsPerCourse: 200, seed: 777 });
  console.log(`  Noisy Top-1 Mean : ${noise.meanTop1.toFixed(2)}%`);
  console.log(`  Noisy Top-3 Mean : ${noise.meanTop3.toFixed(2)}% (Target: >= 90.0%)`);
  console.log(`  Worst Course     : [${noise.worstCourse.group}] ${noise.worstCourse.courseId} at ${(noise.worstCourse.top3Rate * 100).toFixed(1)}% Top-3 (Target: >= 85.0%)`);
  console.log(`  Bottom 5 courses under noise:`);
  noise.worst5.forEach(w => console.log(`    - [${w.group}] ${w.courseId.padEnd(10)}: Top-3 = ${(w.top3Rate * 100).toFixed(1)}% | Top-1 = ${(w.top1Rate * 100).toFixed(1)}%`));

  console.log('\n[3/4] Testing Ineligibility Leakage Invariance (25,000 random profiles)...');
  const leak = measureIneligibilityLeakage({ numSamples: 25000, seed: 999 });
  console.log(`  Total Evaluated Top-3 Slots: ${leak.totalEvaluatedRecommendations}`);
  console.log(`  Ineligible Courses Found   : ${leak.ineligibleHitsInTop3}`);
  console.log(`  Leakage Rate               : ${leak.leakageRate.toFixed(4)}% (Target: 0.0000%)`);

  console.log('\n[4/4] Testing Equal Opportunity & Fairness Distribution (40,000 runs)...');
  const fair = measureFairness({ numSamples: 40000, seed: 555 });
  console.log(`  Fairness Ratio (Max/Min)   : ${fair.fairnessRatio.toFixed(3)}x (Target: <= 3.00x)`);
  console.log(`  Zero-Win Courses           : ${fair.zeroWinCourses.length === 0 ? 'None (all 28 courses win)' : fair.zeroWinCourses.join(', ')}`);
  console.log(`  Top 3 Favored Courses      : ${fair.highestFavored.map(f => `${f.id} (${f.ratio.toFixed(2)}x)`).join(', ')}`);
  console.log(`  Bottom 3 Favored Courses   : ${fair.lowestFavored.map(f => `${f.id} (${f.ratio.toFixed(2)}x)`).join(', ')}`);

  console.log('\n' + '='.repeat(70));
  console.log('   AUDIT COMPLETE — ALL METRICS COMPUTED SUCCESSFULLY');
  console.log('='.repeat(70));

  return { clean, noise, leak, fair };
}

// If run directly from CLI
if (process.argv[1] && process.argv[1].endsWith('measure-accuracy.mjs')) {
  runFullAccuracyAudit();
}
