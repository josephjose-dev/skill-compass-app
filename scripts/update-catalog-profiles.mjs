// scripts/update-catalog-profiles.mjs — Add studyCore, workDay, profileSource, profileVerifiedOn to all 28 courses
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const catalogPath = path.join(ROOT_DIR, "catalog.js");
throw new Error("This one-shot profile generator is retired: it would flatten Text references. Edit the catalog and school-text.js directly, then run npm run sync.");

const PROFILES = {
  aiml: {
    studyCore: "Foundational mathematics, programming in Python, data structures, algorithms, and introductory statistical machine learning models.",
    workDay: "Developing code, training algorithms, preparing datasets, and evaluating model accuracy for software applications.",
    profileSource: "https://www.aicte-india.org/",
    profileVerifiedOn: "2026-09-26"
  },
  cyber: {
    studyCore: "Computer networks, operating systems, digital forensics procedures, network security protocols, and secure scripting fundamentals.",
    workDay: "Monitoring network traffic, investigating security incidents, identifying system vulnerabilities, and documenting security audit reports.",
    profileSource: "https://cap.mgu.ac.in/",
    profileVerifiedOn: "2026-09-26"
  },
  bca: {
    studyCore: "Software design, object-oriented programming, relational databases, web architecture, and cloud computing principles.",
    workDay: "Writing and testing application code, maintaining database schemas, fixing software bugs, and collaborating on sprint tasks.",
    profileSource: "https://cap.mgu.ac.in/",
    profileVerifiedOn: "2026-09-26"
  },
  stats: {
    studyCore: "Probability theory, statistical inference, linear models, calculus, and financial mathematics for risk estimation.",
    workDay: "Analyzing numerical data, calculating financial probabilities, building demographic models, and preparing statistical summaries for decision-makers.",
    profileSource: "https://cap.mgu.ac.in/",
    profileVerifiedOn: "2026-09-26"
  },
  coreeng: {
    studyCore: "Engineering mechanics, thermodynamics, circuit analysis, materials science, and computer-aided design drafting.",
    workDay: "Inspecting mechanical systems, testing electrical components, drafting technical drawings, and troubleshooting manufacturing equipment on site.",
    profileSource: "https://www.aicte-india.org/",
    profileVerifiedOn: "2026-09-26"
  },
  bba: {
    studyCore: "Principles of management, marketing fundamentals, organizational behavior, business communication, and financial accounting.",
    workDay: "Coordinating team schedules, tracking project deliverables, communicating with suppliers, and reviewing operational performance reports.",
    profileSource: "https://cap.mgu.ac.in/",
    profileVerifiedOn: "2026-09-26"
  },
  bcom: {
    studyCore: "Financial accounting, mercantile law, direct taxation, cost accounting, and business statistics fundamentals.",
    workDay: "Reconciling accounts, preparing ledger entries, calculating tax liabilities, and assisting with financial audits.",
    profileSource: "https://cap.mgu.ac.in/",
    profileVerifiedOn: "2026-09-26"
  },
  fintech: {
    studyCore: "Financial accounting, corporate reporting, digital payment systems, financial analytics, and regulatory compliance standards.",
    workDay: "Analyzing transaction data, auditing digital ledgers, evaluating compliance workflows, and supporting automated financial processes.",
    profileSource: "https://cap.mgu.ac.in/",
    profileVerifiedOn: "2026-09-26"
  },
  vc: {
    studyCore: "Visual design principles, photography techniques, screenwriting, audio recording, and digital video editing workflows.",
    workDay: "Filming footage, recording audio, editing video sequences, preparing storyboards, and assembling multimedia creative assets.",
    profileSource: "https://cap.mgu.ac.in/",
    profileVerifiedOn: "2026-09-26"
  },
  vfx: {
    studyCore: "3D modelling fundamentals, texturing, digital lighting, character animation, and visual effects compositing techniques.",
    workDay: "Creating 3D digital assets, rendering visual effects, animating characters, and integrating visual elements with filmed footage.",
    profileSource: "https://cap.mgu.ac.in/",
    profileVerifiedOn: "2026-09-26"
  },
  uiux: {
    studyCore: "Design thinking methodologies, user research, wireframing, interface typography, and interactive digital prototyping.",
    workDay: "Interviewing users, designing interface wireframes, testing interactive prototypes, and collaborating with software developers on user flows.",
    profileSource: "https://www.aicte-india.org/",
    profileVerifiedOn: "2026-09-26"
  },
  barch: {
    studyCore: "Architectural drawing, history of architecture, building construction materials, structural design, and spatial studio drafting.",
    workDay: "Drafting building plans, coordinating with structural consultants, reviewing site measurements, and preparing planning application documents.",
    profileSource: "https://www.coa.gov.in/",
    profileVerifiedOn: "2026-09-26"
  },
  fashion: {
    studyCore: "Pattern drafting, garment construction, textile science, fashion illustration, and computer-aided apparel design.",
    workDay: "Selecting fabric swatches, creating garment patterns, inspecting sample fits, and liaising with textile manufacturers.",
    profileSource: "https://www.nift.ac.in/",
    profileVerifiedOn: "2026-09-26"
  },
  bsw: {
    studyCore: "Social work history, sociology, human growth, community organization methods, and supervised field practicum.",
    workDay: "Meeting clients, documenting case histories, connecting individuals with welfare resources, and conducting community outreach visits.",
    profileSource: "https://cap.mgu.ac.in/",
    profileVerifiedOn: "2026-09-26"
  },
  psych: {
    studyCore: "Cognitive processes, developmental psychology, physiological foundations, research methodology, and psychological testing experiments.",
    workDay: "Administering standardized assessments, conducting behavioral observations, compiling assessment records, and supporting structured client counseling sessions.",
    profileSource: "https://cap.mgu.ac.in/",
    profileVerifiedOn: "2026-09-26"
  },
  law: {
    studyCore: "Constitutional law, legal methods, contract law, criminal law doctrines, and formal legal research writing.",
    workDay: "Reviewing contracts, researching case precedents, drafting legal memos, and preparing court filings under senior counsel guidance.",
    profileSource: "https://www.barcouncilofindia.org/",
    profileVerifiedOn: "2026-09-26"
  },
  sports: {
    studyCore: "Sports marketing, facility operations, event planning, sports governance, and athlete sponsorship management.",
    workDay: "Coordinating matchday schedules, managing venue vendor logistics, tracking sponsorship contracts, and organizing sporting tournaments.",
    profileSource: "https://cap.mgu.ac.in/",
    profileVerifiedOn: "2026-09-26"
  },
  aviation: {
    studyCore: "Aviation regulations, airport ground operations, airline ticketing, cargo logistics, and passenger handling procedures.",
    workDay: "Monitoring flight turnaround times, managing ground passenger services, tracking freight manifests, and enforcing aviation safety guidelines.",
    profileSource: "https://cap.mgu.ac.in/",
    profileVerifiedOn: "2026-09-26"
  },
  marine: {
    studyCore: "Terrestrial navigation, ship construction, cargo handling, marine meteorology, and emergency sea survival training.",
    workDay: "Standing navigational bridge watches, inspecting shipboard deck safety gear, monitoring cargo loading, and maintaining vessel logbooks.",
    profileSource: "https://www.dgshipping.gov.in/",
    profileVerifiedOn: "2026-09-26"
  },
  bhm: {
    studyCore: "Front office operations, food production principles, food and beverage service, and housekeeping management.",
    workDay: "Supervising dining rooms, coordinating guest check-ins, managing kitchen prep stations, and reviewing room cleanliness standards.",
    profileSource: "https://www.nchm.gov.in/",
    profileVerifiedOn: "2026-09-26"
  },
  nutr: {
    studyCore: "Human nutritional biochemistry, therapeutic meal planning, food microbiology, and clinical dietetic assessment methods.",
    workDay: "Calculating calorie requirements, preparing clinical diet sheets for patients, evaluating nutritional intake, and consulting on hospital menus.",
    profileSource: "https://cap.mgu.ac.in/",
    profileVerifiedOn: "2026-09-26"
  },
  med: {
    studyCore: "Human anatomy dissection, clinical physiology, biochemistry, pathology, pharmacology, and introductory patient history taking.",
    workDay: "Examining hospital patients, recording vital signs, reviewing diagnostic test results, and administering treatments under consultant supervision.",
    profileSource: "https://www.nmc.org.in/",
    profileVerifiedOn: "2026-09-26"
  },
  bpharm: {
    studyCore: "Pharmaceutics, pharmaceutical chemistry, human anatomy, pharmacology, and drug analysis laboratory assays.",
    workDay: "Compounding formulations, conducting quality-control assays on tablet batches, checking prescription dosages, and logging drug inventory.",
    profileSource: "https://www.pci.nic.in/",
    profileVerifiedOn: "2026-09-26"
  },
  nursing: {
    studyCore: "Foundations of nursing, human anatomy, microbiology, medical-surgical nursing care, and hospital bedside clinical rotations.",
    workDay: "Administering prescribed medications, monitoring intravenous lines, recording patient vitals, and updating clinical nursing charts.",
    profileSource: "https://www.indiannursingcouncil.org/",
    profileVerifiedOn: "2026-09-26"
  },
  bpt: {
    studyCore: "Human biomechanics, kinesiology, exercise therapy, electrotherapy modalities, and musculoskeletal assessment.",
    workDay: "Assisting patients through therapeutic exercises, applying ultrasound modalities, tracking joint mobility progress, and designing home exercise plans.",
    profileSource: "https://cap.mgu.ac.in/",
    profileVerifiedOn: "2026-09-26"
  },
  biotech: {
    studyCore: "Cell biology, molecular genetics, microbiology, immunology, and recombinant DNA laboratory procedures.",
    workDay: "Culturing bacterial samples, running gel electrophoresis, analyzing DNA sequences, and recording experimental data in laboratory notebooks.",
    profileSource: "https://cap.mgu.ac.in/",
    profileVerifiedOn: "2026-09-26"
  },
  puresci: {
    studyCore: "Classical mechanics, calculus, linear algebra, electromagnetism, and precision experimental laboratory measurement techniques.",
    workDay: "Setting up laboratory apparatus, recording experimental measurements, mathematical modeling of physical data, and drafting scientific reports.",
    profileSource: "https://cap.mgu.ac.in/",
    profileVerifiedOn: "2026-09-26"
  },
  civilservices: {
    studyCore: "Microeconomics, macroeconomics, public administration theory, Indian political system, and public finance policy analysis.",
    workDay: "Analyzing socio-economic survey data, drafting administrative briefing notes, reviewing government schemes, and evaluating policy program outcomes.",
    profileSource: "https://cap.mgu.ac.in/",
    profileVerifiedOn: "2026-09-26"
  }
};

const catalogRaw = fs.readFileSync(catalogPath, "utf8");
const sandbox = {};
vm.runInNewContext(catalogRaw, sandbox);
const CATALOG = sandbox.CATALOG;

for (const c of CATALOG.COURSES) {
  const p = PROFILES[c.id];
  if (!p) {
    console.error("Missing profile for", c.id);
    process.exit(1);
  }
  c.studyCore = p.studyCore;
  c.workDay = p.workDay;
  c.profileSource = p.profileSource;
  c.profileVerifiedOn = p.profileVerifiedOn;
}

const outContent = `var CATALOG = ${JSON.stringify(CATALOG, null, 2)};

// Build fast lookup index maps
CATALOG.courses = {};
for (var _c = 0; _c < CATALOG.COURSES.length; _c++) {
  CATALOG.courses[CATALOG.COURSES[_c].id] = CATALOG.COURSES[_c];
}
CATALOG.activities = {};
if (CATALOG.ACTIVITIES) {
  for (var _a = 0; _a < CATALOG.ACTIVITIES.length; _a++) {
    CATALOG.activities[CATALOG.ACTIVITIES[_a].id] = CATALOG.ACTIVITIES[_a];
  }
}
CATALOG.subjectGroups = {};
if (CATALOG.SUBJECT_GROUPS) {
  for (var _g = 0; _g < CATALOG.SUBJECT_GROUPS.length; _g++) {
    CATALOG.subjectGroups[CATALOG.SUBJECT_GROUPS[_g].id] = CATALOG.SUBJECT_GROUPS[_g];
  }
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = CATALOG;
}
`;

fs.writeFileSync(catalogPath, outContent, "utf8");
console.log("Successfully updated catalog.js with 28 course profiles.");
