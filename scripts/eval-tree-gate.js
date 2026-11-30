// scripts/eval-tree-gate.js
// Runs the persona gate with the Deep-dive tree for combinations that have trees,
// and compares before (fixed questions) vs after (tree) for Yes and Partly.
// Tree answers are chosen blindly from persona ratings, answers and subjects (never expected_top3).
const fs = require("node:fs");
const path = require("node:path");
const Scoring = require("../scoring.js");
const CATALOG = require("../catalog.js");
const { ONE_TAP, withStrongest, gradeRankings, membershipCatalog, flippedCatalog } = require("./eval-gate.js");

const draftPath = path.join(__dirname, "../data/research/question-trees.draft.json");
const draft = JSON.parse(fs.readFileSync(draftPath, "utf8"));
const nodeDimensions = {};
for (const t of draft.trees || []) {
  for (const n of t.nodes || []) {
    nodeDimensions[n.id] = n.dimension || "interest";
  }
}

const baseFixture = withStrongest(
  require("../tests/ai/personas-2026-10-12.json"),
  require("../tests/ai/persona-strongest-2026-10-13.json")
);

// Add commerce_ca persona (Yes, Partly and No)
const commerceCaPersona = {
  id: "commerce-ca-1",
  subject_group: "commerce_ca",
  sureness: "sure",
  grade: 12,
  profile: "I enjoy business and computers. In Class 11 and 12, my favourite subjects were Accountancy and Computer Applications. I track sales in spreadsheets and want to pursue commerce with technology, like BCom, BBA or FinTech.",
  ratings: {
    c_accounts: 3,
    c_markets: 2,
    c_numbers: 3,
    c_code: 3,
    c_runbiz: 2,
    c_host: 0,
    c_sell: 1,
    c_design: 1,
    c_listen: 1,
    c_society: 0
  },
  field: "business",
  answers: {
    B1: ["B1_bcom"],
    B2: ["B2_spreadsheets"],
    T1: ["T1_bca"],
    T2: ["T2_code"]
  },
  strongest_subjects: ["accountancy", "computer_applications"],
  enjoyed_subject: "computer_applications",
  expected_top3: [
    { course_id: "bcom", reason: "Accountancy and commerce core" },
    { course_id: "bba", reason: "Business management direction" },
    { course_id: "fintech", reason: "Computer applications and finance blend" }
  ]
};

const pcCsPersona = {
  id: "pc-cs-1",
  subject_group: "pc_cs",
  sureness: "sure",
  grade: 12,
  profile: "I study Physics, Chemistry and Computer Science without Maths. I enjoy digital arts, video editing, game art and creative computing.",
  ratings: {
    m_code: 3,
    m_design: 3,
    m_security: 1,
    m_machines: 1,
    m_chem: 1,
    m_maths: 0,
    m_travel: 0,
    m_money: 0,
    m_runbiz: 0,
    m_people: 0
  },
  field: null,
  answers: {
    C1: ["C1_vfx"],
    C2: ["C2_craft"],
    T1: ["T1_bca"],
    T2: ["T2_desk"]
  },
  strongest_subjects: ["computer_science"],
  enjoyed_subject: "computer_science",
  expected_top3: [
    { course_id: "vfx", reason: "3D Animation and VFX" },
    { course_id: "uiux", reason: "Design and digital media" },
    { course_id: "vc", reason: "Visual communication" }
  ]
};

const commercePlainPersona = {
  id: "commerce-plain-1",
  subject_group: "commerce_plain",
  sureness: "sure",
  grade: 12,
  profile: "I take Commerce without Maths. I enjoy business studies, economics and marketing, and want to manage teams or work in sales and administration.",
  ratings: {
    c_runbiz: 3,
    c_markets: 3,
    c_accounts: 2,
    c_sell: 3,
    c_host: 1,
    c_listen: 1,
    c_numbers: 1,
    c_code: 0,
    c_design: 0,
    c_society: 1
  },
  field: null,
  answers: {
    B1: ["B1_bba"],
    B2: ["B2_meetings"]
  },
  strongest_subjects: ["business_studies"],
  enjoyed_subject: "business_studies",
  expected_top3: [
    { course_id: "bba", reason: "Business administration" },
    { course_id: "bcom", reason: "Commerce" },
    { course_id: "bhm", reason: "Hospitality and services" }
  ]
};

const humanitiesMathsPersona = {
  id: "humanities-maths-1",
  subject_group: "humanities_maths",
  sureness: "sure",
  grade: 12,
  profile: "I study Humanities with Maths. I enjoy economics, data, statistics and policy debates, and want to pursue law, civil services or economics.",
  ratings: {
    h_draw: 0,
    h_film: 0,
    h_style: 0,
    h_mind: 2,
    h_help: 2,
    h_debate: 3,
    h_news: 3,
    h_host: 0,
    h_runbiz: 1,
    h_accounts: 1
  },
  field: null,
  answers: {
    S1: ["S1_law"],
    S2: ["S2_arguing"]
  },
  strongest_subjects: ["economics", "maths"],
  enjoyed_subject: "economics",
  expected_top3: [
    { course_id: "law", reason: "Legal studies and governance" },
    { course_id: "civilservices", reason: "Civil services and administration" },
    { course_id: "stats", reason: "Statistics and quantitative economics" }
  ]
};

const allPersonas = [
  ...baseFixture.personas,
  commerceCaPersona,
  pcCsPersona,
  commercePlainPersona,
  humanitiesMathsPersona
];

function buildCoursePreference(persona, catalog, nodeDimension) {
  const scores = {};
  for (const course of catalog.COURSES) {
    let s = 0;
    if (course.activityW && persona.ratings) {
      for (const [act, w] of Object.entries(course.activityW)) {
        const rating = persona.ratings[act] || 0;
        s += w * rating;
      }
    }
    const linked = (persona.strongest_subjects || []).filter(sub => (Scoring.COURSE_SUBJECTS[course.id] || []).includes(sub));
    if (linked.length) {
      s += (nodeDimension === "strength" ? 4 : 2) * linked.length;
    }
    if (persona.enjoyed_subject && (Scoring.COURSE_SUBJECTS[course.id] || []).includes(persona.enjoyed_subject)) {
      s += 2;
    }
    if (persona.field && course.field === persona.field) {
      s += 2;
    }
    if (persona.answers) {
      for (const [qid, selected] of Object.entries(persona.answers)) {
        const selList = Array.isArray(selected) ? selected : [selected];
        for (const optId of selList) {
          if (optId.includes(course.id)) s += 3;
        }
      }
    }
    scores[course.id] = s;
  }
  return scores;
}

function chooseTreeOption(node, persona, catalog = CATALOG) {
  const dim = nodeDimensions[node.id] || "interest";
  const coursePrefs = buildCoursePreference(persona, catalog, dim);

  let bestOpt = null;
  let bestScore = -1;

  for (const opt of node.options || []) {
    let score = 0;
    if (opt.evidence) {
      for (const [cid, w] of Object.entries(opt.evidence)) {
        const pref = coursePrefs[cid] || 0;
        score += w * pref;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestOpt = opt;
    }
  }

  return bestOpt || node.options[0];
}

function resolveSessionCombo(persona) {
  return ONE_TAP[persona.subject_group] || persona.subject_group;
}

function createSessionForPersona(persona, catalog, streamFit) {
  const combination = resolveSessionCombo(persona);
  return Scoring.createSession(Scoring.SUBJECT_COMBINATIONS[combination] || combination, catalog, {
    strongestSubjects: persona.strongest_subjects,
    enjoyedSubject: persona.enjoyed_subject,
    streamFit
  });
}

function replayBefore(persona, catalog, streamFit) {
  const session = createSessionForPersona(persona, catalog, streamFit);
  Object.entries(persona.ratings || {}).forEach(([id, value]) => session.rate(id, value));
  if (persona.field) session.pickField(persona.field);
  Object.entries(persona.answers || {}).forEach(([id, ids]) => session.answer(id, ids));
  return session.result().map(c => c.id);
}

function replayWithTree(persona, catalog, streamFit) {
  const session = createSessionForPersona(persona, catalog, streamFit);
  if (session.hasTree()) {
    if (streamFit === 'no') {
      Object.entries(persona.ratings || {}).forEach(([id, value]) => session.rate(id, value));
    }
    while (!session.treeDone()) {
      const q = session.nextTreeQuestion();
      if (!q) break;
      const opt = chooseTreeOption(q, persona, catalog);
      session.answerTree(q.id, opt.id);
    }
  } else {
    Object.entries(persona.ratings || {}).forEach(([id, value]) => session.rate(id, value));
    if (persona.field) session.pickField(persona.field);
    Object.entries(persona.answers || {}).forEach(([id, ids]) => session.answer(id, ids));
  }
  return session.result().map(c => c.id);
}

function countOverlap(actualTop3, expectedTop3) {
  const expSet = new Set(expectedTop3);
  return actualTop3.filter(id => expSet.has(id)).length;
}

function gradeRows(rows) {
  const hits = rows.filter(row => row.actual.slice(0, 3).includes(row.expected[0])).length;
  const concentration = {};
  rows.forEach(row => { concentration[row.actual[0]] = (concentration[row.actual[0]] || 0) + 1; });
  const concentrated = Object.entries(concentration).filter(([, count]) => count > 3);
  const changed = rows.filter(row =>
    (row.real && JSON.stringify(row.actual) !== JSON.stringify(row.real)) ||
    JSON.stringify(row.actual) !== JSON.stringify(row.flipped)
  ).map(row => row.id);
  return { rows, hits, concentration, concentrated, changed,
    passed: hits >= 12 && concentrated.length === 0 && changed.length === 0 };
}

function runComparison(streamFit) {
  const before = allPersonas.map(p => {
    const expected = p.expected_top3.map(c => c.course_id);
    const actual = replayBefore(p, CATALOG, streamFit);
    const overlap = countOverlap(actual.slice(0, 3), expected);
    return { id: p.id, expected, actual, hit: actual.slice(0, 3).includes(expected[0]), overlap };
  });

  const after = allPersonas.map(p => {
    const s = createSessionForPersona(p, CATALOG, streamFit);
    const treeUsed = s.hasTree();
    const expected = p.expected_top3.map(c => c.course_id);
    const actual = replayWithTree(p, CATALOG, streamFit);
    const real = replayWithTree(p, membershipCatalog(CATALOG), streamFit);
    const flipped = replayWithTree(p, flippedCatalog(CATALOG), streamFit);
    const overlap = countOverlap(actual.slice(0, 3), expected);
    return { id: p.id, treeUsed, expected, actual, real, flipped, hit: actual.slice(0, 3).includes(expected[0]), overlap };
  });

  const gradedAfter = gradeRows(after);
  return { before, after, gradedAfter };
}

function runAndReport() {
  const outLines = [];
  function log(msg = "") {
    console.log(msg);
    outLines.push(msg);
  }

  log("=== PERSONA GATE BEFORE (FIXED) vs AFTER (TREE) ===");
  log("Tree answers chosen blindly from persona ratings/answers/subjects (never expected_top3).\n");

  for (const fit of ["partly", "yes", "no"]) {
    log(`--- Stream fit: ${fit.toUpperCase()} ---`);
    const { before, after, gradedAfter } = runComparison(fit);

    log("Persona              Tree?  Before top 3           Overlap  Hit?   After top 3 (Tree)     Overlap  Hit?  Status");
    log("----------------------------------------------------------------------------------------------------------------");

    const worsened = [];
    for (let i = 0; i < allPersonas.length; i++) {
      const b = before[i];
      const a = after[i];
      const idPad = b.id.padEnd(20);
      const treePad = (a.treeUsed ? "YES  " : "NO   ");
      const befPad = b.actual.slice(0, 3).join(",").padEnd(22);
      const bOverlap = `${b.overlap}/3`.padEnd(8);
      const bHit = b.hit ? "YES " : "NO  ";
      const aftPad = a.actual.slice(0, 3).join(",").padEnd(22);
      const aOverlap = `${a.overlap}/3`.padEnd(8);
      const aHit = a.hit ? "YES " : "NO  ";

      let status = "same";
      if (a.overlap < b.overlap || (b.hit && !a.hit)) {
        status = "WORSE";
        worsened.push({ id: b.id, before: b.actual.slice(0, 3), after: a.actual.slice(0, 3), bOverlap: b.overlap, aOverlap: a.overlap });
      } else if (a.overlap > b.overlap || (!b.hit && a.hit)) {
        status = "BETTER";
      }

      log(`${idPad} ${treePad} ${befPad} ${bOverlap} ${bHit}   ${aftPad} ${aOverlap} ${aHit}  ${status}`);
    }

    const bHits = before.filter(b => b.hit).length;
    const aHits = after.filter(a => a.hit).length;
    const total = allPersonas.length;

    log(`\nHit rate (#1 match in top 3): Before: ${bHits}/${total} -> After: ${aHits}/${total}`);
    log(`Concentration: ${gradedAfter.concentrated.length ? 'FAIL ' + gradedAfter.concentrated.map(([id, count]) => `${id}=${count}`).join(', ') : 'PASS'}`);
    log(`BVM neutrality: ${gradedAfter.changed.length ? 'FAIL ' + gradedAfter.changed.join(', ') : 'PASS'}`);

    if (worsened.length > 0) {
      log(`\nPersonas that got worse under ${fit.toUpperCase()}:`);
      for (const w of worsened) {
        log(`  - ${w.id}: overlap ${w.bOverlap}/3 -> ${w.aOverlap}/3 (before: ${w.before.join(",")}, after: ${w.after.join(",")})`);
      }
    } else {
      log(`\nNo personas got worse under ${fit.toUpperCase()}.`);
    }
    log("\n");
  }

  const outPath = path.join(__dirname, "../handoffs/evidence/HANDOFF-43-eval-gate.txt");
  fs.writeFileSync(outPath, outLines.join("\n"), "utf8");
}

if (require.main === module) {
  runAndReport();
}

module.exports = {
  chooseTreeOption,
  runComparison,
  allPersonas
};
