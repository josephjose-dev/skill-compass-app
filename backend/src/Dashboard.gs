// Dashboard.gs — Spreadsheet setup and KPI formulas for Director's Dashboard

function setupSpreadsheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. Responses tab (anonymous quiz submissions)
  var respSheet = ss.getSheetByName("Responses");
  if (!respSheet) {
    respSheet = ss.insertSheet("Responses", 0);
  }
  var respHeaders = [
    "submission_id", "submitted_at", "app_version", "kb_version", "stream",
    "district", "src", "device", "duration_sec",
    "interest_reading", "interest_numbers", "interest_science", "interest_tech",
    "interest_art", "interest_media", "interest_speak", "interest_people",
    "interest_biz", "interest_nature", "interest_service", "interest_research",
    "skill_logic", "skill_code", "skill_creative", "skill_comm", "skill_lead",
    "skill_empathy", "skill_bizsense", "skill_detail", "skill_curiosity",
    "scenario_0", "scenario_1", "scenario_2", "scenario_3", "scenario_4", "scenario_5",
    "score_aiml", "score_cyber", "score_bca", "score_stats", "score_coreeng",
    "score_bba", "score_bcom", "score_fintech", "score_vc", "score_vfx",
    "score_uiux", "score_barch", "score_fashion", "score_bsw", "score_psych",
    "score_law", "score_sports", "score_aviation", "score_marine", "score_bhm",
    "score_nutr", "score_med", "score_bpharm", "score_nursing", "score_bpt",
    "score_biotech", "score_puresci", "score_civilservices",
    "top1_id", "top1_pct", "top2_id", "top2_pct", "top3_id", "top3_pct",
    "spread", "match_type", "bvm_featured_ids", "ai_requested", "is_synthetic"
  ];
  if (respSheet.getLastRow() === 0) {
    respSheet.appendRow(respHeaders);
  }

  // 2. Contacts tab (P2 personal data, stored only if consent_report === true)
  var contactSheet = ss.getSheetByName("Contacts");
  if (!contactSheet) {
    contactSheet = ss.insertSheet("Contacts", 1);
  }
  var contactHeaders = [
    "Submission ID",
    "Student Name",
    "WhatsApp Phone",
    "District",
    "Consent Contact",
    "Consent Text Version",
    "Submitted At",
    "Outreach Status"
  ];
  if (contactSheet.getLastRow() === 0) {
    contactSheet.appendRow(contactHeaders);
  }

  // 3. AiLog tab (anonymous AI note attempts)
  var aiLogSheet = ss.getSheetByName("AiLog");
  if (!aiLogSheet) {
    aiLogSheet = ss.insertSheet("AiLog", 2);
  }
  var aiLogHeaders = [
    "logged_at", "submission_id", "status", "model_used", "attempts",
    "attempt_codes", "latency_ms", "tokens_in", "tokens_out", "tokens_think",
    "cost_inr_milli", "mode", "finish_reason"
  ];
  if (aiLogSheet.getLastRow() === 0) {
    aiLogSheet.appendRow(aiLogHeaders);
  }

  // 4. Director's Dashboard tab
  var dashName = "📊 Director's Dashboard";
  var dash = ss.getSheetByName(dashName);
  if (!dash) {
    dash = ss.insertSheet(dashName, 3);
  }

  dash.getRange("A1").setValue("BVM SKILL COMPASS — DIRECTOR DASHBOARD (v2)");
  dash.getRange("A3:B9").setValues([
    ["Total Submissions", "=COUNTA(Responses!B2:B)"],
    ["Direct BVM Matches", '=COUNTIF(Responses!K2:K, "DIRECT_BVM_MATCH")'],
    ["National Matches", '=COUNTIF(Responses!K2:K, "NATIONAL_MATCH")'],
    ["BVM Match Share", '=IF(B3>0, B4/B3, 0)'],
    ["Report Consent Rate", '=IF(B3>0, COUNTIF(Responses!N2:N, TRUE)/B3, 0)'],
    ["Admissions Contact Consent Rate", '=IF(B3>0, COUNTIF(Responses!O2:O, TRUE)/B3, 0)'],
    ["Ambiguity Rate (Spread <= 15)", '=IF(B3>0, COUNTIFS(Responses!F2:F, "<>", Responses!H2:H, "<>", Responses!F2:F - Responses!H2:H, "<=15")/B3, 0)']
  ]);

  // Stream split
  dash.getRange("A11:B14").setValues([
    ["Stream", "Count"],
    ["Science", '=COUNTIF(Responses!D2:D, "Science")'],
    ["Commerce", '=COUNTIF(Responses!D2:D, "Commerce")'],
    ["Humanities", '=COUNTIF(Responses!D2:D, "Humanities")']
  ]);

  // 28 Course Distribution Table
  var courseRows = [["Course ID", "Course Name", "Is BVM", "Top Match Count", "Share"]];
  var courseIds = Object.keys(CATALOG.courses);
  for (var i = 0; i < courseIds.length; i++) {
    var cId = courseIds[i];
    var cObj = CATALOG.courses[cId];
    var rowIdx = 17 + i;
    var isBvmOffered = (typeof BVM_OFFERINGS !== "undefined" && BVM_OFFERINGS.byCourse && BVM_OFFERINGS.byCourse[cId]) ? "YES" : "NO";
    courseRows.push([
      cId,
      cObj.name,
      isBvmOffered,
      '=COUNTIF(Responses!E2:E, "' + cId + '")',
      '=IF($B$3>0, D' + rowIdx + '/$B$3, 0)'
    ]);
  }
  dash.getRange(16, 1, courseRows.length, 5).setValues(courseRows);

  // AI Performance Section
  dash.getRange("A47").setValue("AI COUNSELOR NOTE PERFORMANCE");
  dash.getRange("A49:B56").setValues([
    ["Total AI Requests", "=COUNTA(AiLog!A2:A)"],
    ["Notes Delivered", '=COUNTIF(AiLog!C2:C, "note")'],
    ["Success Rate", '=IF(B49>0, B50/B49, 0)'],
    ["Fallbacks (>1 attempt)", '=COUNTIF(AiLog!E2:E, ">1")'],
    ["Fallback Rate", '=IF(B50>0, B52/B50, 0)'],
    ["Total Spend (INR)", '=SUM(AiLog!K2:K)/1000'],
    ["Avg Cost per Note (INR)", '=IF(B50>0, B54/B50, 0)'],
    ["Avg Latency (s)", '=IF(B50>0, AVERAGEIF(AiLog!C2:C, "note", AiLog!G2:G)/1000, 0)']
  ]);

  return { ok: true };
}
