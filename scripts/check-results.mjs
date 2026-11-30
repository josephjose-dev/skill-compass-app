// scripts/check-results.mjs — Inspect recent live production submissions from /admin/export.csv
const res = await fetch(`${process.env.SITE_URL}/admin/export.csv`);
const text = await res.text();

function parseCSV(csvText) {
  const lines = csvText.trim().split("\n");
  const parseLine = l => {
    const row = [];
    let inQuotes = false, cur = "";
    for (let i = 0; i < l.length; i++) {
      const c = l[i];
      if (c === '"') {
        if (inQuotes && l[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (c === "," && !inQuotes) {
        row.push(cur);
        cur = "";
      } else {
        cur += c;
      }
    }
    row.push(cur);
    return row;
  };

  const headers = parseLine(lines[0]).map(h => h.trim());
  return lines.slice(1).map(line => {
    const vals = parseLine(line);
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = vals[i] !== undefined ? vals[i].trim() : "";
    });
    return obj;
  });
}

const rows = parseCSV(text);
const nonSynthetic = rows.filter(r => r.is_synthetic !== "1");
console.log(`Total rows in database: ${rows.length} (Non-synthetic: ${nonSynthetic.length})`);

console.log("\n========================================================");
console.log("LAST 6 REAL / RECENT SUBMISSIONS (PROD):");
console.log("========================================================");

const recent = rows.slice(-6);
recent.forEach((r, idx) => {
  console.log(`\n[${idx + 1}] ID: ${r.submission_id}`);
  console.log(`    Date: ${r.submitted_at} | Quiz Ver: ${r.quiz_version} | App Ver: ${r.app_version}`);
  console.log(`    Group: ${r.subject_group} (${r.stream}) | District: ${r.district || 'Not given'} | Device: ${r.device} | Duration: ${r.duration_sec}s`);
  console.log(`    Top 1: ${r.top1_id} (${r.top1_pct}%)`);
  console.log(`    Top 2: ${r.top2_id} (${r.top2_pct}%)`);
  console.log(`    Top 3: ${r.top3_id} (${r.top3_pct}%)`);
  console.log(`    Spread: ${r.spread}% | Match Type: ${r.match_type} | AI Requested: ${r.ai_requested}`);
  console.log(`    BVM Featured: ${r.bvm_featured_ids || 'None'}`);
  console.log(`    Feel Right Feedback: "${r.feel_right || 'No response'}"`);
  console.log(`    Activities JSON: ${r.activities_json}`);
  console.log(`    Tie Answers: ${r.tie_answers}`);
});
