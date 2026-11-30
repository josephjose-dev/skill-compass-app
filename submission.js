/**
 * Skill Compass — Submission builder (browser + node).
 * Pure: turns the quiz outcome, the lead form and a snapshot of the environment into the
 * `submit` payload. No DOM, no clock, no globals, so every privacy rule here (P3 split
 * consent, honeypot, no contact fields without consent A) is testable without a browser.
 * The server (Validate.gs) still re-validates and re-scores everything it receives.
 *
 * Browser load order: school-contract.js must load before this file (it is read from root.SchoolContract).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./scoring'), require('./school-contract'));
  } else {
    root.Submission = factory(root.Scoring, root.SchoolContract);
  }
}(typeof self !== 'undefined' ? self : this, function (Scoring, SchoolContract) {
  'use strict';

  function deviceFor(width) {
    var w = width || 1024;
    return w < 768 ? 'mobile' : (w <= 1024 ? 'tablet' : 'desktop');
  }

  function srcFrom(search) {
    try {
      var p = new URLSearchParams(search || '').get('src');
      if (p && /^[a-z0-9-]{1,40}$/i.test(p)) return p.toLowerCase();
    } catch (e) { /* malformed query string: no source */ }
    return null;
  }

  function durationFrom(startTime, now) {
    if (!startTime) return null;
    var sec = Math.round((now - startTime) / 1000);
    return (sec < 15 || sec > 3600) ? null : sec;
  }

  function copy(obj) {
    var out = {};
    for (var k in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, k)) out[k] = obj[k];
    }
    return out;
  }

  /**
   * input: {
   *   submissionId, appVersion, consentTextVersion, features, subjectGroup,
   *   ratings, answerIds, fieldPick, results: [{ c: { id, name }, pct }], offerings,
   *   aiRequested, feedback, lead, env: { search, width, startTime, now, district, website }
   * }
   */
  function build(input) {
    if (input.subjects !== undefined && !Array.isArray(input.subjects)) throw new Error('Invalid subjects');
    var selection = input.subjects !== undefined ? Scoring.subjectSelection(input.subjects) : null;
    var results = input.results || [];
    var best = results[0];
    var top3 = results.slice(0, 3);
    var env = input.env || {};
    var feedback = input.feedback || {};
    var lead = input.lead || {};
    var byCourse = (input.offerings && input.offerings.byCourse) || null;
    var asked = input.aiQuestionsAsked === undefined ? 0 : input.aiQuestionsAsked;
    var elapsed = input.elapsedMs === undefined ? Math.max(0, Math.round((env.now || 0) - (env.startTime || env.now || 0))) : input.elapsedMs;
    if (!Number.isSafeInteger(asked) || asked < 0 || asked > 15 || !Number.isSafeInteger(elapsed) || elapsed < 0) throw new Error('Invalid quiz metrics');
    var streamFit = input.streamFit || input.stream_fit || null;
    if (streamFit != null && ['yes', 'partly', 'no'].indexOf(streamFit) === -1) throw new Error('Invalid Stream fit');

    var dream = input.dream;
    if (dream !== undefined && dream !== null) {
      if (typeof dream !== 'string' || Array.from(dream).length > 300) throw new Error('Invalid dream');
    }

    var mattersMost = input.mattersMost !== undefined ? input.mattersMost : input.matters_most;
    if (mattersMost !== undefined && mattersMost !== null) {
      if (!SchoolContract.validateMattersMost(mattersMost, 300)) throw new Error('Invalid matters_most');
    }

    var courseScores = {};
    results.forEach(function (r) { courseScores[r.c.id] = r.pct; });

    var featuredIds = [];
    if (byCourse) {
      top3.forEach(function (r) {
        (byCourse[r.c.id] || []).forEach(function (o) {
          if (o.id && featuredIds.indexOf(o.id) === -1) featuredIds.push(o.id);
        });
      });
    }

    var payload = {
      action: 'submit',
      ai_questions_asked: asked,
      elapsed_ms: Math.min(1200000, elapsed),
      submission_id: input.submissionId,
      app_version: input.appVersion,
      quiz_version: 2,
      subject_group: selection ? selection.subjectGroup : input.subjectGroup,
      stream: selection ? selection.subjectGroup : input.subjectGroup || '-', // backward compatibility
      top1_id: best.c.id,
      top1_pct: best.pct,
      top2_id: top3[1] ? top3[1].c.id : '',
      top2_pct: top3[1] ? top3[1].pct : 0,
      top3_id: top3[2] ? top3[2].c.id : '',
      top3_pct: top3[2] ? top3[2].pct : 0,
      spread: (top3[0] && top3[1]) ? (top3[0].pct - top3[1].pct) : 100,
      topCourse: best.c.name,
      match_type: (byCourse && byCourse[best.c.id]) ? 'DIRECT_BVM_MATCH' : 'NATIONAL_MATCH',
      bvm_featured_ids: featuredIds.join(','),
      ai_requested: input.aiRequested ? 1 : 0,
      activities: copy(input.ratings),
      activities_json: copy(input.ratings),
      tie_answers: (input.answerIds || []).slice(),
      field_pick: input.fieldPick || null,
      feel_right: feedback.feelRight || null,
      feedback_satisfaction: feedback.satisfaction || (feedback.feelRight ? feedback.feelRight.toLowerCase() : null),
      feedback_wished_course: feedback.wishedCourse || null,
      feedback_unaligned_interest: feedback.unalignedInterest || null,
      student_question: feedback.studentQuestion || null,
      counselor_answer: feedback.counselorAnswer || null,
      custom_other: feedback.customOther || null,
      ranked: top3.map(function (r) { return { id: r.c.id, pct: r.pct }; }),
      course_scores: courseScores,
      district: env.district || null,
      src: srcFrom(env.search),
      device: deviceFor(env.width),
      duration_sec: durationFrom(env.startTime, env.now),
      website: env.website || '',
      stream_fit: streamFit
    };

    if (selection) {
      payload.subjects = selection.subjects;
      payload.maths_answer = selection.mathsAnswer;
    }
    if (dream !== undefined && dream !== null) {
      payload.dream = dream;
    }
    if (mattersMost !== undefined && mattersMost !== null) {
      payload.matters_most = mattersMost;
    }
    if (input.features && input.features.leadCapture) {
      payload.consent_report = !!lead.consentReport;
      payload.consent_contact = !!lead.consentContact;
      payload.consent_text_version = input.consentTextVersion;
      if (lead.consentReport) {
        payload.name = lead.name;
        payload.phone = lead.phone;
        if (lead.district) payload.district = lead.district;
      }
    }

    return payload;
  }

  return {
    build: build,
    validateMattersMost: SchoolContract.validateMattersMost
  };
}));
