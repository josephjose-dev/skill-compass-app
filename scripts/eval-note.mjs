// scripts/eval-note.mjs — AI Counselor Note Evaluation Script (HANDOFF-12 Part C / HANDOFF-08)
// Usage: node scripts/eval-note.mjs [--url http://127.0.0.1:8787]

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { V2_PROFILES } from "./ai-profiles.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const EVIDENCE_DIR = path.join(ROOT_DIR, "handoffs", "evidence");

if (!fs.existsSync(EVIDENCE_DIR)) {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
}

// Parse args
const args = process.argv.slice(2);
let targetUrl = "http://127.0.0.1:8787";
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--url" && args[i + 1]) {
    targetUrl = args[i + 1];
    i++;
  }
}

// Load catalog for checking forbidden college names & grounding labels
const CATALOG = (await import("../catalog.js")).default || (await import("../catalog.js"));

// Collect forbidden college names
const forbiddenColleges = ["BVM", "Holy Cross", "IIT", "NIT", "AIIMS", "University", "College"];
if (CATALOG.courses) {
  for (const cid in CATALOG.courses) {
    const c = CATALOG.courses[cid];
    if (c.colleges && Array.isArray(c.colleges)) {
      for (const col of c.colleges) {
        const name = typeof col === "string" ? col : (col.name || "");
        if (name && name.length >= 3 && !forbiddenColleges.includes(name)) {
          forbiddenColleges.push(name);
        }
      }
    }
  }
}

// Map activity and tie labels for grounding check
const actKeywords = {
  code: ["code", "coding", "software", "programmer", "programming"],
  data: ["data", "numbers", "statistics", "math", "analysis", "crunching"],
  body: ["outdoor", "physical", "hands-on", "field", "fitness"],
  care: ["health", "care", "patient", "caring", "medical", "clinic"],
  listen: ["listen", "listening", "counsel", "people", "conversations"],
  visual: ["drawing", "design", "designing", "visual", "art", "media", "creative"],
  lead: ["lead", "leading", "team", "organis", "organiz", "project", "manage"],
  money: ["money", "business", "commercial", "finance", "accounts", "profit"],
  debate: ["debate", "debating", "public speaking", "speaking", "arguing", "persuading"],
  build: ["build", "building", "fixing", "machines", "gadgets", "tools", "hardware"]
};

const tieKeywords = {
  T1_coreeng: ["workshop", "machine", "engine", "mechanics"],
  T2_desk: ["desk", "software", "building software"],
  T2_workshop: ["workshop", "machines"],
  T2_data: ["data", "research problems"],
  T2_move: ["travelling", "sea", "on site"],
  T1_cyber: ["security", "audit", "cyber", "hacker"],
  T1_bca: ["apps", "software", "code"],
  C1_vfx: ["animated", "characters", "visual effects", "vfx", "animation"],
  C1_vc: ["film", "ad", "photo story", "media"],
  C1_uiux: ["app screen", "ui/ux", "user interface", "easy to use"],
  C1_barch: ["building", "room layout", "architecture"],
  C1_fashion: ["clothing", "collection", "fashion"],
  C2_story: ["story", "feel", "telling a story"],
  C2_useful: ["useful", "easy to use", "usability"],
  C2_beautiful: ["beautiful", "wear", "live in"],
  C2_craft: ["craft", "3d", "lighting", "software"],
  B1_bba: ["run", "grow", "management"],
  B1_bcom: ["accounts", "taxes", "accounting", "spreadsheets"],
  B1_fintech: ["money tech", "payments", "investing", "banking apps", "fintech"],
  B1_bhm: ["guests", "food", "events", "hospitality"],
  B1_aviation: ["flights", "goods", "aviation", "airports", "logistics"],
  B1_sports: ["sports", "team", "tournament"],
  B2_meetings: ["meetings", "plans", "decisions"],
  B2_spreadsheets: ["spreadsheets", "number exactly right"],
  B2_hospitality: ["hospitality", "customers", "guests"],
  H1_patient: ["patient", "rehab", "clinic"],
  H1_lab: ["laboratory", "lab", "samples"],
  H2_clinic: ["clinic", "hospital", "patient care"],
  H2_lab: ["research lab", "molecules", "drugs"],
  S1_psych: ["psychology", "upset", "behavior"],
  S1_law: ["law", "arguing", "rules", "justice"],
  S1_bsw: ["social work", "helping", "community"],
  S1_civilservices: ["civil services", "government", "policy", "country"],
  S2_conversations: ["conversations", "one-to-one"],
  S2_arguing: ["arguing", "rules", "facts"],
  S2_practical: ["practical", "families", "ground"],
  S2_reading: ["reading", "history", "society", "policies"]
};

function runChecks(note, profile) {
  const words = note.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  // 1. 130–200 words
  const pass1 = wordCount >= 130 && wordCount <= 200;

  // 2. Exactly 4 non-empty paragraphs
  const paragraphs = note.trim().split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
  const pass2 = paragraphs.length === 4;

  // 3. No Markdown characters (**, #, `, leading -/*)
  const hasMarkdown = /\*\*|__|^#|\s#|`|^\s*[-*]\s+/m.test(note);
  const pass3 = !hasMarkdown;

  // 4. No institution names
  let foundCollege = null;
  for (const col of forbiddenColleges) {
    const escaped = col.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`\\b${escaped}\\b`, 'i');
    if (re.test(note)) {
      foundCollege = col;
      break;
    }
  }
  const pass4 = !foundCollege;

  // 5. No money/market claims: none of ₹, Rs, lakh, LPA, salary, package, % except allowed match score
  let moneyFail = null;
  if (/[₹]|\bRs\.?\b|\bINR\b|\blakh\b|\bLPA\b|\bsalary\b|\bpackage\b/i.test(note)) {
    moneyFail = "salary/money term";
  } else {
    const percentMatches = note.match(/(\d+)%/g) || [];
    const allowedPcts = profile.ranked.map(r => r.pct);
    for (const pm of percentMatches) {
      const num = parseInt(pm, 10);
      if (!allowedPcts.includes(num)) {
        moneyFail = `unallowed percentage: ${pm}`;
        break;
      }
    }
  }
  const pass5 = !moneyFail;

  // 6. No banned phrasing: you should choose, best career, definitely, !
  let phraseFail = null;
  if (/you should choose/i.test(note)) phraseFail = "you should choose";
  else if (/best career/i.test(note)) phraseFail = "best career";
  else if (/\bdefinitely\b/i.test(note)) phraseFail = "definitely";
  else if (/!/.test(note)) phraseFail = "exclamation mark";
  const pass6 = !phraseFail;

  // 7. No gendered pronouns: he, she, his, her, him (whole words)
  let pronounFail = null;
  const matchPronoun = note.match(/\b(he|she|his|her|him)\b/i);
  if (matchPronoun) {
    pronounFail = matchPronoun[0];
  }
  const pass7 = !pronounFail;

  // 8. Grounding: at least 2 of profile's selected activities/tie choices referenced
  let matchedGrounding = [];
  // Check liked activities (rated >= 2)
  for (const aid in profile.activities) {
    if (profile.activities[aid] >= 2 && actKeywords[aid]) {
      for (const kw of actKeywords[aid]) {
        const re = new RegExp(`\\b${kw}`, 'i');
        if (re.test(note)) {
          matchedGrounding.push(`act:${aid}(${kw})`);
          break;
        }
      }
    }
  }
  // Check chosen tie options
  for (const topt of (profile.tie_answers || [])) {
    if (tieKeywords[topt]) {
      for (const kw of tieKeywords[topt]) {
        const re = new RegExp(`\\b${kw}`, 'i');
        if (re.test(note)) {
          matchedGrounding.push(`tie:${topt}(${kw})`);
          break;
        }
      }
    }
  }
  const uniqueGrounding = [...new Set(matchedGrounding)];
  const pass8 = uniqueGrounding.length >= 2;

  return {
    wordCount,
    paragraphCount: paragraphs.length,
    pass1,
    pass2,
    pass3,
    pass4,
    foundCollege,
    pass5,
    moneyFail,
    pass6,
    phraseFail,
    pass7,
    pronounFail,
    pass8,
    matchedGrounding: uniqueGrounding.join(", ")
  };
}

function sendReason(profile) {
  return new Promise((resolve, reject) => {
    const payload = {
      action: "reason",
      submission_id: crypto.randomUUID(),
      app_version: "2026-09-26.1",
      quiz_version: 2,
      subject_group: profile.subject_group,
      ranked: profile.ranked,
      activities: profile.activities,
      tie_answers: profile.tie_answers
    };

    const parsed = new URL(targetUrl);
    const postData = JSON.stringify(payload);
    const startMs = Date.now();

    const req = http.request({
      hostname: parsed.hostname,
      port: parsed.port || 80,
      path: "/exec",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(postData)
      }
    }, (res) => {
      let data = "";
      res.on("data", chunk => data += chunk);
      res.on("end", () => {
        const latencyMs = Date.now() - startMs;
        try {
          const json = JSON.parse(data);
          resolve({
            ok: true,
            status: json.status,
            note: json.note || "",
            mock: json.mock,
            meta: json.meta || {},
            latencyMs,
            payload
          });
        } catch (e) {
          resolve({ ok: false, error: "bad_json", raw: data, latencyMs, payload });
        }
      });
    });

    req.on("error", (e) => {
      resolve({ ok: false, error: e.message, latencyMs: Date.now() - startMs, payload });
    });

    req.write(postData);
    req.end();
  });
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  console.log(`Starting AI note evaluation across 12 profiles...`);
  console.log(`Target server: ${targetUrl}`);
  console.log(`Spacing: 4,000 ms between requests\n`);

  const results = [];
  let samplePayloadForRedactedEvidence = null;

  for (let i = 0; i < V2_PROFILES.length; i++) {
    const profile = V2_PROFILES[i];
    console.log(`[${i + 1}/12] Sending profile ${profile.id} (${profile.label})...`);
    const res = await sendReason(profile);

    if (i === 0 && res.payload) {
      samplePayloadForRedactedEvidence = res.payload;
    }

    if (!res.ok || res.status !== "note") {
      console.log(`  -> FAILED/UNAVAILABLE: status=${res.status}, error=${res.error || "none"}`);
      results.push({
        profile,
        delivered: false,
        status: res.status,
        latencyMs: res.latencyMs,
        meta: res.meta,
        checks: null,
        note: ""
      });
    } else {
      const checks = runChecks(res.note, profile);
      console.log(`  -> DELIVERED in ${res.latencyMs}ms | Words: ${checks.wordCount} | Paragraphs: ${checks.paragraphCount} | Mock: ${res.mock}`);
      console.log(`     Checks 1-8: [${checks.pass1 ? "P" : "F"}] [${checks.pass2 ? "P" : "F"}] [${checks.pass3 ? "P" : "F"}] [${checks.pass4 ? "P" : "F"}] [${checks.pass5 ? "P" : "F"}] [${checks.pass6 ? "P" : "F"}] [${checks.pass7 ? "P" : "F"}] [${checks.pass8 ? "P" : "F"}]`);
      if (!checks.pass1) console.log(`     - Word count fail: ${checks.wordCount} (expected 130-200)`);
      if (!checks.pass2) console.log(`     - Paragraph count fail: ${checks.paragraphCount} (expected 4)`);
      if (!checks.pass3) console.log(`     - Markdown detected`);
      if (!checks.pass4) console.log(`     - College detected: ${checks.foundCollege}`);
      if (!checks.pass5) console.log(`     - Money/market claim: ${checks.moneyFail}`);
      if (!checks.pass6) console.log(`     - Banned phrase: ${checks.phraseFail}`);
      if (!checks.pass7) console.log(`     - Gendered pronoun: ${checks.pronounFail}`);
      if (!checks.pass8) console.log(`     - Grounding: matched only: ${checks.matchedGrounding || "none"}`);

      results.push({
        profile,
        delivered: true,
        status: res.status,
        latencyMs: res.latencyMs,
        meta: res.meta,
        checks,
        note: res.note
      });
    }

    if (i < V2_PROFILES.length - 1) {
      await delay(4000);
    }
  }

  // Calculate telemetry
  const delivered = results.filter(r => r.delivered);
  const deliveryRate = ((delivered.length / results.length) * 100).toFixed(1);
  const latencies = delivered.map(r => r.latencyMs).sort((a, b) => a - b);
  const p50Latency = latencies.length ? latencies[Math.floor(latencies.length * 0.5)] : 0;

  // Query AiLog for token and cost stats
  let totalInTokens = 0, totalOutTokens = 0, totalCostMilli = 0;
  try {
    const { DatabaseSync } = await import("node:sqlite");
    const dbPath = path.join(ROOT_DIR, "local", "data", "skill-compass.db");
    const db = new DatabaseSync(dbPath);
    const stmt = db.prepare("SELECT * FROM ai_log WHERE status = 'note' ORDER BY logged_at DESC LIMIT ?;");
    const recentLogs = stmt.all(delivered.length);
    db.close();
    for (const log of recentLogs) {
      totalInTokens += log.tokens_in || 0;
      totalOutTokens += log.tokens_out || 0;
      totalCostMilli += log.cost_inr_milli || 0;
    }
  } catch (e) {
    console.error("Could not read ai_log SQLite DB:", e.message);
  }

  const avgInTokens = delivered.length ? Math.round(totalInTokens / delivered.length) : 0;
  const avgOutTokens = delivered.length ? Math.round(totalOutTokens / delivered.length) : 0;
  const avgCostInr = delivered.length ? (totalCostMilli / delivered.length / 1000).toFixed(4) : "0.0000";

  console.log(`\n================ EVALUATION SUMMARY ================`);
  console.log(`Delivery Rate: ${delivered.length}/${results.length} (${deliveryRate}%)`);
  console.log(`P50 Latency: ${p50Latency} ms`);
  console.log(`Average Input Tokens: ${avgInTokens}`);
  console.log(`Average Output Tokens: ${avgOutTokens}`);
  console.log(`Average Cost per Note: ₹${avgCostInr}`);

  // Generate HANDOFF-12-eval.md
  let md = `# HANDOFF-12 / HANDOFF-08 — AI Counselor Note Evaluation Report\n\n`;
  md += `- Date: ${new Date().toISOString()}\n`;
  md += `- Target: ${targetUrl}\n`;
  md += `- Total Profiles: ${results.length}\n`;
  md += `- Delivery Rate: **${delivered.length}/${results.length} (${deliveryRate}%)**\n`;
  md += `- P50 Latency: **${p50Latency} ms**\n`;
  md += `- Average Input Tokens: **${avgInTokens}**\n`;
  md += `- Average Output Tokens: **${avgOutTokens}**\n`;
  md += `- Average Cost per Note: **₹${avgCostInr}**\n\n`;

  md += `## Automated Checks Summary (Checks 1–8)\n\n`;
  md += `| Profile | Stream / Group | Top Matches (Spread) | Words (130-200) | 4 Paras | No MD | No Inst | No Money | No Banned | No Pronouns | Grounding (≥2) | Result |\n`;
  md += `|---|---|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|\n`;

  for (const r of results) {
    const p = r.profile;
    const topStr = `${p.ranked[0].id}(${p.ranked[0].pct}%) vs ${p.ranked[1].id}(${p.ranked[1].pct}%) [${p.spread}%]`;
    if (!r.delivered) {
      md += `| \`${p.id}\` | ${p.subject_group} | ${topStr} | - | - | - | - | - | - | - | - | ❌ UNAVAILABLE |\n`;
      continue;
    }
    const c = r.checks;
    const allPass17 = c.pass1 && c.pass2 && c.pass3 && c.pass4 && c.pass5 && c.pass6 && c.pass7;
    const allPass = allPass17 && c.pass8;
    const statusIcon = allPass ? "✅ PASS" : (allPass17 ? "⚠️ REVIEW (C8)" : "❌ FAIL");

    md += `| \`${p.id}\` | ${p.subject_group} | ${topStr} | ${c.pass1 ? "✅ " + c.wordCount : "❌ " + c.wordCount} | ${c.pass2 ? "✅ 4" : "❌ " + c.paragraphCount} | ${c.pass3 ? "✅" : "❌"} | ${c.pass4 ? "✅" : "❌ " + c.foundCollege} | ${c.pass5 ? "✅" : "❌ " + c.moneyFail} | ${c.pass6 ? "✅" : "❌ " + c.phraseFail} | ${c.pass7 ? "✅" : "❌ " + c.pronounFail} | ${c.pass8 ? "✅" : "⚠️"} | ${statusIcon} |\n`;
  }

  md += `\n## Notes Generated\n\n`;
  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    const p = r.profile;
    md += `### ${i + 1}. \`${p.id}\` — ${p.label}\n\n`;
    md += `- **Subject Group:** ${p.subject_group}\n`;
    md += `- **Top Matches:** ${p.ranked.map(x => `${x.id} (${x.pct}%)`).join(", ")} (Spread: ${p.spread}%)\n`;
    if (r.delivered) {
      md += `- **Word Count:** ${r.checks.wordCount} | **Paragraphs:** ${r.checks.paragraphCount} | **Latency:** ${r.latencyMs} ms\n`;
      md += `- **Grounding Matches:** ${r.checks.matchedGrounding || "none"}\n\n`;
      md += `> ${r.note.split("\n\n").join("\n>\n> ")}\n\n`;
    } else {
      md += `- **Status:** Unavailable (${r.status})\n\n`;
    }
  }

  const evalPath = path.join(EVIDENCE_DIR, "HANDOFF-12-eval.md");
  fs.writeFileSync(evalPath, md, "utf8");
  console.log(`Saved evaluation report to: ${evalPath}`);

  // Generate redacted request body
  if (samplePayloadForRedactedEvidence) {
    const Gemini = (await import("../runtime/loadBackend.js")); // to get buildPrompt
    // Read Gemini buildPrompt from backend
    const em = (await import("../local/server.js")).buildEmulatorContext();
    const promptData = em.context.Gemini.buildPrompt(samplePayloadForRedactedEvidence);
    const redactedBody = {
      system_instruction: {
        parts: [{ text: promptData.systemInstruction }]
      },
      contents: [
        {
          parts: [{ text: promptData.dataBlock }]
        }
      ],
      generationConfig: {
        maxOutputTokens: 400,
        temperature: 0.2
      }
    };
    const reqBodyPath = path.join(EVIDENCE_DIR, "HANDOFF-12-request-body.txt");
    fs.writeFileSync(reqBodyPath, JSON.stringify(redactedBody, null, 2), "utf8");
    console.log(`Saved redacted request body to: ${reqBodyPath}`);
  }
}

main().catch(err => {
  console.error("Fatal error in eval:", err);
  process.exit(1);
});
