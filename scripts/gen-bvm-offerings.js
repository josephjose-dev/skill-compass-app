// scripts/gen-bvm-offerings.js
// Generates bvm-offerings.js from data/bvm-college.snapshot.json.
// backend/src/BvmOfferings.gs is copied from it by scripts/sync.js (npm run sync).
const fs = require("node:fs");
const path = require("node:path");

const ROOT_DIR = path.resolve(__dirname, "..");
const SNAPSHOT_PATH = path.join(ROOT_DIR, "data", "bvm-college.snapshot.json");
const JS_OUT_PATH = path.join(ROOT_DIR, "bvm-offerings.js");

function generateOfferings(snapshot) {
  const kb = snapshot || JSON.parse(fs.readFileSync(SNAPSHOT_PATH, "utf8"));
  const feeMap = new Map((kb.fees?.structures || []).map((f) => [f.id, f]));
  const progMap = new Map((kb.programmes || []).map((p) => [p.id, p]));
  const careerEvening = kb.addOnPrograms?.careerEveningCollege || null;

  const byCourse = {};

  for (const p of kb.programmes || []) {
    const match = p.compassMatch;
    if (!match) continue;

    const status = match.status;
    if (status !== "direct" && status !== "subject-to-approval") {
      continue;
    }

    const courseIds = match.courseIds || [];
    if (courseIds.length === 0) continue;

    // Duration text
    let durationText = "";
    if (p.level === "Integrated") {
      durationText = "5-year Integrated M.Sc";
    } else if (p.level === "UG") {
      durationText = "4-year Honours (3-year degree exit option)";
    } else {
      durationText = `${p.durationYears?.degree || 3}-year degree`;
    }

    const verifiedOn = p.sources?.[0]?.fetchedOn || "2026-09-25";

    // Resolve extras
    const extras = {};
    if (p.extras?.pgPathwaysAtBvm && Array.isArray(p.extras.pgPathwaysAtBvm)) {
      extras.pgPathwaysAtBvm = p.extras.pgPathwaysAtBvm
        .map((pid) => {
          const target = progMap.get(pid);
          return target ? { id: pid, name: target.name, url: target.url } : null;
        })
        .filter(Boolean);
    }
    if (p.extras?.addOns && Array.isArray(p.extras.addOns)) {
      extras.addOns = p.extras.addOns.slice(0, 4);
    }
    if (p.extras?.professionalHub && Array.isArray(p.extras.professionalHub)) {
      extras.professionalHub = p.extras.professionalHub;
    }
    if (p.extras?.careerCollege && careerEvening) {
      extras.careerCollege = {
        name: careerEvening.name,
        description: careerEvening.description,
        url: careerEvening.url
      };
    }

    const offering = {
      id: p.id,
      name: p.name,
      degree: p.degree,
      level: p.level,
      durationText: durationText,
      seats: null,
      eligibility: p.eligibility,
      specialisations: p.specialisations || [],
      approvals: p.approvals || [],
      url: p.url,
      feeText: "",
      verifiedOn: verifiedOn,
      approvalPending: status === "subject-to-approval",
      compassMatchNote: match.note || "",
      extras: extras
    };

    for (const cid of courseIds) {
      if (!byCourse[cid]) {
        byCourse[cid] = [];
      }
      byCourse[cid].push(offering);
    }
  }

  const outputObj = {
    kbVersion: kb.meta?.version || "unknown",
    ownerConfirmedOn: (kb.programmes && kb.programmes.find(p => p.ownerConfirmed?.on)?.ownerConfirmed?.on) || "2026-09-26",
    byCourse: byCourse
  };

  const fileHeader = `// Generated from data/bvm-college.snapshot.json (KB v${outputObj.kbVersion})\n// Do NOT edit by hand. Re-run 'npm run sync' to regenerate.\n`;
  const jsContent = `${fileHeader}var BVM_OFFERINGS = ${JSON.stringify(outputObj, null, 2)};\n\nif (typeof module !== "undefined" && module.exports) {\n  module.exports = BVM_OFFERINGS;\n}\n`;

  return { jsContent, outputObj };
}

function run() {
  console.log(`Generating BVM offerings from: ${SNAPSHOT_PATH}`);
  if (!fs.existsSync(SNAPSHOT_PATH)) {
    console.error(`ERROR: Snapshot not found at ${SNAPSHOT_PATH}. Run 'npm run sync:kb' first.`);
    process.exit(1);
  }

  const { jsContent, outputObj } = generateOfferings();
  fs.writeFileSync(JS_OUT_PATH, jsContent, "utf8");

  console.log(`OK: Generated ${JS_OUT_PATH}. Run 'npm run sync' to update backend/src/BvmOfferings.gs.`);
  console.log(`Version: ${outputObj.kbVersion}, Courses matched: ${Object.keys(outputObj.byCourse).join(", ")}`);
}

if (require.main === module) {
  run();
}

module.exports = { generateOfferings, run, JS_OUT_PATH };
