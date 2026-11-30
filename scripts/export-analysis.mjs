// scripts/export-analysis.mjs — Export SQLite responses for bvm-data-analyst analysis
// Usage: node scripts/export-analysis.mjs
// Writes: analysis/responses-<date>.csv and analysis/analyze-config.json

import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT_DIR, "local", "data");
const ANALYSIS_DIR = path.join(ROOT_DIR, "analysis");

if (!fs.existsSync(ANALYSIS_DIR)) {
  fs.mkdirSync(ANALYSIS_DIR, { recursive: true });
}

const dbPath = path.join(DATA_DIR, "skill-compass.db");
if (!fs.existsSync(dbPath)) {
  console.error("Database not found:", dbPath);
  process.exit(1);
}

const db = new DatabaseSync(dbPath);
const stmt = db.prepare("SELECT * FROM responses ORDER BY submitted_at ASC;");
const rows = stmt.all();
db.close();

if (rows.length === 0) {
  console.warn("No rows found in responses table.");
}

// Columns from first row or predefined
const cols = Object.keys(rows[0] || {});

function escapeCsvField(val) {
  if (val === null || val === undefined) return "";
  let str = (val instanceof Date) ? val.toISOString() : String(val);
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

let csvContent = cols.join(",") + "\r\n";
for (const r of rows) {
  csvContent += cols.map(c => escapeCsvField(r[c])).join(",") + "\r\n";
}

const todayStr = new Date().toISOString().slice(0, 10);
const csvPath = path.join(ANALYSIS_DIR, `responses-${todayStr}.csv`);
fs.writeFileSync(csvPath, csvContent, "utf8");
console.log(`Exported ${rows.length} rows to ${csvPath}`);

// Preconfigured analyze-config.json for bvm-data-analyst skill
const v1RatingColumns = [
  "interest_reading", "interest_numbers", "interest_science", "interest_tech",
  "interest_art", "interest_media", "interest_speak", "interest_people",
  "interest_biz", "interest_nature", "interest_service", "interest_research",
  "skill_logic", "skill_code", "skill_creative", "skill_comm",
  "skill_lead", "skill_empathy", "skill_bizsense", "skill_detail",
  "skill_curiosity"
];

const v2ActivityColumns = [
  "act_code", "act_data", "act_body", "act_care", "act_listen",
  "act_visual", "act_lead", "act_money", "act_debate", "act_build",
  "act_acct", "act_host", "act_sport", "act_lab"
];

const config = {
  title: `National Skill Compass Analysis (${todayStr})`,
  scales: [
    {
      name: "v2_activities",
      columns: v2ActivityColumns,
      min: 0,
      max: 3,
      top: 1
    },
    {
      name: "v1_ratings",
      columns: v1RatingColumns,
      min: 0,
      max: 3,
      top: 1
    }
  ],
  categorical: [
    "quiz_version",
    "subject_group",
    "stream",
    "feel_right",
    "district",
    "src",
    "device",
    "match_type",
    "top1_id"
  ],
  group_by: [
    "subject_group",
    "stream"
  ],
  min_cell: 10
};

const configPath = path.join(ANALYSIS_DIR, "analyze-config.json");
fs.writeFileSync(configPath, JSON.stringify(config, null, 2), "utf8");
console.log(`Wrote analysis config to ${configPath}`);
