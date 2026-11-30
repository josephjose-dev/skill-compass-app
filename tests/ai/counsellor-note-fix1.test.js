const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Scoring = require('../../scoring.js');
const CATALOG = require('../../catalog.js');
const Text = require('../../school-text.js');

// 1. HIGH-1: parseNote helper and stringified storage
test('HIGH-1: parseNote parses JSON structured note, preserves plain text, and handles malformed JSON safely', async () => {
  const NoteText = require('../../note-text.js');
  const parseNote = NoteText.parseNote;
  assert.equal(typeof parseNote, 'function', 'parseNote must be exported by note-text.js');

  // Parsed from valid JSON string
  const structured = { courses: [{ course_id: 'bca', explanation: 'Good fit', evidence: [] }], overall: 'Overall reading' };
  const parsed = parseNote(JSON.stringify(structured));
  assert.deepEqual(parsed, structured);

  // Already an object
  assert.deepEqual(parseNote(structured), structured);

  // Legacy plain-text note returned as string
  const legacy = 'You rated coding highly. More than one direction can fit you.';
  assert.equal(parseNote(legacy), legacy);

  // Malformed JSON starting with { falls back safely, never throws, never prints raw JSON
  const broken = '{"courses": [broken json';
  const safeBroken = parseNote(broken);
  assert.notEqual(safeBroken, broken, 'must not return raw broken JSON');
  assert.ok(typeof safeBroken === 'string' || typeof safeBroken === 'object');
});

test('HIGH-1: school-report renders round-tripped JSON string as structured note, not raw JSON', () => {
  const html = {}, nodes = new Map();
  const node = id => {
    if (!nodes.has(id)) nodes.set(id, {
      innerHTML: '', textContent: '', focus() {}, removeAttribute() {}, querySelectorAll() { return []; },
      insertAdjacentHTML(position, markup) { (html[id] ||= []).push([position, markup]); }
    });
    return nodes.get(id);
  };
  const context = vm.createContext({
    SchoolText: Text, NoteText: require('../../note-text.js'), CourseLinks: require('../../course-links.js'),
    ReportData: { exams: require('../../data/research/exams-after12.json'), template: Text.noteTemplate }, Scoring,
    SchoolContract: require('../../school-contract.js'),
    window: { addEventListener() {} },
    document: {
      title: 'x', getElementById: node, querySelector: node,
      querySelectorAll: selector => selector === '.course-result' ? [0, 1, 2].map(i => node('course' + i)) : []
    }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../../catalog.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../../school-reasons.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../../note-text.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../../school-report.js'), 'utf8'), context);

  const ranking = [{ id: 'bca', pct: 90 }, { id: 'aiml', pct: 85 }, { id: 'cyber', pct: 80 }];
  const structuredNote = {
    courses: [{ course_id: 'bca', explanation: 'You enjoy coding.', evidence: [{ option_id: 'm_code' }] }],
    overall: 'Your answers reflect practical technology.'
  };

  // Pass stringified JSON as would come from text column
  context.window.SchoolReport.mount({
    ranking,
    ratings: { m_code: 3 },
    note: JSON.stringify(structuredNote),
    choiceQuestions: []
  });

  const noteMarkup = html['.course-result'].find(([pos]) => pos === 'beforebegin')[1];
  assert.ok(!noteMarkup.includes('{"courses"'), 'must not render raw JSON string');
  assert.ok(noteMarkup.includes('class="note-course"'), 'must render structured course card');
  assert.ok(noteMarkup.includes('class="note-overall"'), 'must render structured overall reading');
});

// 2. MEDIUM-2: evidence items validation
test('MEDIUM-2: modelNote rejects empty option_id and short/empty quote', async () => {
  const { modelNote } = await import('../../netlify/functions/lib/noteTemplate.mjs');
  const ranking = [{ id: 'bca', pct: 90 }, { id: 'cyber', pct: 85 }, { id: 'aiml', pct: 80 }];
  const base = (evidence) => ({
    courses: [{ course_id: 'bca', explanation: 'You enjoy coding computers.', evidence }],
    overall: 'Overall reading for you.'
  });

  // Empty option_id
  const r1 = modelNote(base([{ option_id: '' }]), ranking, {}, { chosenOptions: new Set(['m_code']) });
  assert.equal(r1.accepted, false);
  assert.match(r1.rule, /unselected_option|invalid_evidence/);

  // Whitespace option_id
  const r2 = modelNote(base([{ option_id: '   ' }]), ranking, {}, { chosenOptions: new Set(['m_code']) });
  assert.equal(r2.accepted, false);

  // Empty quote
  const r3 = modelNote(base([{ quote: '' }]), ranking, {}, { written: { N7: 'I built an app' }, labels: { N7: 'genuine' } });
  assert.equal(r3.accepted, false);
  assert.match(r3.rule, /unsupported_quote|invalid_evidence/);

  // Short quote (< 3 words and < 15 chars)
  const r4 = modelNote(base([{ quote: 'a' }]), ranking, {}, { written: { N7: 'I built an app' }, labels: { N7: 'genuine' } });
  assert.equal(r4.accepted, false);
  assert.match(r4.rule, /unsupported_quote|invalid_evidence/);

  // Missing both fields
  const r5 = modelNote(base([{}]), ranking, {}, {});
  assert.equal(r5.accepted, false);
});

// 3. MEDIUM-3: a bad note replaces only note, keeping score changes
test('MEDIUM-3: a valid score change with a bad evidence item keeps the score change and uses fallback note', async () => {
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  const { REASON_SCHEMA } = await import('../../netlify/functions/lib/aiSchema.mjs');
  const { payload, fakeStore, spend, request } = require('./fixtures.js');

  // Verify REASON_SCHEMA constraints
  assert.equal(REASON_SCHEMA.properties.note.properties.courses.maxItems, 3);
  assert.equal(REASON_SCHEMA.properties.note.properties.courses.items.properties.evidence.maxItems, 4);

  const store = fakeStore();
  const fixed = payload('math');
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const genRes = await createGenerateSectionHandler({ store })(request(fixed));
  const { ai_session_id, section } = await genRes.json();

  const choices = Object.fromEntries(section.questions.filter((q) => q.type === 'choice').map((q) => [q.id, q.options[0].id]));
  const written = { N7: 'I built an app and enjoyed testing it.' };

  // AI returns valid adjustment + bad evidence in note
  const badNoteOutput = {
    labels: { N7: 'genuine' },
    adjustments: [{ answer_id: 'N7', course_id: 'law', delta: 6, quote: 'I built an app', others_wish: false }],
    note: {
      courses: [{ course_id: 'law', explanation: 'You enjoy arguing cases.', evidence: [{ quote: 'fabricated quote that student never said' }] }],
      overall: 'Overall reading for you.'
    }
  };

  const handler = createReasonHandler({
    store,
    mode: 'ai',
    spend: spend(),
    gemini: async () => ({ output: badNoteOutput, tokensIn: 500, tokensOut: 200 })
  });

  const res = await handler(request({ ai_session_id, section_answers: choices, written }));
  assert.equal(res.status, 200);
  const body = await res.json();

  // Score change must be preserved!
  assert.ok(body.ranking.some(c => c.id === 'law'), 'law should be promoted by the valid adjustment');
  // Note must have fallen back to template note
  assert.ok(Array.isArray(body.note.courses));
  assert.ok(!JSON.stringify(body.note).includes('fabricated quote'));
});

// 4. MEDIUM-4: college names
test('MEDIUM-4: college names SRCC, NID, TISS, NIT, Whistling Woods are rejected', async () => {
  const { modelNote } = await import('../../netlify/functions/lib/noteTemplate.mjs');
  const ranking = [{ id: 'bca', pct: 90 }, { id: 'cyber', pct: 85 }, { id: 'aiml', pct: 80 }];
  const base = (text) => ({
    courses: [{ course_id: 'bca', explanation: text, evidence: [] }],
    overall: 'Your answers reflect practical technology.'
  });

  for (const college of ['SRCC', 'NID', 'TISS', 'NIT', 'Whistling Woods']) {
    const checked = modelNote(base(`You would do well at ${college}.`), ranking, {}, { chosenOptions: new Set() });
    assert.equal(checked.accepted, false, `Should reject college: ${college}`);
    assert.equal(checked.rule, 'college_name');
  }
});

// 5. MEDIUM-5: money/rank scan
test('MEDIUM-5: top 10 and per annum are rejected; "You pay attention to detail" is accepted', async () => {
  const { modelNote } = await import('../../netlify/functions/lib/noteTemplate.mjs');
  const ranking = [{ id: 'bca', pct: 90 }, { id: 'cyber', pct: 85 }, { id: 'aiml', pct: 80 }];
  const base = (explanation, overall = 'Your answers point to software development.') => ({
    courses: [{ course_id: 'bca', explanation, evidence: [] }],
    overall
  });

  // "top 10" rejected
  const r1 = modelNote(base('This is a top 10 program in the state.'), ranking, {}, { chosenOptions: new Set() });
  assert.equal(r1.accepted, false);
  assert.match(r1.rule, /banned_money_or_rank|statistic|banned_word/);

  // "per annum" rejected
  const r2 = modelNote(base('Graduates receive high pay per annum in this role.'), ranking, {}, { chosenOptions: new Set() });
  assert.equal(r2.accepted, false);
  assert.match(r2.rule, /banned_money_or_rank|banned_word/);

  // "You pay attention to detail" accepted!
  const r3 = modelNote(base('You pay attention to detail when testing code.'), ranking, {}, { chosenOptions: new Set() });
  assert.equal(r3.accepted, true, 'You pay attention to detail must be accepted');
});

// 6. MEDIUM-6: Promoted Course evidence quote rule
test('MEDIUM-6: Course moved up by score change must include matching evidence quote', async () => {
  const { modelNote } = await import('../../netlify/functions/lib/noteTemplate.mjs');
  const ranking = [{ id: 'law', pct: 90 }, { id: 'bca', pct: 85 }, { id: 'cyber', pct: 80 }];
  const before = [{ id: 'bca', pct: 85 }, { id: 'cyber', pct: 80 }, { id: 'law', pct: 60 }];
  const adjustments = [{ course_id: 'law', delta: 6, quote: 'I won a court case' }];

  // Law was moved up, but evidence lacks the adjustment quote
  const badNote = {
    courses: [
      { course_id: 'law', explanation: 'You enjoy legal analysis.', evidence: [{ option_id: 'm_code' }] },
      { course_id: 'bca', explanation: 'You enjoy coding.', evidence: [] }
    ],
    overall: 'Your answers reflect law and software.'
  };

  const r1 = modelNote(badNote, ranking, {}, {
    adjustments, before, written: { N7: 'I won a court case' }, labels: { N7: 'genuine' }, chosenOptions: new Set(['m_code'])
  });
  assert.equal(r1.accepted, false);
  assert.equal(r1.rule, 'missing_evidence_quote');

  // Law moved up with matching evidence quote
  const goodNote = {
    courses: [
      { course_id: 'law', explanation: 'You enjoy legal analysis.', evidence: [{ quote: 'I won a court case' }] },
      { course_id: 'bca', explanation: 'You enjoy coding.', evidence: [] }
    ],
    overall: 'Your answers reflect law and software.'
  };
  const r2 = modelNote(goodNote, ranking, {}, {
    adjustments, before, written: { N7: 'I won a court case' }, labels: { N7: 'genuine' }, chosenOptions: new Set(['m_code'])
  });
  assert.equal(r2.accepted, true);
});

// 7. MEDIUM-7: rating choice threshold >= 2
test('MEDIUM-7: rating of 1 cited as option_id is rejected; rating >= 2 is accepted', async () => {
  const { collectChosenOptions } = await import('../../netlify/functions/reason.mjs');
  const chosen = collectChosenOptions({ ratings: { m_code: 1, m_maths: 2, m_robotics: 3 } });
  assert.equal(chosen.has('m_code'), false, 'rating 1 must not be chosen option');
  assert.equal(chosen.has('m_maths'), true, 'rating 2 must be chosen option');
  assert.equal(chosen.has('m_robotics'), true, 'rating 3 must be chosen option');
});

// 8. LOW-8..10: genuine label, empty chosenOptions, duplicate courses, empty explanation, option_id other, your dreams
test('LOW-8..10: low edge cases handled strictly', async () => {
  const { modelNote } = await import('../../netlify/functions/lib/noteTemplate.mjs');
  const ranking = [{ id: 'bca', pct: 90 }, { id: 'cyber', pct: 85 }, { id: 'aiml', pct: 80 }];

  // LOW-8: unlabelled answer (not === 'genuine') rejected
  const noteQuote = {
    courses: [{ course_id: 'bca', explanation: 'You enjoy coding.', evidence: [{ quote: 'I built an app' }] }],
    overall: 'Your answers point to software development.'
  };
  const r1 = modelNote(noteQuote, ranking, {}, {
    written: { N7: 'I built an app' },
    labels: { N7: 'suspicious' }, // not genuine
    chosenOptions: new Set()
  });
  assert.equal(r1.accepted, false);
  assert.equal(r1.rule, 'unsupported_quote');

  // LOW-9: empty chosenOptions set fails closed
  const noteChoice = {
    courses: [{ course_id: 'bca', explanation: 'You enjoy coding.', evidence: [{ option_id: 'm_code' }] }],
    overall: 'Your answers point to software development.'
  };
  const r2 = modelNote(noteChoice, ranking, {}, { chosenOptions: new Set() });
  assert.equal(r2.accepted, false);
  assert.equal(r2.rule, 'unselected_option');

  // LOW-10a: duplicate course IDs rejected
  const noteDup = {
    courses: [
      { course_id: 'bca', explanation: 'First bca.', evidence: [] },
      { course_id: 'bca', explanation: 'Second bca.', evidence: [] }
    ],
    overall: 'Your answers point to software development.'
  };
  const r3 = modelNote(noteDup, ranking, {}, { chosenOptions: new Set() });
  assert.equal(r3.accepted, false);

  // LOW-10b: empty explanation rejected
  const noteEmptyExp = {
    courses: [{ course_id: 'bca', explanation: '   ', evidence: [] }],
    overall: 'Your answers point to software development.'
  };
  const r4 = modelNote(noteEmptyExp, ranking, {}, { chosenOptions: new Set() });
  assert.equal(r4.accepted, false);

  // LOW-10c: option_id: 'other' rejected
  const noteOther = {
    courses: [{ course_id: 'bca', explanation: 'You enjoy coding.', evidence: [{ option_id: 'other' }] }],
    overall: 'Your answers point to software development.'
  };
  const r5 = modelNote(noteOther, ranking, {}, { chosenOptions: new Set(['other']) });
  assert.equal(r5.accepted, false);

  // LOW-10d: "your dreams" (plural) rejected
  const noteDreams = {
    courses: [{ course_id: 'bca', explanation: 'You enjoy coding.', evidence: [] }],
    overall: 'Follow your dreams and you will succeed.'
  };
  const r6 = modelNote(noteDreams, ranking, {}, { chosenOptions: new Set() });
  assert.equal(r6.accepted, false);
  assert.equal(r6.rule, 'your_dream');
});

// 9. LOW-11: Fallback note quotes student words, genuine dream, no quotes around catalog labels
test('LOW-11: fallback note uses genuine written words, genuine dream, and never puts catalog labels in quotes', async () => {
  const { templateNote } = await import('../../netlify/functions/lib/noteTemplate.mjs');
  const ranking = [{ id: 'bca', pct: 90 }, { id: 'cyber', pct: 85 }, { id: 'aiml', pct: 80 }];
  const ratings = { m_code: 3, m_maths: 3 };
  const context = {
    written: { N7: 'I spent the summer building a robotics project for school exhibition.' },
    dream: 'I want to build assistive healthcare software for elderly people.',
    matters_most: []
  };

  const { note } = templateNote(ranking, ratings, context);
  assert.ok(Array.isArray(note.courses));
  // Catalog labels must NOT appear inside quotation marks in explanation
  assert.doesNotMatch(note.courses[0].explanation, /"[^"]*"/, 'catalog labels must not be in quotation marks');
  // Fix round 2: a student quote is never evidence for one Course; one genuine quote sits in the overall reading.
  assert.equal(note.courses.flatMap(c => c.evidence).filter(e => e.quote).length, 0);
  const m = note.overall.match(/In your own words: “([^”]+)”/);
  assert.ok(m, 'overall reading quotes the student once');
  assert.ok(context.written.N7.includes(m[1]) || context.dream.includes(m[1]), `Quote must be a substring of the student text: ${m[1]}`);
});

// 10. LOW-12: clientDeadlineResponse returns structured note shape
test('LOW-12: client-deadline fallback returns structured note matching other paths', async () => {
  const { clientDeadlineResponse, buildFallback } = await import('../../netlify/functions/lib/fallback.mjs');
  const detRanking = [{ id: 'bca', pct: 90 }, { id: 'aiml', pct: 85 }, { id: 'cyber', pct: 80 }];
  const section = buildFallback(detRanking, 'math', 'yes');
  const section_answers = Object.fromEntries(section.questions.filter(q => q.type === 'choice').map(q => [q.id, q.options[0].id]));
  const section_written = Object.fromEntries(section.questions.filter(q => q.type === 'written').map(q => [q.id, 'I built an app for class.']));
  const body = {
    grade: 12,
    stream_group: 'math',
    maths_answer: 'yes',
    answers: { activities: { m_code: 3, m_maths: 3 }, tie_answers: {} },
    section_answers,
    section_written
  };
  const res = clientDeadlineResponse(body, detRanking, 'Test School');
  assert.ok(res, 'clientDeadlineResponse should return response');
  assert.ok(typeof res.result.note === 'object' && Array.isArray(res.result.note.courses), 'note must be structured object');
  assert.ok(typeof res.result.note.overall === 'string');
});

// 11. LOW-13: findOptionLabel maps strongest_subjects and Course IDs
test('LOW-13: findOptionLabel resolves strongest_subjects and Course IDs to readable labels', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  const html = {}, nodes = new Map();
  const node = id => {
    if (!nodes.has(id)) nodes.set(id, {
      innerHTML: '', textContent: '', focus() {}, removeAttribute() {}, querySelectorAll() { return []; },
      insertAdjacentHTML(position, markup) { (html[id] ||= []).push([position, markup]); }
    });
    return nodes.get(id);
  };
  const context = vm.createContext({
    SchoolText: Text, NoteText: require('../../note-text.js'), CourseLinks: require('../../course-links.js'),
    ReportData: { exams: require('../../data/research/exams-after12.json'), template: Text.noteTemplate }, Scoring,
    SchoolContract: require('../../school-contract.js'),
    window: { addEventListener() {} },
    document: { title: 'x', getElementById: node, querySelector: node, querySelectorAll: s => s === '.course-result' ? [0, 1, 2].map(i => node('course' + i)) : [] }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../../catalog.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../../school-report.js'), 'utf8'), context);

  // Mount with subject id in choice
  const ranking = [{ id: 'bca', pct: 90 }, { id: 'aiml', pct: 85 }, { id: 'cyber', pct: 80 }];
  const note = {
    courses: [
      { course_id: 'bca', explanation: 'Fit', evidence: [{ option_id: 'computer_science' }, { option_id: 'aiml' }] }
    ],
    overall: 'Reading'
  };

  context.window.SchoolReport.mount({ ranking, ratings: {}, note, choiceQuestions: [] });

  const noteMarkup = html['.course-result'].find(([pos]) => pos === 'beforebegin')[1];
  // Must show "Computer Science", not raw "computer_science"
  assert.ok(noteMarkup.includes('Computer Science'), 'must map subject id to human label');
  assert.ok(!noteMarkup.includes('>computer_science<'), 'must not show raw subject id');
  // Must show Course name, not raw "aiml"
  assert.ok(noteMarkup.includes('Artificial Intelligence') || noteMarkup.includes('AI'), 'must map course id to human label');
  assert.ok(!noteMarkup.includes('>aiml<'), 'must not show raw course id');
});
