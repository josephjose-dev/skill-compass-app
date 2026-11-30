// local/server.js — Local Node.js emulator server for BVM Skill Compass
// Zero npm dependencies: uses node:http, node:fs, node:path, node:vm, node:crypto

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const cp = require("node:child_process");

const { RESPONSES_COLUMNS } = require("./stubs/SpreadsheetApp.js");
const { loadBackend } = require("../runtime/loadBackend.js");
const { createFsStoreAdapter } = require("../runtime/stores/fs.js");
const { generatePrincipalReport } = require("../runtime/principalReport.js");

const ROOT_DIR = path.resolve(__dirname, "..");
const DEFAULT_DATA_DIR = path.join(ROOT_DIR, "local", "data");

function buildEmulatorContext(dataDir = DEFAULT_DATA_DIR, options = {}) {
  const storeAdapter = createFsStoreAdapter(dataDir);
  return loadBackend(storeAdapter, options);
}

const { DatabaseSync } = require("node:sqlite");

function escapeCsvField(val) {
  if (val === null || val === undefined) return "";
  let str = (val instanceof Date) ? val.toISOString() : String(val);
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

function getResponsesFromDb(dataDir = DEFAULT_DATA_DIR, includeSynthetic = false) {
  const dbPath = path.join(dataDir, "skill-compass.db");
  if (!fs.existsSync(dbPath)) return [];
  const db = new DatabaseSync(dbPath);
  try {
    const query = includeSynthetic
      ? "SELECT * FROM responses ORDER BY submitted_at ASC;"
      : "SELECT * FROM responses WHERE is_synthetic = 0 ORDER BY submitted_at ASC;";
    const stmt = db.prepare(query);
    return stmt.all();
  } catch (e) {
    return [];
  } finally {
    try { db.close(); } catch (e) {}
  }
}

function hasSyntheticRows(dataDir = DEFAULT_DATA_DIR) {
  const dbPath = path.join(dataDir, "skill-compass.db");
  if (!fs.existsSync(dbPath)) return false;
  const db = new DatabaseSync(dbPath);
  try {
    const stmt = db.prepare("SELECT COUNT(*) AS c FROM responses WHERE is_synthetic = 1;");
    const res = stmt.get();
    return res && res.c > 0;
  } catch (e) {
    return false;
  } finally {
    try { db.close(); } catch (e) {}
  }
}

function getAiLogsFromDb(dataDir = DEFAULT_DATA_DIR) {
  const dbPath = path.join(dataDir, "skill-compass.db");
  if (!fs.existsSync(dbPath)) return [];
  const db = new DatabaseSync(dbPath);
  try {
    const stmt = db.prepare("SELECT * FROM ai_log ORDER BY logged_at ASC;");
    return stmt.all();
  } catch (e) {
    return [];
  } finally {
    try { db.close(); } catch (e) {}
  }
}

const { calculateKPIs } = require("../runtime/kpis.js");

function computeKPIs(dataDir = DEFAULT_DATA_DIR, context, includeSynthetic = false, quizVersion = undefined) {
  const propPath = path.join(dataDir, "properties.json");
  let props = {};
  if (fs.existsSync(propPath)) {
    try {
      props = JSON.parse(fs.readFileSync(propPath, "utf8"));
    } catch (e) {}
  }

  const responses = getResponsesFromDb(dataDir, includeSynthetic);
  const aiLogs = getAiLogsFromDb(dataDir);

  return calculateKPIs({
    responses,
    aiLogs,
    properties: props,
    catalog: context.CATALOG,
    bvmOfferings: context.BVM_OFFERINGS,
    config: context.CONFIG,
    includeSynthetic,
    quiz_version: quizVersion
  });
}

function createServer(port = 8787, dataDir = DEFAULT_DATA_DIR) {
  const emulator = buildEmulatorContext(dataDir);

  const server = http.createServer((req, res) => {
    // CORS headers
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url, `http://${req.headers.host}`);

    if (req.method === "GET") {
      if (url.pathname === "/" || url.pathname === "/index.html") {
        const filePath = path.join(ROOT_DIR, "index.html");
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        fs.createReadStream(filePath).pipe(res);
        return;
      }

      if (url.pathname === "/catalog.js") {
        const filePath = path.join(ROOT_DIR, "catalog.js");
        res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
        fs.createReadStream(filePath).pipe(res);
        return;
      }

      if (url.pathname === "/bvm-offerings.js") {
        const filePath = path.join(ROOT_DIR, "bvm-offerings.js");
        res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
        fs.createReadStream(filePath).pipe(res);
        return;
      }

      if (url.pathname === "/scoring.js") {
        const filePath = path.join(ROOT_DIR, "scoring.js");
        res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
        fs.createReadStream(filePath).pipe(res);
        return;
      }

      if (url.pathname === "/admin") {
        const filePath = path.join(ROOT_DIR, "local", "admin.html");
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        fs.createReadStream(filePath).pipe(res);
        return;
      }

      if (url.pathname === "/admin/export.csv") {
        const rows = getResponsesFromDb(dataDir, true);
        const cols = RESPONSES_COLUMNS;
        let csv = cols.join(",") + "\r\n";
        for (const row of rows) {
          csv += cols.map(c => escapeCsvField(row[c])).join(",") + "\r\n";
        }
        res.writeHead(200, {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="responses-export.csv"'
        });
        res.end(csv);
        return;
      }

      if (url.pathname === "/admin/export.json") {
        const rows = getResponsesFromDb(dataDir, true);
        const aiRows = getAiLogsFromDb(dataDir);
        res.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": 'attachment; filename="responses-export.json"'
        });
        res.end(JSON.stringify({ responses: rows, ai_log: aiRows }, null, 2));
        return;
      }

      if (url.pathname === "/api/kpis") {
        const includeSynthetic = url.searchParams.get("synthetic") === "1" || url.searchParams.get("synthetic") === "true";
        const versionParam = url.searchParams.get("version") || "2";
        const quizVersion = versionParam === "all" ? "all" : parseInt(versionParam, 10);
        const kpis = computeKPIs(dataDir, emulator.context, includeSynthetic, quizVersion);
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify(kpis));
        return;
      }

      if (url.pathname === "/api/submissions") {
        const dbPath = path.join(dataDir, "skill-compass.db");
        if (!fs.existsSync(dbPath)) {
          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: true, total: 0, submissions: [] }));
          return;
        }
        const db = new DatabaseSync(dbPath);
        try {
          const includeSynthetic = url.searchParams.get("synthetic") === "1" || url.searchParams.get("synthetic") === "true";
          const stream = url.searchParams.get("stream");
          const satisfaction = url.searchParams.get("satisfaction");
          const search = url.searchParams.get("search");
          const limit = Math.max(1, Math.min(100, parseInt(url.searchParams.get("limit") || "50", 10)));
          const offset = Math.max(0, parseInt(url.searchParams.get("offset") || "0", 10));

          const whereClauses = [];
          const params = [];

          if (!includeSynthetic) {
            whereClauses.push("is_synthetic = 0");
          }
          if (stream && stream !== "all") {
            whereClauses.push("(stream = ? OR subject_group = ?)");
            params.push(stream, stream);
          }
          if (satisfaction && satisfaction !== "all") {
            whereClauses.push("LOWER(feedback_satisfaction) = ?");
            params.push(satisfaction.toLowerCase());
          }
          if (search && search.trim()) {
            whereClauses.push("(submission_id LIKE ? OR top1_id LIKE ? OR student_question LIKE ? OR feedback_wished_course LIKE ?)");
            const sTerm = `%${search.trim()}%`;
            params.push(sTerm, sTerm, sTerm, sTerm);
          }

          const whereSql = whereClauses.length ? "WHERE " + whereClauses.join(" AND ") : "";
          const countStmt = db.prepare(`SELECT COUNT(*) AS total FROM responses ${whereSql};`);
          const countRes = countStmt.get(...params);
          const total = countRes ? countRes.total : 0;

          const selectStmt = db.prepare(`
            SELECT submission_id, submitted_at, stream, subject_group, district, device, duration_sec,
                   top1_id, top1_pct, top2_id, top2_pct, top3_id, top3_pct, spread, match_type,
                   feedback_satisfaction, feedback_wished_course, feedback_unaligned_interest,
                   student_question, counselor_answer, custom_other, feel_right, is_synthetic
            FROM responses ${whereSql}
            ORDER BY submitted_at DESC
            LIMIT ? OFFSET ?;
          `);
          const rows = selectStmt.all(...params, limit, offset);

          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: true, total, limit, offset, submissions: rows }));
        } catch (err) {
          res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        } finally {
          try { db.close(); } catch (e) {}
        }
        return;
      }

      if (url.pathname.startsWith("/api/submission/")) {
        const subId = url.pathname.slice("/api/submission/".length);
        const dbPath = path.join(dataDir, "skill-compass.db");
        if (!fs.existsSync(dbPath)) {
          res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: false, error: "not_found" }));
          return;
        }
        const db = new DatabaseSync(dbPath);
        try {
          const stmt = db.prepare("SELECT * FROM responses WHERE submission_id = ?;");
          const row = stmt.get(subId);
          if (!row) {
            res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
            res.end(JSON.stringify({ ok: false, error: "not_found" }));
            return;
          }

          const aiStmt = db.prepare("SELECT * FROM ai_log WHERE submission_id = ? ORDER BY logged_at ASC;");
          const aiRows = aiStmt.all(subId);

          const rankings = [];
          const catalogCourses = emulator.context.CATALOG.courses || {};
          const bvmMap = emulator.context.BVM_OFFERINGS.byCourse || {};
          for (const cid in catalogCourses) {
            const course = catalogCourses[cid];
            const rankScore = row[`rank_${cid}`] !== undefined ? row[`rank_${cid}`] : (row[`score_${cid}`] || 0);
            rankings.push({
              id: cid,
              name: course.name || cid,
              field: course.field || "",
              pct: rankScore,
              isBvm: !!bvmMap[cid]
            });
          }
          rankings.sort((a, b) => b.pct - a.pct);

          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: true, submission: row, rankings, aiLogs: aiRows }));
        } catch (err) {
          res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        } finally {
          try { db.close(); } catch (e) {}
        }
        return;
      }

      if (url.pathname === "/api/diagnostics") {
        const windowParam = url.searchParams.get("window") || "24h";
        const dbPath = path.join(dataDir, "skill-compass.db");
        if (!fs.existsSync(dbPath)) {
          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: true, window: windowParam, totalTested: 0, uxScore: 100, feedbackSummary: {}, errorsCount: 0 }));
          return;
        }
        const db = new DatabaseSync(dbPath);
        try {
          let cutoffIso = "1970-01-01T00:00:00.000Z";
          const nowMs = Date.now();
          if (windowParam === "1h") cutoffIso = new Date(nowMs - 3600 * 1000).toISOString();
          else if (windowParam === "24h") cutoffIso = new Date(nowMs - 24 * 3600 * 1000).toISOString();
          else if (windowParam === "7d") cutoffIso = new Date(nowMs - 7 * 24 * 3600 * 1000).toISOString();

          const respStmt = db.prepare("SELECT * FROM responses WHERE submitted_at >= ?;");
          const windowResponses = respStmt.all(cutoffIso);

          const aiStmt = db.prepare("SELECT * FROM ai_log WHERE logged_at >= ?;");
          const windowAiLogs = aiStmt.all(cutoffIso);

          let satisfied = 0;
          let partly = 0;
          let unaligned = 0;
          let validDurationCount = 0;
          let durations = [];

          for (const r of windowResponses) {
            const sat = (r.feedback_satisfaction || r.feel_right || "").toLowerCase();
            if (sat === "satisfied" || sat === "yes") satisfied++;
            else if (sat === "partly") partly++;
            else if (sat === "unaligned" || sat === "no") unaligned++;

            const dur = parseInt(r.duration_sec, 10);
            if (!isNaN(dur) && dur >= 15 && dur <= 3600) {
              durations.push(dur);
              if (dur >= 30 && dur <= 300) validDurationCount++;
            }
          }

          durations.sort((a, b) => a - b);
          const medianDuration = durations.length ? durations[Math.floor(durations.length / 2)] : 0;
          const totalFeed = satisfied + partly + unaligned;
          const satRate = totalFeed > 0 ? Math.round((satisfied / totalFeed) * 100) : 100;
          const uxScore = windowResponses.length > 0 ? Math.round((validDurationCount / windowResponses.length) * 100) : 100;

          const errorsCount = windowAiLogs.filter(a => a.status === "unavailable" || a.status === "breaker_daily" || a.status === "breaker_spend" || String(a.attempt_codes).includes("500") || String(a.attempt_codes).includes("503")).length;

          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({
            ok: true,
            window: windowParam,
            totalTested: windowResponses.length,
            uxScore,
            medianDuration,
            feedbackSummary: {
              satisfied,
              partly,
              unaligned,
              satisfactionIndex: satRate,
              totalFeedback: totalFeed
            },
            errorsCount,
            liveStatus: errorsCount > 5 ? "WARNING" : "HEALTHY"
          }));
        } catch (err) {
          res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        } finally {
          try { db.close(); } catch (e) {}
        }
        return;
      }

      if (url.pathname === "/api/principal-report") {
        const includeSynthetic = url.searchParams.get("synthetic") === "1";
        const responses = getResponsesFromDb(dataDir, includeSynthetic);
        const aiLogs = getAiLogsFromDb(dataDir);
        const report = generatePrincipalReport({ responses, aiLogs });
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: true, report }));
        return;
      }

      if (url.pathname === "/api/activity") {
        const dbPath = path.join(dataDir, "skill-compass.db");
        if (!fs.existsSync(dbPath)) {
          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: true, activities: [] }));
          return;
        }
        const db = new DatabaseSync(dbPath);
        try {
          const stmt = db.prepare(`
            SELECT submission_id, submitted_at, stream, subject_group, top1_id, top1_pct, match_type, district, student_question
            FROM responses
            ORDER BY submitted_at DESC
            LIMIT 10;
          `);
          const rows = stmt.all();
          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: true, activities: rows }));
        } catch (err) {
          res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        } finally {
          try { db.close(); } catch (e) {}
        }
        return;
      }

      if (url.pathname.startsWith("/assets/")) {
        const safePath = path.normalize(url.pathname).replace(/^(\.\.[\/\\])+/, "");
        const filePath = path.join(ROOT_DIR, safePath);
        if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
          const ext = path.extname(filePath).toLowerCase();
          const mimeTypes = {
            ".woff2": "font/woff2",
            ".woff": "font/woff",
            ".ttf": "font/ttf",
            ".svg": "image/svg+xml",
            ".png": "image/png",
            ".txt": "text/plain; charset=utf-8",
            ".css": "text/css; charset=utf-8"
          };
          res.writeHead(200, { "Content-Type": mimeTypes[ext] || "application/octet-stream" });
          fs.createReadStream(filePath).pipe(res);
          return;
        }
      }

      // 404 for unknown GET
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not Found");
      return;
    }

    if (req.method === "POST" && url.pathname.startsWith("/api/submission/") && url.pathname.endsWith("/note")) {
      const parts = url.pathname.split("/");
      const subId = parts[3];
      let body = "";
      req.on("data", chunk => { body += chunk; });
      req.on("end", () => {
        try {
          const payload = JSON.parse(body || "{}");
          const noteText = String(payload.note || "").slice(0, 1000);
          const dbPath = path.join(dataDir, "skill-compass.db");
          if (!fs.existsSync(dbPath)) {
            res.writeHead(404, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ ok: false, error: "not_found" }));
            return;
          }
          const db = new DatabaseSync(dbPath);
          try {
            try { db.exec("ALTER TABLE responses ADD COLUMN counselor_notes TEXT;"); } catch (e) {}
            const stmt = db.prepare("UPDATE responses SET counselor_notes = ? WHERE submission_id = ?;");
            stmt.run(noteText, subId);
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ ok: true, submission_id: subId, counselor_notes: noteText }));
          } finally {
            try { db.close(); } catch (e) {}
          }
        } catch (err) {
          res.writeHead(500, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        }
      });
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/admin/seed") {
      let body = "";
      req.on("data", chunk => { body += chunk; });
      req.on("end", () => {
        let count = 300;
        try {
          const parsed = JSON.parse(body || "{}");
          if (parsed.count && !isNaN(parsed.count)) count = Math.min(1000, Math.max(10, parseInt(parsed.count, 10)));
        } catch (e) {}

        const scriptPath = path.join(ROOT_DIR, "scripts", "seed-demo.mjs");
        cp.execFile(process.execPath, [scriptPath, "--n", String(count)], (error, stdout, stderr) => {
          if (error) {
            res.writeHead(500, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ ok: false, error: error.message, details: stderr }));
            return;
          }
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: true, count, output: stdout ? stdout.trim() : "" }));
        });
      });
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/admin/wipe-synthetic") {
      const dbPath = path.join(dataDir, "skill-compass.db");
      if (!fs.existsSync(dbPath)) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, deletedResponses: 0, deletedAiLogs: 0 }));
        return;
      }
      const db = new DatabaseSync(dbPath);
      try {
        const respStmt = db.prepare("DELETE FROM responses WHERE is_synthetic = 1;");
        const respRes = respStmt.run();
        let aiRes = { changes: 0 };
        try {
          const aiStmt = db.prepare("DELETE FROM ai_log WHERE is_synthetic = 1;");
          aiRes = aiStmt.run();
        } catch (e) {}
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, deletedResponses: respRes.changes || 0, deletedAiLogs: aiRes.changes || 0 }));
      } catch (err) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      } finally {
        try { db.close(); } catch (e) {}
      }
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/admin/import-csv") {
      let body = "";
      req.on("data", chunk => { body += chunk; });
      req.on("end", () => {
        try {
          const dbPath = path.join(dataDir, "skill-compass.db");
          if (!fs.existsSync(dbPath)) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ ok: false, error: "database_not_initialized" }));
            return;
          }
          const lines = body.split(/\r?\n/).filter(l => l.trim().length > 0);
          if (lines.length < 2) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ ok: false, error: "empty_or_no_header_csv" }));
            return;
          }
          const headers = lines[0].split(",").map(h => h.trim().replace(/^"|"$/g, ""));
          const db = new DatabaseSync(dbPath);
          let imported = 0;
          try {
            for (let i = 1; i < lines.length; i++) {
              const vals = [];
              let cur = "";
              let inQ = false;
              for (const ch of lines[i]) {
                if (ch === '"') inQ = !inQ;
                else if (ch === ',' && !inQ) { vals.push(cur); cur = ""; }
                else cur += ch;
              }
              vals.push(cur);
              const rowObj = {};
              headers.forEach((h, idx) => {
                rowObj[h] = vals[idx] ? vals[idx].replace(/^"|"$/g, "").replace(/""/g, '"') : null;
              });

              if (!rowObj.submission_id) {
                rowObj.submission_id = "import-" + Date.now() + "-" + i;
              }
              if (!rowObj.submitted_at) {
                rowObj.submitted_at = new Date().toISOString();
              }
              rowObj.is_synthetic = 1;

              const cols = Object.keys(rowObj).filter(k => RESPONSES_COLUMNS.includes(k) || k === 'counselor_notes');
              const placeholders = cols.map(() => "?").join(", ");
              const sql = `INSERT OR IGNORE INTO responses (${cols.join(", ")}) VALUES (${placeholders});`;
              db.prepare(sql).run(...cols.map(c => rowObj[c]));
              imported++;
            }
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ ok: true, imported }));
          } finally {
            try { db.close(); } catch (e) {}
          }
        } catch (err) {
          res.writeHead(500, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        }
      });
      return;
    }

    if (req.method === "POST" && url.pathname === "/exec") {
      let body = "";
      req.on("data", chunk => {
        body += chunk;
      });
      req.on("end", () => {
        try {
          const e = {
            postData: {
              contents: body,
              type: "text/plain"
            }
          };
          const output = emulator.doPost(e);
          const content = output.getContent();
          const mime = output.getMimeType() || "application/json";
          res.writeHead(200, { "Content-Type": `${mime}; charset=utf-8` });
          res.end(content);
        } catch (err) {
          console.error("Error in /exec:", err);
          res.writeHead(500, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: false, error: "internal_error", details: err.message }));
        }
      });
      return;
    }

    res.writeHead(405, { "Content-Type": "text/plain" });
    res.end("Method Not Allowed");
  });

  return {
    server,
    emulator,
    listen: function(cb) {
      server.listen(port, "127.0.0.1", cb);
    },
    close: function(cb) {
      server.close(cb);
    }
  };
}

if (require.main === module) {
  const PORT = process.env.PORT || 8787;
  const s = createServer(PORT);
  s.listen(() => {
    console.log(`BVM Skill Compass local emulator running on http://127.0.0.1:${PORT}`);
    console.log(`- Quiz:  http://127.0.0.1:${PORT}/`);
    console.log(`- Admin: http://127.0.0.1:${PORT}/admin`);
  });
}

module.exports = {
  buildEmulatorContext,
  computeKPIs,
  createServer
};
