const test = require('node:test');
const assert = require('node:assert');
const Submission = require('../submission.js');

test('Response metrics are checked integers and elapsed time is capped at twenty minutes', () => {
  const p = Submission.build(baseInput({ aiQuestionsAsked: 15, elapsedMs: 1300000 }));
  assert.strictEqual(p.ai_questions_asked, 15);
  assert.strictEqual(p.elapsed_ms, 1200000);
  for (const aiQuestionsAsked of [-1, 16, 1.5, '4']) assert.throws(() => Submission.build(baseInput({ aiQuestionsAsked })));
});

function baseInput(overrides) {
  const input = {
    submissionId: 'sub-1',
    appVersion: '2.2',
    consentTextVersion: 'v2',
    features: { leadCapture: true },
    subjectGroup: 'bio_math',
    ratings: { a1: 3, a2: 5 },
    answerIds: ['T1_aiml', 'T2_desk'],
    fieldPick: 'tech',
    results: [
      { c: { id: 'aiml', name: 'AI & ML' }, pct: 90 },
      { c: { id: 'cs', name: 'Computer Science' }, pct: 84 },
      { c: { id: 'mbbs', name: 'MBBS' }, pct: 60 },
      { c: { id: 'bsc', name: 'BSc' }, pct: 40 }
    ],
    offerings: { byCourse: { cs: [{ id: 'bsc-cs' }, { id: 'bca' }], mbbs: [{ id: 'bca' }] } },
    aiRequested: false,
    feedback: {},
    lead: { name: 'Asha', phone: '9876543210', district: 'Kottayam', consentReport: false, consentContact: false },
    env: { search: '', width: 1280, startTime: 1000, now: 1000 + 120 * 1000, district: null, website: '' }
  };
  return Object.assign(input, overrides || {});
}

test('derives top3, spread, scores and the DIRECT/NATIONAL match type', () => {
  const p = Submission.build(baseInput());
  assert.strictEqual(p.action, 'submit');
  assert.strictEqual(p.top1_id, 'aiml');
  assert.strictEqual(p.top2_id, 'cs');
  assert.strictEqual(p.top3_pct, 60);
  assert.strictEqual(p.spread, 6);
  assert.deepStrictEqual(p.ranked, [
    { id: 'aiml', pct: 90 }, { id: 'cs', pct: 84 }, { id: 'mbbs', pct: 60 }
  ]);
  assert.strictEqual(p.course_scores.bsc, 40);
  assert.strictEqual(p.match_type, 'NATIONAL_MATCH');
  assert.strictEqual(p.bvm_featured_ids, 'bsc-cs,bca');
});

test('match_type is DIRECT_BVM_MATCH only when the top course is offered by BVM', () => {
  const input = baseInput();
  input.offerings = { byCourse: { aiml: [{ id: 'x' }] } };
  assert.strictEqual(Submission.build(input).match_type, 'DIRECT_BVM_MATCH');
  input.offerings = null;
  assert.strictEqual(Submission.build(input).match_type, 'NATIONAL_MATCH');
});

test('device, duration and src come from the environment snapshot', () => {
  const mobile = Submission.build(baseInput({ env: { search: '?src=Poster-1', width: 500, startTime: 1000, now: 91000, district: 'X', website: '' } }));
  assert.strictEqual(mobile.device, 'mobile');
  assert.strictEqual(mobile.src, 'poster-1');
  assert.strictEqual(mobile.duration_sec, 90);
  assert.strictEqual(mobile.district, 'X');
  assert.strictEqual(Submission.build(baseInput({ env: { search: '', width: 900, startTime: null, now: 0 } })).device, 'tablet');
  assert.strictEqual(Submission.build(baseInput({ env: { search: '', width: 1025, startTime: null, now: 0 } })).device, 'desktop');
});

test('implausible durations and malformed src are dropped', () => {
  const fast = Submission.build(baseInput({ env: { search: '?src=bad%20src!', width: 1280, startTime: 1000, now: 6000 } }));
  assert.strictEqual(fast.duration_sec, null);
  assert.strictEqual(fast.src, null);
  const slow = Submission.build(baseInput({ env: { search: '', width: 1280, startTime: 1000, now: 4000 * 1000 } }));
  assert.strictEqual(slow.duration_sec, null);
});

test('P3: no contact fields without consent A', () => {
  const p = Submission.build(baseInput());
  assert.strictEqual(p.consent_report, false);
  assert.strictEqual(p.consent_contact, false);
  assert.strictEqual(p.consent_text_version, 'v2');
  assert.ok(!('name' in p));
  assert.ok(!('phone' in p));
});

test('P3: name and phone are included only when consent A is ticked, and B stays independent', () => {
  const lead = { name: 'Asha', phone: '9876543210', district: 'Kottayam', consentReport: true, consentContact: false };
  const p = Submission.build(baseInput({ lead }));
  assert.strictEqual(p.name, 'Asha');
  assert.strictEqual(p.phone, '9876543210');
  assert.strictEqual(p.district, 'Kottayam');
  assert.strictEqual(p.consent_contact, false);
});

test('lead capture feature flag off: no consent or contact fields at all', () => {
  const p = Submission.build(baseInput({
    features: { leadCapture: false },
    lead: { name: 'Asha', phone: '9876543210', consentReport: true, consentContact: true }
  }));
  assert.ok(!('consent_report' in p));
  assert.ok(!('name' in p));
  assert.ok(!('phone' in p));
});

test('passes quiz answers through as copies and honours the honeypot value', () => {
  const input = baseInput({ env: { search: '', width: 1280, startTime: null, now: 0, website: 'spam' } });
  const p = Submission.build(input);
  assert.strictEqual(p.website, 'spam');
  assert.deepStrictEqual(p.activities, { a1: 3, a2: 5 });
  assert.deepStrictEqual(p.activities_json, { a1: 3, a2: 5 });
  assert.deepStrictEqual(p.tie_answers, ['T1_aiml', 'T2_desk']);
  assert.strictEqual(p.field_pick, 'tech');
});

test('feedback defaults: satisfaction falls back to lower-cased feel_right, blanks become null', () => {
  const p = Submission.build(baseInput({ feedback: { feelRight: 'Yes' } }));
  assert.strictEqual(p.feel_right, 'Yes');
  assert.strictEqual(p.feedback_satisfaction, 'yes');
  assert.strictEqual(p.feedback_wished_course, null);
  assert.strictEqual(p.custom_other, null);
  assert.strictEqual(p.ai_requested, 0);
});

test('single-result edge: spread defaults to 100 and missing ranks are blank', () => {
  const p = Submission.build(baseInput({ results: [{ c: { id: 'aiml', name: 'AI & ML' }, pct: 90 }] }));
  assert.strictEqual(p.spread, 100);
  assert.strictEqual(p.top2_id, '');
  assert.strictEqual(p.top3_pct, 0);
});

test('dream and matters_most: valid values are accepted and included in payload', () => {
  const p = Submission.build(baseInput({
    dream: 'Become an animator and make movies',
    mattersMost: ['good_pay', 'being_creative']
  }));
  assert.strictEqual(p.dream, 'Become an animator and make movies');
  assert.deepStrictEqual(p.matters_most, ['good_pay', 'being_creative']);

  // Written item in matters_most
  const p2 = Submission.build(baseInput({
    mattersMost: ['good_pay', { other: 'Start my own studio' }]
  }));
  assert.deepStrictEqual(p2.matters_most, ['good_pay', { other: 'Start my own studio' }]);

  // When omitted or skipped, stores nothing for it
  const p3 = Submission.build(baseInput());
  assert.strictEqual(p3.dream, undefined);
  assert.strictEqual(p3.matters_most, undefined);
});

test('dream and matters_most: invalid values throw errors', () => {
  // dream must be string <= 300
  assert.throws(() => Submission.build(baseInput({ dream: 123 })), /Invalid dream/);
  assert.throws(() => Submission.build(baseInput({ dream: 'a'.repeat(301) })), /Invalid dream/);

  // mattersMost must be array <= 2 of known IDs or written item
  assert.throws(() => Submission.build(baseInput({ mattersMost: 'not_an_array' })), /Invalid matters_most/);
  assert.throws(() => Submission.build(baseInput({ mattersMost: ['good_pay', 'steady_job', 'helping_people'] })), /Invalid matters_most/);
  assert.throws(() => Submission.build(baseInput({ mattersMost: ['unknown_id'] })), /Invalid matters_most/);
  assert.throws(() => Submission.build(baseInput({ mattersMost: ['good_pay', 'good_pay'] })), /Invalid matters_most/);
  assert.throws(() => Submission.build(baseInput({ mattersMost: [{ other: 'a'.repeat(301) }] })), /Invalid matters_most/);
  assert.throws(() => Submission.build(baseInput({ mattersMost: [{ wrong_key: 'test' }] })), /Invalid matters_most/);
});

