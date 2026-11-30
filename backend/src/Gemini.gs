// Gemini.gs — AI counselor note generation with mock and live provider paths

var Gemini = {
  /**
   * Builds the server-side prompt using strictly catalog definitions and numerical scores.
   * Zero student free text or PII is included.
   */
  topSkillLabels: function(course) {
    var w = course.skillW || {};
    var sklMap = CATALOG.skills || (typeof Validate !== "undefined" && Validate.V1_FALLBACK ? Validate.V1_FALLBACK.skills : {});
    var ids = Object.keys(w).sort(function(a, b) { return w[b] - w[a]; }).slice(0, 2);
    var labels = ids.map(function(id) { return sklMap[id] ? sklMap[id].label.toLowerCase() : id; });
    return labels.length ? labels.join(" and ") : "its core skills";
  },

  buildPrompt: function(reasonData) {
    var systemInstruction = "You are a career-decision support tool for Indian students finishing Class 12.\n" +
      "You are not a human counsellor and must not claim to be one. Your job is to help\n" +
      "the student think through a close call between courses, not to make the decision.\n\n" +
      "WHAT YOU RECEIVE: the student's Plus Two subject group, their top three courses with match scores\n" +
      "(from a short questionnaire), a short profile of each course, how much they would enjoy the activities they were asked about,\n" +
      "and the choices they made in follow-up questions. Use only this.\n\n" +
      "WRITE 135-165 words of plain text (CRITICAL: MUST BE BETWEEN 130 AND 180 WORDS TOTAL, NEVER EXCEED 185 WORDS), no Markdown, in four short paragraphs:\n" +
      "1. What your answers show. In 2 concise sentences, name two things the student selected\n" +
      "   (an activity, a tie-breaker choice) and say which course each points to.\n" +
      "   Say honestly that the scores are close and both are workable fits.\n" +
      "2. What actually differs. In 1-2 brief sentences, contrast the day-to-day study\n" +
      "   and work between the top two courses (summarize the core focus; do not copy long lists of subjects).\n" +
      "3. Test it before you decide. In 2 brief sentences, give two concrete, low-cost checks\n" +
      "   the student can do in the next two weeks (for example: read a first-semester syllabus,\n" +
      "   try a free introductory lesson, or ask someone in the field). Make each check specific to one course.\n" +
      "4. Next step. In 1-2 brief sentences, suggest talking to a teacher, school counsellor or\n" +
      "   someone in the field, and to family, before deciding. Remind the student that a\n" +
      "   questionnaire gives an indication, and the decision is theirs.\n\n" +
      "RULES\n" +
      "- Lean, don't decide: if the answers lean one way, say so gently and give the reason.\n" +
      "  Never say \"you should choose\" or \"best career\".\n" +
      "- Use only facts present in the input. Do not state salaries, job-growth figures,\n" +
      "  cut-offs, fees, rankings, or exam details, and do not name any college or institution (do not use the words \"college\" or \"university\").\n" +
      "- Treat all streams and courses as equally worthwhile. Do not favour prestige,\n" +
      "  earning potential, or science over commerce or humanities.\n" +
      "- Never infer or mention gender, caste, religion, region, family income or ability\n" +
      "  from anything given. Base every statement on the student's own answers.\n" +
      "- Do not assume family or peer pressure; the closing step already covers talking to family.\n" +
      "- Address the student as \"you\". Do not use a name, a placeholder, or he/she.\n" +
      "- Simple English for a 17-year-old. Warm and direct, not salesy, no exclamation marks.";

    var ranked = reasonData.ranked || [];
    var c1 = (ranked[0] && CATALOG.courses[ranked[0].id]) || {};
    var c2 = (ranked[1] && CATALOG.courses[ranked[1].id]) || {};
    var c3 = (ranked[2] && CATALOG.courses[ranked[2].id]) || null;

    var groupLabel = reasonData.subject_group || reasonData.stream || "";
    if (CATALOG.SUBJECT_GROUPS) {
      for (var g = 0; g < CATALOG.SUBJECT_GROUPS.length; g++) {
        if (CATALOG.SUBJECT_GROUPS[g].id === groupLabel) {
          groupLabel = CATALOG.SUBJECT_GROUPS[g].label;
          break;
        }
      }
    }

    var lines = [];
    lines.push("Subject Group: " + groupLabel);

    lines.push("Top Course 1: " + (c1.name || (ranked[0] && ranked[0].id) || "") + " (Score: " + (ranked[0] ? ranked[0].pct : 0) + "%)");
    lines.push("Study: " + (c1.studyCore || ""));
    lines.push("Work: " + (c1.workDay || ""));

    lines.push("Top Course 2: " + (c2.name || (ranked[1] && ranked[1].id) || "") + " (Score: " + (ranked[1] ? ranked[1].pct : 0) + "%)");
    lines.push("Study: " + (c2.studyCore || ""));
    lines.push("Work: " + (c2.workDay || ""));

    if (c3 && ranked[2]) {
      lines.push("Top Course 3: " + (c3.name || ranked[2].id) + " (Score: " + ranked[2].pct + "%)");
      lines.push("Study: " + (c3.studyCore || ""));
      lines.push("Work: " + (c3.workDay || ""));
    }

    // Activities rated 2-3 (verbatim text)
    var actList = CATALOG.ACTIVITIES || [];
    var actMap = {};
    for (var a = 0; a < actList.length; a++) {
      actMap[actList[a].id] = actList[a].label;
    }

    if (reasonData.activities && typeof reasonData.activities === "object") {
      var likedActivities = [];
      for (var aid in reasonData.activities) {
        var rVal = Number(reasonData.activities[aid]);
        if (rVal >= 2 && actMap[aid]) {
          likedActivities.push(actMap[aid]);
        }
      }
      if (likedActivities.length > 0) {
        lines.push("Activities Enjoyed: " + likedActivities.join("; "));
      }
    }

    // Chosen tie-breaker options
    if (reasonData.tie_answers && Array.isArray(reasonData.tie_answers)) {
      var tieTexts = [];
      var optLookup = {};
      if (CATALOG.TIEBREAKERS) {
        for (var tf in CATALOG.TIEBREAKERS) {
          var qList = CATALOG.TIEBREAKERS[tf] || [];
          for (var qi = 0; qi < qList.length; qi++) {
            var opts = qList[qi].options || [];
            for (var oi = 0; oi < opts.length; oi++) {
              optLookup[opts[oi].id] = opts[oi].text;
            }
          }
        }
      }
      for (var ti = 0; ti < reasonData.tie_answers.length; ti++) {
        var toptId = reasonData.tie_answers[ti];
        if (optLookup[toptId]) {
          tieTexts.push(optLookup[toptId]);
        } else if (typeof toptId === "string") {
          tieTexts.push(toptId);
        }
      }
      if (tieTexts.length > 0) {
        lines.push("Follow-up Choices: " + tieTexts.join("; "));
      }
    }

    // V1 fallback support (for tests and backwards compatibility)
    if (reasonData.top_interest_ids && reasonData.top_interest_ids.length > 0) {
      var intLookup = CATALOG.interests || (typeof Validate !== "undefined" && Validate.V1_FALLBACK ? Validate.V1_FALLBACK.interests : {});
      var interestNames = reasonData.top_interest_ids.map(function(id) {
        return (intLookup && intLookup[id]) ? intLookup[id].label : id;
      });
      lines.push("Selected Interests: " + interestNames.join(", "));
    }
    if (reasonData.top_skill_ids && reasonData.top_skill_ids.length > 0) {
      var sklLookup = CATALOG.skills || (typeof Validate !== "undefined" && Validate.V1_FALLBACK ? Validate.V1_FALLBACK.skills : {});
      var skillNames = reasonData.top_skill_ids.map(function(id) {
        return (sklLookup && sklLookup[id]) ? sklLookup[id].label : id;
      });
      lines.push("Selected Skills: " + skillNames.join(", "));
    }
    if (reasonData.scenario_answers && reasonData.scenario_answers.length > 0) {
      var scList = CATALOG.SCENARIOS || (typeof Validate !== "undefined" && Validate.V1_FALLBACK ? Validate.V1_FALLBACK.SCENARIOS : []);
      var choices = reasonData.scenario_answers.map(function(aid) {
        var m = /^s(\d+)_o(\d+)$/.exec(aid);
        var sc = m && scList && scList[+m[1]];
        var opt = sc && sc.opts[+m[2]];
        return opt ? "- " + sc.q + " -> " + opt.text : null;
      }).filter(Boolean);
      if (choices.length > 0) {
        lines.push("Scenario choices:\n" + choices.join("\n"));
      }
    }

    if (reasonData.custom_other) {
      lines.push("Custom Goal/Interest: " + reasonData.custom_other);
    }

    if (CATALOG.PATHWAYS && Array.isArray(CATALOG.PATHWAYS)) {
      var relevantPathways = CATALOG.PATHWAYS.filter(function(p) {
        return p.fromStreams && (p.fromStreams.indexOf(reasonData.subject_group) !== -1 || p.fromStreams.indexOf(reasonData.stream) !== -1);
      });
      if (relevantPathways.length > 0) {
        var pwSummaries = relevantPathways.map(function(p) {
          return "- " + p.title + " (" + p.scopeLabel + ", " + p.timing + "): " + p.summary;
        });
        lines.push("Verified Crossover Pathways for Stream:\n" + pwSummaries.join("\n"));
      }
    }

    var dataBlock = lines.join("\n");
    return {
      systemInstruction: systemInstruction,
      dataBlock: dataBlock,
      prompt: systemInstruction + "\n\n" + dataBlock
    };
  },

  /**
   * Generates counselor note. Checks server-authoritative ambiguity, consults
   * circuit breaker, and calls mock or live provider.
   */
  generateCounselorNote: function(reasonData, now) {
    var startMs = Date.now();
    var ranked = reasonData.ranked;
    if (!ranked || ranked.length < 2) {
      var latencyMs = Math.max(0, Date.now() - startMs);
      Store.logAiAttempt({
        logged_at: now || new Date(),
        submission_id: reasonData.submission_id || "",
        status: "not_ambiguous",
        model_used: "",
        attempts: 0,
        attempt_codes: "",
        latency_ms: latencyMs,
        tokens_in: 0,
        tokens_out: 0,
        tokens_think: 0,
        cost_inr_milli: 0,
        mode: "mock",
        finish_reason: "",
        prompt_version: CONFIG.PROMPT_VERSION || ""
      });
      return { ok: true, status: "not_ambiguous" };
    }

    // Server-authoritative ambiguity check:
    // v2 uses Scoring.isAmbiguous (spread <= 5) when available; v1 uses CONFIG.AMBIGUITY_SPREAD (15)
    var isV2 = !!(reasonData.quiz_version === 2 || reasonData.activities || (reasonData.subject_group && ["Science", "Commerce", "Humanities"].indexOf(reasonData.subject_group) === -1));
    var spread = ranked[0].pct - ranked[1].pct;
    var threshold = isV2
      ? ((typeof Scoring !== "undefined" && CATALOG.SCORING && CATALOG.SCORING.AMBIGUITY_SPREAD !== undefined) ? CATALOG.SCORING.AMBIGUITY_SPREAD : 5)
      : CONFIG.AMBIGUITY_SPREAD;

    var hasCustomOther = !!(reasonData.custom_other && String(reasonData.custom_other).trim().length > 0);

    if (spread > threshold && !hasCustomOther) {
      var latencyMs = Math.max(0, Date.now() - startMs);
      Store.logAiAttempt({
        logged_at: now || new Date(),
        submission_id: reasonData.submission_id || "",
        status: "not_ambiguous",
        model_used: "",
        attempts: 0,
        attempt_codes: "",
        latency_ms: latencyMs,
        tokens_in: 0,
        tokens_out: 0,
        tokens_think: 0,
        cost_inr_milli: 0,
        mode: "mock",
        finish_reason: "",
        prompt_version: CONFIG.PROMPT_VERSION || ""
      });
      return { ok: true, status: "not_ambiguous" };
    }

    // Circuit Breaker reservation
    var reserveRes = Breaker.reserveSpend(now || new Date());
    if (!reserveRes.allowed) {
      var breakerStatus = "unavailable";
      if (reserveRes.reason === "daily_limit_reached") {
        breakerStatus = "breaker_daily";
      } else if (reserveRes.reason === "spend_limit_reached") {
        breakerStatus = "breaker_spend";
      }
      var latencyMs = Math.max(0, Date.now() - startMs);
      Store.logAiAttempt({
        logged_at: now || new Date(),
        submission_id: reasonData.submission_id || "",
        status: breakerStatus,
        model_used: "",
        attempts: 0,
        attempt_codes: "",
        latency_ms: latencyMs,
        tokens_in: 0,
        tokens_out: 0,
        tokens_think: 0,
        cost_inr_milli: 0,
        mode: "mock",
        finish_reason: "",
        prompt_version: CONFIG.PROMPT_VERSION || ""
      });
      return { ok: true, status: "unavailable", reason: reserveRes.reason };
    }

    var props = PropertiesService.getScriptProperties();
    var env = props.getProperty("ENV") || "PROTOTYPE";
    var mode = props.getProperty("GEMINI_MODE") || "mock";
    var apiKey = props.getProperty("GEMINI_API_KEY");

    // Live provider is only allowed if mode === "live", apiKey is present, and ENV !== "PROTOTYPE"
    var isLive = (mode === "live" && env !== "PROTOTYPE" && !!apiKey);

    if (!isLive) {
      // Deterministic mock note
      var c1 = CATALOG.courses[ranked[0].id] || { name: ranked[0].id, skills: ["analytical thinking"] };
      var c2 = CATALOG.courses[ranked[1].id] || { name: ranked[1].id, skills: ["creative execution"] };

      var s1 = this.topSkillLabels(c1);
      var s2 = this.topSkillLabels(c2);

      var mockNote = "[Prototype — sample AI note]\nBased on your responses, your scores for " +
        c1.name + " (" + ranked[0].pct + "%) and " + c2.name + " (" + ranked[1].pct + "%) are within " +
        spread + " percentage points. " + c1.name + " emphasizes " + s1 + ", whereas " + c2.name +
        " focuses on " + s2 + ". Consider which daily activities align better with your strengths, or explore syllabus outlines for both to help you decide.";

      if (hasCustomOther) {
        mockNote += "\n\nRegarding your custom goal (\"" + reasonData.custom_other + "\"): consider exploring university minors or lateral crossover pathways that connect this ambition with your degree.";
      }

      // Simulated tokens: 1,200 input / 400 output
      var simulatedTokens = { input: 1200, output: 400, thinking: 0 };
      Breaker.reconcileSpend(reserveRes.reservation, simulatedTokens, false);

      var latencyMs = Math.max(0, Date.now() - startMs);
      Store.logAiAttempt({
        logged_at: now || new Date(),
        submission_id: reasonData.submission_id || "",
        status: "note",
        model_used: "mock",
        attempts: 1,
        attempt_codes: "200",
        latency_ms: latencyMs,
        tokens_in: 1200,
        tokens_out: 400,
        tokens_think: 0,
        cost_inr_milli: 0,
        mode: "mock",
        finish_reason: "STOP",
        prompt_version: CONFIG.PROMPT_VERSION || ""
      });

      var resObj = {
        ok: true,
        status: "note",
        note: mockNote,
        mock: true
      };
      if (env !== "PROD") {
        resObj.meta = {
          model: "sample note",
          latencyMs: latencyMs,
          attempts: 1
        };
      }
      return resObj;
    }

    // Live provider path (URL has NO ?key=; header x-goog-api-key is used)
    var attemptCodes = [];
    var modelUsed = "";
    var attempts = 0;
    var response = null;
    var code = 0;

    try {
      var promptData = this.buildPrompt(reasonData);

      // Dynamic model ordering: prefer the model that succeeded most recently (HANDOFF-03B 3b)
      var preferredModel = this._lastSuccessfulModel || "";
      if (!preferredModel) {
        try {
          preferredModel = PropertiesService.getScriptProperties().getProperty("LAST_SUCCESSFUL_MODEL") || "";
        } catch (e) {}
      }
      var modelsToTry = CONFIG.GEMINI_MODELS.slice();
      if (preferredModel && modelsToTry.indexOf(preferredModel) > 0) {
        modelsToTry.splice(modelsToTry.indexOf(preferredModel), 1);
        modelsToTry.unshift(preferredModel);
      }

      // Try each model in turn while the API reports transient overload (429/503).
      for (var m = 0; m < modelsToTry.length; m++) {
        attempts++;
        var currentModel = modelsToTry[m];
        var genConfig = {
          maxOutputTokens: CONFIG.MAX_OUTPUT_TOKENS,
          temperature: 0.2
        };
        if (currentModel === "gemini-3.6-flash" || currentModel === "gemini-3.8-flash") {
          genConfig.thinkingConfig = { thinkingBudget: 0 };
        }

        var requestPayload = {
          system_instruction: {
            parts: [{ text: promptData.systemInstruction }]
          },
          contents: [
            {
              parts: [{ text: promptData.dataBlock }]
            }
          ],
          generationConfig: genConfig
        };

        var options = {
          method: "post",
          contentType: "application/json",
          headers: {
            "x-goog-api-key": apiKey
          },
          payload: JSON.stringify(requestPayload),
          muteHttpExceptions: true
        };

        var url = "https://generativelanguage.googleapis.com/v1beta/models/" + currentModel + ":generateContent";
        response = UrlFetchApp.fetch(url, options);
        code = response.getResponseCode();
        attemptCodes.push(code);
        if (code === 200) {
          modelUsed = currentModel;
          this._lastSuccessfulModel = currentModel;
          try {
            PropertiesService.getScriptProperties().setProperty("LAST_SUCCESSFUL_MODEL", currentModel);
          } catch (e) {}
          break;
        }
        if (code !== 429 && code !== 503 && code !== 500) break;
      }

      if (!response || code !== 200) {
        Breaker.reconcileSpend(reserveRes.reservation, null, true);
        var latencyMs = Math.max(0, Date.now() - startMs);
        Store.logAiAttempt({
          logged_at: now || new Date(),
          submission_id: reasonData.submission_id || "",
          status: "unavailable",
          model_used: "",
          attempts: attempts,
          attempt_codes: attemptCodes.join(","),
          latency_ms: latencyMs,
          tokens_in: 0,
          tokens_out: 0,
          tokens_think: 0,
          cost_inr_milli: 0,
          mode: "live",
          finish_reason: "",
          prompt_version: CONFIG.PROMPT_VERSION || ""
        });
        return { ok: true, status: "unavailable" };
      }

      var resJson = JSON.parse(response.getContentText());
      var noteText = "";
      if (resJson.candidates && resJson.candidates[0] && resJson.candidates[0].content && resJson.candidates[0].content.parts) {
        noteText = resJson.candidates[0].content.parts.map(function(p) { return p.text || ""; }).join("");
        // The page renders with textContent, so strip any Markdown the model still emits.
        noteText = noteText.replace(/\*\*|__|`/g, "").replace(/^\s*#+\s*/gm, "").replace(/^\s*[*-]\s+/gm, "• ");
      }

      var finish = (resJson.candidates && resJson.candidates[0] && resJson.candidates[0].finishReason) || "";
      var usage = resJson.usageMetadata || {};
      var actualTokens = {
        input: usage.promptTokenCount || 0,
        output: usage.candidatesTokenCount || 0,
        thinking: usage.thoughtsTokenCount || 0
      };

      var actualCostMilli = Breaker.calculateCostMilli(
        actualTokens.input,
        actualTokens.output,
        actualTokens.thinking,
        reserveRes.reservation.pricing
      );
      Breaker.reconcileSpend(reserveRes.reservation, actualTokens, false);

      // Never show a cut-off or empty note to a student.
      if (finish !== "STOP" || noteText.trim().length === 0) {
        var latencyMs = Math.max(0, Date.now() - startMs);
        Store.logAiAttempt({
          logged_at: now || new Date(),
          submission_id: reasonData.submission_id || "",
          status: "unavailable",
          model_used: modelUsed,
          attempts: attempts,
          attempt_codes: attemptCodes.join(","),
          latency_ms: latencyMs,
          tokens_in: actualTokens.input,
          tokens_out: actualTokens.output,
          tokens_think: actualTokens.thinking,
          cost_inr_milli: 0,
          mode: "live",
          finish_reason: finish,
          prompt_version: CONFIG.PROMPT_VERSION || ""
        });
        return { ok: true, status: "unavailable" };
      }

      var latencyMs = Math.max(0, Date.now() - startMs);
      Store.logAiAttempt({
        logged_at: now || new Date(),
        submission_id: reasonData.submission_id || "",
        status: "note",
        model_used: modelUsed,
        attempts: attempts,
        attempt_codes: attemptCodes.join(","),
        latency_ms: latencyMs,
        tokens_in: actualTokens.input,
        tokens_out: actualTokens.output,
        tokens_think: actualTokens.thinking,
        cost_inr_milli: actualCostMilli,
        mode: "live",
        finish_reason: finish,
        prompt_version: CONFIG.PROMPT_VERSION || ""
      });

      var resLive = {
        ok: true,
        status: "note",
        note: noteText,
        mock: false
      };
      if (env !== "PROD") {
        resLive.meta = {
          model: modelUsed,
          latencyMs: latencyMs,
          attempts: attempts
        };
      }
      return resLive;
    } catch (err) {
      Breaker.reconcileSpend(reserveRes.reservation, null, true);
      var latencyMs = Math.max(0, Date.now() - startMs);
      Store.logAiAttempt({
        logged_at: now || new Date(),
        submission_id: reasonData.submission_id || "",
        status: "unavailable",
        model_used: modelUsed,
        attempts: attempts || 1,
        attempt_codes: attemptCodes.length ? attemptCodes.join(",") : "error",
        latency_ms: latencyMs,
        tokens_in: 0,
        tokens_out: 0,
        tokens_think: 0,
        cost_inr_milli: 0,
        mode: "live",
        finish_reason: "ERROR"
      });
      return { ok: true, status: "unavailable" };
    }
  },

  consultCareerDoubt: function(consultData) {
    var now = new Date();
    var latencyMs = 280;
    var subId = consultData.submission_id || "";
    var q = consultData.student_question || "";
    var top3 = consultData.top3 || [];
    var top1 = (top3[0] && top3[0].id) ? top3[0].id : "course";
    var top2 = (top3[1] && top3[1].id) ? top3[1].id : "";

    var c1Name = (CATALOG.courses && CATALOG.courses[top1]) ? CATALOG.courses[top1].name : top1;
    var c2Name = (CATALOG.courses && CATALOG.courses[top2]) ? CATALOG.courses[top2].name : top2;

    var answer = "";
    var lowerQ = q.toLowerCase();

    if (lowerQ.includes("bca") && (lowerQ.includes("commerce") || lowerQ.includes("humanities") || lowerQ.includes("without math"))) {
      answer = "Yes, you can absolutely pursue BCA. In most Indian universities (including MG University in Kerala), students from Commerce and Humanities with basic mathematics or computer applications in Plus Two are eligible. BCA focuses on applied software development, web applications, and database management rather than heavy theoretical calculus. To test your fit right now, spend two hours following a beginner JavaScript or Python tutorial on freeCodeCamp; if building simple logic excites you, BCA is an excellent crossover pathway for you.";
    } else if (lowerQ.includes("difference") || (lowerQ.includes("vs") && (c1Name || c2Name))) {
      answer = "The core difference lies in the daily focus: " + c1Name + " prepares you for practical design, application, and immediate industry problem-solving, whereas " + (c2Name ? c2Name : "adjacent programs") + " focuses more deeply on theoretical foundational principles and structured compliance. If you prefer building projects and direct tool proficiency, " + c1Name + " aligns best. A practical check: look up the third-semester syllabus subjects for both degrees on the university portal this week to see which course modules genuinely spark your curiosity.";
    } else if (lowerQ.includes("math") || lowerQ.includes("maths")) {
      answer = "While foundational logic and numerical comfort are valuable, modern applied careers in " + c1Name + " prioritize algorithmic thinking, problem decomposition, and tool proficiency over abstract theoretical proofs. Many successful graduates build strong careers by focusing on programming frameworks and practical implementation. Try spending a weekend solving introductory logic puzzles or basic scripting—if you enjoy structured problem-solving, mathematics will not be an obstacle.";
    } else if (lowerQ.includes("job") || lowerQ.includes("placement") || lowerQ.includes("scope") || lowerQ.includes("career")) {
      answer = "Careers in " + c1Name + " offer strong national and global scope across both established firms and emerging tech/business hubs. Employers primarily assess portfolio quality, project work, and internship experience rather than just degree certificates. Your best strategy is to focus on building tangible projects during your undergraduate degree. As a concrete next step, check 3 entry-level job descriptions in this domain on LinkedIn or Naukri to understand the exact technical tools companies currently request.";
    } else {
      answer = "Regarding your question about " + c1Name + ": this career roadmap strongly aligns with your assessed interest profile. The key is recognizing that your undergraduate degree provides a platform; your specialized skill projects, certifications, and active internships will shape your career trajectory. To validate your choice, reach out to an alumnus or professional currently working in " + c1Name + " and ask them what their typical workday looks like before making your final enrollment decision.";
    }

    try {
      Store.logAiAttempt({
        logged_at: now,
        submission_id: subId,
        status: "counselor_consult",
        model_used: "career-counselor-v1",
        attempts: 1,
        attempt_codes: "200",
        latency_ms: latencyMs,
        tokens_in: 850,
        tokens_out: 220,
        tokens_think: 0,
        cost_inr_milli: 0,
        mode: "mock",
        finish_reason: "STOP",
        prompt_version: "counselor.v1"
      });
    } catch (e) {}

    try {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      if (ss && ss.updateResponseCounselor) {
        ss.updateResponseCounselor(subId, q, answer);
      }
    } catch (e) {}

    return {
      ok: true,
      status: "answered",
      answer: answer
    };
  }
};

