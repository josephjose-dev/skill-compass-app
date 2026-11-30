// scripts/sync-kb.js
// Copies bvm-college.json into data/bvm-college.snapshot.json after verifying consistency
const fs = require("node:fs");
const path = require("node:path");

const ROOT_DIR = path.resolve(__dirname, "..");
const KB_PATH = path.resolve(ROOT_DIR, "..", "BVM", "knowledge", "bvm-college.json");
const SNAPSHOT_PATH = path.join(ROOT_DIR, "data", "bvm-college.snapshot.json");

function validateKb(kb) {
  const errors = [];

  if (!kb || typeof kb !== "object") {
    return ["KB root must be an object"];
  }

  const progIds = new Set((kb.programmes || []).map((p) => p.id));
  const feeStructures = (kb.fees && kb.fees.structures) || [];
  const feeIds = new Set(feeStructures.map((f) => f.id));

  // 1. Program sources & feesRef checks
  for (const p of kb.programmes || []) {
    if (!p.sources || !Array.isArray(p.sources) || p.sources.length === 0) {
      errors.push(`${p.id}: missing or empty sources`);
    }
    if (p.feesRef && !feeIds.has(p.feesRef)) {
      errors.push(`${p.id}: feesRef '${p.feesRef}' not found in fees.structures`);
    }
  }

  // 2. Fees sum checks
  for (const f of feeStructures) {
    const semTotals = f.perSemesterTotals || [];
    const sum = semTotals.reduce((a, b) => a + b, 0);
    if (sum !== f.listedTotal) {
      errors.push(`${f.id}: listedTotal ${f.listedTotal} does not match sum of perSemesterTotals (${sum})`);
    }
    for (const pid of f.appliesTo || []) {
      if (!progIds.has(pid)) {
        errors.push(`${f.id}: appliesTo unknown programme '${pid}'`);
      }
    }
  }

  // 3. Crude PII guard: no Indian mobile number outside officialContacts
  const contacts = new Set(((kb.institution && kb.institution.officialContacts) || []).map((c) => c.value));
  const nonInstObj = { ...kb };
  delete nonInstObj.institution;
  const nonInstText = JSON.stringify(nonInstObj);
  const mobileRegex = /(?<!\d)(?:\+?91)?[6-9]\d{9}(?!\d)/g;
  let match;
  while ((match = mobileRegex.exec(nonInstText)) !== null) {
    const val = match[0];
    if (!contacts.has(val)) {
      errors.push(`possible personal mobile number outside officialContacts: ${val}`);
    }
  }

  return errors;
}

function sync() {
  console.log(`Reading knowledge base from: ${KB_PATH}`);
  if (!fs.existsSync(KB_PATH)) {
    console.error(`ERROR: Knowledge base not found at ${KB_PATH}. It lives in the sibling BVM folder, outside this repo. Skill Compass keeps working from the committed data/bvm-college.snapshot.json; run sync:kb only when the BVM knowledge base is available.`);
    process.exit(1);
  }

  let raw;
  let kb;
  try {
    raw = fs.readFileSync(KB_PATH, "utf8");
    kb = JSON.parse(raw);
  } catch (err) {
    console.error("ERROR: Failed to parse knowledge base JSON:", err.message);
    process.exit(1);
  }

  const errors = validateKb(kb);
  if (errors.length > 0) {
    console.error("ERROR: Knowledge base validation failed:");
    errors.forEach((e) => console.error(`  - ${e}`));
    console.error("Refusing to sync invalid knowledge base.");
    process.exit(1);
  }

  const dataDir = path.dirname(SNAPSHOT_PATH);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  fs.writeFileSync(SNAPSHOT_PATH, raw, "utf8");
  const version = kb.meta ? kb.meta.version : "unknown";
  console.log(`OK: Knowledge base validated and synced to ${SNAPSHOT_PATH}`);
  console.log(`Version: ${version} (${(kb.programmes || []).length} programmes, ${((kb.fees && kb.fees.structures) || []).length} fee structures)`);
}

if (require.main === module) {
  sync();
}

module.exports = { validateKb, sync, KB_PATH, SNAPSHOT_PATH };
