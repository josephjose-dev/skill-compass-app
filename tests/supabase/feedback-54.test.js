// Ticket #54: four tick-only quiz-experience questions before the results (stored on the Response), and a results card
// that is only about the result (felt right, discovered a Course, comment). Old stored feedback keeps working.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { randomUUID } = require('node:crypto');
const Scoring = require('../../scoring.js');

const card = { report_id: '0001-101', felt_right: 4, discovered_course: 'yes', recommend: 8, wanted_course_id: 'aiml', wanted_other: '', why: 'Useful' };
const post = body => new Request('https://example.invalid/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
async function feedbackSetup() {
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createFeedbackHandler } = await import('../../netlify/functions/feedback.mjs');
  const store = createMemoryStore();
  await store.insertResponse({ report_id: '0001-101' });
  return { store, handler: createFeedbackHandler({ store }) };
}

test('the results card stores felt right, discovered a Course, recommend, the Course wanted and the comment', async () => {
  const { store, handler } = await feedbackSetup();
  assert.equal((await handler(post(card))).status, 200);
  assert.deepEqual(await store.getFeedback('0001-101'), card);
});

test('discovered a Course accepts yes, no and not_sure only, and is required with the new card', async () => {
  for (const value of ['yes', 'no', 'not_sure']) {
    const { store, handler } = await feedbackSetup();
    assert.equal((await handler(post({ ...card, discovered_course: value }))).status, 200);
    assert.equal((await store.getFeedback('0001-101')).discovered_course, value);
  }
  const { store, handler } = await feedbackSetup();
  for (const bad of ['maybe', 'YES', true, 1, [], null]) assert.equal((await handler(post({ ...card, discovered_course: bad }))).status, 400, String(bad));
  const { discovered_course, ...without } = card;
  assert.equal((await handler(post(without))).status, 400);
  const { recommend, ...noRecommend } = card;
  assert.equal((await handler(post(noRecommend))).status, 400);
  assert.equal((await handler(post({ ...card, learned_new: true }))).status, 400, 'old and new together');
  assert.equal(await store.getFeedback('0001-101'), null);
});

test('feedback in the old shape is still accepted, and half of it is not', async () => {
  const { store, handler } = await feedbackSetup();
  const old = { report_id: '0001-101', felt_right: 4, learned_new: true, recommend: 8, wanted_course_id: 'aiml', wanted_other: '', why: 'Useful' };
  assert.equal((await handler(post({ ...old, recommend: undefined }))).status, 400);
  assert.equal((await handler(post(old))).status, 200);
  assert.deepEqual(await store.getFeedback('0001-101'), old);
});

async function submitSetup() {
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSubmitHandler } = await import('../../netlify/functions/submit.mjs');
  const store = createMemoryStore();
  await store.putSchool({ code: '101', active: true });
  const session = Scoring.createSession('math');
  const ratings = Object.fromEntries(session.activities().map(id => [id, 2]));
  for (const [id, value] of Object.entries(ratings)) session.rate(id, value);
  const info = session.nextQuestions(), field = info.needsPicker ? info.pickerOptions[0].id : null;
  session.pickField(field);
  const tie = Object.fromEntries((field ? [field] : info.fields).flatMap(f => session.questions(f).map(q => [q.id, q.options[0].id])));
  const body = (extra = {}) => ({ school_code: '101', submission_key: randomUUID(), source: 'real', grade: 12, stream_group: 'math', quiz_version: '2', question_set_id: 'fixed-v2',
    answers: { activities: ratings, tie_answers: tie, field_pick: field }, ...extra });
  return { store, body, handler: createSubmitHandler({ store }) };
}
const send = body => new Request('http://localhost/submit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

test('the four quiz-experience answers are saved with the Response; every one is optional', async () => {
  const { store, body, handler } = await submitSetup();
  const full = { personal: 'very', easy_to_understand: 'mostly', say_what_you_think: 'not_sure', length: 'just_right' };
  const res = await handler(send(body({ quiz_feedback: full })));
  assert.equal(res.status, 201);
  assert.deepEqual((await store.getResponse((await res.json()).report_id)).quiz_feedback, full);
  const some = await handler(send(body({ quiz_feedback: { length: 'too_long' } })));
  assert.equal(some.status, 201);
  assert.deepEqual((await store.getResponse((await some.json()).report_id)).quiz_feedback, { length: 'too_long' });
  const none = await handler(send(body()));
  assert.equal((await store.getResponse((await none.json()).report_id)).quiz_feedback ?? null, null);
});

test('quiz-experience answers accept only the listed choices', async () => {
  const { store, body, handler } = await submitSetup();
  for (const bad of [{ personal: 'extremely' }, { personal: 'yes' }, { easy_to_understand: 'very' }, { say_what_you_think: 'confusing' }, { length: 'yes' }, { length: 'maybe' },
    { length: ['too_long'] }, { would_recommend: 'yes' }, { unknown: 'yes' }, [], 'yes', { personal: 'very', extra: 1 }, {}]) {
    assert.equal((await handler(send(body({ quiz_feedback: bad })))).status, 400, JSON.stringify(bad));
  }
  assert.equal((await store.listResponses()).length, 0);
});

test('0020 migration only adds nullable columns and relaxes one old not-null feedback column', () => {
  const sql = fs.readFileSync('supabase/migrations/0020_thinking_answers.sql', 'utf8');
  assert.match(sql, /begin;[\s\S]*commit;/i);
  assert.match(sql, /alter table public\.submissions add column thinking_answers jsonb/i);
  assert.match(sql, /alter table public\.submissions add column skipped_boxes jsonb/i);
  assert.match(sql, /alter table public\.submissions add column quiz_feedback jsonb/i);
  assert.match(sql, /alter column learned_new drop not null/i);
  assert.doesNotMatch(sql, /alter column (?:felt_right|recommend)/i);
  assert.match(sql, /add column discovered_course text check \(discovered_course in \('yes',\s*'no',\s*'not_sure'\)\)/i);
  assert.doesNotMatch(sql, /\bdrop table|\bdelete from|\btruncate|grant[^;]*to\s+(?:anon|authenticated)/i);
});

function unzip(zip) {
  const files = {}; let at = 0;
  while (zip.readUInt32LE(at) === 0x04034b50) {
    const size = zip.readUInt32LE(at + 18), len = zip.readUInt16LE(at + 26), extra = zip.readUInt16LE(at + 28);
    const name = zip.subarray(at + 30, at + 30 + len).toString(), start = at + 30 + len + extra;
    files[name] = zip.subarray(start, start + size).toString(); at = start + size;
  }
  return files;
}
test('the export carries every quiz-experience answer as its own column', async () => {
  const { createExportBundle } = await import('../../netlify/functions/lib/exportBundle.mjs');
  const bundle = createExportBundle({ rows: [{ report_id: '0001-101', school_code: '101', source: 'real', created_at: '2026-10-11T10:00:00Z', final_top3: [{ id: 'bca' }],
    quiz_feedback: { personal: 'very', length: 'just_right' }, feedback: { felt_right: 4, discovered_course: 'no' } }],
  questionSets: [], filters: {}, adminEmail: 'owner@example.invalid', exportedAt: '2026-10-11T12:00:00Z', spend: { spent_inr: 0, cap_inr: 3000 } });
  const text = unzip(bundle)['responses.csv'];
  assert.match(text, /quiz_feedback:personal/);
  assert.match(text, /quiz_feedback:length/);
});
