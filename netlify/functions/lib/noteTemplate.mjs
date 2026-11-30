import { readFileSync } from 'node:fs';
import { prefilter, normal, hasEvidenceQuote } from './honesty.mjs';
import { redact } from './redact.mjs';
import CATALOG from '../../../catalog.js';
import courseLinks from '../../../course-links.js';
import noteText from '../../../note-text.js';
import Text from '../../../school-text.js';
import { NOTE_BANNED_WORDS, NOTE_MIN_WORDS, NOTE_MAX_WORDS, NOTE_COURSE_MAX_WORDS, NOTE_OVERALL_MAX_WORDS } from './aiPrompt.mjs';

const template = Text.noteTemplate;

const exams = JSON.parse(readFileSync(new URL('../../../data/research/exams-after12.json', import.meta.url), 'utf8'));
const eligibilityRules = JSON.parse(readFileSync(new URL('../../../data/research/eligibility-rules.json', import.meta.url), 'utf8'));

export function getOfficialRouteRule(courseId) {
  if (!courseId || typeof courseId !== 'string') return null;
  const entry = eligibilityRules.find(r => r.courseId === courseId);
  if (!entry) return null;
  return entry.requiredSubjects?.rule ||
    entry.institutions?.find(i => i.rule)?.rule ||
    entry.institutions?.find(i => i.requiredSubjects?.rule)?.requiredSubjects?.rule ||
    null;
}

export function getOfficialRouteLine(courseId) {
  if (!courseId || typeof courseId !== 'string') return null;
  const entry = eligibilityRules.find(r => r.courseId === courseId);
  if (!entry) return null;
  const targetCourse = (CATALOG.COURSES || []).find(c => c.id === courseId);
  const name = targetCourse ? (targetCourse.name || targetCourse.abbr) : courseId;
  if (entry.requiredSubjects?.rule) {
    return `Official requirement for ${name}: ${entry.requiredSubjects.rule}`;
  }
  const inst = (entry.institutions || []).find(i => i.rule || i.requiredSubjects?.rule);
  if (inst) {
    const instRule = inst.rule || inst.requiredSubjects?.rule;
    return `At ${inst.name}: ${instRule}`;
  }
  return null;
}

const noteBannedWord = new RegExp('\\b(?:' + NOTE_BANNED_WORDS.join('|') + ')\\b', 'i');

const EXTRA_BANNED_COLLEGES = ['AIIMS', 'NIT', 'IIT', 'IIM', 'NLU', 'IISER', 'NID', 'TISS'];

const escapeRegex = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function buildBannedCollegesRegex(catalog) {
  const set = new Set(EXTRA_BANNED_COLLEGES);
  for (const c of catalog.COURSES || []) {
    for (const link of c.collegeLinks || []) {
      if (!link.name) continue;
      const full = link.name.trim();
      set.add(full);
      const m = full.match(/^(.*?)\s*\((.*?)\)$/);
      if (m) {
        if (m[1].trim()) set.add(m[1].trim());
        const inside = m[2].trim();
        const acronyms = inside.match(/\b[A-Z]{2,}\b/g);
        if (acronyms) acronyms.forEach(a => set.add(a));
      }
    }
  }
  const escapeRegex = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns = Array.from(set).filter(Boolean).sort((a, b) => b.length - a.length).map(escapeRegex);
  return new RegExp(`(?<!\\p{L})(?:${patterns.join('|')})(?!\\p{L})`, 'iu');
}

const BANNED_COLLEGES_REGEX = buildBannedCollegesRegex(CATALOG);

const ENTRY_VOCAB_REGEX = /\b(?:streams?|subjects?|math(?:s|ematics)?|biology|physics|chemistry|background|eligib(?:le|ility)|needs?|needed|requir(?:e|ed|es|ement|ements)|allowed|without|(?:commerce|science|humanities)\s+students?|can(?:\s+also)?\s+(?:join|take|study|do))\b|\bany\s+stream\b/i;

function getCourseKeywords(courseId) {
  const names = new Set();
  if (!courseId) return [];
  names.add(courseId.toLowerCase());
  const c = CATALOG.COURSES.find(x => x.id === courseId);
  if (c) {
    if (c.name) names.add(c.name.toLowerCase());
    if (c.abbr) names.add(c.abbr.toLowerCase());
    const cleanName = c.name.replace(/^(?:B\.Sc(?:\s*\/\s*B\.Tech)?|B\.Tech|B\.A(?:\s*\/\s*B\.Sc)?|BCA|BBA|B\.Com|B\.Des|B\.Pharm|BPT|BSW|BHM|MBBS\s*\/\s*BDS)\s*(?:—|-|in)?\s*/i, '').trim().toLowerCase();
    if (cleanName) names.add(cleanName);
    const cleanAbbr = c.abbr.replace(/^(?:B\.Sc|B\.Tech|B\.A|BCA|BBA|B\.Com|B\.Des|B\.Pharm|BPT|BSW|BHM)\s*/i, '').trim().toLowerCase();
    if (cleanAbbr) names.add(cleanAbbr);
  }
  if (courseId === 'aiml') {
    names.add('ai and ml');
    names.add('ai & ml');
    names.add('artificial intelligence');
    names.add('machine learning');
    names.add('ai');
  } else if (courseId === 'cyber') {
    names.add('cybersecurity');
    names.add('cyber security');
    names.add('ethical hacking');
    names.add('cyber forensics');
  } else if (courseId === 'med') {
    names.add('medicine');
    names.add('doctor');
    names.add('mbbs');
    names.add('bds');
  } else if (courseId === 'bpharm') {
    names.add('pharmacy');
    names.add('pharmaceutical');
  } else if (courseId === 'marine') {
    names.add('merchant navy');
    names.add('nautical science');
    names.add('marine engineering');
  } else if (courseId === 'puresci') {
    names.add('pure sciences');
    names.add('physics');
    names.add('space tech');
  } else if (courseId === 'coreeng') {
    names.add('engineering');
    names.add('core engineering');
  }
  return [...names].filter(Boolean);
}

function hasIneligibleEntryClaim(text, ineligibleCourseIds) {
  if (!text || typeof text !== 'string' || !ineligibleCourseIds || ineligibleCourseIds.length === 0) return false;
  const coursePatterns = [];
  for (const cid of ineligibleCourseIds) {
    const keywords = getCourseKeywords(cid);
    for (const kw of keywords) {
      coursePatterns.push(new RegExp(`\\b${escapeRegex(kw)}\\b`, 'i'));
    }
  }
  if (coursePatterns.length === 0) return false;

  const sentences = text.split(/(?<=[.!?])\s+|\n+/u).map(s => s.trim()).filter(Boolean);
  for (const sentence of sentences) {
    const mentionsCourse = coursePatterns.some(p => p.test(sentence));
    if (mentionsCourse && ENTRY_VOCAB_REGEX.test(sentence)) {
      return true;
    }
  }
  return false;
}

const UNCONDITIONAL_MONEY_OR_RANK = /(?:\btop\s*\d+\b|\bnumber\s+one\b|\bper\s+annum\b|\brank(?:ed|ing|s)?\b|\bsalar(?:y|ies)\b|\bstipends?\b|\bfees?\b|\btuition\b|\blakhs?\b|\bcrores?\b|\bLPA\b|\bINR\b|\bUSD\b|\bEUR\b|\bGBP\b|\brupees?\b|\bRs\.?\b|[₹$€£]|\d\s*%)/iu;
const PAY_WORDS = '(?:pay|pays|paying|paid|earn|earns|earning|earnings|cost|costs|costing|package|packages)';
const CURRENCY_OR_NUMBER = '(?:\\d+|[₹$€£]|Rs\\.?|rupees?|lakhs?|crores?|LPA|INR|USD|EUR|GBP)';
const GAP = '(?:\\s+\\S+){0,3}\\s+';
const CONDITIONAL_MONEY_FORWARD = new RegExp(`\\b${PAY_WORDS}\\b${GAP}${CURRENCY_OR_NUMBER}`, 'iu');
const CONDITIONAL_MONEY_BACKWARD = new RegExp(`${CURRENCY_OR_NUMBER}${GAP}\\b${PAY_WORDS}\\b`, 'iu');

function hasBannedMoneyOrRank(text) {
  if (UNCONDITIONAL_MONEY_OR_RANK.test(text)) return true;
  if (CONDITIONAL_MONEY_FORWARD.test(text)) return true;
  if (CONDITIONAL_MONEY_BACKWARD.test(text)) return true;
  return false;
}

function cutWordBoundary(text, maxChars = 50) {
  const trimmed = normal(text);
  if (trimmed.length <= maxChars) return trimmed;
  const cut = trimmed.slice(0, maxChars);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 0 ? cut.slice(0, lastSpace) : cut).trim();
}

export function templateNote(ranking, ratings, context) {
  const top = ranking.slice(0, 3).map(({ id }) => CATALOG.COURSES.find(c => c.id === id));
  const resolved = top.flatMap(course => courseLinks(course, exams));
  // Preserve the note's reviewed shape and ordering: colleges first, then exams.
  const links = ['college', 'exam'].flatMap(kind => resolved.filter(link => link.kind === kind))
    .map(({ course_id, label, url }) => ({ course_id, label, url }));

  // Legacy callers without a context object receive the original single-string note
  if (context === undefined) {
    const note = noteText(ranking, ratings, CATALOG, template);
    return { note, links };
  }

  const { written = {}, labels = {}, dream = '', matters_most = [], tree_choices = [], clashCourseId = null, clashOutcome = null, dreamCourseId = null, dreamSlotApplied = false } = context;

  // A written answer is quotable only if it passes the honesty pre-filter (no injection, troll or vague text) and is
  // not labelled anything but genuine. Unlabelled answers (AI off) are judged by the pre-filter alone.
  const quotable = (val, label) => typeof val === 'string' && hasEvidenceQuote(val) && prefilter(val) === null &&
    (label === undefined || label === 'genuine');
  const quotePool = [
    ...Object.entries(written).filter(([id, val]) => quotable(val, labels[id])).map(([, val]) => cutWordBoundary(val, 50)),
    ...(quotable(dream, 'genuine') ? [cutWordBoundary(dream, 50)] : [])
  ];

  // Build the structured fallback note with identical shape to the AI counsellor note.
  const courses = top.map((course) => {
    const isDreamSlot = dreamSlotApplied && course.id === dreamCourseId;
    const liked = CATALOG.ACTIVITIES.filter(a => (ratings[a.id] || 0) >= 2 && (course.activityW?.[a.id] || 0) > 0).slice(0, 2);
    const evidence = [];
    if (isDreamSlot && quotable(dream, 'genuine')) {
      evidence.push({ quote: cutWordBoundary(dream, 50) });
    }
    for (const a of liked) evidence.push({ option_id: a.id });
    // A tree student's own chosen options whose evidence points to this Course (at most 2, so 4 items in all).
    for (const t of tree_choices.filter((c) => (c.evidence?.[course.id] || 0) > 0).slice(0, 2)) evidence.push({ option_id: t.option_id });

    let explanation;
    if (isDreamSlot) {
      explanation = `Your aim to study ${course.abbr} gave it a direct place in your top three to explore.`;
    } else if (liked.length === 2) {
      explanation = `You rated ${liked[0].label} and ${liked[1].label} highly, which match what you would study in ${course.abbr}.`;
    } else if (liked.length === 1) {
      explanation = `Your high rating for ${liked[0].label} links directly to the work and projects in ${course.abbr}.`;
    } else {
      explanation = `Your choices across the situation questions and activities showed a solid fit with ${course.abbr}.`;
    }
    return { course_id: course.id, explanation, evidence };
  });

  const isClose = (ranking[0].pct - (ranking[1]?.pct || 0)) <= CATALOG.SCORING.AMBIGUITY_SPREAD;
  let overall = isClose
    ? 'Your top courses were close together, meaning you have more than one strong direction to explore.'
    : `Your answers point most clearly to ${top[0]?.abbr || 'your top course'}, with other strong options close behind.`;

  if (Array.isArray(matters_most) && matters_most.length > 0) {
    const firstId = matters_most.find(m => typeof m === 'string');
    if (firstId && Text.messages['matters.' + firstId]) {
      overall += ` You noted that ${Text.t('matters.' + firstId).toLowerCase()} matters most to you.`;
    }
  }

  if (clashOutcome === 'keep_dream' && clashCourseId) {
    const routeLine = getOfficialRouteLine(clashCourseId);
    if (routeLine) {
      let baseOverall = isClose
        ? 'Your top courses were close together.'
        : `Your answers point to ${top[0]?.abbr || 'your top course'}.`;

      if (Array.isArray(matters_most) && matters_most.length > 0) {
        const firstId = matters_most.find(m => typeof m === 'string');
        if (firstId && Text.messages['matters.' + firstId]) {
          baseOverall += ` You noted that ${Text.t('matters.' + firstId).toLowerCase()} matters most to you.`;
        }
      }

      if (quotePool.length > 0) {
        baseOverall += ` In your own words: “${cutWordBoundary(quotePool[0], 25)}”.`;
      }
      baseOverall += ` ${routeLine}`;

      if (`${baseOverall} ${template.closing}`.trim().split(/\s+/u).length <= NOTE_OVERALL_MAX_WORDS) {
        overall = `${baseOverall} ${template.closing}`;
      } else if (`${baseOverall}`.trim().split(/\s+/u).length <= NOTE_OVERALL_MAX_WORDS) {
        overall = baseOverall;
      } else {
        overall = `Your answers point to ${top[0]?.abbr || 'your top course'}. ${routeLine}`;
      }
    } else {
      overall += ' ' + template.closing;
    }
  } else {
    const tail = ' Next, compare what students study in a normal week. ' + template.closing;
    // The quote makes room by dropping the generic "Next" sentence, keeping the overall reading within its word limit.
    const withQuote = quotePool.length > 0 ? `${overall} In your own words: “${quotePool[0]}” ${template.closing}` : null;
    overall = withQuote && withQuote.trim().split(/\s+/u).length <= NOTE_OVERALL_MAX_WORDS ? withQuote : overall + tail;
  }

  const note = { courses, overall };

  return { note, links };
}

export function modelNote(input, ranking, ratings, { adjustments = [], before = [], written = {}, labels = {}, chosenOptions = null, dream = '', mattersMost = [], treeChoices = [], clashCourseId = null, clashOutcome = null, dreamCourseId = null, dreamSlotApplied = false, eligibleCourses = null, slotDisplacedId = null } = {}) {
  const fallback = typeof input === 'string'
    ? templateNote(ranking, ratings)
    : templateNote(ranking, ratings, { written, labels, dream, matters_most: mattersMost, tree_choices: treeChoices, clashCourseId, clashOutcome, dreamCourseId, dreamSlotApplied });
  const genuine = [
    ...Object.entries(written).filter(([id]) => labels[id] === 'genuine').map(([, value]) => normal(value)),
    ...(dream && typeof dream === 'string' && dream.trim() ? [normal(dream)] : [])
  ];

  const ineligibleCourseIds = new Set();
  if (clashCourseId) ineligibleCourseIds.add(clashCourseId);
  if (dreamCourseId) {
    if (eligibleCourses) {
      const elSet = new Set(eligibleCourses);
      if (!elSet.has(dreamCourseId)) ineligibleCourseIds.add(dreamCourseId);
    } else if (!dreamSlotApplied) {
      ineligibleCourseIds.add(dreamCourseId);
    }
  }

  if (typeof input === 'string') {
    const text = input;
    const count = text.trim().split(/\s+/u).length;
    const quoted = [...text.matchAll(/["“]([^"”]+)["”]/g), ...text.matchAll(/(?:^|\s)'([^']+)'(?=[\s,.!?]|$)/g)].map((match) => match[1]);
    const moved = adjustments.filter((a) => ranking.findIndex((c) => c.id === a.course_id) < before.findIndex((c) => c.id === a.course_id));
    const problem =
      quoted.some((quote) => !genuine.some((answer) => answer.includes(normal(quote)))) ? 'unsupported_quote' :
      !/\byou(?:r)?\b/i.test(text) ? 'missing_you' :
      ['injection', 'troll'].includes(prefilter(text)) ? 'injection_or_troll' :
      [...text].some((char) => /\p{L}/u.test(char) && !/\p{Script=Latin}/u.test(char)) ? 'non_latin' :
      redact(text, { preserveLength: true }) !== text ? 'redaction_changed' :
      count < NOTE_MIN_WORDS ? `too_short(${count},${NOTE_MIN_WORDS})` :
      count > NOTE_MAX_WORDS ? `too_long(${count},${NOTE_MAX_WORDS})` :
      /https?:|www\.|[<>{}\u0000-\u001f]/i.test(text) ? 'url_or_markup' :
      /\byour\s+dreams?\b/i.test(text) ? 'your_dream' :
      text.match(noteBannedWord) ? 'banned_word:' + text.match(noteBannedWord)[0].toLowerCase() :
      /\d+(?:%|,\d{3})/.test(text) ? 'statistic' :
      hasBannedMoneyOrRank(text) ? 'banned_money_or_rank' :
      BANNED_COLLEGES_REGEX.test(text) ? 'college_name' :
      hasIneligibleEntryClaim(text, [...ineligibleCourseIds]) ? 'unsupported_route_claim' :
      moved.some((a) => !adjustments.some((b) => b.course_id === a.course_id && normal(text).includes(normal(b.quote)))) ? 'missing_evidence_quote' : null;
    if (problem) return { ...fallback, accepted: false, rule: problem };
    let finalNoteText = text.trim();
    if (clashOutcome === 'keep_dream' && clashCourseId) {
      const routeLine = getOfficialRouteLine(clashCourseId);
      if (routeLine && !finalNoteText.includes(routeLine)) {
        finalNoteText += ` ${routeLine}`;
      }
    }
    const finalWordCount = finalNoteText.trim().split(/\s+/u).length;
    if (finalWordCount > NOTE_MAX_WORDS) return { ...fallback, accepted: false, rule: `too_long(${finalWordCount},${NOTE_MAX_WORDS})` };
    return { note: finalNoteText + ' ' + template.closing, links: fallback.links, accepted: true };
  }

  // Structured note validation
  const note = input;
  if (!note || typeof note !== 'object' || !Array.isArray(note.courses) || typeof note.overall !== 'string') {
    return { ...fallback, accepted: false, rule: 'note_shape' };
  }

  const topCourseIds = ranking.slice(0, 3).map(c => c.id);
  // Note fix 2026-11-02: the Dream slot puts the Dream Course at place 3 and moves the old third Course to place 4.
  // A card for that one Course (and only it) is checked like every other card, then dropped from what is shown.
  const displacedId = dreamSlotApplied && typeof slotDisplacedId === 'string' && ranking[3]?.id === slotDisplacedId ? slotDisplacedId : null;
  // A dream of one or two words cannot reach the general evidence bar; its whole text, letter for letter, is the
  // smallest acceptable quote (the same rule the Dream mapping uses, HANDOFF-49). Every other quote keeps the bar.
  const dreamText = typeof dream === 'string' ? normal(dream) : '';
  const evidenceQuote = (q) => hasEvidenceQuote(q) || (dreamText !== '' && normal(q) === dreamText);

  // Check duplicate course IDs
  const seenCourses = new Set();
  for (const c of note.courses) {
    if (seenCourses.has(c.course_id)) {
      return { ...fallback, accepted: false, rule: 'duplicate_course' };
    }
    seenCourses.add(c.course_id);
  }

  // MEDIUM-8: Check slotted dream course evidence first
  if (dreamSlotApplied && dreamCourseId) {
    const dreamCard = note.courses.find(c => c.course_id === dreamCourseId);
    if (!dreamCard) return { ...fallback, accepted: false, rule: 'missing_dream_course_card' };
    const dreamNorm = normal(dream || '');
    const hasDreamQuote = Array.isArray(dreamCard.evidence) && dreamCard.evidence.some(e =>
      typeof e?.quote === 'string' && evidenceQuote(e.quote) && dreamNorm.includes(normal(e.quote))
    );
    if (!hasDreamQuote) {
      return { ...fallback, accepted: false, rule: 'missing_dream_quote_evidence' };
    }
  }

  function checkText(t) {
    if (['injection', 'troll'].includes(prefilter(t))) return 'injection_or_troll';
    if ([...t].some((char) => /\p{L}/u.test(char) && !/\p{Script=Latin}/u.test(char))) return 'non_latin';
    if (redact(t, { preserveLength: true }) !== t) return 'redaction_changed';
    if (/https?:|www\.|[<>{}\u0000-\u001f]/i.test(t)) return 'url_or_markup';
    if (/\byour\s+dreams?\b/i.test(t)) return 'your_dream';
    if (hasIneligibleEntryClaim(t, [...ineligibleCourseIds])) return 'unsupported_route_claim';
    const banned = t.match(noteBannedWord);
    if (banned) return 'banned_word:' + banned[0].toLowerCase();
    if (/\d+(?:%|,\d{3})/.test(t)) return 'statistic';
    if (hasBannedMoneyOrRank(t)) return 'banned_money_or_rank';
    if (BANNED_COLLEGES_REGEX.test(t)) return 'college_name';
    return null;
  }

  // Check each course
  for (const c of note.courses) {
    if (!topCourseIds.includes(c.course_id) && c.course_id !== displacedId) return { ...fallback, accepted: false, rule: 'unranked_course' };

    if (!c.explanation || typeof c.explanation !== 'string' || !c.explanation.trim()) {
      return { ...fallback, accepted: false, rule: 'empty_explanation' };
    }

    const expCount = c.explanation.trim().split(/\s+/u).length;
    if (expCount > NOTE_COURSE_MAX_WORDS) return { ...fallback, accepted: false, rule: `too_long(${expCount},${NOTE_COURSE_MAX_WORDS})` };

    const expProblem = checkText(c.explanation);
    if (expProblem) return { ...fallback, accepted: false, rule: expProblem };

    const quotedInExp = [...c.explanation.matchAll(/["“]([^"”]+)["”]/g), ...c.explanation.matchAll(/(?:^|\s)'([^']+)'(?=[\s,.!?]|$)/g)].map(m => m[1]);
    if (quotedInExp.some(q => !genuine.some(a => a.includes(normal(q))))) {
      return { ...fallback, accepted: false, rule: 'unsupported_quote' };
    }

    if (!Array.isArray(c.evidence)) {
      return { ...fallback, accepted: false, rule: 'invalid_evidence_shape' };
    }
    if (c.evidence.length > 4) {
      return { ...fallback, accepted: false, rule: 'too_many_evidence_items' };
    }

    for (const ev of c.evidence) {
      if (!ev || typeof ev !== 'object') return { ...fallback, accepted: false, rule: 'invalid_evidence_shape' };
      const hasOpt = typeof ev.option_id === 'string';
      const hasQ = typeof ev.quote === 'string';
      if ((hasOpt && hasQ) || (!hasOpt && !hasQ)) return { ...fallback, accepted: false, rule: 'invalid_evidence_shape' };

      if (hasOpt) {
        const optId = ev.option_id.trim();
        if (!optId || optId === 'other') return { ...fallback, accepted: false, rule: 'invalid_evidence_option' };
        if (!chosenOptions || chosenOptions.size === 0 || !chosenOptions.has(ev.option_id)) {
          return { ...fallback, accepted: false, rule: 'unselected_option' };
        }
      }

      if (hasQ) {
        if (!evidenceQuote(ev.quote)) return { ...fallback, accepted: false, rule: 'invalid_evidence_quote' };
        if (!genuine.some(a => a.includes(normal(ev.quote)))) {
          return { ...fallback, accepted: false, rule: 'unsupported_quote' };
        }
      }
    }
  }

  // MEDIUM-6: Check moved courses evidence quote
  const moved = adjustments.filter((a) => ranking.findIndex((c) => c.id === a.course_id) < before.findIndex((c) => c.id === a.course_id));
  for (const a of moved) {
    const courseCard = note.courses.find(c => c.course_id === a.course_id);
    if (!courseCard) return { ...fallback, accepted: false, rule: 'missing_evidence_quote' };
    const hasMatchingQuote = Array.isArray(courseCard.evidence) && courseCard.evidence.some(e => e.quote && normal(e.quote) === normal(a.quote));
    if (!hasMatchingQuote) return { ...fallback, accepted: false, rule: 'missing_evidence_quote' };
  }

  // Check overall reading
  if (!/\byou(?:r)?\b/i.test(note.overall)) return { ...fallback, accepted: false, rule: 'missing_you' };

  const overallProblem = checkText(note.overall);
  if (overallProblem) return { ...fallback, accepted: false, rule: overallProblem };

  const quotedInOverall = [...note.overall.matchAll(/["“]([^"”]+)["”]/g), ...note.overall.matchAll(/(?:^|\s)'([^']+)'(?=[\s,.!?]|$)/g)].map(m => m[1]);
  if (quotedInOverall.some(q => !genuine.some(a => a.includes(normal(q))))) {
    return { ...fallback, accepted: false, rule: 'unsupported_quote' };
  }

  if (clashOutcome === 'keep_dream' && clashCourseId) {
    const routeLine = getOfficialRouteLine(clashCourseId);
    if (routeLine && !note.overall.includes(routeLine)) {
      note.overall = note.overall.trim() + ` ${routeLine}`;
    }
  }

  const overallCount = note.overall.trim().split(/\s+/u).length;
  if (overallCount > NOTE_OVERALL_MAX_WORDS) return { ...fallback, accepted: false, rule: `too_long(${overallCount},${NOTE_OVERALL_MAX_WORDS})` };

  const overallWithClosing = note.overall.trim().endsWith(template.closing)
    ? note.overall.trim()
    : note.overall.trim() + ' ' + template.closing;

  const validatedNote = {
    courses: note.courses.filter(c => c.course_id !== displacedId),
    overall: overallWithClosing
  };

  return { note: validatedNote, links: fallback.links, accepted: true };
}
