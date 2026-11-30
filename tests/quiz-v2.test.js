const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const CATALOG = require('../catalog.js');
const scoring = require('../scoring.js');
const personas = require('./fixtures/quiz-v2-personas.json');

const A = ["code", "data", "body", "care", "listen", "visual", "lead", "money", "debate", "build"];
const SUBJ = ["bio_math", "bio", "math", "commerce", "humanities"];

function makePrng(initialSeed = 777) {
  let s = initialSeed;
  return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
}

const clamp = v => Math.max(0, Math.min(3, v));

test('Quiz v2 Catalog Data Integrity', async (t) => {
  await t.test('all 28 courses contain v2 fields', () => {
    assert.strictEqual(CATALOG.COURSES.length, 28, 'Must have 28 courses');
    CATALOG.COURSES.forEach(c => {
      assert.ok(['tech', 'health', 'creative', 'business', 'society'].includes(c.field), `${c.id} invalid field: ${c.field}`);
      assert.ok(Array.isArray(c.eligibleGroups) && c.eligibleGroups.length > 0, `${c.id} missing eligibleGroups`);
      c.eligibleGroups.forEach(g => {
        assert.ok(SUBJ.includes(g), `${c.id} invalid subject group: ${g}`);
      });
      assert.ok(c.eligibilitySource, `${c.id} missing eligibilitySource`);
      assert.strictEqual(c.eligibilityVerifiedOn, '2026-09-26', `${c.id} verifiedOn mismatch`);
      assert.ok(c.activityW && Object.keys(c.activityW).length > 0, `${c.id} missing activityW`);
    });
  });

  await t.test('top-level v2 structures exist', () => {
    assert.strictEqual(CATALOG.QUIZ_VERSION, 2);
    assert.strictEqual(CATALOG.ACTIVITIES.length, 50);
    assert.ok(CATALOG.ACTIVITY_SETS, 'ACTIVITY_SETS must exist in catalog');
    assert.strictEqual(CATALOG.ACTIVITY_SCALE.length, 4);
    assert.strictEqual(CATALOG.SUBJECT_GROUPS.length, 5);
    assert.strictEqual(CATALOG.SCORING.W1, 0.6);
    assert.strictEqual(CATALOG.SCORING.SECOND_FIELD_MARGIN, 0.10);
    assert.strictEqual(CATALOG.SCORING.AMBIGUITY_SPREAD, 5);
    assert.ok(CATALOG.TIEBREAKERS.health && CATALOG.TIEBREAKERS.tech && CATALOG.TIEBREAKERS.creative && CATALOG.TIEBREAKERS.business && CATALOG.TIEBREAKERS.society);
    assert.ok(CATALOG.FIELD_PICKER, 'FIELD_PICKER must exist in catalog');
    assert.strictEqual(CATALOG.FIELD_PICKER.question, 'Which of these areas interests you most?');
    assert.strictEqual(CATALOG.FIELD_PICKER.options.length, 5);
    assert.deepStrictEqual(CATALOG.FIELD_PICKER.options.map(o => o.id), ['tech', 'health', 'creative', 'business', 'society']);
  });

  await t.test('verbatim string matching with QUIZ-V2-DESIGN.md and design.js', () => {
    const designMd = fs.readFileSync(path.join(__dirname, '..', 'docs', 'quiz-v2', 'QUIZ-V2-DESIGN.md'), 'utf8');
    const plainDesign = designMd.replace(/\*\*/g, '');

    // Subject groups
    CATALOG.SUBJECT_GROUPS.forEach(sg => {
      assert.ok(plainDesign.includes(sg.label), `Design doc should include subject group: ${sg.label}`);
    });

    // Original 10 activities match QUIZ-V2-DESIGN.md
    const original10 = ["code", "data", "body", "care", "listen", "visual", "lead", "money", "debate", "build"];
    original10.forEach(aid => {
      const act = CATALOG.ACTIVITIES.find(a => a.id === aid);
      assert.ok(act, `Original activity ${aid} should exist`);
      assert.ok(designMd.includes(act.label), `Design doc should include activity: ${act.label}`);
    });

    // 40 per-stream activities match design.js
    const v22Design = require('../docs/quiz-v2/v2.2/design.js');
    for (const g in v22Design.ACTIVITIES) {
      for (const [aid, label] of v22Design.ACTIVITIES[g]) {
        const act = CATALOG.ACTIVITIES.find(a => a.id === aid);
        assert.ok(act, `Activity ${aid} should exist in catalog`);
        assert.strictEqual(act.label, label, `Activity ${aid} label mismatch`);
      }
    }

    // Field picker question and options
    assert.ok(designMd.includes(CATALOG.FIELD_PICKER.question), `Design doc should include picker question`);
    CATALOG.FIELD_PICKER.options.forEach(opt => {
      assert.ok(designMd.includes(opt.text), `Design doc should include picker option: ${opt.text}`);
    });

    // Tiebreaker questions and options
    for (const f in CATALOG.TIEBREAKERS) {
      CATALOG.TIEBREAKERS[f].forEach(q => {
        assert.ok(designMd.includes(q.question), `Design doc should include question: ${q.question}`);
        q.options.forEach(opt => {
          assert.ok(designMd.includes(opt.text), `Design doc should include option: ${opt.text}`);
        });
      });
    }
  });
});

test('Quiz v2 Scoring Module Unit Tests', async (t) => {
  await t.test('filtering per group matches rules', () => {
    const hum = scoring.eligibleCourses('humanities', CATALOG);
    assert.strictEqual(hum.length, 13);
    assert.ok(!hum.includes('med'));
    assert.ok(!hum.includes('aiml'));
    assert.ok(!hum.includes('coreeng'));
    assert.ok(!hum.includes('bca'));
    assert.ok(hum.includes('vfx'));
    assert.ok(hum.includes('law'));
    assert.ok(hum.includes('bsw'));

    const com = scoring.eligibleCourses('commerce', CATALOG);
    assert.strictEqual(com.length, 16);
    assert.ok(com.includes('bca'));
    assert.ok(com.includes('stats'));
    assert.ok(com.includes('fintech'));
    assert.ok(!com.includes('aiml'));
    assert.ok(!com.includes('med'));

    const math = scoring.eligibleCourses('math', CATALOG);
    assert.strictEqual(math.length, 23);
    assert.ok(math.includes('aiml'));
    assert.ok(math.includes('coreeng'));
    assert.ok(math.includes('bpharm'));
    assert.ok(!math.includes('med'));

    const bio = scoring.eligibleCourses('bio', CATALOG);
    assert.strictEqual(bio.length, 20);
    assert.ok(bio.includes('med'));
    assert.ok(bio.includes('nursing'));
    assert.ok(bio.includes('bpt'));
    assert.ok(!bio.includes('coreeng'));
    assert.ok(!bio.includes('aiml'));

    const bioMath = scoring.eligibleCourses('bio_math', CATALOG);
    assert.strictEqual(bioMath.length, 28);
  });

  await t.test('tieMax is computed per subject group (cyber in bio bug fix)', () => {
    const bioTieMax = scoring.getTieMax('bio', CATALOG);
    const mathTieMax = scoring.getTieMax('math', CATALOG);
    const bioMathTieMax = scoring.getTieMax('bio_math', CATALOG);
    assert.strictEqual(bioTieMax['cyber'], 3, 'Cyber in bio tieMax must be 3 (from reachable options), not 4');
    assert.strictEqual(mathTieMax['cyber'], 4, 'Cyber in math tieMax must be 4');
    assert.strictEqual(bioMathTieMax['cyber'], 4, 'Cyber in bio_math tieMax must be 4');
  });

  await t.test('a field never asked uses tie = base', () => {
    const ratings = { code: 3, data: 3, body: 0, care: 0, listen: 0, visual: 0, lead: 0, money: 0, debate: 0, build: 0 };
    const askedInfo = scoring.fieldsToAsk('bio_math', ratings, null, CATALOG);
    assert.deepStrictEqual(askedInfo.fields, ['tech']);
    assert.strictEqual(askedInfo.needsPicker, false);

    // Health field was never asked.
    const baseMed = scoring.calculateStage1(ratings, CATALOG.courses.med.activityW);
    const res = scoring.score('bio_math', ratings, { T1: 'T1_aiml', T2: 'T2_desk' }, null, CATALOG);
    const medResult = res.find(r => r.id === 'med');
    const expectedPct = Math.round(100 * (0.6 * baseMed + 0.4 * baseMed));
    assert.strictEqual(medResult.pct, expectedPct);
  });

  await t.test('fieldsToAsk triggers picker when >= 3 fields score within margin', () => {
    // Equal ratings across all activities giving 1.0 to all fields
    const ratings = { code: 2, data: 2, body: 2, care: 2, listen: 2, visual: 2, lead: 2, money: 2, debate: 2, build: 2 };
    const askInfo = scoring.fieldsToAsk('bio_math', ratings, null, CATALOG);
    assert.strictEqual(askInfo.needsPicker, true);
    assert.strictEqual(askInfo.pickerOptions.length, 5);
    const optionIds = askInfo.pickerOptions.map(o => o.id);
    assert.ok(optionIds.includes('tech'));
    assert.ok(optionIds.includes('health'));
    assert.ok(optionIds.includes('creative'));

    // Without fieldPick, fields is empty
    assert.deepStrictEqual(askInfo.fields, []);

    // With fieldPick, fields has only the chosen field
    const pickedInfo = scoring.fieldsToAsk('bio_math', ratings, 'health', CATALOG);
    assert.deepStrictEqual(pickedInfo.fields, ['health']);
    assert.strictEqual(pickedInfo.needsPicker, true);

    // Invalid fieldPick throws invalid_field_pick
    assert.throws(() => {
      scoring.fieldsToAsk('bio_math', ratings, 'non_existent_field', CATALOG);
    }, /invalid_field_pick: non_existent_field/);

    assert.throws(() => {
      scoring.score('bio_math', ratings, {}, 'non_existent_field', CATALOG);
    }, /invalid_field_pick: non_existent_field/);
  });

  await t.test('fieldsToAsk throws invalid_field_pick if fieldPick is not in close fields', () => {
    // Unequal ratings with a clear single top field (tech)
    const ratings = { code: 3, data: 3, body: 0, care: 0, listen: 0, visual: 0, lead: 0, money: 0, debate: 0, build: 0 };
    const askInfo = scoring.fieldsToAsk('bio_math', ratings, null, CATALOG);
    assert.strictEqual(askInfo.needsPicker, false);
    assert.throws(() => {
      scoring.fieldsToAsk('bio_math', ratings, 'health', CATALOG);
    }, /invalid_field_pick: health/);
  });

  await t.test('a tie answer with an unknown option ID throws', () => {
    const ratings = { body: 3, care: 3 };
    assert.throws(() => {
      scoring.score('bio_math', ratings, { H1: 'H1_non_existent' }, null, CATALOG);
    }, /Unknown option ID: H1_non_existent/);
  });

  await t.test('a tie answer with a numeric index throws security error', () => {
    const ratings = { body: 3, care: 3 };
    assert.throws(() => {
      scoring.score('bio_math', ratings, { H1: 0 }, null, CATALOG);
    }, /Invalid option type: option must be an option ID string/);
    assert.throws(() => {
      scoring.score('bio_math', ratings, { H1: 999 }, null, CATALOG);
    }, /Invalid option type: option must be an option ID string/);
  });

  await t.test('a tie answer with raw object weights throws security error', () => {
    const ratings = { body: 3, care: 3 };
    assert.throws(() => {
      scoring.score('bio_math', ratings, { H1: { w: { med: 999 } } }, null, CATALOG);
    }, /Invalid option type: option must be an option ID string/);
  });

  await t.test('unrounded score decides ranking and true ties are flagged joint: true', () => {
    // bba vs aviation tie on base:
    // ratings lead: 2, money: 2, host: 2
    // bba base = 12/18 = 2/3
    // aviation base = 12/18 = 2/3
    const res = scoring.score('commerce', { lead: 2, money: 2, host: 2 }, {}, null, CATALOG);
    const bba = res.find(x => x.id === 'bba');
    const aviation = res.find(x => x.id === 'aviation');
    assert.strictEqual(bba.joint, true);
    assert.strictEqual(aviation.joint, true);
    assert.strictEqual(bba.pct, aviation.pct);
    assert.ok(Math.abs(bba.rawScore - aviation.rawScore) < 1e-9);

    // If one has higher tiePts, it ranks ahead without joint flag
    const resWithTie = scoring.score('commerce', { lead: 2, money: 2, host: 2 }, { B1: 'B1_bba' }, 'business', CATALOG);
    const bbaRank = resWithTie.findIndex(x => x.id === 'bba');
    const aviationRank = resWithTie.findIndex(x => x.id === 'aviation');
    assert.ok(bbaRank < aviationRank, 'bba should rank ahead of aviation due to tie points');
  });

  await t.test('isAmbiguous behavior', () => {
    assert.strictEqual(scoring.isAmbiguous([{ id: 'aiml', pct: 90 }, { id: 'stats', pct: 86 }], CATALOG), true); // 4 <= 5
    assert.strictEqual(scoring.isAmbiguous([{ id: 'aiml', pct: 90 }, { id: 'stats', pct: 85 }], CATALOG), true); // 5 <= 5
    assert.strictEqual(scoring.isAmbiguous([{ id: 'aiml', pct: 90 }, { id: 'stats', pct: 84 }], CATALOG), false); // 6 > 5
    assert.strictEqual(scoring.isAmbiguous([{ id: 'aiml', pct: 90 }], CATALOG), false);
    assert.strictEqual(scoring.isAmbiguous([], CATALOG), false);
  });
});

test('Quiz v2 Gates: Clean and Noisy Personas', async (t) => {
  const rnd = makePrng(777);
  let top1Count = 0;
  let top3Count = 0;
  const qs = [];
  const noisyRates = [];

  for (const p of personas) {
    const { id, ratings, tieAnswers } = p;
    const subjectGroup = 'bio_math';
    const askInfo = scoring.fieldsToAsk(subjectGroup, ratings, null, CATALOG);
    let nq = 0;
    askInfo.fields.forEach(f => {
      nq += scoring.visibleTiebreakers(subjectGroup, f, CATALOG).length;
    });
    qs.push(nq);

    let fieldPick = null;
    if (askInfo.needsPicker) {
      const courseField = CATALOG.courses[id].field;
      fieldPick = askInfo.pickerOptions.some(o => o.id === courseField)
        ? courseField
        : askInfo.pickerOptions[0].id;
    }

    const res = scoring.score(subjectGroup, ratings, tieAnswers, fieldPick, CATALOG);
    const rank = res.findIndex(x => x.id === id) + 1;
    if (rank === 1) top1Count++;
    if (rank <= 3) top3Count++;
  }

  await t.test('clean personas gate: top-1 >= 26/28', () => {
    assert.ok(top1Count >= 26, `Clean top-1 was ${top1Count}/28, expected >= 26`);
  });

  await t.test('clean personas gate: top-3 == 28/28', () => {
    assert.strictEqual(top3Count, 28, `Clean top-3 was ${top3Count}/28, expected 28/28`);
  });

  await t.test('tie questions asked per student is between 2 and 4', () => {
    const minQ = Math.min(...qs);
    const maxQ = Math.max(...qs);
    assert.ok(minQ >= 2, `Min questions asked was ${minQ}, expected >= 2`);
    assert.ok(maxQ <= 4, `Max questions asked was ${maxQ}, expected <= 4`);
  });
});

test('Quiz v2.2 Gates: Per-Stream Personas and Fairness Suite (3 Seeds)', async (t) => {
  const GROUPS = Object.keys(CATALOG.ACTIVITY_SETS);
  const course = id => CATALOG.COURSES.find(c => c.id === id);

  function answerTies(g, ratings, target, noise, rnd) {
    const info = scoring.fieldsToAsk(g, ratings, null, CATALOG);
    let pick = null, fields = info.fields || [];
    if (info.needsPicker) {
      const opts = info.pickerOptions.map(o => o.id);
      const tf = course(target) ? course(target).field : null;
      pick = (!noise || rnd() > 0.2) && target && opts.includes(tf) ? tf : opts[Math.floor(rnd() * opts.length)];
      fields = scoring.fieldsToAsk(g, ratings, pick, CATALOG).fields;
    }
    const ans = {};
    for (const f of fields) {
      for (const q of scoring.visibleTiebreakers(g, f, CATALOG)) {
        let best = null, bw = 0;
        for (const o of q.options) {
          const w = (o.w || {})[target] || 0;
          if (w > bw) { bw = w; best = o; }
        }
        ans[q.id] = (best && !(noise && rnd() < 0.2)) ? best.id : q.options[Math.floor(rnd() * q.options.length)].id;
      }
    }
    return { ans, pick };
  }

  function persona(g, target, rnd) {
    const r = {};
    for (const it of CATALOG.ACTIVITY_SETS[g]) {
      const w = course(target).activityW[it] || 0;
      r[it] = w >= 2 ? 3 : w === 1 ? 2 : Math.floor(rnd() * 2);
    }
    return r;
  }

  await t.test('clear persona per (stream, course): top-1 >= 97/100, top-3 100/100', () => {
    let t1 = 0, t3 = 0, n = 0;
    const rnd = makePrng(4242);
    for (const g of GROUPS) {
      for (const c of scoring.eligibleCourses(g, CATALOG)) {
        n++;
        const r = persona(g, c, rnd);
        const { ans, pick } = answerTies(g, r, c, false, rnd);
        const res = scoring.score(g, r, ans, pick, CATALOG);
        const rank = res.findIndex(x => x.id === c) + 1;
        if (rank === 1) t1++;
        if (rank <= 3) t3++;
      }
    }
    assert.strictEqual(n, 100, 'Should test exactly 100 (stream, course) combinations');
    assert.ok(t1 >= 97, `Top-1 was ${t1}/100, expected >= 97`);
    assert.strictEqual(t3, 100, `Top-3 was ${t3}/100, expected 100/100`);
  });

  await t.test('noisy top-3: mean >= 90%, worst >= 85%', () => {
    const rnd = makePrng(4242);
    let n = 0, worst = [];
    for (const g of GROUPS) {
      for (const c of scoring.eligibleCourses(g, CATALOG)) {
        n++;
        let hit = 0;
        for (let k = 0; k < 200; k++) {
          const rr = persona(g, c, rnd);
          for (const a in rr) {
            if (rnd() < 0.3) rr[a] = Math.max(0, Math.min(3, rr[a] + (rnd() < 0.5 ? -1 : 1)));
          }
          const t = answerTies(g, rr, c, true, rnd);
          if (scoring.score(g, rr, t.ans, t.pick, CATALOG).slice(0, 3).some(x => x.id === c)) hit++;
        }
        worst.push([g + ':' + c, hit / 200]);
      }
    }
    const meanNoisy = worst.reduce((a, b) => a + b[1], 0) / n;
    worst.sort((a, b) => a[1] - b[1]);
    const worstCourse = worst[0][1];
    assert.ok(meanNoisy >= 0.90, `Noisy mean top-3 was ${(meanNoisy * 100).toFixed(1)}%, expected >= 90%`);
    assert.ok(worstCourse >= 0.85, `Worst course (${worst[0][0]}) noisy top-3 was ${(worstCourse * 100).toFixed(1)}%, expected >= 85%`);
  });

  await t.test('fairness on 3 fixed seeds (4242, 777, 999): all <= 3.0 and 0 ineligible in top 3', () => {
    for (const seedVal of [4242, 777, 999]) {
      let seed = seedVal;
      const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
      const exp = {}, obs = {};
      let inel = 0;
      for (let k = 0; k < 20000; k++) {
        const g = GROUPS[k % 5];
        const r = {};
        CATALOG.ACTIVITY_SETS[g].forEach(a => r[a] = Math.floor(rnd() * 4));
        const el = scoring.eligibleCourses(g, CATALOG);
        el.forEach(id => exp[id] = (exp[id] || 0) + 1 / el.length);
        const { ans, pick } = answerTies(g, r, null, true, rnd);
        const res = scoring.score(g, r, ans, pick, CATALOG);
        obs[res[0].id] = (obs[res[0].id] || 0) + 1;
        if (res.slice(0, 3).some(x => !el.includes(x.id))) inel++;
      }
      const fr = CATALOG.COURSES.map(c => [c.id, (obs[c.id] || 0) / exp[c.id]]).sort((a, b) => b[1] - a[1]);
      const ratio = fr[0][1] / fr[fr.length - 1][1];
      assert.strictEqual(inel, 0, `Seed ${seedVal}: ineligible courses in top 3 was ${inel}`);
      assert.ok(ratio <= 3.0, `Seed ${seedVal}: fairness ratio was ${ratio.toFixed(2)}, expected <= 3.0`);
    }
  });

  await t.test('every course is top-1 at least once under random responses', () => {
    let seed = 777;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const wins = {};
    for (let k = 0; k < 20000; k++) {
      const g = GROUPS[k % 5];
      const r = {};
      CATALOG.ACTIVITY_SETS[g].forEach(a => r[a] = Math.floor(rnd() * 4));
      const { ans, pick } = answerTies(g, r, null, true, rnd);
      const res = scoring.score(g, r, ans, pick, CATALOG);
      wins[res[0].id] = (wins[res[0].id] || 0) + 1;
    }
    const missingTop1 = CATALOG.COURSES.filter(c => !wins[c.id]).map(c => c.id);
    assert.deepStrictEqual(missingTop1, [], `Courses that never won top-1: ${missingTop1.join(', ')}`);
  });
});

test('Quiz v2 Gates: 20k per group and stream eligibility', async (t) => {
  const rnd = makePrng(999);
  for (const subj of SUBJ) {
    const acts = scoring.activitySet(subj, CATALOG);
    assert.strictEqual(acts.length, 10, `${subj} must have exactly 10 activities`);
    const eligCourses = scoring.eligibleCourses(subj, CATALOG);

    for (let k = 0; k < 20000; k++) {
      const r = {};
      acts.forEach(a => r[a] = Math.floor(rnd() * 4));
      const askInfo = scoring.fieldsToAsk(subj, r, null, CATALOG);
      let fieldPick = null;
      let asked = askInfo.fields;
      if (askInfo.needsPicker) {
        fieldPick = askInfo.pickerOptions[Math.floor(rnd() * askInfo.pickerOptions.length)].id;
        asked = [fieldPick];
      }
      asked.forEach(f => {
        const qs = scoring.visibleTiebreakers(subj, f, CATALOG);
        qs.forEach(q => {
          assert.ok(q.options.length >= 2, `Question ${q.id} in ${f} for ${subj} has < 2 options`);
          q.options.forEach(opt => {
            if (opt.w) {
              const weightsOnElig = Object.keys(opt.w).filter(cid => eligCourses.includes(cid));
              assert.ok(weightsOnElig.length > 0, `Option ${opt.id} in ${f} has no weights on eligible courses for ${subj}`);
            }
          });
        });
      });
    }
  }
});
