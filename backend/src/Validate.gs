// Validate.gs — Input validation and sanitization for Skill Compass backend

var Validate = {
  // UUID v4 format
  UUID_REGEX: /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/,
  
  // Indian phone number (10 digits starting with 6-9, optional +91 or 91 prefix)
  PHONE_REGEX: /^(?:\+?91)?[6-9]\d{9}$/,
  
  ALLOWED_STREAMS: ["Science", "Commerce", "Humanities"],

  // Featured Offering ids follow Course rank order; Match type still describes #1 only.
  featuredOfferingIds: function(courseIds) {
    var ids = [];
    var byCourse = (typeof BVM_OFFERINGS !== "undefined" && BVM_OFFERINGS.byCourse) || {};
    (courseIds || []).forEach(function(courseId) {
      var offerings = courseId && byCourse[courseId];
      if (!Array.isArray(offerings)) return;
      offerings.forEach(function(offering) {
        if (offering.id && ids.indexOf(offering.id) === -1) ids.push(offering.id);
      });
    });
    return ids.join(",");
  },

  // Frozen v1 metadata fallback for legacy v1 payload validation
  V1_FALLBACK: {
    interests: {
      reading:{id:"reading",label:"Reading books, articles, or writing stories"},
      numbers:{id:"numbers",label:"Working with math, numbers, puzzles, or data"},
      science:{id:"science",label:"Understanding how science, biology, and the physical world works"},
      tech:{id:"tech",label:"Playing with computers, coding, software, or tech gadgets"},
      art:{id:"art",label:"Drawing, painting, 3D design, or visual creativity"},
      media:{id:"media",label:"Filmmaking, photography, YouTube, or audio production"},
      speak:{id:"speak",label:"Public speaking, debating, or presenting ideas to people"},
      people:{id:"people",label:"Understanding why people behave the way they do"},
      biz:{id:"biz",label:"How companies make money, startups, and business ideas"},
      nature:{id:"nature",label:"Health, diet, fitness, food science, and nature"},
      service:{id:"service",label:"Helping people solve their personal or community problems"},
      research:{id:"research",label:"Digging deep into topics to investigate mysteries or facts"}
    },
    skills: {
      logic:{id:"logic",label:"Logical thinking and structured problem-solving"},
      code:{id:"code",label:"Coding aptitude or ability to learn programming syntax"},
      creative:{id:"creative",label:"Imagination, aesthetic eye, and visual storytelling"},
      comm:{id:"comm",label:"Speaking and writing clearly and persuasively"},
      lead:{id:"lead",label:"Taking charge of group projects and guiding teammates"},
      empathy:{id:"empathy",label:"Listening actively and understanding other people's emotions"},
      bizsense:{id:"bizsense",label:"Spotting commercial opportunities and financial common sense"},
      detail:{id:"detail",label:"Spotting tiny errors, accuracy, and rigorous focus"},
      curiosity:{id:"curiosity",label:"Relentless curiosity to figure out how complex things tick"}
    },
    SCENARIOS: [
      {q:"A local shop wants more customers. You would rather...",opts:[{text:"Build them a clean website or app"},{text:"Design a bold poster and video campaign"},{text:"Analyze sales patterns and plan a discount"},{text:"Talk to customers to see what they actually want"}]},
      {q:"Your team is building a science exhibition project. Your role is...",opts:[{text:"Writing the explanation boards and presenting to visitors"},{text:"Designing and building the physical working model"},{text:"Crunching the numbers, data charts, and accuracy checks"},{text:"Organizing everyone, keeping track of deadlines and money"}]},
      {q:"You discover a serious problem with water pollution in your area. You want to...",opts:[{text:"Test water samples and write a scientific report on the chemicals"},{text:"Organize a community rally and lobby local officials for change"},{text:"Create a viral documentary video showing the affected families"},{text:"Design a low-cost filtration gadget that homes can build easily"}]},
      {q:"A tech company launches a new product. What interests you most?",opts:[{text:"How the software and algorithm actually work behind the scenes"},{text:"The marketing campaign, branding, and launch event"},{text:"The business model, pricing, and how they will turn a profit"},{text:"How everyday users react and feel when they try the product"}]},
      {q:"You have a free weekend with no homework. You are most likely to...",opts:[{text:"Read an in-depth article or watch a documentary on history or society"},{text:"Build a small coding project, robot, or tinker with computers"},{text:"Create something artistic: write music, edit photos, or draw"},{text:"Meet friends, organize a group outing, or volunteer"}]},
      {q:"When making a big decision, you rely most on...",opts:[{text:"Data, facts, spreadsheets, and logical evidence"},{text:"Your creative intuition and gut feeling of what feels exciting"},{text:"How the decision will affect people and relationships around you"},{text:"Practicality: costs, timelines, and realistic execution"}]}
    ]
  },
  
  // Whitelist of allowed keys for action: "reason"
  REASON_WHITELIST: [
    "action",
    "submission_id",
    "app_version",
    "quiz_version",
    "subject_group",
    "stream",
    "ranked",
    "activities",
    "tie_answers",
    "field_pick",
    "scenario_answers",
    "top_interest_ids",
    "top_skill_ids",
    "custom_other"
  ],

  /**
   * Guards against formula injection in spreadsheets by prefixing with a single quote.
   * Strips control characters and trims.
   */
  sanitizeString: function(str, maxLength) {
    if (str === null || str === undefined) return "";
    var s = String(str).replace(/[\x00-\x1F\x7F]/g, "").trim();
    if (maxLength && s.length > maxLength) {
      s = s.substring(0, maxLength);
    }
    if (/^[=+\-@\t\r]/.test(s)) {
      s = "'" + s;
    }
    return s;
  },

  /**
   * Validates and normalizes an Indian phone number to +91XXXXXXXXXX.
   * Returns null if invalid.
   */
  sanitizePhone: function(phoneStr) {
    if (!phoneStr) return null;
    var cleaned = String(phoneStr).replace(/[\s\-\(\)]/g, "").trim();
    if (!this.PHONE_REGEX.test(cleaned)) {
      return null;
    }
    var digits = cleaned.replace(/^\+?91/, "");
    return "+91" + digits;
  },

  /**
   * Validates the payload for action: "reason".
   * Rejects immediately if ANY unwhitelisted key is present (preventing PII leakage).
   */
  validateReason: function(payload) {
    if (!payload || typeof payload !== "object") {
      return { valid: false, error: "invalid_payload" };
    }

    // Check for any forbidden or unwhitelisted keys
    var keys = Object.keys(payload);
    for (var i = 0; i < keys.length; i++) {
      if (this.REASON_WHITELIST.indexOf(keys[i]) === -1) {
        return { valid: false, error: "pii_not_allowed" };
      }
    }

    if (!payload.submission_id || !this.UUID_REGEX.test(payload.submission_id)) {
      return { valid: false, error: "invalid_submission_id" };
    }

    if (payload.field_pick !== undefined && payload.field_pick !== null &&
        ["tech", "health", "creative", "business", "society"].indexOf(payload.field_pick) === -1) {
      return { valid: false, error: "invalid_field_pick" };
    }

    var isV2 = payload.quiz_version === 2 || payload.quiz_version === "2" || !!payload.subject_group || !!payload.activities;
    if (isV2) {
      var validGroups = ["bio_math", "bio", "math", "commerce", "humanities"];
      if (!payload.subject_group || validGroups.indexOf(payload.subject_group) === -1) {
        return { valid: false, error: "invalid_subject_group" };
      }
      if (payload.activities !== undefined) {
        if (!payload.activities || typeof payload.activities !== "object" || Array.isArray(payload.activities)) {
          return { valid: false, error: "invalid_activities" };
        }
        var validActs = Scoring.activitySet(payload.subject_group, CATALOG);
        for (var aid in payload.activities) {
          if (validActs.indexOf(aid) === -1) {
            return { valid: false, error: "invalid_activities" };
          }
          var rVal = Number(payload.activities[aid]);
          if (!Number.isInteger(rVal) || rVal < 0 || rVal > 3) {
            return { valid: false, error: "invalid_activities" };
          }
        }
      }
      if (payload.tie_answers !== undefined) {
        if (!Array.isArray(payload.tie_answers)) {
          return { valid: false, error: "invalid_tie_answers" };
        }
        var validOptionIds = Scoring.allVisibleOptionIds(payload.subject_group, CATALOG);
        for (var t = 0; t < payload.tie_answers.length; t++) {
          var topt = payload.tie_answers[t];
          if (typeof topt !== "string" || !validOptionIds[topt]) {
            return { valid: false, error: "invalid_tie_answers" };
          }
        }
      }
    } else {
      if (!payload.stream || this.ALLOWED_STREAMS.indexOf(payload.stream) === -1) {
        return { valid: false, error: "invalid_stream" };
      }
    }

    if (!Array.isArray(payload.ranked) || payload.ranked.length === 0 || payload.ranked.length > 3) {
      return { valid: false, error: "invalid_ranked" };
    }

    for (var r = 0; r < payload.ranked.length; r++) {
      var item = payload.ranked[r];
      if (!item || !item.id || !CATALOG.courses[item.id]) {
        return { valid: false, error: "unknown_course_id" };
      }
      var pct = parseInt(item.pct, 10);
      if (isNaN(pct) || pct < 0 || pct > 100) {
        return { valid: false, error: "invalid_percentage" };
      }
    }

    if (payload.top_interest_ids !== undefined) {
      if (!Array.isArray(payload.top_interest_ids)) {
        return { valid: false, error: "invalid_payload" };
      }
      var intLookup = CATALOG.interests || this.V1_FALLBACK.interests;
      for (var ti = 0; ti < payload.top_interest_ids.length; ti++) {
        var iid = payload.top_interest_ids[ti];
        if (!iid || !intLookup || !intLookup[iid]) {
          return { valid: false, error: "invalid_payload" };
        }
      }
    }

    if (payload.top_skill_ids !== undefined) {
      if (!Array.isArray(payload.top_skill_ids)) {
        return { valid: false, error: "invalid_payload" };
      }
      var sklLookup = CATALOG.skills || this.V1_FALLBACK.skills;
      for (var ts = 0; ts < payload.top_skill_ids.length; ts++) {
        var sid = payload.top_skill_ids[ts];
        if (!sid || !sklLookup || !sklLookup[sid]) {
          return { valid: false, error: "invalid_payload" };
        }
      }
    }

    if (payload.scenario_answers !== undefined) {
      if (!Array.isArray(payload.scenario_answers)) {
        return { valid: false, error: "invalid_payload" };
      }
      var scList = CATALOG.SCENARIOS || this.V1_FALLBACK.SCENARIOS;
      for (var sa = 0; sa < payload.scenario_answers.length; sa++) {
        var ans = payload.scenario_answers[sa];
        if (typeof ans !== "string") {
          return { valid: false, error: "invalid_payload" };
        }
        var match = ans.match(/^s(\d+)_o(\d+)$/);
        if (!match) {
          return { valid: false, error: "invalid_payload" };
        }
        var sIdx = parseInt(match[1], 10);
        var oIdx = parseInt(match[2], 10);
        if (!scList || sIdx < 0 || sIdx >= scList.length) {
          return { valid: false, error: "invalid_payload" };
        }
        var scen = scList[sIdx];
        if (!scen || !scen.opts || oIdx < 0 || oIdx >= scen.opts.length) {
          return { valid: false, error: "invalid_payload" };
        }
      }
    }

    if (payload.custom_other !== undefined && payload.custom_other !== null) {
      if (typeof payload.custom_other !== "string" || payload.custom_other.length > 100) {
        return { valid: false, error: "invalid_custom_other" };
      }
    }

    return { valid: true };
  },

  /**
   * Validates the payload for action: "submit".
   */
  validateSubmit: function(payload) {
    if (!payload || typeof payload !== "object") {
      return { valid: false, error: "invalid_payload" };
    }

    // Honeypot check: website field must be empty
    if (payload.website && String(payload.website).trim().length > 0) {
      return { valid: true, honeypot: true };
    }

    if (!payload.submission_id || !this.UUID_REGEX.test(payload.submission_id)) {
      return { valid: false, error: "invalid_submission_id" };
    }

    var isV2 = payload.quiz_version === 2 || payload.quiz_version === "2";

    // District validation (optional, must be in CONFIG.ALLOWED_DISTRICTS if provided)
    var district = null;
    if (payload.district !== undefined && payload.district !== null && String(payload.district).trim().length > 0) {
      var dStr = String(payload.district).trim();
      if (!CONFIG.ALLOWED_DISTRICTS || CONFIG.ALLOWED_DISTRICTS.indexOf(dStr) === -1) {
        return { valid: false, error: "invalid_district" };
      }
      district = dStr;
    }

    // Campaign src (optional, [a-z0-9-]{1,40})
    var src = null;
    if (payload.src && typeof payload.src === "string") {
      var sClean = payload.src.toLowerCase().trim();
      if (/^[a-z0-9-]{1,40}$/.test(sClean)) {
        src = sClean;
      }
    }

    // Device (mobile / tablet / desktop)
    var device = "desktop";
    if (payload.device && CONFIG.ALLOWED_DEVICES && CONFIG.ALLOWED_DEVICES.indexOf(payload.device) !== -1) {
      device = payload.device;
    }

    // Duration in seconds (null if outside 15-3600)
    var durationSec = null;
    if (payload.duration_sec !== undefined && payload.duration_sec !== null) {
      var dNum = parseInt(payload.duration_sec, 10);
      if (!isNaN(dNum) && dNum >= 15 && dNum <= 3600) {
        durationSec = dNum;
      }
    }

    // Lead capture feature flag: when false, drop all contact info
    var isLeadCaptureOn = !!(CONFIG.FEATURES && CONFIG.FEATURES.leadCapture);
    var consentReport = isLeadCaptureOn && payload.consent_report === true;
    var consentContact = isLeadCaptureOn && consentReport && payload.consent_contact === true;

    // Contact sanitization
    var contact = null;
    if (isLeadCaptureOn && consentReport) {
      var sanitizedName = this.sanitizeString(payload.name, 80);
      var formattedPhone = this.sanitizePhone(payload.phone);
      var sanitizedDistrict = this.sanitizeString(payload.district || payload.school, 60);

      contact = {
        name: sanitizedName,
        phone: formattedPhone || "",
        district: sanitizedDistrict,
        consent_contact: consentContact,
        consent_text_version: this.sanitizeString(payload.consent_text_version || "v1", 20),
        outreach_status: consentContact ? "NEW" : "DO_NOT_CONTACT"
      };
    }

    if (isV2) {
      // Validate subject_group
      var allowedGroups = ["bio_math", "bio", "math", "commerce", "humanities"];
      if (!payload.subject_group || allowedGroups.indexOf(payload.subject_group) === -1) {
        return { valid: false, error: "invalid_subject_group" };
      }

      // Validate 10 activities for this subject group
      if (!payload.activities || typeof payload.activities !== "object" || Array.isArray(payload.activities)) {
        return { valid: false, error: "invalid_activities" };
      }
      var expectedActs = Scoring.activitySet(payload.subject_group, CATALOG);
      var actMap = {};
      for (var a = 0; a < expectedActs.length; a++) {
        var aid = expectedActs[a];
        if (payload.activities[aid] === undefined) {
          return { valid: false, error: "missing_activity_" + aid };
        }
        var aval = parseInt(payload.activities[aid], 10);
        if (isNaN(aval) || aval < 0 || aval > 3) {
          return { valid: false, error: "invalid_activity_value" };
        }
        actMap[aid] = aval;
      }
      // Reject any extra activities not in this group's set
      for (var paid in payload.activities) {
        if (expectedActs.indexOf(paid) === -1) {
          return { valid: false, error: "invalid_activities" };
        }
      }

      // Validate tie_answers
      var tieAnswers = [];
      if (Array.isArray(payload.tie_answers)) {
        tieAnswers = payload.tie_answers.slice();
      } else if (payload.tie_answers && typeof payload.tie_answers === "object") {
        tieAnswers = Object.values(payload.tie_answers);
      }
      var validOptionIds = Scoring.allVisibleOptionIds(payload.subject_group, CATALOG);
      for (var ti = 0; ti < tieAnswers.length; ti++) {
        var topt = tieAnswers[ti];
        if (typeof topt !== "string" || !validOptionIds[topt]) {
          return { valid: false, error: "invalid_tie_answer" };
        }
      }

      // Validate field_pick if applicable
      var askInfo = Scoring.fieldsToAsk(payload.subject_group, actMap, null, CATALOG);
      if (askInfo.needsPicker) {
        var allowedPickIds = (askInfo.pickerOptions || []).map(function(o){ return o.id; });
        if (!payload.field_pick || allowedPickIds.indexOf(payload.field_pick) === -1) {
          return { valid: false, error: "invalid_field_pick" };
        }
      } else if (payload.field_pick) {
        var validFields = ["tech", "health", "creative", "business", "society"];
        if (validFields.indexOf(payload.field_pick) === -1) {
          return { valid: false, error: "invalid_field_pick" };
        }
      }

      // Validate feel_right (optional)
      var feelRight = null;
      if (payload.feel_right !== undefined && payload.feel_right !== null && String(payload.feel_right).trim().length > 0) {
        var frStr = String(payload.feel_right).trim();
        if (["Yes", "Partly", "No"].indexOf(frStr) === -1) {
          return { valid: false, error: "invalid_feel_right" };
        }
        feelRight = frStr;
      }

      // Feedback & Student Question Fields
      var feedbackSatisfaction = null;
      if (payload.feedback_satisfaction) {
        var fsStr = String(payload.feedback_satisfaction).trim().toLowerCase();
        var allowedFs = ["satisfied", "partly", "unaligned", "yes", "no"];
        if (allowedFs.indexOf(fsStr) !== -1) {
          feedbackSatisfaction = fsStr;
        }
      }
      var feedbackWishedCourse = payload.feedback_wished_course ? this.sanitizeString(payload.feedback_wished_course, 100) : "";
      var feedbackUnalignedInterest = payload.feedback_unaligned_interest ? this.sanitizeString(payload.feedback_unaligned_interest, 120) : "";
      var studentQuestion = "";
      if (payload.student_question && typeof payload.student_question === "string") {
        studentQuestion = this.sanitizeQuestion(payload.student_question);
      }
      var customOther = "";
      if (payload.custom_other && typeof payload.custom_other === "string") {
        customOther = Scoring.sanitizeStudentInput(payload.custom_other);
      }

      // Recompute server-side ranking with Scoring.gs!
      var serverRanking = [];
      try {
        serverRanking = Scoring.score(payload.subject_group, actMap, tieAnswers, payload.field_pick, CATALOG);
      } catch (err) {
        return { valid: false, error: "scoring_error", details: err.message };
      }

      var sTop1 = serverRanking[0] || { id: "", pct: 0 };
      var sTop2 = serverRanking[1] || { id: "", pct: 0 };
      var sTop3 = serverRanking[2] || { id: "", pct: 0 };
      var sSpread = sTop1.pct - sTop2.pct;

      if (payload.ranked && Array.isArray(payload.ranked) && payload.ranked[0]) {
        if (payload.ranked[0].id !== sTop1.id || Math.abs(payload.ranked[0].pct - sTop1.pct) > 1) {
          console.warn("Client/Server rank mismatch for submission", payload.submission_id, "Client:", payload.ranked[0], "Server:", sTop1);
        }
      }

      var rankMap = {};
      for (var rk = 0; rk < serverRanking.length; rk++) {
        rankMap[serverRanking[rk].id] = serverRanking[rk].pct;
      }

      var matchType = (typeof BVM_OFFERINGS !== "undefined" && BVM_OFFERINGS.byCourse && BVM_OFFERINGS.byCourse[sTop1.id])
        ? "DIRECT_BVM_MATCH"
        : "NATIONAL_MATCH";

      var bvmFeaturedIds = this.featuredOfferingIds([sTop1.id, sTop2.id, sTop3.id]);

      return {
        valid: true,
        data: {
          submission_id: payload.submission_id,
          app_version: this.sanitizeString(payload.app_version || CONFIG.APP_VERSION, 20),
          kb_version: (typeof BVM_OFFERINGS !== "undefined" && BVM_OFFERINGS.kbVersion) ? BVM_OFFERINGS.kbVersion : "",
          quiz_version: 2,
          stream: payload.stream || payload.subject_group,
          subject_group: payload.subject_group,
          district: district,
          src: src,
          device: device,
          duration_sec: durationSec,
          activities: actMap,
          activities_json: actMap,
          tie_answers: tieAnswers,
          field_pick: payload.field_pick || null,
          feel_right: feelRight,
          feedback_satisfaction: feedbackSatisfaction,
          feedback_wished_course: feedbackWishedCourse,
          feedback_unaligned_interest: feedbackUnalignedInterest,
          student_question: studentQuestion,
          counselor_answer: payload.counselor_answer ? this.sanitizeString(payload.counselor_answer, 1000) : "",
          custom_other: customOther,
          rankings: rankMap,
          top1_id: sTop1.id,
          top1_pct: sTop1.pct,
          top2_id: sTop2.id,
          top2_pct: sTop2.pct,
          top3_id: sTop3.id,
          top3_pct: sTop3.pct,
          spread: sSpread,
          match_type: matchType,
          bvm_featured_ids: bvmFeaturedIds,
          ai_requested: payload.ai_requested ? 1 : 0,
          is_synthetic: payload.is_synthetic ? 1 : 0,
          consent_report: consentReport,
          consent_contact: consentContact,
          consent_text_version: this.sanitizeString(payload.consent_text_version || "v1", 20),
          contact: contact
        }
      };
    }

    // Legacy v1 validation path
    if (!payload.stream || this.ALLOWED_STREAMS.indexOf(payload.stream) === -1) {
      return { valid: false, error: "invalid_stream" };
    }

    // Validate course IDs
    if (!payload.top1_id || !CATALOG.courses[payload.top1_id]) {
      return { valid: false, error: "invalid_top1_course" };
    }
    if (payload.top2_id && !CATALOG.courses[payload.top2_id]) {
      return { valid: false, error: "invalid_top2_course" };
    }
    if (payload.top3_id && !CATALOG.courses[payload.top3_id]) {
      return { valid: false, error: "invalid_top3_course" };
    }

    // Validate percentages
    var p1 = parseInt(payload.top1_pct, 10);
    if (isNaN(p1) || p1 < 0 || p1 > 100) return { valid: false, error: "invalid_top1_pct" };
    var p2 = payload.top2_pct !== undefined ? parseInt(payload.top2_pct, 10) : 0;
    var p3 = payload.top3_pct !== undefined ? parseInt(payload.top3_pct, 10) : 0;

    // Detailed interests map (0-3)
    var interestsMap = {};
    if (payload.interests && typeof payload.interests === "object") {
      var intKeys = Object.keys(payload.interests);
      var intLookupSubmit = CATALOG.interests || this.V1_FALLBACK.interests;
      for (var ik = 0; ik < intKeys.length; ik++) {
        var k = intKeys[ik];
        if (!intLookupSubmit || !intLookupSubmit[k]) {
          return { valid: false, error: "invalid_payload" };
        }
        var iv = parseInt(payload.interests[k], 10);
        if (isNaN(iv) || iv < 0 || iv > 3) {
          return { valid: false, error: "invalid_payload" };
        }
        interestsMap[k] = iv;
      }
    }

    // Detailed skills map (0-3)
    var skillsMap = {};
    if (payload.skills && typeof payload.skills === "object") {
      var skKeys = Object.keys(payload.skills);
      var sklLookupSubmit = CATALOG.skills || this.V1_FALLBACK.skills;
      for (var sk = 0; sk < skKeys.length; sk++) {
        var skk = skKeys[sk];
        if (!sklLookupSubmit || !sklLookupSubmit[skk]) {
          return { valid: false, error: "invalid_payload" };
        }
        var sv = parseInt(payload.skills[skk], 10);
        if (isNaN(sv) || sv < 0 || sv > 3) {
          return { valid: false, error: "invalid_payload" };
        }
        skillsMap[skk] = sv;
      }
    }

    // Detailed scenario answers (s<i>_o<j>)
    var scenarioAnswers = [];
    if (payload.scenario_answers && Array.isArray(payload.scenario_answers)) {
      var scListSubmit = CATALOG.SCENARIOS || this.V1_FALLBACK.SCENARIOS;
      for (var sa = 0; sa < payload.scenario_answers.length; sa++) {
        var sans = payload.scenario_answers[sa];
        if (typeof sans !== "string") {
          return { valid: false, error: "invalid_payload" };
        }
        var sm = sans.match(/^s(\d+)_o(\d+)$/);
        if (!sm) {
          return { valid: false, error: "invalid_payload" };
        }
        var sI = parseInt(sm[1], 10);
        var oI = parseInt(sm[2], 10);
        if (!scListSubmit || sI < 0 || sI >= scListSubmit.length) {
          return { valid: false, error: "invalid_payload" };
        }
        var scObj = scListSubmit[sI];
        if (!scObj || !scObj.opts || oI < 0 || oI >= scObj.opts.length) {
          return { valid: false, error: "invalid_payload" };
        }
        scenarioAnswers.push(sans);
      }
    }

    // Detailed course scores map (0-100)
    var courseScoresMap = {};
    if (payload.course_scores && typeof payload.course_scores === "object") {
      var csKeys = Object.keys(payload.course_scores);
      for (var ck = 0; ck < csKeys.length; ck++) {
        var cid = csKeys[ck];
        if (!CATALOG.courses || !CATALOG.courses[cid]) {
          return { valid: false, error: "invalid_payload" };
        }
        var csv = parseInt(payload.course_scores[cid], 10);
        if (isNaN(csv) || csv < 0 || csv > 100) {
          return { valid: false, error: "invalid_payload" };
        }
        courseScoresMap[cid] = csv;
      }
    }

    // Lead capture feature flag: when false, drop all contact info
    var isLeadCaptureOn = !!(CONFIG.FEATURES && CONFIG.FEATURES.leadCapture);
    var consentReport = isLeadCaptureOn && payload.consent_report === true;
    var consentContact = isLeadCaptureOn && consentReport && payload.consent_contact === true;

    // Contact sanitization
    var contact = null;
    if (isLeadCaptureOn && consentReport) {
      var sanitizedName = this.sanitizeString(payload.name, 80);
      var formattedPhone = this.sanitizePhone(payload.phone);
      var sanitizedDistrict = this.sanitizeString(payload.district || payload.school, 60);

      contact = {
        name: sanitizedName,
        phone: formattedPhone || "",
        district: sanitizedDistrict,
        consent_contact: consentContact,
        consent_text_version: this.sanitizeString(payload.consent_text_version || "v1", 20),
        outreach_status: consentContact ? "NEW" : "DO_NOT_CONTACT"
      };
    }

    var topInterests = [];
    if (payload.top_interest_ids !== undefined) {
      if (Array.isArray(payload.top_interest_ids)) {
        topInterests = payload.top_interest_ids.slice(0, 5);
      } else if (typeof payload.top_interest_ids === "string") {
        topInterests = payload.top_interest_ids.split(",").map(function(s){ return s.trim(); }).filter(Boolean).slice(0, 5);
      } else {
        return { valid: false, error: "invalid_payload" };
      }
      for (var ti2 = 0; ti2 < topInterests.length; ti2++) {
        var iid2 = topInterests[ti2];
        if (!iid2 || !CATALOG.interests || !CATALOG.interests[iid2]) {
          return { valid: false, error: "invalid_payload" };
        }
      }
    }

    var topSkills = [];
    if (payload.top_skill_ids !== undefined) {
      if (Array.isArray(payload.top_skill_ids)) {
        topSkills = payload.top_skill_ids.slice(0, 5);
      } else if (typeof payload.top_skill_ids === "string") {
        topSkills = payload.top_skill_ids.split(",").map(function(s){ return s.trim(); }).filter(Boolean).slice(0, 5);
      } else {
        return { valid: false, error: "invalid_payload" };
      }
      for (var ts2 = 0; ts2 < topSkills.length; ts2++) {
        var sid2 = topSkills[ts2];
        if (!sid2 || !CATALOG.skills || !CATALOG.skills[sid2]) {
          return { valid: false, error: "invalid_payload" };
        }
      }
    }

    var matchType = (typeof BVM_OFFERINGS !== "undefined" && BVM_OFFERINGS.byCourse && BVM_OFFERINGS.byCourse[payload.top1_id])
      ? "DIRECT_BVM_MATCH"
      : "NATIONAL_MATCH";

    var bvmFeaturedIds = this.featuredOfferingIds([payload.top1_id, payload.top2_id, payload.top3_id]);

    return {
      valid: true,
      data: {
        submission_id: payload.submission_id,
        app_version: this.sanitizeString(payload.app_version || CONFIG.APP_VERSION, 20),
        kb_version: (typeof BVM_OFFERINGS !== "undefined" && BVM_OFFERINGS.kbVersion) ? BVM_OFFERINGS.kbVersion : "",
        stream: payload.stream,
        district: district,
        src: src,
        device: device,
        duration_sec: durationSec,
        interests: interestsMap,
        skills: skillsMap,
        scenario_answers: scenarioAnswers,
        course_scores: courseScoresMap,
        top1_id: payload.top1_id,
        top1_pct: p1,
        top2_id: payload.top2_id || "",
        top2_pct: p2,
        top3_id: payload.top3_id || "",
        top3_pct: p3,
        match_type: matchType,
        bvm_featured_ids: bvmFeaturedIds,
        ai_requested: payload.ai_requested ? 1 : 0,
        is_synthetic: payload.is_synthetic ? 1 : 0,
        top_interest_ids: topInterests,
        top_skill_ids: topSkills,
        consent_report: consentReport,
        consent_contact: consentContact,
        consent_text_version: this.sanitizeString(payload.consent_text_version || "v1", 20),
        contact: contact
      }
    };
  },

  validateConsult: function(payload) {
    if (!payload || typeof payload !== "object") {
      return { valid: false, error: "invalid_payload" };
    }
    if (!payload.submission_id || !/^[0-9a-f-]{36}$/i.test(payload.submission_id)) {
      return { valid: false, error: "invalid_submission_id" };
    }
    if (!payload.student_question || typeof payload.student_question !== "string" || payload.student_question.trim().length === 0) {
      return { valid: false, error: "missing_student_question" };
    }
    var sanitizedQuestion = this.sanitizeQuestion(payload.student_question);

    return {
      valid: true,
      data: {
        submission_id: payload.submission_id,
        student_question: sanitizedQuestion,
        subject_group: payload.subject_group || "bio_math",
        top3: payload.top3 || [],
        activities: payload.activities || {}
      }
    };
  },

  sanitizeQuestion: function(text) {
    if (!text || typeof text !== "string") return "";
    var clean = text
      .replace(/\b(?:\+91[\s-]?)?[6-9]\d{9}\b/g, "")
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "")
      .replace(/<[^>]*>/g, "")
      .trim();
    if (/^[=+\-@]/.test(clean)) {
      clean = "'" + clean;
    }
    return clean.slice(0, 300);
  }
};

