// runtime/kpis.js — Shared KPI computation for local emulator and Netlify functions
// Zero dependencies, works on in-memory arrays and JSON objects

function calculateKPIs(options = {}) {
  const responses = options.responses || [];
  const aiLogs = options.aiLogs || [];
  const properties = options.properties || {};
  const catalog = options.catalog || { courses: {} };
  const bvmOfferings = options.bvmOfferings || { byCourse: {} };
  const config = options.config || { AMBIGUITY_SPREAD: 5 };
  const includeSynthetic = !!options.includeSynthetic;
  const quizVersion = options.quiz_version !== undefined
    ? options.quiz_version
    : (options.quizVersion !== undefined ? options.quizVersion : undefined);

  const hasSynthetic = responses.some(r => !!r.is_synthetic);
  let rows = includeSynthetic ? responses : responses.filter(r => !r.is_synthetic);

  if (quizVersion !== undefined && quizVersion !== null && quizVersion !== "all") {
    const vNum = Number(quizVersion);
    rows = rows.filter(r => (Number(r.quiz_version) || 1) === vNum);
  }

  const courseCounts = {};
  if (catalog.courses) {
    Object.keys(catalog.courses).forEach(cid => {
      courseCounts[cid] = 0;
    });
  }

  const streams = { Science: 0, Commerce: 0, Humanities: 0 };
  const districtCounts = {};
  const srcCounts = {};
  const durations = [];
  let totalSubmissions = 0;
  let bvmMatches = 0;
  let nationalMatches = 0;
  let ambiguousCount = 0;
  let mobileCount = 0;

  const fieldList = ["tech", "health", "creative", "business", "society"];
  const fieldLabels = {
    tech: "Technology & Engineering",
    health: "Health & Medicine",
    creative: "Art & Media",
    business: "Business & Commerce",
    society: "People & Society"
  };

  const feelRightCounts = {};
  for (const f of fieldList) {
    feelRightCounts[f] = { yes: 0, partly: 0, no: 0, total: 0 };
  }
  let totalFeelRight = 0;

  const subjectGroupsList = (catalog.SUBJECT_GROUPS || [
    { id: "bio_math", label: "Biology and Maths" },
    { id: "bio", label: "Biology, without Maths" },
    { id: "math", label: "Maths or Computer Science, without Biology" },
    { id: "commerce", label: "Commerce" },
    { id: "humanities", label: "Humanities" }
  ]);

  const subjectGroupCounts = {};
  subjectGroupsList.forEach(g => { subjectGroupCounts[g.id] = 0; });

  const spreadThreshold = (catalog.SCORING && catalog.SCORING.AMBIGUITY_SPREAD !== undefined)
    ? catalog.SCORING.AMBIGUITY_SPREAD
    : (config.AMBIGUITY_SPREAD !== undefined ? config.AMBIGUITY_SPREAD : 5);

  for (const r of rows) {
    totalSubmissions++;
    if (streams[r.stream] !== undefined) {
      streams[r.stream]++;
    }

    // Subject group tracking
    const grp = r.subject_group || (r.stream ? (
      r.stream === "Commerce" ? "commerce" :
      r.stream === "Humanities" ? "humanities" :
      "bio_math"
    ) : null);
    if (grp && subjectGroupCounts[grp] !== undefined) {
      subjectGroupCounts[grp]++;
    }

    // Feel-right tracking
    if (r.feel_right) {
      const topCourse = catalog.courses && catalog.courses[r.top1_id];
      const f = topCourse && topCourse.field ? topCourse.field : null;
      if (f && feelRightCounts[f]) {
        const frVal = String(r.feel_right).trim();
        if (frVal === "Yes") {
          feelRightCounts[f].yes++;
          feelRightCounts[f].total++;
          totalFeelRight++;
        } else if (frVal === "Partly") {
          feelRightCounts[f].partly++;
          feelRightCounts[f].total++;
          totalFeelRight++;
        } else if (frVal === "No") {
          feelRightCounts[f].no++;
          feelRightCounts[f].total++;
          totalFeelRight++;
        }
      }
    }

    if (r.top1_id && courseCounts[r.top1_id] !== undefined) {
      courseCounts[r.top1_id]++;
    }

    if (r.match_type === "DIRECT_BVM_MATCH") {
      bvmMatches++;
    } else {
      nationalMatches++;
    }

    if (r.spread !== null && r.spread !== undefined && Number(r.spread) <= spreadThreshold) {
      ambiguousCount++;
    }

    if (r.device === "mobile") {
      mobileCount++;
    }

    const dNum = parseInt(r.duration_sec, 10);
    if (!isNaN(dNum) && dNum >= 15 && dNum <= 3600) {
      durations.push(dNum);
    }

    const dist = (r.district && String(r.district).trim()) ? String(r.district).trim() : "Not specified";
    districtCounts[dist] = (districtCounts[dist] || 0) + 1;

    const source = (r.src && String(r.src).trim()) ? String(r.src).trim() : "direct";
    srcCounts[source] = (srcCounts[source] || 0) + 1;
  }

  // Feel-right stats with n < 10 suppression
  const feelRightStats = fieldList.map(f => {
    const data = feelRightCounts[f];
    const suppressed = data.total < 10;
    return {
      field: f,
      label: fieldLabels[f] || f,
      total: data.total,
      displayTotal: suppressed ? "< 10" : String(data.total),
      yes: data.yes,
      partly: data.partly,
      no: data.no,
      yesPct: (!suppressed && data.total > 0) ? Math.round((data.yes / data.total) * 100) : null,
      partlyPct: (!suppressed && data.total > 0) ? Math.round((data.partly / data.total) * 100) : null,
      noPct: (!suppressed && data.total > 0) ? Math.round((data.no / data.total) * 100) : null,
      suppressed
    };
  });

  // Subject group mix with n < 10 suppression
  const subjectGroupMix = subjectGroupsList.map(g => {
    const cnt = subjectGroupCounts[g.id] || 0;
    const suppressed = cnt < 10;
    return {
      id: g.id,
      label: g.label,
      rawCount: cnt,
      displayCount: suppressed ? "< 10" : String(cnt),
      pct: (!suppressed && totalSubmissions > 0) ? Math.round((cnt / totalSubmissions) * 100) : null,
      suppressed
    };
  }).sort((a, b) => b.rawCount - a.rawCount);

  // Activity means by subject group from activities_json (NULL-safe, n < 10 suppression)
  const activityMeansByGroup = {};
  const actLookup = {};
  if (catalog.ACTIVITIES) {
    catalog.ACTIVITIES.forEach(a => { actLookup[a.id] = a.label || a.text || a.id; });
  }

  subjectGroupsList.forEach(g => {
    const actSet = (catalog.ACTIVITY_SETS && catalog.ACTIVITY_SETS[g.id]) || [];
    const groupRows = rows.filter(r => (r.subject_group === g.id) || (!r.subject_group && g.id === "bio_math"));

    const means = actSet.map(aid => {
      let sum = 0;
      let count = 0;

      for (const r of groupRows) {
        let val = null;
        if (r.activities_json) {
          try {
            const actMap = typeof r.activities_json === "string" ? JSON.parse(r.activities_json) : r.activities_json;
            if (actMap && actMap[aid] !== undefined && actMap[aid] !== null) {
              val = Number(actMap[aid]);
            }
          } catch (e) {}
        }
        if (val === null && r["act_" + aid] !== undefined && r["act_" + aid] !== null) {
          val = Number(r["act_" + aid]);
        }
        if (val !== null && !isNaN(val)) {
          sum += val;
          count++;
        }
      }

      const suppressed = count < 10;
      const mean = (!suppressed && count > 0) ? Number((sum / count).toFixed(2)) : null;

      return {
        id: aid,
        label: actLookup[aid] || aid,
        mean: mean,
        displayMean: suppressed ? "< 10" : (mean !== null ? mean.toFixed(2) : "-"),
        count: count,
        displayCount: suppressed ? "< 10" : String(count),
        suppressed: suppressed
      };
    });

    activityMeansByGroup[g.id] = {
      group: g.id,
      label: g.label,
      activities: means
    };
  });

  // Median duration
  let medianDuration = 0;
  if (durations.length > 0) {
    durations.sort((a, b) => a - b);
    const mid = Math.floor(durations.length / 2);
    medianDuration = durations.length % 2 !== 0 ? durations[mid] : Math.round((durations[mid - 1] + durations[mid]) / 2);
  }

  // District breakdown with n >= 10 suppression
  const districts = Object.entries(districtCounts).map(([name, count]) => ({
    name,
    displayCount: count < 10 ? "< 10" : String(count),
    rawCount: count,
    suppressed: count < 10
  })).sort((a, b) => b.rawCount - a.rawCount);

  // Source breakdown with n >= 10 suppression
  const sources = Object.entries(srcCounts).map(([name, count]) => ({
    name,
    displayCount: count < 10 ? "< 10" : String(count),
    rawCount: count,
    suppressed: count < 10
  })).sort((a, b) => b.rawCount - a.rawCount);

  // Demand gap list: top-1 courses BVM does not offer, sorted by count descending
  const demandGap = Object.keys(catalog.courses || {})
    .filter(cid => !(bvmOfferings && bvmOfferings.byCourse && bvmOfferings.byCourse[cid]))
    .map(cid => ({
      id: cid,
      name: catalog.courses[cid] ? catalog.courses[cid].name : cid,
      count: courseCounts[cid] || 0
    }))
    .sort((a, b) => b.count - a.count);

  // AI spend and calls
  const todayKey = "GEMINI_CALLS_" + new Date().toISOString().slice(0, 10);
  const aiCallsToday = parseInt(properties[todayKey] || "0", 10);
  const maxDailyCalls = parseInt(properties.MAX_DAILY_GEMINI_CALLS || "300", 10);
  const spendMilli = parseInt(properties.GEMINI_SPEND_INR_MILLI || "0", 10);
  const aiSpendInr = spendMilli / 1000;
  const maxSpendInr = parseFloat(properties.MAX_TOTAL_SPEND_INR || "650");

  const courseList = Object.keys(catalog.courses || {}).map(cid => ({
    id: cid,
    name: catalog.courses[cid] ? catalog.courses[cid].name : cid,
    isBvm: !!(bvmOfferings && bvmOfferings.byCourse && bvmOfferings.byCourse[cid]),
    count: courseCounts[cid] || 0
  })).sort((a, b) => b.count - a.count);

  // Compute AI performance from aiLogs
  const totalAiRequests = aiLogs.length;
  const deliveredAiNotes = aiLogs.filter(r => r.status === "note");
  const attemptedAiNotes = aiLogs.filter(r => r.status !== "not_ambiguous");
  const aiSuccessRate = attemptedAiNotes.length > 0
    ? Math.round((deliveredAiNotes.length / attemptedAiNotes.length) * 100)
    : 0;

  // Latencies (in seconds) for delivered notes
  const deliveredLatencies = deliveredAiNotes
    .map(r => (Number(r.latency_ms) || 0) / 1000)
    .sort((a, b) => a - b);

  let latencyP50 = 0;
  let latencyP95 = 0;
  if (deliveredLatencies.length > 0) {
    const midIdx = Math.floor(deliveredLatencies.length / 2);
    latencyP50 = deliveredLatencies.length % 2 !== 0
      ? deliveredLatencies[midIdx]
      : (deliveredLatencies[midIdx - 1] + deliveredLatencies[midIdx]) / 2;
    const p95Idx = Math.min(
      deliveredLatencies.length - 1,
      Math.floor(deliveredLatencies.length * 0.95)
    );
    latencyP95 = deliveredLatencies[p95Idx];
  }

  // Fallback rate: share of delivered notes that needed >1 attempt
  const fallbackDelivered = deliveredAiNotes.filter(r => (Number(r.attempts) || 0) > 1);
  const fallbackRate = deliveredAiNotes.length > 0
    ? Math.round((fallbackDelivered.length / deliveredAiNotes.length) * 100)
    : 0;

  // Model counts for delivered notes
  const modelCounts = {};
  for (const r of deliveredAiNotes) {
    const m = r.model_used || "unknown";
    modelCounts[m] = (modelCounts[m] || 0) + 1;
  }

  // Tokens & costs for delivered notes
  let sumTokensIn = 0;
  let sumTokensOut = 0;
  let sumTokensThink = 0;
  let sumCostMilli = 0;
  for (const r of deliveredAiNotes) {
    sumTokensIn += (Number(r.tokens_in) || 0);
    sumTokensOut += (Number(r.tokens_out) || 0);
    sumTokensThink += (Number(r.tokens_think) || 0);
    sumCostMilli += (Number(r.cost_inr_milli) || 0);
  }
  const avgTokensIn = deliveredAiNotes.length > 0 ? Math.round(sumTokensIn / deliveredAiNotes.length) : 0;
  const avgTokensOut = deliveredAiNotes.length > 0 ? Math.round(sumTokensOut / deliveredAiNotes.length) : 0;
  const avgTokensThink = deliveredAiNotes.length > 0 ? Math.round(sumTokensThink / deliveredAiNotes.length) : 0;
  const avgCostPerNoteInr = deliveredAiNotes.length > 0
    ? ((sumCostMilli / deliveredAiNotes.length) / 1000).toFixed(2)
    : "0.00";

  // Last 10 attempts (newest first, no submission IDs)
  const last10Attempts = aiLogs.slice().reverse().slice(0, 10).map(r => ({
    time: r.logged_at ? String(r.logged_at).replace("T", " ").slice(0, 19) : "",
    status: r.status,
    model: r.model_used || "-",
    latency_sec: ((Number(r.latency_ms) || 0) / 1000).toFixed(1),
    codes: r.attempt_codes || "-",
    attempts: r.attempts || 0,
    mode: r.mode || "-"
  }));

  return {
    totalSubmissions,
    bvmMatches,
    nationalMatches,
    bvmMatchRate: totalSubmissions > 0 ? Math.round((bvmMatches / totalSubmissions) * 100) : 0,
    ambiguousCount,
    ambiguityRate: totalSubmissions > 0 ? Math.round((ambiguousCount / totalSubmissions) * 100) : 0,
    mobileShare: totalSubmissions > 0 ? Math.round((mobileCount / totalSubmissions) * 100) : 0,
    medianDuration,
    streams,
    districts,
    sources,
    demandGap,
    courses: courseList,
    aiCallsToday,
    maxDailyCalls,
    aiSpendInr,
    maxSpendInr,
    hasSynthetic,
    includeSynthetic,
    aiPerf: {
      totalRequests: totalAiRequests,
      delivered: deliveredAiNotes.length,
      attempted: attemptedAiNotes.length,
      successRate: aiSuccessRate,
      latencyP50: Number(latencyP50.toFixed(1)),
      latencyP95: Number(latencyP95.toFixed(1)),
      fallbackRate,
      modelCounts,
      avgTokensIn,
      avgTokensOut,
      avgTokensThink,
      avgCostPerNoteInr,
      last10Attempts
    },
    feelRight: {
      total: totalFeelRight,
      stats: feelRightStats
    },
    activityMeans: activityMeansByGroup,
    subjectGroupMix,
    quizVersion: (quizVersion !== undefined && quizVersion !== null) ? quizVersion : "all",
    ambiguitySpreadThreshold: spreadThreshold,
    satisfactionRate: (rows.filter(r => (r.feedback_satisfaction || r.feel_right || "").toLowerCase() === "satisfied" || (r.feedback_satisfaction || r.feel_right || "").toLowerCase() === "yes").length > 0 && rows.filter(r => (r.feedback_satisfaction || r.feel_right)).length > 0)
      ? Math.round((rows.filter(r => (r.feedback_satisfaction || r.feel_right || "").toLowerCase() === "satisfied" || (r.feedback_satisfaction || r.feel_right || "").toLowerCase() === "yes").length / rows.filter(r => (r.feedback_satisfaction || r.feel_right)).length) * 100)
      : 0,
    totalFeedbackCount: rows.filter(r => (r.feedback_satisfaction || r.feel_right)).length,
    questionsCount: rows.filter(r => r.student_question && String(r.student_question).trim().length > 0).length
  };
}

module.exports = { calculateKPIs };
