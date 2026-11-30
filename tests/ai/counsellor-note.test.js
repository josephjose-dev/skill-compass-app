const test = require('node:test');
const assert = require('node:assert/strict');

test('PROMPT_VERSION is bumped for ticket #74', async () => {
  const { PROMPT_VERSION } = await import('../../netlify/functions/lib/aiPrompt.mjs');
  assert.equal(PROMPT_VERSION, 'handoff20-partB-2026-11-02.20');
});

test('REASON_SCHEMA has structured note with courses and overall', async () => {
  const { REASON_SCHEMA } = await import('../../netlify/functions/lib/aiSchema.mjs');
  assert.equal(REASON_SCHEMA.properties.note.type, 'object');
  assert.deepEqual(REASON_SCHEMA.properties.note.required, ['courses', 'overall']);
  const courseProps = REASON_SCHEMA.properties.note.properties.courses.items.properties;
  assert.ok(courseProps.course_id);
  assert.ok(courseProps.explanation);
  assert.ok(courseProps.evidence);
});

test('validateReason accepts valid structured note output', async () => {
  const { validateReason } = await import('../../netlify/functions/lib/aiSchema.mjs');
  const validOutput = {
    labels: { N7: 'genuine' },
    adjustments: [],
    note: {
      courses: [
        {
          course_id: 'bca',
          explanation: 'You enjoy writing code and building software tools.',
          evidence: [
            { option_id: 'N1a' },
            { quote: 'I built an app' }
          ]
        }
      ],
      overall: 'Your answers point clearly to computer applications and software development.'
    }
  };
  const result = validateReason(validOutput, { written: { N7: 'I built an app' }, savedLabels: {}, newIds: ['N7'], prelabels: {} });
  assert.deepEqual(result.note, validOutput.note);
});

test('modelNote rejects note evidence having both option_id and quote or neither', async () => {
  const { modelNote } = await import('../../netlify/functions/lib/noteTemplate.mjs');
  const ranking = [{ id: 'bca', pct: 90 }, { id: 'aiml', pct: 85 }, { id: 'cyber', pct: 80 }];
  const badBoth = {
    courses: [
      {
        course_id: 'bca',
        explanation: 'You enjoy code.',
        evidence: [{ option_id: 'N1a', quote: 'I built an app' }]
      }
    ],
    overall: 'Overall reading for you.'
  };
  const r1 = modelNote(badBoth, ranking, {}, { written: { N7: 'I built an app' }, labels: { N7: 'genuine' } });
  assert.equal(r1.accepted, false);

  const badNeither = {
    courses: [
      {
        course_id: 'bca',
        explanation: 'You enjoy code.',
        evidence: [{}]
      }
    ],
    overall: 'Overall reading for you.'
  };
  const r2 = modelNote(badNeither, ranking, {}, { written: { N7: 'I built an app' }, labels: { N7: 'genuine' } });
  assert.equal(r2.accepted, false);
});

test('modelNote accepts valid structured note and appends closing', async () => {
  const { modelNote } = await import('../../netlify/functions/lib/noteTemplate.mjs');
  const ranking = [{ id: 'bca', pct: 90 }, { id: 'cyber', pct: 85 }, { id: 'aiml', pct: 80 }];
  const note = {
    courses: [
      {
        course_id: 'bca',
        explanation: 'You enjoy solving problems with code and building applications.',
        evidence: [{ option_id: 'N1a' }, { quote: 'I built an app' }]
      }
    ],
    overall: 'Your answers reflect an interest in software and practical technology work.'
  };
  const checked = modelNote(note, ranking, {}, {
    written: { N7: 'I built an app last summer' },
    labels: { N7: 'genuine' },
    chosenOptions: new Set(['N1a'])
  });
  assert.equal(checked.accepted, true);
  assert.equal(checked.note.courses[0].course_id, 'bca');
  assert.match(checked.note.overall, /Before you decide, read the official pages linked below/);
});

test('modelNote rejects fabricated quote and falls back to template note', async () => {
  const { modelNote } = await import('../../netlify/functions/lib/noteTemplate.mjs');
  const ranking = [{ id: 'bca', pct: 90 }, { id: 'cyber', pct: 85 }, { id: 'aiml', pct: 80 }];
  const note = {
    courses: [
      {
        course_id: 'bca',
        explanation: 'You enjoy coding.',
        evidence: [{ quote: 'I designed a spacecraft' }]
      }
    ],
    overall: 'Your answers point to software development.'
  };
  const checked = modelNote(note, ranking, {}, {
    written: { N7: 'I built an app last summer' },
    labels: { N7: 'genuine' },
    chosenOptions: new Set(['N1a'])
  });
  assert.equal(checked.accepted, false);
  assert.equal(checked.rule, 'unsupported_quote');
});

test('modelNote accepts quote from student dream', async () => {
  const { modelNote } = await import('../../netlify/functions/lib/noteTemplate.mjs');
  const ranking = [{ id: 'bca', pct: 90 }, { id: 'cyber', pct: 85 }, { id: 'aiml', pct: 80 }];
  const note = {
    courses: [
      {
        course_id: 'bca',
        explanation: 'You enjoy coding.',
        evidence: [{ quote: 'build robots for hospital help' }]
      }
    ],
    overall: 'Your answers point to software development.'
  };
  const checked = modelNote(note, ranking, {}, {
    written: { N7: 'I built an app' },
    labels: { N7: 'genuine' },
    dream: 'My goal is to build robots for hospital help when I finish Class 12.',
    chosenOptions: new Set()
  });
  assert.equal(checked.accepted, true);
});

test('modelNote rejects choice option_id student did not pick', async () => {
  const { modelNote } = await import('../../netlify/functions/lib/noteTemplate.mjs');
  const ranking = [{ id: 'bca', pct: 90 }, { id: 'cyber', pct: 85 }, { id: 'aiml', pct: 80 }];
  const note = {
    courses: [
      {
        course_id: 'bca',
        explanation: 'You enjoy coding.',
        evidence: [{ option_id: 'N99z' }]
      }
    ],
    overall: 'Your answers point to software development.'
  };
  const checked = modelNote(note, ranking, {}, {
    written: { N7: 'I built an app' },
    labels: { N7: 'genuine' },
    chosenOptions: new Set(['N1a', 'N2b'])
  });
  assert.equal(checked.accepted, false);
  assert.equal(checked.rule, 'unselected_option');
});

test('modelNote rejects course_id not in top 3 ranking', async () => {
  const { modelNote } = await import('../../netlify/functions/lib/noteTemplate.mjs');
  const ranking = [{ id: 'bca', pct: 90 }, { id: 'cyber', pct: 85 }, { id: 'aiml', pct: 80 }, { id: 'law', pct: 50 }];
  const note = {
    courses: [
      {
        course_id: 'law',
        explanation: 'You enjoy arguing cases.',
        evidence: []
      }
    ],
    overall: 'Your answers point to diverse fields.'
  };
  const checked = modelNote(note, ranking, {}, {
    chosenOptions: new Set()
  });
  assert.equal(checked.accepted, false);
  assert.equal(checked.rule, 'unranked_course');
});

test('modelNote enforces per-course (40 words) and overall (60 words) limits', async () => {
  const { modelNote } = await import('../../netlify/functions/lib/noteTemplate.mjs');
  const ranking = [{ id: 'bca', pct: 90 }, { id: 'cyber', pct: 85 }, { id: 'aiml', pct: 80 }];
  
  const longCourseNote = {
    courses: [
      {
        course_id: 'bca',
        explanation: 'word '.repeat(45).trim(),
        evidence: []
      }
    ],
    overall: 'Your answers reflect your interests well.'
  };
  const checkedCourse = modelNote(longCourseNote, ranking, {}, { chosenOptions: new Set() });
  assert.equal(checkedCourse.accepted, false);
  assert.match(checkedCourse.rule, /^too_long/);

  const longOverallNote = {
    courses: [
      {
        course_id: 'bca',
        explanation: 'You enjoy code.',
        evidence: []
      }
    ],
    overall: ('You can ' + 'word '.repeat(65)).trim()
  };
  const checkedOverall = modelNote(longOverallNote, ranking, {}, { chosenOptions: new Set() });
  assert.equal(checkedOverall.accepted, false);
  assert.match(checkedOverall.rule, /^too_long/);
});

test('modelNote rejects banned words: college, salary, fee, rank, "Your dream"', async () => {
  const { modelNote } = await import('../../netlify/functions/lib/noteTemplate.mjs');
  const ranking = [{ id: 'bca', pct: 90 }, { id: 'cyber', pct: 85 }, { id: 'aiml', pct: 80 }];

  const baseNote = () => ({
    courses: [{ course_id: 'bca', explanation: 'You enjoy writing code and testing small changes.', evidence: [] }],
    overall: 'Your answers point to software development.'
  });

  // College name
  const noteCollege = baseNote();
  noteCollege.courses[0].explanation = 'You would do well at IIT.';
  assert.equal(modelNote(noteCollege, ranking, {}, { chosenOptions: new Set() }).accepted, false);

  // Salary
  const noteSalary = baseNote();
  noteSalary.overall = 'You will earn a high salary in this field.';
  assert.equal(modelNote(noteSalary, ranking, {}, { chosenOptions: new Set() }).accepted, false);

  // Fee
  const noteFee = baseNote();
  noteFee.overall = 'You should check the college fees before deciding.';
  assert.equal(modelNote(noteFee, ranking, {}, { chosenOptions: new Set() }).accepted, false);

  // Rank
  const noteRank = baseNote();
  noteRank.courses[0].explanation = 'You placed this as your rank 1 choice.';
  assert.equal(modelNote(noteRank, ranking, {}, { chosenOptions: new Set() }).accepted, false);

  // "Your dream"
  const noteDream = baseNote();
  noteDream.overall = 'Your dream is within reach if you practice coding.';
  const checkedDream = modelNote(noteDream, ranking, {}, { chosenOptions: new Set() });
  assert.equal(checkedDream.accepted, false);
  assert.equal(checkedDream.rule, 'your_dream');
});

test('reason transport: dream and written text reach model as delimited, redacted, capped data; feedback text never', async () => {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  const { payload, fakeStore, spend } = require('./fixtures.js');

  const store = fakeStore();
  let receivedPayload;
  const gemini = async (req) => {
    receivedPayload = req;
    return {
      output: {
        labels: { N7: 'genuine' },
        adjustments: [],
        note: {
          courses: [{ course_id: 'bca', explanation: 'You enjoy writing programs.', evidence: [{ quote: 'build medical diagnostic tools' }] }],
          overall: 'Your answers reflect an interest in software and healthcare solutions.'
        }
      },
      tokensIn: 500,
      tokensOut: 200
    };
  };

  const fixed = payload('math');
  fixed.dream = 'My name is Alice Smith and my dream is to build medical diagnostic tools! ' + 'X'.repeat(350);
  fixed.matters_most = ['work_i_enjoy', { other: 'Secret written other priority' }];

  const genReq = new Request('http://localhost/generate-section', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(fixed)
  });
  const genRes = await createGenerateSectionHandler({ store })(genReq);
  const { ai_session_id, section } = await genRes.json();

  const choices = Object.fromEntries(section.questions.filter((q) => q.type === 'choice').map((q) => [q.id, q.options[0].id]));
  const written = { N7: 'Ravi Kumar 9876543210 ravi@example.com Synthetic School. I built a healthcare prototype.' };

  const reasonHandler = createReasonHandler({
    store,
    mode: 'ai',
    spend: spend(),
    gemini
  });

  const reasonReq = new Request('http://localhost/reason', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ai_session_id, section_answers: choices, written })
  });

  const res = await reasonHandler(reasonReq);
  assert.equal(res.status, 200);
  assert.ok(receivedPayload, 'gemini was called');

  const text = receivedPayload.contents[0].parts[0].text;
  const match = text.match(/<student_text>([\s\S]*?)<\/student_text>/);
  assert.ok(match, '<student_text> must be present');
  const studentText = JSON.parse(match[1]);

  // Dream checks
  assert.ok(studentText.dream, 'dream must be present in student_text');
  assert.ok(!studentText.dream.includes('Alice Smith'), 'name must be redacted from dream');
  assert.ok(Array.from(studentText.dream).length <= 300, 'dream must be capped at 300 chars');

  // Matters most checks: option IDs only!
  assert.deepEqual(studentText.matters_most, ['work_i_enjoy', 'other']);
  assert.ok(!JSON.stringify(studentText).includes('Secret written other priority'), 'written matters_most text must never be sent');

  // Written text checks: PII redacted
  assert.ok(!JSON.stringify(studentText.written).includes('Ravi Kumar'), 'PII name must be redacted from written');
  assert.ok(!JSON.stringify(studentText.written).includes('9876543210'), 'phone must be redacted from written');
  assert.ok(!JSON.stringify(studentText.written).includes('ravi@example.com'), 'email must be redacted from written');

  // Feedback is rejected: extra keys on reason body return 400
  const badReq = new Request('http://localhost/reason', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ai_session_id, section_answers: choices, written, feedback: 'Great quiz' })
  });
  assert.equal((await reasonHandler(badReq)).status, 400);
});

test('school-report renders structured counsellor note with courses, evidence, and overall, with all text escaped', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  const Scoring = require('../../scoring.js');
  const CATALOG = require('../../catalog.js');
  const Text = require('../../school-text.js');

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
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../../school-report.js'), 'utf8'), context);

  const ranking = [{ id: 'bca', pct: 90 }, { id: 'cyber', pct: 85 }, { id: 'aiml', pct: 80 }];
  const note = {
    courses: [
      {
        course_id: 'bca',
        explanation: 'You enjoy coding <script>alert("xss")</script> & testing apps.',
        evidence: [
          { option_id: 'm_code' },
          { quote: 'I built an app with <tags> & "quotes"' }
        ]
      }
    ],
    overall: 'Your answers reflect an interest in <b>software</b> & technology.'
  };

  context.window.SchoolReport.mount({
    ranking,
    ratings: { m_code: 3 },
    note,
    choiceQuestions: [{ id: 'Q1', options: [{ id: 'opt1', text: 'Option 1' }] }]
  });

  // The counsellor note is injected before .course-result
  const noteMarkup = html['.course-result'].find(([pos]) => pos === 'beforebegin')[1];
  assert.ok(noteMarkup.includes('id="counsellorNote"'));
  assert.ok(noteMarkup.includes('class="note-course"'));
  assert.ok(noteMarkup.includes('class="note-explanation"'));
  assert.ok(noteMarkup.includes('class="note-evidence"'));
  assert.ok(noteMarkup.includes('class="note-quote"'));
  assert.ok(noteMarkup.includes('class="note-choice"'));
  assert.ok(noteMarkup.includes('class="note-overall"'));

  // Verify HTML escaping of hostile/markup content
  assert.ok(!noteMarkup.includes('<script>'), 'script tag must be escaped');
  assert.ok(noteMarkup.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'));
  assert.ok(!noteMarkup.includes('<tags>'), 'tags must be escaped');
  assert.ok(noteMarkup.includes('&lt;tags&gt; &amp; &quot;quotes&quot;'));
  assert.ok(!noteMarkup.includes('<b>software</b>'), 'b tags must be escaped');
  assert.ok(noteMarkup.includes('&lt;b&gt;software&lt;/b&gt; &amp; technology.'));
});
