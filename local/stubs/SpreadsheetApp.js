// local/stubs/SpreadsheetApp.js — SQLite-backed SpreadsheetApp stub for local emulator
// Uses Node.js built-in node:sqlite (zero npm dependencies)
// Backs Sheets as tables in local/data/skill-compass.db, and mirrors CSV for backward compatibility

const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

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

const AI_LOG_COLUMNS = [
  "logged_at",
  "submission_id",
  "status",
  "model_used",
  "attempts",
  "attempt_codes",
  "latency_ms",
  "tokens_in",
  "tokens_out",
  "tokens_think",
  "cost_inr_milli",
  "mode",
  "finish_reason",
  "prompt_version"
];

function escapeCsvField(val) {
  if (val === null || val === undefined) return "";
  let str = (val instanceof Date) ? val.toISOString() : String(val);
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

function initDatabase(db) {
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
    "top1_id TEXT",
    "top1_pct INTEGER",
    "top2_id TEXT",
    "top2_pct INTEGER",
    "top3_id TEXT",
    "top3_pct INTEGER",
    "spread INTEGER",
    "match_type TEXT",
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
    const newFeedbackCols = [
      "feedback_satisfaction", "feedback_wished_course", "feedback_unaligned_interest",
      "student_question", "counselor_answer", "custom_other"
    ];
    for (const nfc of newFeedbackCols) {
      if (!existingCols.includes(nfc)) {
        db.exec(`ALTER TABLE responses ADD COLUMN ${nfc} TEXT;`);
      }
    }
  } catch (e) {
    // Migration error if table doesn't exist yet or columns exist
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

  db.exec(`
    CREATE TABLE IF NOT EXISTS sheet_grid (
      sheet_name TEXT,
      row_idx INTEGER,
      col_idx INTEGER,
      val TEXT,
      PRIMARY KEY (sheet_name, row_idx, col_idx)
    );
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS ai_log (
      logged_at TEXT NOT NULL,
      submission_id TEXT,
      status TEXT NOT NULL,
      model_used TEXT,
      attempts INTEGER DEFAULT 0,
      attempt_codes TEXT,
      latency_ms INTEGER DEFAULT 0,
      tokens_in INTEGER DEFAULT 0,
      tokens_out INTEGER DEFAULT 0,
      tokens_think INTEGER DEFAULT 0,
      cost_inr_milli INTEGER DEFAULT 0,
      mode TEXT,
      finish_reason TEXT,
      prompt_version TEXT
    );
  `);

  try {
    const existingAiCols = db.prepare("PRAGMA table_info(ai_log);").all().map(c => c.name);
    if (!existingAiCols.includes("prompt_version")) {
      db.exec("ALTER TABLE ai_log ADD COLUMN prompt_version TEXT;");
    }
  } catch (e) {}
}

function createSpreadsheetAppStub(dataDir) {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const dbPath = path.join(dataDir, "skill-compass.db");
  const db = new DatabaseSync(dbPath);
  initDatabase(db);

  class SheetStub {
    constructor(name) {
      this.name = name;
      this.db = db;
      const safeName = name.replace(/[\/\\?%*:|"<>]/g, "_");
      this.csvPath = path.join(dataDir, `${safeName}.csv`);
    }

    getName() {
      return this.name;
    }

    getLastRow() {
      if (this.name === "Responses") {
        const stmt = db.prepare("SELECT COUNT(*) AS c FROM responses;");
        const res = stmt.get();
        return (res ? res.c : 0) + 1;
      }
      if (this.name === "Contacts") {
        const stmt = db.prepare("SELECT COUNT(*) AS c FROM contacts;");
        const res = stmt.get();
        return (res ? res.c : 0) + 1;
      }
      if (this.name === "AiLog") {
        const stmt = db.prepare("SELECT COUNT(*) AS c FROM ai_log;");
        const res = stmt.get();
        return (res ? res.c : 0) + 1;
      }
      const stmt = db.prepare("SELECT MAX(row_idx) AS m FROM sheet_grid WHERE sheet_name = ?;");
      const res = stmt.get(this.name);
      return res && res.m !== null ? res.m : 0;
    }

    appendRow(rowArray) {
      if (!Array.isArray(rowArray) || rowArray.length === 0) return;

      const firstCell = String(rowArray[0] || "");
      const isHeader = (firstCell === "submission_id" || firstCell === "Submitted At" || firstCell === "Submission ID");

      // Append to CSV for file readers
      const csvLine = rowArray.map(escapeCsvField).join(",") + "\n";
      fs.appendFileSync(this.csvPath, csvLine, "utf8");

      if (isHeader) {
        return;
      }

      if (this.name === "Responses") {
        let rowObj = {};
        if (rowArray.length === RESPONSES_COLUMNS.length) {
          for (let i = 0; i < RESPONSES_COLUMNS.length; i++) {
            const col = RESPONSES_COLUMNS[i];
            rowObj[col] = rowArray[i] !== undefined ? rowArray[i] : null;
          }
        } else if (rowArray.length >= 70) {
          const v1Cols = [
            "submission_id", "submitted_at", "app_version", "kb_version", "stream",
            "district", "src", "device", "duration_sec",
            ...INTEREST_IDS.map(id => `interest_${id}`),
            ...SKILL_IDS.map(id => `skill_${id}`),
            "scenario_0", "scenario_1", "scenario_2", "scenario_3", "scenario_4", "scenario_5",
            ...COURSE_IDS.map(id => `score_${id}`),
            "top1_id", "top1_pct", "top2_id", "top2_pct", "top3_id", "top3_pct",
            "spread", "match_type", "bvm_featured_ids", "ai_requested", "is_synthetic"
          ];
          for (let i = 0; i < v1Cols.length; i++) {
            const col = v1Cols[i];
            rowObj[col] = rowArray[i] !== undefined ? rowArray[i] : null;
          }
          rowObj.quiz_version = 1;
        } else {
          // Legacy row
          rowObj.submitted_at = (rowArray[0] instanceof Date) ? rowArray[0].toISOString() : String(rowArray[0] || new Date().toISOString());
          rowObj.submission_id = String(rowArray[1] || "");
          rowObj.app_version = String(rowArray[2] || "");
          rowObj.stream = String(rowArray[3] || "");
          rowObj.top1_id = String(rowArray[4] || "");
          rowObj.top1_pct = parseInt(rowArray[5], 10) || 0;
          rowObj.top2_id = String(rowArray[6] || "");
          rowObj.top2_pct = parseInt(rowArray[7], 10) || 0;
          rowObj.top3_id = String(rowArray[8] || "");
          rowObj.top3_pct = parseInt(rowArray[9], 10) || 0;
          rowObj.spread = rowObj.top1_pct - rowObj.top2_pct;
          rowObj.match_type = String(rowArray[10] || "NATIONAL_MATCH");
          rowObj.is_synthetic = 0;
          rowObj.quiz_version = 1;
        }

        if (rowObj.submitted_at instanceof Date) {
          rowObj.submitted_at = rowObj.submitted_at.toISOString();
        }

        const cols = RESPONSES_COLUMNS;
        const placeholders = cols.map(() => "?").join(", ");
        const values = cols.map(c => rowObj[c] !== undefined ? rowObj[c] : null);

        const sql = `INSERT OR REPLACE INTO responses (${cols.join(", ")}) VALUES (${placeholders});`;
        const stmt = db.prepare(sql);
        stmt.run(...values);
        return;
      }

      if (this.name === "Contacts") {
        const stmt = db.prepare(`
          INSERT INTO contacts (submission_id, name, phone, district, consent_contact, consent_text_version, submitted_at, outreach_status)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?);
        `);
        const subId = String(rowArray[0] || "");
        const name = String(rowArray[1] || "");
        const phone = String(rowArray[2] || "");
        const district = String(rowArray[3] || "");
        const consent = rowArray[4] ? 1 : 0;
        const textVer = String(rowArray[5] || "");
        const subAt = (rowArray[6] instanceof Date) ? rowArray[6].toISOString() : String(rowArray[6] || new Date().toISOString());
        const status = String(rowArray[7] || "");
        stmt.run(subId, name, phone, district, consent, textVer, subAt, status);
        return;
      }

      if (this.name === "AiLog") {
        const stmt = db.prepare(`
          INSERT INTO ai_log (
            logged_at, submission_id, status, model_used, attempts,
            attempt_codes, latency_ms, tokens_in, tokens_out, tokens_think,
            cost_inr_milli, mode, finish_reason, prompt_version
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
        `);
        const loggedAt = (rowArray[0] instanceof Date) ? rowArray[0].toISOString() : String(rowArray[0] || new Date().toISOString());
        const subId = String(rowArray[1] || "");
        const status = String(rowArray[2] || "");
        const model = String(rowArray[3] || "");
        const attempts = parseInt(rowArray[4], 10) || 0;
        const codes = String(rowArray[5] || "");
        const latency = parseInt(rowArray[6], 10) || 0;
        const tokensIn = parseInt(rowArray[7], 10) || 0;
        const tokensOut = parseInt(rowArray[8], 10) || 0;
        const tokensThink = parseInt(rowArray[9], 10) || 0;
        const costMilli = parseInt(rowArray[10], 10) || 0;
        const mode = String(rowArray[11] || "");
        const finish = String(rowArray[12] || "");
        const promptVer = String(rowArray[13] || "");
        stmt.run(loggedAt, subId, status, model, attempts, codes, latency, tokensIn, tokensOut, tokensThink, costMilli, mode, finish, promptVer);
        return;
      }

      const lastRow = this.getLastRow();
      const newRowIdx = lastRow + 1;
      const stmt = db.prepare("INSERT OR REPLACE INTO sheet_grid (sheet_name, row_idx, col_idx, val) VALUES (?, ?, ?, ?);");
      for (let c = 0; c < rowArray.length; c++) {
        stmt.run(this.name, newRowIdx, c + 1, String(rowArray[c] !== undefined ? rowArray[c] : ""));
      }
    }

    deleteRowsOlderThan(cutoffIso) {
      if (this.name === "Responses") {
        db.prepare("DELETE FROM responses WHERE submitted_at < ?;").run(cutoffIso);
      } else if (this.name === "Contacts") {
        db.prepare("DELETE FROM contacts WHERE submitted_at < ?;").run(cutoffIso);
      }
    }

    deleteRow(rowIdx) {
      if (this.name === "Responses") {
        const row = db.prepare("SELECT submission_id FROM responses ORDER BY submitted_at ASC LIMIT 1 OFFSET ?;").get(rowIdx - 2);
        if (row) {
          db.prepare("DELETE FROM responses WHERE submission_id = ?;").run(row.submission_id);
        }
      } else if (this.name === "Contacts") {
        const row = db.prepare("SELECT rowid FROM contacts LIMIT 1 OFFSET ?;").get(rowIdx - 2);
        if (row) {
          db.prepare("DELETE FROM contacts WHERE rowid = ?;").run(row.rowid);
        }
      }
    }

    getDataRange() {
      const sheet = this;
      return {
        getValues: () => {
          if (sheet.name === "Responses") {
            const stmt = db.prepare("SELECT * FROM responses;");
            const rows = stmt.all();
            const result = [RESPONSES_COLUMNS];
            for (const r of rows) {
              result.push(RESPONSES_COLUMNS.map(col => r[col] !== null && r[col] !== undefined ? r[col] : ""));
            }
            return result;
          }

          if (sheet.name === "Contacts") {
            const cols = ["Submission ID", "Student Name", "WhatsApp Phone", "District", "Consent Contact", "Consent Text Version", "Submitted At", "Outreach Status"];
            const stmt = db.prepare("SELECT * FROM contacts;");
            const rows = stmt.all();
            const result = [cols];
            for (const r of rows) {
              result.push([r.submission_id, r.name, r.phone, r.district, r.consent_contact === 1, r.consent_text_version, r.submitted_at, r.outreach_status]);
            }
            return result;
          }

          if (sheet.name === "AiLog") {
            const cols = AI_LOG_COLUMNS;
            const stmt = db.prepare("SELECT * FROM ai_log;");
            const rows = stmt.all();
            const result = [cols];
            for (const r of rows) {
              result.push(cols.map(c => r[c] !== null && r[c] !== undefined ? r[c] : ""));
            }
            return result;
          }

          const stmt = db.prepare("SELECT row_idx, col_idx, val FROM sheet_grid WHERE sheet_name = ? ORDER BY row_idx, col_idx;");
          const items = stmt.all(sheet.name);
          if (items.length === 0) return [[]];
          const maxR = Math.max(...items.map(it => it.row_idx));
          const maxC = Math.max(...items.map(it => it.col_idx));
          const grid = [];
          for (let r = 0; r < maxR; r++) {
            grid.push(new Array(maxC).fill(""));
          }
          for (const it of items) {
            grid[it.row_idx - 1][it.col_idx - 1] = it.val;
          }
          return grid;
        }
      };
    }

    getRange(rowOrA1, col, numRows, numCols) {
      const sheet = this;
      return {
        setValue: function(val) {
          let r = 1, c = 1;
          if (typeof rowOrA1 === "number") {
            r = rowOrA1;
            c = col || 1;
          } else if (typeof rowOrA1 === "string") {
            const m = rowOrA1.match(/([A-Z]+)(\d+)/);
            if (m) {
              c = m[1].charCodeAt(0) - 64;
              r = parseInt(m[2], 10);
            }
          }
          const stmt = db.prepare("INSERT OR REPLACE INTO sheet_grid (sheet_name, row_idx, col_idx, val) VALUES (?, ?, ?, ?);");
          stmt.run(sheet.name, r, c, String(val !== undefined && val !== null ? val : ""));
        },
        setValues: function(values2D) {
          let startR = 1, startC = 1;
          if (typeof rowOrA1 === "number") {
            startR = rowOrA1;
            startC = col || 1;
          } else if (typeof rowOrA1 === "string") {
            const m = rowOrA1.split(":")[0].match(/([A-Z]+)(\d+)/);
            if (m) {
              startC = m[1].charCodeAt(0) - 64;
              startR = parseInt(m[2], 10);
            }
          }
          const stmt = db.prepare("INSERT OR REPLACE INTO sheet_grid (sheet_name, row_idx, col_idx, val) VALUES (?, ?, ?, ?);");
          for (let i = 0; i < values2D.length; i++) {
            for (let j = 0; j < values2D[i].length; j++) {
              stmt.run(sheet.name, startR + i, startC + j, String(values2D[i][j] !== undefined && values2D[i][j] !== null ? values2D[i][j] : ""));
            }
          }
        }
      };
    }
  }

  const sheets = new Map();

  function getOrInitSheet(name) {
    if (!sheets.has(name)) {
      sheets.set(name, new SheetStub(name));
    }
    return sheets.get(name);
  }

  getOrInitSheet("Responses");
  getOrInitSheet("Contacts");
  getOrInitSheet("AiLog");

  const activeSpreadsheet = {
    getSheetByName: function(name) {
      return getOrInitSheet(name);
    },
    insertSheet: function(name) {
      return getOrInitSheet(name);
    },
    getSheets: function() {
      return Array.from(sheets.values());
    },
    updateResponseCounselor: function(subId, q, answer) {
      try {
        const stmt = db.prepare(`
          UPDATE responses
          SET student_question = ?, counselor_answer = ?
          WHERE submission_id = ?;
        `);
        stmt.run(q, answer, subId);
      } catch (e) {}
    },
    updateResponseFeedback: function(subId, data) {
      try {
        const stmt = db.prepare(`
          UPDATE responses
          SET feedback_satisfaction = COALESCE(?, feedback_satisfaction),
              feedback_wished_course = COALESCE(?, feedback_wished_course),
              feedback_unaligned_interest = COALESCE(?, feedback_unaligned_interest),
              student_question = COALESCE(?, student_question),
              custom_other = COALESCE(?, custom_other)
          WHERE submission_id = ?;
        `);
        stmt.run(
          data.feedback_satisfaction || null,
          data.feedback_wished_course || null,
          data.feedback_unaligned_interest || null,
          data.student_question || null,
          data.custom_other || null,
          subId
        );
      } catch (e) {}
    }
  };

  return {
    getActiveSpreadsheet: function() {
      return activeSpreadsheet;
    },
    openById: function(id) {
      return activeSpreadsheet;
    },
    _getDb: function() {
      return db;
    },
    close: function() {
      try {
        db.close();
      } catch (e) {}
    }
  };
}

module.exports = {
  createSpreadsheetAppStub,
  COURSE_IDS,
  INTEREST_IDS,
  SKILL_IDS,
  RESPONSES_COLUMNS,
  AI_LOG_COLUMNS
};
