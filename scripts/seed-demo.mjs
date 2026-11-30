// scripts/seed-demo.mjs — Seed synthetic demo data for BVM Skill Compass (v2)
// Usage: node scripts/seed-demo.mjs [--n 300]
// Zero npm dependencies: uses node:fs, node:path, node:sqlite, node:vm, node:crypto

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { DatabaseSync } from "node:sqlite";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT_DIR, "local", "data");

// Parse args
const args = process.argv.slice(2);
let count = 300;
const nIdx = args.indexOf("--n");
if (nIdx !== -1 && args[nIdx + 1]) {
  const parsed = parseInt(args[nIdx + 1], 10);
  if (!isNaN(parsed) && parsed > 0) count = parsed;
}

// Load CATALOG, BVM_OFFERINGS, and Scoring
const textCode = fs.readFileSync(path.join(ROOT_DIR, "school-text.js"), "utf8");
const catalogCode = fs.readFileSync(path.join(ROOT_DIR, "catalog.js"), "utf8");
const bvmCode = fs.readFileSync(path.join(ROOT_DIR, "bvm-offerings.js"), "utf8");
const scoringCode = fs.readFileSync(path.join(ROOT_DIR, "scoring.js"), "utf8");
const sandbox = {};
vm.runInNewContext(textCode, sandbox);
vm.runInNewContext(catalogCode, sandbox);
vm.runInNewContext(bvmCode, sandbox);
vm.runInNewContext(scoringCode, sandbox);
const CATALOG = sandbox.CATALOG;
const BVM_OFFERINGS = sandbox.BVM_OFFERINGS;
const Scoring = sandbox.Scoring;

const COURSE_IDS = [
  "aiml", "cyber", "bca", "stats", "coreeng", "bba", "bcom", "fintech",
  "vc", "vfx", "uiux", "barch", "fashion", "bsw", "psych", "law",
  "sports", "aviation", "marine", "bhm", "nutr", "med", "bpharm",
  "nursing", "bpt", "biotech", "puresci", "civilservices"
];

const INTEREST_IDS = [
  "reading", "numbers", "science", "tech", "art", "media",
  "speak", "people", "biz", "nature", "service", "research"
];

const SKILL_IDS = [
  "logic", "code", "creative", "comm", "lead",
  "empathy", "bizsense", "detail", "curiosity"
];

const ACTIVITY_IDS = [
  "code", "data", "body", "care", "listen",
  "visual", "lead", "money", "debate", "build",
  "acct", "host", "sport", "lab"
];

const RESPONSES_COLUMNS = [
  "submission_id", "submitted_at", "app_version", "kb_version", "quiz_version", "stream", "subject_group",
  "district", "src", "device", "duration_sec",
  ...INTEREST_IDS.map(id => `interest_${id}`),
  ...SKILL_IDS.map(id => `skill_${id}`),
  "scenario_0", "scenario_1", "scenario_2", "scenario_3", "scenario_4", "scenario_5",
  ...COURSE_IDS.map(id => `score_${id}`),
  ...ACTIVITY_IDS.map(id => `act_${id}`),
  "activities_json",
  "tie_answers", "feel_right",
  ...COURSE_IDS.map(id => `rank_${id}`),
  "top1_id", "top1_pct", "top2_id", "top2_pct", "top3_id", "top3_pct",
  "spread", "match_type", "bvm_featured_ids", "ai_requested", "is_synthetic",
  "feedback_satisfaction", "feedback_wished_course", "feedback_unaligned_interest",
  "student_question", "counselor_answer", "custom_other"
];

// Ensure DB directory and tables exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
const dbPath = path.join(DATA_DIR, "skill-compass.db");
const db = new DatabaseSync(dbPath);

const colDefs = [
  "submission_id TEXT PRIMARY KEY",
  "submitted_at TEXT NOT NULL",
  "app_version TEXT",
  "kb_version TEXT",
  "quiz_version INTEGER DEFAULT 1",
  "stream TEXT",
  "subject_group TEXT",
  "district TEXT",
  "src TEXT",
  "device TEXT",
  "duration_sec INTEGER",
  ...INTEREST_IDS.map(id => `interest_${id} INTEGER DEFAULT 0`),
  ...SKILL_IDS.map(id => `skill_${id} INTEGER DEFAULT 0`),
  "scenario_0 TEXT", "scenario_1 TEXT", "scenario_2 TEXT",
  "scenario_3 TEXT", "scenario_4 TEXT", "scenario_5 TEXT",
  ...COURSE_IDS.map(id => `score_${id} INTEGER DEFAULT 0`),
  ...ACTIVITY_IDS.map(id => `act_${id} INTEGER DEFAULT NULL`),
  "activities_json TEXT",
  "tie_answers TEXT",
  "feel_right TEXT",
  ...COURSE_IDS.map(id => `rank_${id} INTEGER DEFAULT 0`),
  "top1_id TEXT", "top1_pct INTEGER",
  "top2_id TEXT", "top2_pct INTEGER",
  "top3_id TEXT", "top3_pct INTEGER",
  "spread INTEGER", "match_type TEXT",
  "bvm_featured_ids TEXT",
  "ai_requested INTEGER DEFAULT 0",
  "is_synthetic INTEGER DEFAULT 0",
  "feedback_satisfaction TEXT",
  "feedback_wished_course TEXT",
  "feedback_unaligned_interest TEXT",
  "student_question TEXT",
  "counselor_answer TEXT",
  "custom_other TEXT"
];

db.exec(`CREATE TABLE IF NOT EXISTS responses (${colDefs.join(", ")});`);

// Run migration for existing db if needed
try {
  const existingCols = db.prepare("PRAGMA table_info(responses);").all().map(c => c.name);
  if (!existingCols.includes("quiz_version")) {
    db.exec("ALTER TABLE responses ADD COLUMN quiz_version INTEGER DEFAULT 1;");
    db.exec("UPDATE responses SET quiz_version = 1 WHERE quiz_version IS NULL;");
  }
  if (!existingCols.includes("subject_group")) {
    db.exec("ALTER TABLE responses ADD COLUMN subject_group TEXT;");
  }
  for (const act of ACTIVITY_IDS) {
    if (!existingCols.includes(`act_${act}`)) {
      db.exec(`ALTER TABLE responses ADD COLUMN act_${act} INTEGER DEFAULT NULL;`);
    }
  }
  if (!existingCols.includes("activities_json")) {
    db.exec("ALTER TABLE responses ADD COLUMN activities_json TEXT;");
  }
  if (!existingCols.includes("tie_answers")) {
    db.exec("ALTER TABLE responses ADD COLUMN tie_answers TEXT;");
  }
  if (!existingCols.includes("feel_right")) {
    db.exec("ALTER TABLE responses ADD COLUMN feel_right TEXT;");
  }
  for (const cid of COURSE_IDS) {
    if (!existingCols.includes(`rank_${cid}`)) {
      db.exec(`ALTER TABLE responses ADD COLUMN rank_${cid} INTEGER DEFAULT 0;`);
    }
  }
  const newCols = [
    "feedback_satisfaction", "feedback_wished_course", "feedback_unaligned_interest",
    "student_question", "counselor_answer", "custom_other"
  ];
  for (const nc of newCols) {
    if (!existingCols.includes(nc)) {
      db.exec(`ALTER TABLE responses ADD COLUMN ${nc} TEXT;`);
    }
  }
} catch (e) {
  // Migration error
}

db.exec(`
  CREATE TABLE IF NOT EXISTS contacts (
    submission_id TEXT,
    name TEXT,
    phone TEXT,
    district TEXT,
    consent_contact INTEGER,
    consent_text_version TEXT,
    submitted_at TEXT,
    outreach_status TEXT
  );
`);

// Delete existing synthetic rows to ensure idempotency
db.exec("DELETE FROM responses WHERE is_synthetic = 1;");

// Archetype profiles for quiz v2.2
const V2_ARCHETYPES = [
  {
    name: "Tech & Software",
    subject_group: "math_cs",
    stream: "Science",
    activities: { mcs_coding: 3, mcs_security: 3, mcs_physics_math: 2, mcs_engineering: 2, mcs_design: 1, mcs_finance: 1 }
  },
  {
    name: "Medical & Health",
    subject_group: "bio_no_math",
    stream: "Science",
    activities: { bio_physiology: 3, bio_patient_care: 3, bio_rehab: 2, bio_lab: 2, bio_nutrition: 2, bio_counseling: 1 }
  },
  {
    name: "Business & Commerce",
    subject_group: "commerce",
    stream: "Commerce",
    activities: { com_accounting: 3, com_business: 3, com_markets: 2, com_statistics: 2, com_marketing: 2, com_counseling: 1 }
  },
  {
    name: "Creative Media & Design",
    subject_group: "humanities",
    stream: "Humanities",
    activities: { hum_drawing: 3, hum_video: 3, hum_fashion: 2, hum_hospitality: 2, hum_psych: 1, hum_community: 1 }
  },
  {
    name: "Social Work & Law",
    subject_group: "humanities",
    stream: "Humanities",
    activities: { hum_debate: 3, hum_community: 3, hum_psych: 2, hum_history: 2, hum_leadership: 2, hum_accounting: 1 }
  },
  {
    name: "Biology & Maths (Interdisciplinary)",
    subject_group: "bio_math",
    stream: "Science",
    activities: { act_code: 3, act_body: 3, act_data: 2, act_math: 2, act_nature: 2, act_design: 1 }
  }
];

const COMMON_DISTRICTS = [
  "Kottayam", "Kottayam", "Kottayam", "Kottayam",
  "Ernakulam", "Ernakulam", "Ernakulam",
  "Thiruvananthapuram", "Thiruvananthapuram",
  "Thrissur", "Thrissur",
  "Alappuzha", "Alappuzha",
  "Idukki", "Idukki",
  "Palakkad", "Kozhikode", "Kollam", "Pathanamthitta", "Malappuram", "Kannur",
  "Outside Kerala"
];

const COMMON_SOURCES = [
  "school-pala-2026-10", "school-pala-2026-10",
  "edufair-ktm-2026", "edufair-ktm-2026",
  "direct", "direct", "direct",
  "social-insta"
];

const DEVICES = ["mobile", "mobile", "mobile", "mobile", "desktop", "tablet"];

const insertStmt = db.prepare(`
  INSERT INTO responses (
    ${RESPONSES_COLUMNS.join(", ")}
  ) VALUES (
    ${RESPONSES_COLUMNS.map(() => "?").join(", ")}
  );
`);

console.log(`Generating ${count} synthetic v2 demo responses...`);

const baseTime = Date.now() - (7 * 24 * 3600 * 1000);
let wayanadCount = 0;
let kasaragodCount = 0;
let flyerCount = 0;

for (let i = 0; i < count; i++) {
  const subId = crypto.randomUUID();
  const timeOffset = Math.floor(Math.random() * (7 * 24 * 3600 * 1000));
  const subDate = new Date(baseTime + timeOffset).toISOString();

  // Select archetype with some random jitter
  const arch = V2_ARCHETYPES[i % V2_ARCHETYPES.length];
  const subjectGroup = arch.subject_group;
  const stream = arch.stream;

  const groupActs = CATALOG.ACTIVITY_SETS[subjectGroup] || ACTIVITY_IDS;
  const actMap = {};
  for (const act of groupActs) {
    const baseVal = arch.activities[act] || 0;
    const jitter = Math.random() < 0.25 ? (Math.random() < 0.5 ? 1 : -1) : 0;
    actMap[act] = Math.max(0, Math.min(3, baseVal + jitter));
  }

  // Determine tie questions and field picker
  const askInfo = Scoring.fieldsToAsk(subjectGroup, actMap, null, CATALOG);
  let fieldPick = null;
  if (askInfo.needsPicker && askInfo.pickerOptions && askInfo.pickerOptions.length > 0) {
    fieldPick = askInfo.pickerOptions[Math.floor(Math.random() * askInfo.pickerOptions.length)].id;
  }

  // Answer tie-breaker questions
  const tieAnswers = [];
  const fieldsToAnswer = fieldPick ? [fieldPick] : askInfo.fields;
  for (const f of fieldsToAnswer) {
    const qList = Scoring.visibleTiebreakers(subjectGroup, f, CATALOG);
    for (const q of qList) {
      if (q.options && q.options.length > 0) {
        const chosen = q.options[Math.floor(Math.random() * q.options.length)];
        tieAnswers.push(chosen.id);
      }
    }
  }

  // Server-side scoring
  const ranked = Scoring.score(subjectGroup, actMap, tieAnswers, fieldPick, CATALOG);
  const top1 = ranked[0] || { id: "aiml", pct: 75 };
  const top2 = ranked[1] || { id: "cyber", pct: 70 };
  const top3 = ranked[2] || { id: "bca", pct: 65 };
  const spread = top1.pct - top2.pct;

  // District assignment with suppression test
  let district;
  if (wayanadCount < 5 && Math.random() < 0.05) {
    district = "Wayanad";
    wayanadCount++;
  } else if (kasaragodCount < 6 && Math.random() < 0.05) {
    district = "Kasaragod";
    kasaragodCount++;
  } else {
    district = COMMON_DISTRICTS[Math.floor(Math.random() * COMMON_DISTRICTS.length)];
  }

  // Source assignment with suppression test
  let src;
  if (flyerCount < 4 && Math.random() < 0.04) {
    src = "flyer-chrp";
    flyerCount++;
  } else {
    src = COMMON_SOURCES[Math.floor(Math.random() * COMMON_SOURCES.length)];
  }

  const device = DEVICES[Math.floor(Math.random() * DEVICES.length)];
  const durationSec = Math.floor(45 + Math.random() * 260);

  const matchType = (BVM_OFFERINGS?.byCourse?.[top1.id]) ? "DIRECT_BVM_MATCH" : "NATIONAL_MATCH";
  const featuredIds = [];
  [top1, top2, top3].forEach(t => {
    const offList = BVM_OFFERINGS?.byCourse?.[t.id];
    if (Array.isArray(offList)) {
      offList.forEach(o => featuredIds.push(o.id));
    }
  });

  const aiRequested = (spread <= 5 && Math.random() < 0.85) ? 1 : 0;

  // Feel-right distribution: 70% Yes, 20% Partly, 10% No
  let feelRight = null;
  if (Math.random() < 0.9) {
    const frRand = Math.random();
    feelRight = frRand < 0.70 ? "Yes" : (frRand < 0.90 ? "Partly" : "No");
  }

  let feedbackSatisfaction = "";
  let feedbackWishedCourse = "";
  let feedbackUnalignedInterest = "";
  let studentQuestion = "";
  let counselorAnswer = "";
  let customOther = "";

  if (feelRight === "Yes") {
    feedbackSatisfaction = "satisfied";
    feedbackWishedCourse = top1.id;
  } else if (feelRight === "Partly") {
    feedbackSatisfaction = "partly";
    feedbackWishedCourse = top2.id || "bcom";
    feedbackUnalignedInterest = "Applied Technology & Business";
  } else if (feelRight === "No") {
    feedbackSatisfaction = "unaligned";
    feedbackWishedCourse = Math.random() < 0.5 ? "bca" : "psych";
    feedbackUnalignedInterest = "Creative Design & Software";
  }

  const SAMPLE_QUESTIONS = [
    "Can Commerce students take BCA after 12th?",
    "What is the difference between B.Com and FinTech?",
    "Is math compulsory for AI & Data Science?",
    "What are the job prospects for Animation vs UI/UX?",
    "Can I switch to Psychology after Biology?",
    "What is the difference between Biotech and B.Pharm?",
    "Does BCA require heavy calculus in semester 1?",
    "Can Humanities students get admissions in Digital Media & VFX?"
  ];

  if (Math.random() < 0.25) {
    studentQuestion = SAMPLE_QUESTIONS[i % SAMPLE_QUESTIONS.length];
    if (Math.random() < 0.6) {
      counselorAnswer = "Yes, you can absolutely pursue this pathway. Indian university guidelines provide verified crossover routes for non-science and non-math backgrounds. Focus on building practical project portfolios and foundational logic.";
    }
  }

  if (Math.random() < 0.15) {
    customOther = "FinTech & Venture Capital";
  }

  const rankMap = {};
  for (const rk of ranked) {
    rankMap[rk.id] = rk.pct;
  }

  const rowVals = [
    subId,
    subDate,
    CATALOG.version || "2026-09-26.1",
    BVM_OFFERINGS.kbVersion || "2026-09-26",
    2, // quiz_version
    stream,
    subjectGroup,
    district,
    src,
    device,
    durationSec,
    ...INTEREST_IDS.map(() => 0),
    ...SKILL_IDS.map(() => 0),
    "", "", "", "", "", "", // scenario_0..5
    ...COURSE_IDS.map(() => 0), // score_*
    ...ACTIVITY_IDS.map(act => actMap[act] !== undefined ? actMap[act] : null),
    JSON.stringify(actMap),
    JSON.stringify(tieAnswers),
    feelRight || "",
    ...COURSE_IDS.map(cid => rankMap[cid] || 0),
    top1.id, top1.pct,
    top2.id, top2.pct,
    top3.id, top3.pct,
    spread,
    matchType,
    featuredIds.join(","),
    aiRequested,
    1, // is_synthetic
    feedbackSatisfaction,
    feedbackWishedCourse,
    feedbackUnalignedInterest,
    studentQuestion,
    counselorAnswer,
    customOther
  ];

  insertStmt.run(...rowVals);
}

db.close();

console.log(`Seeded ${count} synthetic v2 responses in ${dbPath}.`);
console.log(`Small groups for suppression test: Wayanad (${wayanadCount}), Kasaragod (${kasaragodCount}), flyer-chrp (${flyerCount}).`);
