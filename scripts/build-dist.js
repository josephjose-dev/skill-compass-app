// scripts/build-dist.js — Builds safe, isolated dist/ folder for Netlify deployment
// Rule: NEVER expose repo root (markdown, csv, png, local data, tests, backend sources)

const fs = require("node:fs");
const path = require("node:path");

const ROOT_DIR = path.resolve(__dirname, "..");
const DIST_DIR = path.join(ROOT_DIR, "dist");

console.log("Building isolated dist/ directory...");

if (fs.existsSync(DIST_DIR)) {
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
}
fs.mkdirSync(DIST_DIR, { recursive: true });

const filesToCopy = [
  "index.html",
  "ai-mode.js",
  "school-quiz.js",
  "school-reasons.js",
  "school-report.js",
  "course-links.js",
  "course-options-data.js",
  "course-options.js",
  "stream-lists-data.js",
  "question-trees-data.js",
  "note-text.js",
  "school-text.js",
  "school-quiz.css",
  "school-contract.js",
  "school-plans.js",
  "school-plan-screen.js",
  "school-written.js",
  "school-section.js",
  "school-personalised.js",
  "school-thinking.js",
  "school-experience.js",
  "school-inputs.css",
  "school-nearby.css",
  "catalog.js",
  "bvm-offerings.js",
  "scoring.js",
  "submission.js",
  "nearby-colleges.js",
  "school-nearby.js"
];

for (const f of filesToCopy) {
  const src = path.join(ROOT_DIR, f);
  const dest = path.join(DIST_DIR, f);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dest);
    console.log(`Copied ${f} -> dist/${f}`);
  } else {
    console.warn(`Warning: source file ${f} not found`);
  }
}

const assetsSrc = path.join(ROOT_DIR, "assets");
const assetsDest = path.join(DIST_DIR, "assets");
if (fs.existsSync(assetsSrc)) {
  fs.cpSync(assetsSrc, assetsDest, { recursive: true });
  console.log("Copied assets/ -> dist/assets/");
}

// Package only the reviewed public records; never copy private research directories.
const Text = require('../school-text.js');
const { clear, close, closing } = Text.noteTemplate;
const reportData = {
  exams: JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'data/research/exams-after12.json'), 'utf8')).map(({ id, name, officialUrl, verifiedOn }) => ({ id, name, officialUrl, verifiedOn })),
  template: { clear, close, closing }
};
fs.writeFileSync(path.join(DIST_DIR, 'report-data.js'), 'globalThis.ReportData = ' + JSON.stringify(reportData) + ';\n');
// The Nearby colleges data: public fields only, shipped with the page so distances are worked out on the phone.
fs.writeFileSync(path.join(DIST_DIR, 'college-data.js'), 'globalThis.KeralaColleges = ' + JSON.stringify(require('./college-data.js').publicCollegeData()) + ';\n');
const aiMode = require('../ai-mode.js').resolve(process.env.AI_MODE);
fs.writeFileSync(path.join(DIST_DIR, 'ai-mode-config.js'), 'globalThis.SkillCompassConfig = ' + JSON.stringify({ aiMode }) + ';\n');
console.log("dist/ build complete.");
