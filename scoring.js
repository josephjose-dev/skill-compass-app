/**
 * Skill Compass Quiz v2 — Shared Scoring Module
 * UMD module for use in Node.js (tests), browser (UI), and Google Apps Script (backend).
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define(['./catalog'], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./catalog'));
  } else {
    root.Scoring = factory(root.CATALOG);
  }
}(typeof self !== 'undefined' ? self : this, function (CATALOG_REF) {
  'use strict';

  function resolveCatalog(cat) {
    if (cat && cat.COURSES) return cat;
    if (CATALOG_REF && CATALOG_REF.COURSES) return CATALOG_REF;
    if (typeof CATALOG !== 'undefined' && CATALOG && CATALOG.COURSES) return CATALOG;
    throw new Error('Catalog not available for scoring');
  }

  // Legacy IDs remain accepted. New quiz answers are lists of one or two IDs.
  function choiceIds(value) {
    var ids = Array.isArray(value) ? value.slice() : [value];
    if (ids.length < 1 || ids.length > 2 || ids.some(function (id) { return typeof id !== 'string'; }) ||
        new Set(ids).size !== ids.length) throw new Error('Invalid option type: option must be an option ID string');
    return ids;
  }

  /**
   * Returns list of eligible course IDs for a subject group.
   */
  function eligibleCourses(subjectGroup, cat) {
    var catalog = resolveCatalog(cat);
    return catalog.COURSES
      .filter(function (c) {
        return c.eligibleGroups && c.eligibleGroups.indexOf(subjectGroup) !== -1;
      })
      .map(function (c) {
        return c.id;
      });
  }

  /**
   * Returns the exact 10 activity IDs relevant to a subject group.
   */
  function activitySet(subjectGroup, cat) {
    var catalog = null;
    try { catalog = resolveCatalog(cat); } catch (e) {}
    if (catalog && catalog.ACTIVITY_SETS && catalog.ACTIVITY_SETS[subjectGroup]) {
      return catalog.ACTIVITY_SETS[subjectGroup].slice();
    }
    return [
      'code', 'data', 'body', 'care', 'listen',
      'visual', 'lead', 'money', 'debate', 'build'
    ];
  }

  /**
   * Precompute / cache maximum possible tie-breaker points for each course.
   * If subjectGroup is provided, computes per subject group from the options that group can see (Step C.2).
   */
  function getTieMax(subjectGroup, cat) {
    var catalog = resolveCatalog(cat);
    var tieMax = {};
    var fields = ['tech', 'health', 'creative', 'business', 'society'];
    for (var fi = 0; fi < fields.length; fi++) {
      var questions = visibleTiebreakers(subjectGroup, fields[fi], catalog);
      for (var qi = 0; qi < questions.length; qi++) {
        var q = questions[qi];
        var qMax = {};
        if (q.options) {
          for (var oi = 0; oi < q.options.length; oi++) {
            var opt = q.options[oi];
            if (opt.w) {
              for (var cid in opt.w) {
                if (Object.prototype.hasOwnProperty.call(opt.w, cid)) {
                  qMax[cid] = Math.max(qMax[cid] || 0, opt.w[cid]);
                }
              }
            }
          }
        }
        for (var k in qMax) {
          if (Object.prototype.hasOwnProperty.call(qMax, k)) {
            tieMax[k] = (tieMax[k] || 0) + qMax[k];
          }
        }
      }
    }
    return tieMax;
  }

  /**
   * Returns the tie-breaker questions and eligible options visible for a given subject group and field.
   * Options are filtered to only those with weight on at least one eligible course.
   * Single-course joins are loaded data-driven from catalog.JOIN_OPTIONS.
   */
  function visibleTiebreakers(subjectGroup, field, cat) {
    var catalog = resolveCatalog(cat);
    var elig = eligibleCourses(subjectGroup, catalog);
    var rawQuestions = (catalog && catalog.TIEBREAKERS) ? catalog.TIEBREAKERS[field] : [];
    if (!rawQuestions) return [];

    var result = [];
    for (var i = 0; i < rawQuestions.length; i++) {
      var q = rawQuestions[i];
      var keptOptions = [];
      if (q.options) {
        for (var j = 0; j < q.options.length; j++) {
          var opt = q.options[j];
          var hasElig = false;
          var cleanedW = {};
          if (opt.w) {
            for (var cid in opt.w) {
              if (Object.prototype.hasOwnProperty.call(opt.w, cid) && elig.indexOf(cid) !== -1) {
                hasElig = true;
                cleanedW[cid] = opt.w[cid];
              }
            }
          }
          if (hasElig) {
            keptOptions.push({
              id: opt.id,
              text: opt.text,
              w: cleanedW
            });
          }
        }
      }

      // Data-driven single-course join options (Step C.1)
      if (catalog && catalog.JOIN_OPTIONS && catalog.JOIN_OPTIONS[subjectGroup]) {
        var groupJoinOpts = catalog.JOIN_OPTIONS[subjectGroup];
        if (groupJoinOpts[q.id]) {
          var joinSpec = groupJoinOpts[q.id];
          if (Array.isArray(joinSpec)) {
            for (var ji = 0; ji < joinSpec.length; ji++) {
              var jOpt = joinSpec[ji];
              var jCleanedW = {};
              var jHasElig = false;
              for (var jCid in jOpt.w) {
                if (Object.prototype.hasOwnProperty.call(jOpt.w, jCid) && elig.indexOf(jCid) !== -1) {
                  jCleanedW[jCid] = jOpt.w[jCid];
                  jHasElig = true;
                }
              }
              if (jHasElig) {
                keptOptions.push({
                  id: jOpt.id,
                  text: jOpt.text,
                  w: jCleanedW
                });
              }
            }
          } else if (typeof joinSpec === 'object') {
            for (var targetOptId in joinSpec) {
              for (var ko = 0; ko < keptOptions.length; ko++) {
                if (keptOptions[ko].id === targetOptId) {
                  var extraW = joinSpec[targetOptId];
                  for (var eCid in extraW) {
                    if (elig.indexOf(eCid) !== -1) {
                      keptOptions[ko].w[eCid] = extraW[eCid];
                    }
                  }
                }
              }
            }
          }
        }
      }

      if (keptOptions.length >= 2) {
        result.push({
          id: q.id,
          question: q.question,
          options: keptOptions
        });
      }
    }
    return result;
  }

  /**
   * Returns a map of all valid option IDs visible for a subject group.
   */
  function allVisibleOptionIds(subjectGroup, cat) {
    var catalog = resolveCatalog(cat);
    var fields = ['tech', 'health', 'creative', 'business', 'society'];
    var ids = {};
    for (var f = 0; f < fields.length; f++) {
      var qs = visibleTiebreakers(subjectGroup, fields[f], catalog);
      for (var qi = 0; qi < qs.length; qi++) {
        var opts = qs[qi].options;
        for (var oi = 0; oi < opts.length; oi++) {
          ids[opts[oi].id] = true;
        }
        ids[qs[qi].id + '_other'] = true;
      }
    }
    return ids;
  }

  /**
   * Convert string or array ratings into an object map: { code: 3, data: 2, ... }
   */
  function normalizeRatings(ratings, catalog) {
    if (typeof ratings === 'string') {
      var r = {};
      var activities = (catalog && catalog.ACTIVITIES) || [
        { id: 'code' }, { id: 'data' }, { id: 'body' }, { id: 'care' }, { id: 'listen' },
        { id: 'visual' }, { id: 'lead' }, { id: 'money' }, { id: 'debate' }, { id: 'build' }
      ];
      for (var i = 0; i < activities.length; i++) {
        r[activities[i].id] = parseInt(ratings[i] || '0', 10);
      }
      return r;
    }
    return ratings || {};
  }

  /**
   * Calculate Stage 1 activity match for a course:
   * sum(w * rating) / (sum(w) * 3)
   * If allowedSet is provided, counts only activities in allowedSet for both score and maximum.
   */
  function calculateStage1(ratings, activityW, allowedSet) {
    var s = 0;
    var m = 0;
    if (!activityW) return 0;
    for (var k in activityW) {
      if (Object.prototype.hasOwnProperty.call(activityW, k)) {
        if (allowedSet && allowedSet.indexOf(k) === -1) continue;
        var w = activityW[k];
        var val = (ratings && ratings[k] !== undefined) ? ratings[k] : 0;
        s += w * val;
        m += w * 3;
      }
    }
    return m === 0 ? 0 : (s / m);
  }

  /**
   * Returns a map of field scores: { tech: 0.85, ... }
   * For each field, fieldScore = max(base(c)) for eligible courses in that field.
   * Under Tuning Lever 3(a), mapped to host field for asking.
   */
  function fieldScores(subjectGroup, ratings, cat) {
    var catalog = resolveCatalog(cat);
    var r = normalizeRatings(ratings, catalog);
    var eligIds = eligibleCourses(subjectGroup, catalog);
    var allowed = activitySet(subjectGroup, catalog);
    var scores = {};

    for (var i = 0; i < eligIds.length; i++) {
      var cid = eligIds[i];
      var course = catalog.courses ? catalog.courses[cid] : catalog.COURSES.find(function (c) { return c.id === cid; });
      if (!course) continue;
      var base = calculateStage1(r, course.activityW, allowed);
      var f = course.field;
      if (subjectGroup === 'math' && f === 'health') f = 'tech';
      if (subjectGroup === 'bio' && f === 'tech') f = 'health';
      scores[f] = Math.max(scores[f] || 0, base);
    }
    return scores;
  }

  /**
   * Returns the shortlisted field(s) to present tie-breaker questions for:
   * Returns { fields, needsPicker, pickerOptions }
   */
  function fieldsToAsk(subjectGroup, ratings, fieldPick, cat) {
    var catalog = resolveCatalog(cat);
    var fScores = fieldScores(subjectGroup, ratings, catalog);
    var entries = [];
    for (var f in fScores) {
      if (Object.prototype.hasOwnProperty.call(fScores, f)) {
        var qs = visibleTiebreakers(subjectGroup, f, catalog);
        if (qs.length > 0) {
          entries.push([f, fScores[f]]);
        }
      }
    }
    entries.sort(function (a, b) {
      return b[1] - a[1];
    });

    if (entries.length === 0) {
      return { fields: [], needsPicker: false, pickerOptions: [] };
    }
    var margin = (catalog.SCORING && catalog.SCORING.SECOND_FIELD_MARGIN !== undefined)
      ? catalog.SCORING.SECOND_FIELD_MARGIN
      : 0.10;

    var topScore = entries[0][1];
    var close = entries.filter(function (e) {
      return (topScore - e[1]) <= (margin + 1e-9);
    }).map(function (e) {
      return e[0];
    });

    if (fieldPick !== undefined && fieldPick !== null && fieldPick !== '') {
      if (close.indexOf(fieldPick) === -1) {
        throw new Error('invalid_field_pick: ' + fieldPick);
      }
    }

    if (close.length <= 2) {
      return {
        fields: close,
        needsPicker: false,
        pickerOptions: []
      };
    }

    var pickerOptions = close.map(function (fieldId) {
      var opt = (catalog.FIELD_PICKER && catalog.FIELD_PICKER.options)
        ? catalog.FIELD_PICKER.options.find(function (o) { return o.id === fieldId; })
        : null;
      return {
        id: fieldId,
        text: opt ? opt.text : fieldId
      };
    });

    var fields = [];
    if (fieldPick && close.indexOf(fieldPick) !== -1) {
      fields = [fieldPick];
    }

    return {
      fields: fields,
      needsPicker: true,
      pickerOptions: pickerOptions
    };
  }

  /**
   * Ticket #55: what each piece of the student's answers added to one Course's raw score.
   * It mirrors the arithmetic in score(): the activity share of the 60/40 blend, the fixed and personalised
   * choice points, the Strongest-subject nudge. `points` adds up to the raw score; `gap` is what the part
   * could still have added (a rating of 3, the best option). Pure and read only.
   */
  function explainParts(course, ratings, allowed, inAsked, tieMaxC, dynMax, W1, fixedParts, dynamicAnswers, id, linkedSubjects, bonus) {
    var parts = [];
    var denom = tieMaxC + dynMax;
    var activityFactor = W1 + (1 - W1) * (inAsked ? 0 : (dynMax ? tieMaxC / denom : 1));
    var m = 0, k;
    for (k in course.activityW) {
      if (Object.prototype.hasOwnProperty.call(course.activityW, k) && allowed.indexOf(k) !== -1) m += course.activityW[k] * 3;
    }
    if (m > 0) {
      for (k in course.activityW) {
        if (!Object.prototype.hasOwnProperty.call(course.activityW, k) || allowed.indexOf(k) === -1 || !(course.activityW[k] > 0)) continue;
        var rating = ratings && ratings[k] !== undefined ? ratings[k] : 0;
        var w = course.activityW[k];
        parts.push({ kind: 'activity', id: k, rating: rating, weight: w,
          points: activityFactor * w * rating / m, gap: activityFactor * w * (3 - rating) / m });
      }
    }
    var choiceFactor = (1 - W1) / denom;
    if (inAsked) {
      fixedParts.forEach(function (p) {
        parts.push({ kind: 'choice', origin: 'fixed', id: p.id, optionIds: p.optionIds,
          points: choiceFactor * p.points, gap: choiceFactor * (p.max - p.points) });
      });
    }
    dynamicAnswers.forEach(function (answer) {
      if (answer.max[id] === undefined) return;
      var earned = answer.w[id] || 0;
      var written = answer.kind === 'written';
      parts.push({ kind: written ? 'written' : 'choice', origin: 'personalised',
        id: written ? answer.optionId : answer.questionId,
        optionIds: written ? [] : (Array.isArray(answer.optionId) ? answer.optionId.slice() : [answer.optionId]),
        points: choiceFactor * earned, gap: choiceFactor * (answer.max[id] - earned) });
    });
    if (bonus > 1e-12) parts.push({ kind: 'subject', id: 'strongest', subjects: linkedSubjects.slice(), points: bonus, gap: 0 });
    return parts;
  }

  /**
   * Calculates overall quiz v2 scores for eligible courses.
   * Returns sorted array: [{ id: "aiml", pct: 95 }, ...]
   */
  function score(subjectGroup, ratings, tieAnswers, fieldPick, cat, dynamicAnswers, strongestSubjects, withParts) {
    var catalog = resolveCatalog(cat);
    var r = normalizeRatings(ratings, catalog);
    var answers = tieAnswers || {};
    if (Array.isArray(answers)) {
      var ansMap = {};
      for (var ai = 0; ai < answers.length; ai++) {
        var optId = answers[ai];
        if (typeof optId === 'string') {
          var found = false;
          if (catalog.TIEBREAKERS) {
            for (var tf in catalog.TIEBREAKERS) {
              var qList = catalog.TIEBREAKERS[tf] || [];
              for (var qi = 0; qi < qList.length; qi++) {
                var q = qList[qi];
                if (q.options && q.options.some(function (o) { return o.id === optId; })) {
                  ansMap[q.id] = optId;
                  found = true;
                  break;
                }
              }
              if (found) break;
            }
          }
          if (!found) {
            ansMap[optId.split('_')[0]] = optId;
          }
        }
      }
      answers = ansMap;
    }
    var eligIds = eligibleCourses(subjectGroup, catalog);
    if (eligIds.length === 0) return [];

    var allowed = activitySet(subjectGroup, catalog);
    var base = {};
    for (var i = 0; i < eligIds.length; i++) {
      var cid = eligIds[i];
      var course = catalog.courses ? catalog.courses[cid] : catalog.COURSES.find(function (c) { return c.id === cid; });
      base[cid] = calculateStage1(r, course.activityW, allowed);
    }

    var askInfo = fieldsToAsk(subjectGroup, r, fieldPick, catalog);
    var asked = askInfo.fields;
    if (askInfo.needsPicker && asked.length === 0) {
      if (tieAnswers) {
        for (var p = 0; p < askInfo.pickerOptions.length; p++) {
          var pField = askInfo.pickerOptions[p].id;
          var qList = visibleTiebreakers(subjectGroup, pField, catalog);
          if (qList && qList.length > 0 && tieAnswers[qList[0].id] !== undefined) {
            asked = [pField];
            break;
          }
        }
      }
      if (asked.length === 0 && askInfo.pickerOptions.length > 0) {
        asked = [askInfo.pickerOptions[0].id];
      }
    }

    var tiePoints = {};
    var tieMax = {};
    // Ticket #55: per Course, the fixed questions it earned points on (read only; never changes a score).
    var tieParts = {};

    for (var a = 0; a < asked.length; a++) {
      var field = asked[a];
      var questions = visibleTiebreakers(subjectGroup, field, catalog);

      for (var qIdx = 0; qIdx < questions.length; qIdx++) {
        var qObj = questions[qIdx];
        var qMax = {};
        for (var oi = 0; oi < qObj.options.length; oi++) {
          var optCandidate = qObj.options[oi];
          if (optCandidate.w) {
            for (var targetC in optCandidate.w) {
              if (Object.prototype.hasOwnProperty.call(optCandidate.w, targetC)) {
                qMax[targetC] = Math.max(qMax[targetC] || 0, optCandidate.w[targetC]);
              }
            }
          }
        }
        for (var cidMax in qMax) {
          if (Object.prototype.hasOwnProperty.call(qMax, cidMax)) {
            tieMax[cidMax] = (tieMax[cidMax] || 0) + qMax[cidMax];
          }
        }

        if (answers[qObj.id] !== undefined && answers[qObj.id] !== null) {
          var selections = choiceIds(answers[qObj.id]);
          if (withParts && !selections.every(function (chosen) { return /_other$/.test(chosen) || chosen === 'other'; })) {
            Object.keys(qMax).forEach(function (partCourse) {
              var earned = 0;
              selections.forEach(function (chosen) {
                var picked = qObj.options.find(function (o) { return o.id === chosen; });
                if (picked && picked.w && picked.w[partCourse]) earned += picked.w[partCourse] / selections.length;
              });
              (tieParts[partCourse] = tieParts[partCourse] || []).push({ id: qObj.id, optionIds: selections.slice(), points: earned, max: qMax[partCourse] });
            });
          }
          selections.forEach(function (chosen) {
            if (chosen === qObj.id + '_other' || chosen === 'other' || /_other$/.test(chosen)) {
              // "Other" / custom choice: valid option, contributes 0 tie points
              return;
            }
            var opt = qObj.options.find(function (o) { return o.id === chosen; });
            if (!opt) {
              throw new Error('Unknown option ID: ' + chosen);
            }
            if (opt.w) {
              for (var targetCourse in opt.w) {
                if (Object.prototype.hasOwnProperty.call(opt.w, targetCourse)) {
                  tiePoints[targetCourse] = (tiePoints[targetCourse] || 0) + opt.w[targetCourse] / selections.length;
                }
              }
            }
          });
        }
      }
    }

    var dynamicPoints = {}, dynamicMax = {};
    (dynamicAnswers || []).forEach(function (answer) {
      Object.keys(answer.max).forEach(function (id) {
        dynamicMax[id] = (dynamicMax[id] || 0) + answer.max[id];
        dynamicPoints[id] = (dynamicPoints[id] || 0) + (answer.w[id] || 0);
      });
    });

    var W1 = (catalog.SCORING && catalog.SCORING.W1 !== undefined) ? catalog.SCORING.W1 : 0.6;
    // Half the smallest one-point tick in this session, shared by both picks.
    // One identical raw bonus for every Course; never changes the eligible set.
    var maxima = getTieMax(subjectGroup, catalog);
    var largestMaximum = Math.max.apply(null, eligIds.map(function (id) {
      return (tieMax[id] || maxima[id] || 1) + (dynamicMax[id] || 0);
    }));
    var subjectBonus = (1 - W1) / largestMaximum / 2;
    var res = [];

    for (var k = 0; k < eligIds.length; k++) {
      var id = eligIds[k];
      var cObj = catalog.courses ? catalog.courses[id] : catalog.COURSES.find(function (c) { return c.id === id; });
      var hostField = cObj.field;
      if (catalog && catalog.FIELD_JOINS && catalog.FIELD_JOINS[subjectGroup] && catalog.FIELD_JOINS[subjectGroup][id]) {
        hostField = catalog.FIELD_JOINS[subjectGroup][id];
      }

      var inAsked = asked.indexOf(hostField) !== -1;
      var courseTiePts = tiePoints[id] || 0;
      var groupTieMax = getTieMax(subjectGroup, catalog);
      var courseTieMax = tieMax[id] || groupTieMax[id] || 1;
      var t = inAsked ? (courseTiePts / courseTieMax) : base[id];
      if (dynamicMax[id]) {
        t = ((inAsked ? courseTiePts : base[id] * courseTieMax) + (dynamicPoints[id] || 0)) /
          (courseTieMax + dynamicMax[id]);
        courseTiePts += dynamicPoints[id] || 0;
      }
      var rawScore = W1 * base[id] + (1 - W1) * t;
      var beforeBonus = rawScore;
      var linkedSubjects = (strongestSubjects || []).filter(function (subject) {
        return (COURSE_SUBJECTS[id] || []).indexOf(subject) !== -1;
      });
      if (linkedSubjects.length) rawScore = Math.min(1, rawScore + subjectBonus);
      var pct = Math.round(100 * rawScore);
      var entry = {
        id: id,
        pct: pct,
        rawScore: rawScore,
        tiePts: courseTiePts,
        base: base[id]
      };
      if (withParts) entry.parts = explainParts(cObj, r, allowed, inAsked, tieMax[id] || groupTieMax[id] || 1, dynamicMax[id] || 0,
        W1, tieParts[id] || [], dynamicAnswers || [], id, linkedSubjects, rawScore - beforeBonus);
      res.push(entry);
    }

    res.sort(function (x, y) {
      if (Math.abs(y.rawScore - x.rawScore) > 1e-9) {
        return y.rawScore - x.rawScore;
      }
      if (Math.abs(y.tiePts - x.tiePts) > 1e-9) {
        return y.tiePts - x.tiePts;
      }
      if (Math.abs(y.base - x.base) > 1e-9) {
        return y.base - x.base;
      }
      return 0;
    });

    for (var ri = 0; ri < res.length; ri++) {
      var isJoint = false;
      if (ri > 0 && Math.abs(res[ri].rawScore - res[ri - 1].rawScore) < 1e-9) {
        isJoint = true;
      }
      if (ri < res.length - 1 && Math.abs(res[ri].rawScore - res[ri + 1].rawScore) < 1e-9) {
        isJoint = true;
      }
      if (isJoint) {
        res[ri].joint = true;
      }
    }

    return res;
  }

  /**
   * Ambiguity test: returns true if the spread between 1st and 2nd results is <= AMBIGUITY_SPREAD
   */
  function isAmbiguous(ranked, cat) {
    if (!ranked || ranked.length < 2) return false;
    var catalog = null;
    try {
      catalog = resolveCatalog(cat);
    } catch (e) {
      catalog = null;
    }
    var spreadThreshold = (catalog && catalog.SCORING && catalog.SCORING.AMBIGUITY_SPREAD !== undefined)
      ? catalog.SCORING.AMBIGUITY_SPREAD
      : 5;
    return (ranked[0].pct - ranked[1].pct) <= spreadThreshold;
  }

  /**
   * Strict Rule W5 PII Scrubber
   * Strips phone numbers, email addresses, external URLs, and names before any payload leaves infrastructure.
   * Caps text at 100 characters.
   */
  function sanitizeStudentInput(rawText) {
    if (!rawText || typeof rawText !== 'string') return '';
    var s = rawText.trim().slice(0, 100);
    // Strip HTML/scripts and angle brackets first
    s = s.replace(/[<>{}[\]\\]/g, '');
    // Links and script tags
    s = s.replace(/https?:\/\/\S+/gi, '');
    s = s.replace(/www\.\S+/gi, '');
    // Indian phone numbers and international formats (+91, 10 digits starting 6-9, landlines)
    s = s.replace(/(\+?91[\-\s]?)?[6-9]\d{9}/g, '(contact-removed)');
    s = s.replace(/(\+?\d{1,4}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g, '(contact-removed)');
    // Email addresses
    s = s.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '(email-removed)');
    // Clean spaces
    s = s.replace(/\s+/g, ' ');
    return s.trim();
  }

  /**
   * One quiz attempt for one subject group. Holds the ratings, tie-break answers and
   * field pick, and owns the ADR-0002 sequence (eligibility -> field shortlist ->
   * tie-breakers -> score). The UI asks for questions and hands answers back; it never
   * assembles argument lists for the stage functions itself.
   */
  // Pedagogical associations inferred from the catalog's studyCore descriptions,
  // not admissions requirements. Explicit for review; no BVM membership input.
  var COURSE_SUBJECTS = {
    aiml: ['maths', 'computer_science'], cyber: ['computer_science'], bca: ['computer_science'],
    vfx: ['art', 'computer_science'], vc: ['art', 'english'], bba: ['business_studies', 'accountancy'],
    bcom: ['accountancy', 'maths'], bsw: ['sociology'], nutr: ['biology', 'chemistry'],
    bpharm: ['chemistry', 'biology'], barch: ['art', 'maths'], nursing: ['biology'], bpt: ['biology', 'physics'],
    bhm: ['business_studies'], coreeng: ['physics', 'maths'], med: ['biology', 'chemistry'],
    law: ['political_science', 'english'], uiux: ['art'], psych: ['psychology', 'biology'],
    biotech: ['biology', 'chemistry'], puresci: ['physics', 'maths'], stats: ['maths'],
    marine: ['physics', 'geography'], aviation: ['business_studies'], fashion: ['art'],
    fintech: ['accountancy', 'computer_science'], civilservices: ['economics', 'political_science'],
    sports: ['business_studies']
  };
  Object.keys(COURSE_SUBJECTS).forEach(function (id) { Object.freeze(COURSE_SUBJECTS[id]); });
  Object.freeze(COURSE_SUBJECTS);

  // Grouped prompts, not a claim that every student takes every elective.
  // Other covers combinations/electives not named here. Maths follows #40's answer.
  function subjectOptions(group, maths) {
    if (Array.isArray(group)) {
      // Ticked subjects always; English for everyone; Art and Geography for Humanities students (as before the picker).
      var picked = subjectSelection(group), extra = ['english'];
      if (picked.subjectGroup === 'humanities') extra.push('art', 'geography');
      return picked.subjects.concat(extra.filter(function (id) { return picked.subjects.indexOf(id) === -1; }), ['other']);
    }
    var subjects = {
      bio_math: ['physics', 'chemistry', 'biology', 'maths'],
      bio: ['physics', 'chemistry', 'biology'],
      math: ['physics', 'chemistry', 'computer_science', 'geology'],
      commerce: ['accountancy', 'business_studies', 'economics', 'computer_science'],
      humanities: ['history', 'political_science', 'geography', 'economics', 'sociology', 'psychology', 'art']
    }[group === 'pc_cs' ? 'math' : group];
    if (!subjects) throw new Error('Invalid Subject group');
    subjects = subjects.slice();
    if (group !== 'pc_cs' && maths !== 'no' && (group === 'math' || maths === 'yes') && subjects.indexOf('maths') === -1) subjects.push('maths');
    return subjects.concat(['english', 'other']);
  }

  // The seven shortcuts (one tap) and two tick-only combinations share these subject sets.
  var SUBJECT_COMBINATIONS = {
    bio_math: ['english', 'physics', 'chemistry', 'biology', 'maths'],
    cs_math: ['english', 'physics', 'chemistry', 'maths', 'computer_science'],
    bio: ['english', 'physics', 'chemistry', 'biology'],
    commerce_maths: ['english', 'accountancy', 'business_studies', 'economics', 'maths'],
    commerce_ca: ['english', 'accountancy', 'business_studies', 'economics', 'computer_applications'],
    humanities: ['english', 'history', 'political_science', 'economics', 'sociology', 'psychology'],
    pc_cs: ['english', 'physics', 'chemistry', 'computer_science'],
    commerce_plain: ['english', 'accountancy', 'business_studies', 'economics'],
    humanities_maths: ['english', 'history', 'political_science', 'economics', 'sociology', 'psychology', 'maths']
  };
  Object.keys(SUBJECT_COMBINATIONS).forEach(function (id) { Object.freeze(SUBJECT_COMBINATIONS[id]); });
  Object.freeze(SUBJECT_COMBINATIONS);
  var SUBJECT_IDS = Object.freeze(['physics', 'chemistry', 'biology', 'maths', 'computer_science',
    'accountancy', 'business_studies', 'economics', 'computer_applications', 'history',
    'political_science', 'geography', 'sociology', 'psychology', 'geology', 'art', 'english', 'statistics']);

  function subjectSelection(input) {
    var values = typeof input === 'string' ? SUBJECT_COMBINATIONS[input] : input;
    if (!Array.isArray(values) || !values.length || values.length > SUBJECT_IDS.length ||
        new Set(values).size !== values.length || values.some(function (id) { return SUBJECT_IDS.indexOf(id) === -1; })) {
      throw new Error('Invalid subjects');
    }
    var subjects = values.slice().sort();
    var has = function (id) { return subjects.indexOf(id) !== -1; };
    var combination = null;
    if (has('physics') && has('chemistry') && has('biology')) combination = has('maths') ? 'bio_math' : 'bio';
    // Physics + Chemistry + Maths without Biology is "PCM/CS, or Maths without Biology" whatever else is ticked.
    else if (has('physics') && has('chemistry') && has('maths')) combination = 'cs_math';
    else if (has('physics') && has('chemistry') && has('computer_science')) combination = 'pc_cs';
    else if (has('accountancy') && has('business_studies') && has('economics')) {
      combination = has('maths') ? 'commerce_maths' : has('computer_applications') ? 'commerce_ca' : 'commerce_plain';
    } else if (!has('physics') && !has('chemistry') && !has('biology') && !has('accountancy') &&
        ['history', 'political_science', 'geography', 'sociology', 'psychology'].some(has)) {
      combination = has('maths') ? 'humanities_maths' : 'humanities';
    }
    var group = { cs_math: 'math', pc_cs: 'math', commerce_maths: 'commerce', commerce_ca: 'commerce',
      commerce_plain: 'commerce', humanities_maths: 'humanities' }[combination] || combination;
    // Unmatched sets get no combination. The legacy group only picks the question set and the stored label,
    // so name the closest honest one from what is ticked (it grants no eligibility; see eligibleFromSubjects).
    if (!group) {
      group = has('biology') ? 'bio' : (has('physics') || has('chemistry') || has('maths') || has('computer_science')) ? 'math'
        : (has('accountancy') || has('business_studies') || has('computer_applications')) ? 'commerce' : 'humanities';
    }
    return { subjects: subjects, combinationId: combination, subjectGroup: group, mathsAnswer: has('maths') ? 'yes' : 'no' };
  }

  function eligibleFromSubjects(input, cat) {
    var selection = subjectSelection(input), catalog = resolveCatalog(cat);
    var has = function (id) { return selection.subjects.indexOf(id) !== -1; };
    return catalog.COURSES.filter(function (course) {
      // Unknown mixtures get only the common baseline, never a guessed route.
      if (selection.combinationId === null) return catalog.SUBJECT_GROUPS.every(function (g) {
        return course.eligibleGroups.indexOf(g.id) !== -1;
      });
      var rule = course.subjectEligibility;
      // No sourced subject rule: exactly what the Course allowed before subjects (its groups, and Maths where it needs it).
      if (!rule) return course.eligibleGroups.indexOf(selection.subjectGroup) !== -1 && (course.requiresMaths !== true || has('maths'));
      return rule.routes.some(function (route) { return route.every(has); }) &&
        (!rule.minimumScienceSubjects || ['physics', 'chemistry', 'maths', 'biology', 'computer_science'].filter(has).length >= rule.minimumScienceSubjects);
    }).map(function (course) { return course.id; });
  }

  // EARLY_STOP_MARGIN: The margin by which the #3 Course raw score must lead #4 to consider the top 3 clear and stop early after at least 5 questions.
  var EARLY_STOP_MARGIN = 0.08;

  // Strongest subject bonus in deep-dive tree scoring (ticket #69).
  // A modest nudge for courses linked to the student's strongest subjects,
  // applied after normalizing tree evidence and AI section points.
  var TREE_SUBJECT_BONUS = 0.03;

  function resolveStreamLists(lists) {
    if (lists) return lists;
    if (typeof StreamListsData !== 'undefined' && StreamListsData) return StreamListsData;
    if (typeof globalThis !== 'undefined' && globalThis.StreamListsData) return globalThis.StreamListsData;
    try {
      if (typeof require === 'function') return require('./stream-lists-data.js');
    } catch (e) { /* browser or Apps Script */ }
    return null;
  }

  function resolveQuestionTrees(trees) {
    if (trees) return trees;
    if (typeof QuestionTreesData !== 'undefined' && QuestionTreesData) return QuestionTreesData;
    if (typeof globalThis !== 'undefined' && globalThis.QuestionTreesData) return globalThis.QuestionTreesData;
    try {
      if (typeof require === 'function') return require('./question-trees-data.js');
    } catch (e) { /* browser or Apps Script */ }
    return null;
  }

  function applyStreamFit(ranked, combinationId, streamFit, streamLists, cat) {
    if (!ranked || !ranked.length) return [];
    if (!streamFit || streamFit === 'no' || !combinationId) return ranked.slice();

    var lists = resolveStreamLists(streamLists);
    if (!lists || !lists[combinationId]) {
      throw new Error('Stream fit lists unavailable for combination: ' + combinationId);
    }

    var group = lists[combinationId];
    var yesSet = new Set(group.yes || []);
    var partlySet = new Set(group.partly || []);
    var primarySet = streamFit === 'yes' ? yesSet : partlySet;

    var allowed = [];
    var seen = new Set();
    for (var i = 0; i < ranked.length; i++) {
      if (primarySet.has(ranked[i].id)) {
        allowed.push(Object.assign({}, ranked[i]));
        seen.add(ranked[i].id);
      }
    }

    // Fewer than 3 rule: fill remaining places up to 3 from Partly list, then all eligible, in score order
    if (allowed.length < 3) {
      if (streamFit === 'yes') {
        for (var p = 0; p < ranked.length; p++) {
          if (allowed.length >= 3) break;
          var courseP = ranked[p];
          if (!seen.has(courseP.id) && partlySet.has(courseP.id)) {
            seen.add(courseP.id);
            allowed.push(Object.assign({}, courseP, { filledFrom: 'partly' }));
          }
        }
      }
      for (var e = 0; e < ranked.length; e++) {
        if (allowed.length >= 3) break;
        var courseE = ranked[e];
        if (!seen.has(courseE.id)) {
          seen.add(courseE.id);
          allowed.push(Object.assign({}, courseE, { filledFrom: 'eligible' }));
        }
      }
    }

    return allowed;
  }

  function applyDreamSlot(ranking, courseId, allowed) {
    if (!ranking || !Array.isArray(ranking)) return [];
    if (!courseId || typeof courseId !== 'string') return ranking.slice();
    if (!allowed) return ranking.slice();
    var allowedSet = (typeof Set !== 'undefined' && allowed instanceof Set) ? allowed : new Set(allowed);
    if (!allowedSet.has(courseId)) return ranking.slice();

    var index = -1;
    for (var i = 0; i < ranking.length; i++) {
      if (ranking[i].id === courseId) {
        index = i;
        break;
      }
    }
    if (index !== -1 && index < 3) return ranking.slice();

    var res = ranking.slice();
    if (index >= 3) {
      var item = res.splice(index, 1)[0];
      res.splice(2, 0, item);
      return res;
    }
    return res;
  }

  function allowedCourses(combinationId, streamFit, streamLists, cat, eligible) {
    var elig = eligible || eligibleCourses(combinationId, cat);
    if (!combinationId || !streamFit || streamFit === 'no') return elig.slice();
    var lists = resolveStreamLists(streamLists);
    if (!lists || !lists[combinationId]) return elig.slice();
    var group = lists[combinationId];
    var primary = streamFit === 'yes' ? (group.yes || []) : (group.partly || []);
    return primary.filter(function (cid) {
      return elig.indexOf(cid) !== -1;
    });
  }

  function createSession(subjectGroup, cat, options) {
    options = options || {};
    if (options.subjects !== undefined && !Array.isArray(options.subjects)) throw new Error('Invalid subjects');
    var selection = options.subjects !== undefined || Array.isArray(subjectGroup) ||
      ['cs_math', 'commerce_maths', 'commerce_ca', 'commerce_plain', 'humanities_maths'].indexOf(subjectGroup) !== -1
      ? subjectSelection(options.subjects !== undefined ? options.subjects : subjectGroup) : null;
    if (selection) subjectGroup = selection.subjectGroup;
    var mathsAnswer = subjectGroup === 'pc_cs' ? 'no' : options.mathsAnswer;
    if (selection) mathsAnswer = selection.mathsAnswer;
    if (mathsAnswer != null && mathsAnswer !== 'yes' && mathsAnswer !== 'no') throw new Error('Invalid Maths answer');
    if (subjectGroup === 'pc_cs') subjectGroup = 'math';
    var streamFit = options.streamFit !== undefined && options.streamFit !== null ? options.streamFit : 'no';
    if (['yes', 'partly', 'no'].indexOf(streamFit) === -1) throw new Error('Invalid Stream fit');
    if (selection && selection.combinationId === null) streamFit = 'no';
    var strongest = options.strongestSubjects || [];
    var enjoyed = options.enjoyedSubject || null;
    var subjects = selection ? subjectOptions(selection.subjects) : subjectOptions(subjectGroup, mathsAnswer);
    if (!Array.isArray(strongest) || strongest.length > 2 || new Set(strongest).size !== strongest.length ||
        strongest.some(function (s) { return subjects.indexOf(s) === -1; }) ||
        (enjoyed !== null && subjects.indexOf(enjoyed) === -1)) throw new Error('Invalid Strongest subjects');
    strongest = strongest.slice();
    var catalog = resolveCatalog(cat);
    // Sourced requirements live beside the existing eligibility in the catalog.
    // Filter before every stage, so shortlists, questions and dynamic weights agree.
    if (selection || mathsAnswer === 'no') {
      var filtered = {};
      Object.keys(catalog).forEach(function (key) { filtered[key] = catalog[key]; });
      var eligible = selection ? eligibleFromSubjects(selection.subjects, catalog) : null;
      filtered.COURSES = catalog.COURSES.filter(function (course) {
        return selection ? eligible.indexOf(course.id) !== -1 : course.requiresMaths !== true;
      }).map(function (course) {
        if (!selection || course.eligibleGroups.indexOf(subjectGroup) !== -1) return course;
        return Object.assign({}, course, { eligibleGroups: course.eligibleGroups.concat([subjectGroup]) });
      });
      catalog = filtered;
    }
    var ratings = {};
    var answers = {};
    var pick = null;
    var dynamicAnswers = [];

    function copy(obj) {
      var out = {};
      for (var k in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, k)) out[k] = Array.isArray(obj[k]) ? obj[k].slice() : obj[k];
      }
      return out;
    }

    function nextQuestions() {
      return fieldsToAsk(subjectGroup, ratings, pick, catalog);
    }

    function questions(field) {
      return visibleTiebreakers(subjectGroup, field, catalog);
    }

    var ALL_TREE_COMBINATIONS = [
      'bio_math', 'cs_math', 'pc_cs', 'bio',
      'commerce_maths', 'commerce_ca', 'commerce_plain',
      'humanities', 'humanities_maths'
    ];
    var treeAnswersList = [];
    var treePoints = {};
    var currentNodeId = null;
    var isTreeDone = false;

    function effectiveCombination() {
      return selection ? selection.combinationId : (SUBJECT_COMBINATIONS[subjectGroup] ? subjectGroup : null);
    }

    function loadTree() {
      var combo = effectiveCombination();
      if (!combo || ALL_TREE_COMBINATIONS.indexOf(combo) === -1) return null;
      var currentStreamFit = getStreamFit();
      if (!currentStreamFit) return null;
      var route = (currentStreamFit === 'yes' || currentStreamFit === 'partly') ? 'deep_dive' : (currentStreamFit === 'no' ? 'explore' : null);
      if (!route) return null;
      var allTrees = resolveQuestionTrees(options.questionTrees);
      if (!allTrees) return null;
      return allTrees[combo + '/' + route] || (route === 'deep_dive' ? (allTrees[combo] || null) : null);
    }

    var activeTree = loadTree();
    var treeNodesById = {};
    if (activeTree && Array.isArray(activeTree.nodes)) {
      activeTree.nodes.forEach(function (n) { treeNodesById[n.id] = n; });
      currentNodeId = activeTree.root;
    }

    function hasTree() {
      return !!loadTree();
    }

    function setStreamFit(val) {
      if (selection && selection.combinationId === null) {
        streamFit = 'no';
        return;
      }
      if (['yes', 'partly', 'no'].indexOf(val) === -1) throw new Error('Invalid Stream fit');
      streamFit = val;
      activeTree = loadTree();
      if (activeTree && Array.isArray(activeTree.nodes)) {
        treeNodesById = {};
        activeTree.nodes.forEach(function (n) { treeNodesById[n.id] = n; });
        if (!treeAnswersList.length) {
          currentNodeId = activeTree.root;
          isTreeDone = false;
        }
      } else {
        treeNodesById = {};
        currentNodeId = null;
        isTreeDone = false;
      }
    }

    function getStreamFit() {
      return selection && selection.combinationId === null ? 'no' : streamFit;
    }

    function scoreTreeRaw(dynAnswers, withParts) {
      var dAnswers = dynAnswers || dynamicAnswers || [];
      var dynamicPoints = {}, dynamicMax = {};
      dAnswers.forEach(function (answer) {
        Object.keys(answer.max).forEach(function (cid) {
          dynamicMax[cid] = (dynamicMax[cid] || 0) + answer.max[cid];
          dynamicPoints[cid] = (dynamicPoints[cid] || 0) + (answer.w[cid] || 0);
        });
      });

      var eligIds = eligibleCourses(subjectGroup, catalog);
      var isExplore = getStreamFit() === 'no';
      var r = isExplore ? normalizeRatings(ratings, catalog) : null;
      var allowed = isExplore ? activitySet(subjectGroup, catalog) : null;
      var base = {};
      var W1 = (catalog.SCORING && catalog.SCORING.W1 !== undefined) ? catalog.SCORING.W1 : 0.6;
      if (isExplore) {
        for (var bi = 0; bi < eligIds.length; bi++) {
          var bCid = eligIds[bi];
          var bCourse = catalog.courses ? catalog.courses[bCid] : catalog.COURSES.find(function (c) { return c.id === bCid; });
          base[bCid] = bCourse ? calculateStage1(r, bCourse.activityW, allowed) : 0;
        }
      }

      var totalMaxEvidence = 0;
      treeAnswersList.forEach(function (ans) {
        if (ans.optionId && treeNodesById[ans.nodeId]) {
          var n = treeNodesById[ans.nodeId];
          var opt = (n.options || []).find(function (o) { return o.id === ans.optionId; });
          if (opt && opt.evidence) {
            var qMax = 0;
            (n.options || []).forEach(function (o) {
              if (o.evidence) {
                Object.keys(o.evidence).forEach(function (cid) {
                  if (o.evidence[cid] > qMax) qMax = o.evidence[cid];
                });
              }
            });
            totalMaxEvidence += (qMax || 1);
          }
        }
      });
      if (totalMaxEvidence === 0) totalMaxEvidence = 1;

      var res = [];
      for (var k = 0; k < eligIds.length; k++) {
        var id = eligIds[k];
        var cObj = catalog.courses ? catalog.courses[id] : catalog.COURSES.find(function (c) { return c.id === id; });
        var coursePts = treePoints[id] || 0;
        var dynPts = dynamicPoints[id] || 0;
        var dynMax = dynamicMax[id] || 0;
        var denom = totalMaxEvidence + dynMax;
        var treeRaw = (coursePts + dynPts) / denom;
        var baseRaw = isExplore ? (W1 * (base[id] || 0) + (1 - W1) * treeRaw) : treeRaw;
        var linkedSubjects = (strongest || []).filter(function (s) {
          return (COURSE_SUBJECTS[id] || []).indexOf(s) !== -1;
        });
        var bonus = linkedSubjects.length ? TREE_SUBJECT_BONUS : 0;
        var rawScore = Math.min(1, baseRaw + bonus);
        var pct = Math.round(100 * rawScore);
        var entry = {
          id: id,
          pct: pct,
          rawScore: rawScore,
          tiePts: coursePts + dynPts,
          treePts: coursePts,
          base: isExplore ? (base[id] || 0) : baseRaw
        };
        if (withParts) {
          var parts = [];
          if (isExplore && cObj && cObj.activityW) {
            var m = 0;
            for (var ak in cObj.activityW) {
              if (Object.prototype.hasOwnProperty.call(cObj.activityW, ak) && allowed.indexOf(ak) !== -1) {
                m += cObj.activityW[ak] * 3;
              }
            }
            if (m > 0) {
              for (var ak2 in cObj.activityW) {
                if (!Object.prototype.hasOwnProperty.call(cObj.activityW, ak2) || allowed.indexOf(ak2) === -1 || !(cObj.activityW[ak2] > 0)) continue;
                var ratingVal = r && r[ak2] !== undefined ? r[ak2] : 0;
                var actWeight = cObj.activityW[ak2];
                parts.push({
                  kind: 'activity',
                  id: ak2,
                  rating: ratingVal,
                  weight: actWeight,
                  points: W1 * actWeight * ratingVal / m,
                  gap: W1 * actWeight * (3 - ratingVal) / m
                });
              }
            }
          }
          var treeFactor = isExplore ? (1 - W1) : 1;
          var treeContribution = treeFactor * (coursePts / denom);
          var treeGap = treeFactor * (Math.max(0, totalMaxEvidence - coursePts) / denom);
          var picks = [];
          treeAnswersList.forEach(function (ans) {
            var tn = ans.optionId && treeNodesById[ans.nodeId];
            var to = tn && (tn.options || []).find(function (o) { return o.id === ans.optionId; });
            var ev = to && to.evidence && to.evidence[id];
            if (ev > 0) picks.push({ nodeId: ans.nodeId, choice: to.text, points: ev });
          });
          picks.sort(function (a, b) { return b.points - a.points; });
          parts.push({ kind: 'tree', id: 'tree', points: treeContribution, gap: treeGap, picks: picks });
          dAnswers.forEach(function (answer) {
            if (answer.max[id] === undefined) return;
            var earned = answer.w[id] || 0;
            var written = answer.kind === 'written';
            parts.push({
              kind: written ? 'written' : 'choice',
              origin: 'personalised',
              id: written ? answer.optionId : answer.questionId,
              optionIds: written ? [] : (Array.isArray(answer.optionId) ? answer.optionId.slice() : [answer.optionId]),
              points: treeFactor * (earned / denom),
              gap: treeFactor * ((answer.max[id] - earned) / denom)
            });
          });
          if (bonus > 1e-12) {
            parts.push({ kind: 'subject', id: 'strongest', subjects: linkedSubjects.slice(), points: bonus, gap: 0 });
          }
          entry.parts = parts;
        }
        res.push(entry);
      }

      res.sort(function (x, y) {
        if (Math.abs(y.rawScore - x.rawScore) > 1e-9) return y.rawScore - x.rawScore;
        if (Math.abs(y.tiePts - x.tiePts) > 1e-9) return y.tiePts - x.tiePts;
        if (isExplore && Math.abs(y.base - x.base) > 1e-9) return y.base - x.base;
        return x.id.localeCompare(y.id);
      });
      return res;
    }

    function checkEarlyStop() {
      if (treeAnswersList.length < 5) return false;
      if (treeAnswersList.length >= 8) return true;
      if (!currentNodeId) return true;
      var scored = scoreTreeRaw(dynamicAnswers);
      var filtered = applyStreamFit(scored, effectiveCombination(), getStreamFit(), null, catalog);
      if (filtered.length <= 3) return true;
      if (filtered[2].rawScore - filtered[3].rawScore >= EARLY_STOP_MARGIN) return true;
      return false;
    }

    function answerTree(nodeId, optionIdOrWritten) {
      var currentTree = loadTree();
      if (!currentTree) throw new Error('Session has no tree for this combination and stream fit');
      if (isTreeDone) throw new Error('Tree is already completed');
      if (!currentNodeId || nodeId !== currentNodeId) {
        throw new Error('Expected answer for node ' + currentNodeId + ', got ' + nodeId);
      }
      var node = treeNodesById[nodeId];
      if (!node) throw new Error('Unknown node ID: ' + nodeId);

      var isWritten = false;
      var writtenText = '';
      var optId = null;

      if (optionIdOrWritten && typeof optionIdOrWritten === 'object' && optionIdOrWritten.written !== undefined) {
        isWritten = true;
        writtenText = typeof optionIdOrWritten.written === 'string' ? optionIdOrWritten.written : '';
      } else if (typeof optionIdOrWritten === 'string') {
        if (optionIdOrWritten === 'written' || optionIdOrWritten === 'other') {
          isWritten = true;
        } else {
          optId = optionIdOrWritten;
        }
      } else {
        throw new Error('Invalid answer format');
      }

      if (isWritten) {
        if (!writtenText || !writtenText.trim()) throw new Error('Blank written answer');
        treeAnswersList.push({ nodeId: nodeId, written: writtenText });
        currentNodeId = node.notSureNext || null;
      } else {
        var opt = (node.options || []).find(function (o) { return o.id === optId; });
        if (!opt) throw new Error('Unknown option ID: ' + optId);
        treeAnswersList.push({ nodeId: nodeId, optionId: opt.id });
        if (opt.evidence) {
          Object.keys(opt.evidence).forEach(function (cid) {
            treePoints[cid] = (treePoints[cid] || 0) + opt.evidence[cid];
          });
        }
        currentNodeId = opt.next || null;
      }

      if (checkEarlyStop()) {
        isTreeDone = true;
      }
    }

    if (options.treeAnswers && Array.isArray(options.treeAnswers) && hasTree()) {
      options.treeAnswers.forEach(function (a) {
        answerTree(a.nodeId, a.optionId ? a.optionId : { written: a.written });
      });
    }

    function result() {
      if (hasTree() && treeAnswersList.length > 0) {
        var scored = scoreTreeRaw(dynamicAnswers);
        return applyStreamFit(scored, effectiveCombination(), getStreamFit(), null, catalog);
      }
      var scored = score(subjectGroup, ratings, answers, pick, catalog, dynamicAnswers, strongest);
      return applyStreamFit(scored, effectiveCombination(), getStreamFit(), null, catalog);
    }

    function allowedCoursesList() {
      var elig = eligibleCourses(subjectGroup, catalog);
      var combo = effectiveCombination();
      var fit = getStreamFit();
      if (!combo || !fit || fit === 'no') return elig.slice();
      var lists = resolveStreamLists(options.streamLists);
      if (!lists || !lists[combo]) return elig.slice();
      var group = lists[combo];
      var primary = fit === 'yes' ? (group.yes || []) : (group.partly || []);
      return primary.filter(function (cid) {
        return elig.indexOf(cid) !== -1;
      });
    }

    return {
      subjectGroup: subjectGroup,
      subjects: selection ? selection.subjects.slice() : null,
      combinationId: selection ? selection.combinationId : null,
      mathsAnswer: mathsAnswer,
      eligibleCourses: function () { return eligibleCourses(subjectGroup, catalog); },
      allowedCourses: allowedCoursesList,
      activities: function () { return activitySet(subjectGroup, catalog); },
      rate: function (activityId, value) { ratings[activityId] = value; },
      ratings: function () { return copy(ratings); },
      answeredActivityCount: function () {
        return activitySet(subjectGroup, catalog).filter(function (id) {
          return ratings[id] !== undefined;
        }).length;
      },
      nextQuestions: nextQuestions,
      pickField: function (field) { pick = field || null; },
      fieldPick: function () { return pick; },
      questions: questions,
      answer: function (questionId, optionId) { choiceIds(optionId); answers[questionId] = Array.isArray(optionId) ? optionId.slice() : optionId; },
      answerFor: function (questionId) { return Array.isArray(answers[questionId]) ? answers[questionId].slice() : answers[questionId]; },
      answers: function () { return copy(answers); },
      answerIds: function () { return Object.keys(answers).reduce(function (ids, k) { return ids.concat(answers[k]); }, []); },
      answeredCount: function () { return Object.keys(answers).length; },
      clearAnswers: function () { answers = {}; },
      requiredAnswers: function () {
        var info = nextQuestions();
        var total = 0;
        if (info.needsPicker) {
          if (!pick) return null;
          return questions(pick).length;
        }
        info.fields.forEach(function (f) { total += questions(f).length; });
        return total;
      },
      // This is a server seam: weights and maxima come from stored questions, never the client.
      // Replaces the section atomically; calling it twice cannot count the same answer twice.
      addDynamicAnswers: function (records) {
        var eligible = eligibleCourses(subjectGroup, catalog);
        var seen = {};
        if (!Array.isArray(records)) throw new Error('Invalid dynamic answers');
        dynamicAnswers = records.map(function (record) {
          if (!record || !/^N[0-9a-z]{1,6}$/.test(record.questionId) || seen[record.questionId] ||
              (!record.picks && typeof record.optionId !== 'string') || (!record.picks && !record.w) || !record.max ||
              Array.isArray(record.w) || Array.isArray(record.max)) throw new Error('Invalid dynamic answer');
          seen[record.questionId] = true;
          Object.keys(record.max).forEach(function (id) {
            if (eligible.indexOf(id) === -1 || !Number.isInteger(record.max[id]) || record.max[id] < 0 || record.max[id] > (record.kind === 'written' ? 6 : 3)) throw new Error('Invalid dynamic maximum');
          });
          var selections = record.picks ? choiceIds(record.optionId) : [record.optionId];
          var picks = record.picks || [{ w: record.w }];
          if (!Array.isArray(picks) || picks.length !== selections.length || (record.picks && record.kind === 'written')) throw new Error('Invalid dynamic picks');
          var weights = {};
          picks.forEach(function (selected) {
            if (!selected || !selected.w || Array.isArray(selected.w) || Object.keys(selected.w).length > 2) throw new Error('Invalid dynamic weights');
            Object.keys(selected.w).forEach(function (id) {
              if (!Object.prototype.hasOwnProperty.call(record.max, id) || !Number.isInteger(selected.w[id]) ||
                  selected.w[id] < 0 || selected.w[id] > record.max[id]) throw new Error('Invalid dynamic weight');
              weights[id] = (weights[id] || 0) + selected.w[id] / picks.length;
            });
          });
          return { questionId: record.questionId, optionId: record.optionId, kind: record.kind === 'written' ? 'written' : 'choice', w: weights, max: copy(record.max) };
        });
      },
      result: result,
      streamFit: getStreamFit,
      setStreamFit: setStreamFit,
      hasTree: hasTree,
      tree: loadTree,
      nextTreeQuestion: function () {
        if (!hasTree() || isTreeDone || !currentNodeId) return null;
        return treeNodesById[currentNodeId] || null;
      },
      answerTree: answerTree,
      treeDone: function () {
        return !hasTree() || isTreeDone;
      },
      treeAnswers: function () {
        return treeAnswersList.map(function (a) { return copy(a); });
      },
      popTreeAnswer: function () {
        if (!treeAnswersList.length) return null;
        var popped = treeAnswersList.pop();
        treePoints = {};
        isTreeDone = false;
        var t = loadTree();
        currentNodeId = t ? t.root : null;
        var replayList = treeAnswersList.slice();
        treeAnswersList = [];
        replayList.forEach(function (item) {
          answerTree(item.nodeId, item.optionId ? item.optionId : { written: item.written });
        });
        return popped;
      },
      // Ticket #55: why each Course scored what it did (top `limit` Courses, or all). Read only.
      explain: function (limit) {
        if (hasTree() && treeAnswersList.length > 0) {
          var scored = scoreTreeRaw(dynamicAnswers, true);
          var filtered = applyStreamFit(scored, effectiveCombination(), getStreamFit(), null, catalog);
          return filtered
            .slice(0, limit === undefined ? undefined : limit)
            .map(function (r) {
              return {
                id: r.id,
                rawScore: r.rawScore,
                parts: r.parts
              };
            });
        }
        var scored = score(subjectGroup, ratings, answers, pick, catalog, dynamicAnswers, strongest, true);
        var filtered = applyStreamFit(scored, effectiveCombination(), getStreamFit(), null, catalog);
        return filtered
          .slice(0, limit === undefined ? undefined : limit)
          .map(function (r) { return { id: r.id, rawScore: r.rawScore, parts: r.parts }; });
      },
      isAmbiguous: function () { return isAmbiguous(result().slice(0, 3), catalog); }
    };
  }

  return {
    EARLY_STOP_MARGIN: EARLY_STOP_MARGIN,
    TREE_SUBJECT_BONUS: TREE_SUBJECT_BONUS,
    COURSE_SUBJECTS: COURSE_SUBJECTS,
    SUBJECT_COMBINATIONS: SUBJECT_COMBINATIONS,
    SUBJECT_IDS: SUBJECT_IDS,
    subjectSelection: subjectSelection,
    eligibleFromSubjects: eligibleFromSubjects,
    subjectOptions: subjectOptions,
    choiceIds: choiceIds,
    createSession: createSession,
    applyStreamFit: applyStreamFit,
    applyDreamSlot: applyDreamSlot,
    allowedCourses: allowedCourses,
    eligibleCourses: eligibleCourses,
    activitySet: activitySet,
    visibleTiebreakers: visibleTiebreakers,
    allVisibleOptionIds: allVisibleOptionIds,
    fieldScores: fieldScores,
    fieldsToAsk: fieldsToAsk,
    score: score,
    isAmbiguous: isAmbiguous,
    getTieMax: getTieMax,
    calculateStage1: calculateStage1,
    normalizeRatings: normalizeRatings,
    sanitizeStudentInput: sanitizeStudentInput
  };
}));

