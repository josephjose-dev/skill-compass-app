// Store.gs — Persistence, concurrency control, and rate limiting for Skill Compass

var Store = {
  /**
   * Processes a validated submit payload.
   * Handles rate-limiting, deduplication, locking, and dual-tab storage.
   */
  submit: function(validationResult) {
    if (validationResult.honeypot) {
      return { ok: true, honeypot: true };
    }

    var data = validationResult.data;
    var now = new Date();
    var cache = CacheService.getScriptCache();
    var props = PropertiesService.getScriptProperties();
    var env = props.getProperty("ENV") || "PROTOTYPE";

    // Auto-purge old demo rows older than 14 days when in DEMO environment
    if (env === "DEMO") {
      this.purgeOldDemoRows(now, 14);
    }

    // Server-side DEMO masking of contact fields
    if (env === "DEMO" && data.contact) {
      if (data.contact.name) {
        data.contact.name = this.maskName(data.contact.name);
      }
      if (data.contact.phone) {
        data.contact.phone = this.maskPhone(data.contact.phone);
      }
    }

    // 1. Rate Limiting (120 submissions per minute)
    var minuteKey = "rate_" + Utilities.formatDate(now, "Asia/Kolkata", "yyyyMMddHHmm");
    var currentRate = parseInt(cache.get(minuteKey) || "0", 10);
    if (currentRate >= CONFIG.RATE_LIMIT_PER_MINUTE) {
      return { ok: false, error: "rate_limited", retry: true };
    }
    cache.put(minuteKey, String(currentRate + 1), 120);

    // 2. Lock Acquisition
    var lock = LockService.getScriptLock();
    var hasLock = false;
    try {
      hasLock = lock.tryLock(CONFIG.LOCK_TIMEOUT_MS);
    } catch (e) {
      hasLock = false;
    }

    if (!hasLock) {
      return { ok: false, error: "busy", retry: true };
    }

    try {
      // 3. Deduplication (6 hours = 21600 seconds)
      var seenKey = "seen_" + data.submission_id;
      var contactSeenKey = "contact_seen_" + data.submission_id;

      if (cache.get(seenKey)) {
        var ssExisting = SpreadsheetApp.getActiveSpreadsheet();
        if (data.feedback_satisfaction || data.feedback_wished_course || data.feedback_unaligned_interest || data.student_question || data.counselor_answer || data.custom_other) {
          if (ssExisting && typeof ssExisting.updateResponseFeedback === "function") {
            ssExisting.updateResponseFeedback(data.submission_id, data);
          }
        }

        // If this submission now has consent and contact was not previously stored
        if (data.consent_report && data.contact && !cache.get(contactSeenKey)) {
          cache.put(contactSeenKey, "1", 21600);
          var ssExisting = SpreadsheetApp.getActiveSpreadsheet();
          var contactsSheetExisting = ssExisting.getSheetByName("Contacts");
          if (contactsSheetExisting) {
            var cRow = [
              data.submission_id,
              data.contact.name,
              data.contact.phone,
              data.contact.district,
              data.contact.consent_contact,
              data.contact.consent_text_version,
              now,
              data.contact.outreach_status
            ];
            contactsSheetExisting.appendRow(cRow);
          }

          // Update consent flags in Responses row
          var respSheetExisting = ssExisting.getSheetByName("Responses");
          if (respSheetExisting) {
            var range = respSheetExisting.getDataRange();
            var values = range.getValues();
            for (var r = 1; r < values.length; r++) {
              if (values[r][1] === data.submission_id) {
                values[r][13] = true;
                values[r][14] = data.consent_contact;
                respSheetExisting.getRange(r + 1, 1, 1, values[r].length).setValues([values[r]]);
                break;
              }
            }
          }
          return { ok: true, contact_added: true };
        }
        return { ok: true, duplicate: true };
      }
      cache.put(seenKey, "1", 21600);
      if (data.consent_report && data.contact) {
        cache.put(contactSeenKey, "1", 21600);
      }

      // 4. Persistence to Spreadsheet
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      var responsesSheet = ss.getSheetByName("Responses");
      if (!responsesSheet) {
        throw new Error("Responses sheet not found");
      }

      var submittedAt = now.toISOString ? now.toISOString() : Utilities.formatDate(now, "Asia/Kolkata", "yyyy-MM-dd'T'HH:mm:ssXXX");
      var serverMatchType = (typeof BVM_OFFERINGS !== "undefined" && BVM_OFFERINGS.byCourse && BVM_OFFERINGS.byCourse[data.top1_id])
        ? "DIRECT_BVM_MATCH"
        : "NATIONAL_MATCH";

      var courseKeys = [
        "aiml", "cyber", "bca", "stats", "coreeng", "bba", "bcom", "fintech",
        "vc", "vfx", "uiux", "barch", "fashion", "bsw", "psych", "law",
        "sports", "aviation", "marine", "bhm", "nutr", "med", "bpharm",
        "nursing", "bpt", "biotech", "puresci", "civilservices"
      ];
      var interestKeys = [
        "reading", "numbers", "science", "tech", "art", "media",
        "speak", "people", "biz", "nature", "service", "research"
      ];
      var skillKeys = [
        "logic", "code", "creative", "comm", "lead",
        "empathy", "bizsense", "detail", "curiosity"
      ];
      var activityKeys = [
        "code", "data", "body", "care", "listen",
        "visual", "lead", "money", "debate", "build",
        "acct", "host", "sport", "lab"
      ];

      var responsesRow = [
        data.submission_id,
        submittedAt,
        data.app_version,
        data.kb_version || "",
        data.quiz_version || 1,
        data.stream || "",
        data.subject_group || "",
        data.district || "",
        data.src || "",
        data.device || "desktop",
        data.duration_sec !== undefined ? data.duration_sec : null
      ];

      for (var ik = 0; ik < interestKeys.length; ik++) {
        var ikey = interestKeys[ik];
        responsesRow.push(data.interests && data.interests[ikey] !== undefined ? data.interests[ikey] : 0);
      }
      for (var sk = 0; sk < skillKeys.length; sk++) {
        var skey = skillKeys[sk];
        responsesRow.push(data.skills && data.skills[skey] !== undefined ? data.skills[skey] : 0);
      }
      for (var sc = 0; sc < 6; sc++) {
        responsesRow.push(data.scenario_answers && data.scenario_answers[sc] !== undefined ? data.scenario_answers[sc] : "");
      }
      for (var ck = 0; ck < courseKeys.length; ck++) {
        var ckey = courseKeys[ck];
        responsesRow.push(data.course_scores && data.course_scores[ckey] !== undefined ? data.course_scores[ckey] : 0);
      }

      for (var ak = 0; ak < activityKeys.length; ak++) {
        var akey = activityKeys[ak];
        responsesRow.push(data.activities && data.activities[akey] !== undefined && data.activities[akey] !== null ? data.activities[akey] : null);
      }

      var actJsonStr = data.activities_json
        ? (typeof data.activities_json === "string" ? data.activities_json : JSON.stringify(data.activities_json))
        : (data.activities ? JSON.stringify(data.activities) : "");
      responsesRow.push(actJsonStr);

      responsesRow.push(data.tie_answers ? (typeof data.tie_answers === "string" ? data.tie_answers : JSON.stringify(data.tie_answers)) : "");
      responsesRow.push(data.feel_right || "");

      for (var rk = 0; rk < courseKeys.length; rk++) {
        var rcid = courseKeys[rk];
        responsesRow.push(data.rankings && data.rankings[rcid] !== undefined ? data.rankings[rcid] : 0);
      }

      responsesRow.push(
        data.top1_id,
        data.top1_pct,
        data.top2_id || "",
        data.top2_pct || 0,
        data.top3_id || "",
        data.top3_pct || 0,
        data.spread !== undefined ? data.spread : (data.top1_pct - (data.top2_pct || 0)),
        serverMatchType,
        data.bvm_featured_ids || "",
        data.ai_requested ? 1 : 0,
        data.is_synthetic ? 1 : 0,
        data.feedback_satisfaction || "",
        data.feedback_wished_course || "",
        data.feedback_unaligned_interest || "",
        data.student_question || "",
        data.counselor_answer || "",
        data.custom_other || ""
      );

      responsesSheet.appendRow(responsesRow);

      // 5. Store Contact only if leadCapture feature is ON and consent_report === true
      var isLeadCaptureOn = !!(CONFIG.FEATURES && CONFIG.FEATURES.leadCapture);
      if (isLeadCaptureOn && data.consent_report && data.contact) {
        var contactsSheet = ss.getSheetByName("Contacts");
        if (contactsSheet) {
          var contactsRow = [
            data.submission_id,
            data.contact.name,
            data.contact.phone,
            data.contact.district,
            data.contact.consent_contact,
            data.contact.consent_text_version,
            submittedAt,
            data.contact.outreach_status
          ];
          contactsSheet.appendRow(contactsRow);
        }
      }

      return { ok: true };
    } finally {
      if (hasLock) {
        lock.releaseLock();
      }
    }
  },

  /**
   * Appends an anonymous AI counselor note attempt to the AiLog sheet.
   * Locked under script lock. Absolutely zero PII.
   */
  logAiAttempt: function(entry) {
    var lock = LockService.getScriptLock();
    var hasLock = false;
    try {
      hasLock = lock.tryLock(CONFIG.LOCK_TIMEOUT_MS);
    } catch (e) {
      hasLock = false;
    }

    try {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      var aiLogSheet = ss.getSheetByName("AiLog");
      if (!aiLogSheet) {
        aiLogSheet = ss.insertSheet("AiLog");
        aiLogSheet.appendRow([
          "logged_at", "submission_id", "status", "model_used", "attempts",
          "attempt_codes", "latency_ms", "tokens_in", "tokens_out", "tokens_think",
          "cost_inr_milli", "mode", "finish_reason", "prompt_version"
        ]);
      }

      var loggedAt = entry.logged_at;
      if (loggedAt instanceof Date) {
        loggedAt = loggedAt.toISOString ? loggedAt.toISOString() : Utilities.formatDate(loggedAt, "Asia/Kolkata", "yyyy-MM-dd'T'HH:mm:ssXXX");
      }

      var promptVer = entry.prompt_version || (typeof CONFIG !== "undefined" ? CONFIG.PROMPT_VERSION : "") || "";

      var row = [
        loggedAt || new Date().toISOString(),
        entry.submission_id || "",
        entry.status || "unavailable",
        entry.model_used || "",
        entry.attempts !== undefined ? entry.attempts : 0,
        entry.attempt_codes || "",
        entry.latency_ms !== undefined ? entry.latency_ms : 0,
        entry.tokens_in !== undefined ? entry.tokens_in : 0,
        entry.tokens_out !== undefined ? entry.tokens_out : 0,
        entry.tokens_think !== undefined ? entry.tokens_think : 0,
        entry.cost_inr_milli !== undefined ? entry.cost_inr_milli : 0,
        entry.mode || "mock",
        entry.finish_reason || "",
        promptVer
      ];

      aiLogSheet.appendRow(row);
      return { ok: true };
    } finally {
      if (hasLock) {
        lock.releaseLock();
      }
    }
  },

  /**
   * Masks student name into uppercase initials (e.g. "Arjun K. Nair" -> "A.K.N.")
   */
  maskName: function(name) {
    if (!name) return "";
    var parts = String(name).trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "";
    return parts.map(function(p) {
      var letter = p.replace(/[^a-zA-Z]/g, "").charAt(0);
      return (letter ? letter.toUpperCase() : p.charAt(0).toUpperCase()) + ".";
    }).join("");
  },

  /**
   * Masks phone to +91XXXXXX followed by last 4 digits (e.g. "+91XXXXXX1234")
   */
  maskPhone: function(phone) {
    if (!phone) return "";
    var digits = String(phone).replace(/\D/g, "");
    var last4 = digits.length >= 4 ? digits.slice(-4) : digits;
    return "+91XXXXXX" + last4;
  },

  /**
   * Purges Responses and Contacts rows older than cutoffDays (default 14 days)
   */
  purgeOldDemoRows: function(now, cutoffDays) {
    var cutoff = new Date((now || new Date()).getTime() - (cutoffDays || 14) * 24 * 60 * 60 * 1000);
    var cutoffIso = cutoff.toISOString ? cutoff.toISOString() : Utilities.formatDate(cutoff, "Asia/Kolkata", "yyyy-MM-dd'T'HH:mm:ssXXX");
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    var respSheet = ss.getSheetByName("Responses");
    if (respSheet) {
      if (typeof respSheet.deleteRowsOlderThan === "function") {
        respSheet.deleteRowsOlderThan(cutoffIso);
      } else {
        var range = respSheet.getDataRange();
        var values = range.getValues();
        for (var r = values.length - 1; r >= 1; r--) {
          var rowDate = values[r][1];
          if (rowDate && new Date(rowDate) < cutoff) {
            if (typeof respSheet.deleteRow === "function") {
              respSheet.deleteRow(r + 1);
            }
          }
        }
      }
    }

    var contactSheet = ss.getSheetByName("Contacts");
    if (contactSheet) {
      if (typeof contactSheet.deleteRowsOlderThan === "function") {
        contactSheet.deleteRowsOlderThan(cutoffIso);
      } else {
        var cRange = contactSheet.getDataRange();
        var cValues = cRange.getValues();
        for (var cr = cValues.length - 1; cr >= 1; cr--) {
          var cDate = cValues[cr][6];
          if (cDate && new Date(cDate) < cutoff) {
            if (typeof contactSheet.deleteRow === "function") {
              contactSheet.deleteRow(cr + 1);
            }
          }
        }
      }
    }
  }
};
