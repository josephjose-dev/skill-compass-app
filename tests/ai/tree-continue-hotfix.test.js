// Hotfix (school run 2026-11-03): later batches must rebuild a tree-route session from its stored tree answers.
// Found live 2026-11-02: every Explore-route (Stream fit "No") student lost AI after batch 1 ("Invalid section
// answer" while rebuilding field questions), and Yes/Partly batches 2+ never saw the tree answers. Fake provider only.
const test = require('node:test');
const assert = require('node:assert/strict');
const Scoring = require('../../scoring.js');
const { request, fakeStore, output, spend } = require('./fixtures.js');

const DIMS2 = ['strength', 'values', 'work_style', 'lived_experience', 'doubt', 'admired_model'];
const first = () => { const out = output(); out.questions.forEach((q, i) => { q.dimension = ['interest', 'strength', 'values', 'lived_experience'][i]; }); return out; };
function second() {
  const texts = ['Think of a school practical that went well. What did you do that others did not?',
    'If two paths gave you the same marks, which one would feel worth the early mornings?',
    'In your last group project, did you enjoy planning, doing your part or showing it?',
    'Who at home has a job you have watched closely? What did you notice about their day?'];
  const questions = texts.map((text, i) => ({ id: `Nb2c${i + 1}`, type: 'choice', text, dimension: DIMS2[i],
    options: ['a', 'b', 'c'].map((l, k) => ({ id: `Nb2c${i + 1}${l}`, text: `Option ${l} idea ${i} for ${['vfx', 'bcom', 'bba'][k]} fans`, w: { [['vfx', 'bcom', 'bba'][k]]: 3 } })) }));
  questions.push({ id: 'Nb2w1', type: 'written', text: 'Who do you follow online and quietly admire? What do they do that you respect?', dimension: 'admired_model' },
    { id: 'Nb2w2', type: 'written', text: 'You said you do not want medicine. Is it the subject, the years of study or what others expect?', dimension: 'doubt' });
  return { questions, labels: {}, extra_courses: [], confident: true };
}

// The real browser payload for a tree route (school-quiz.js fixedPayload).
function treePayload(combo, fit) {
  const subjects = Scoring.SUBJECT_COMBINATIONS[combo];
  const s = Scoring.createSession(subjects, undefined, { streamFit: fit });
  const body = { grade: 12, subject_group: s.subjectGroup, subjects, maths_answer: s.mathsAnswer, stream_fit: fit, school_code: '100', written: {} };
  if (fit === 'no') { const r = {}; s.activities().forEach((a, i) => { r[a] = i % 4; s.rate(a, r[a]); }); body.ratings = r; }
  else body.ratings = {};
  body.answers = s.answers(); body.field_pick = s.fieldPick();
  while (!s.treeDone()) { const q = s.nextTreeQuestion(); if (!q) break; s.answerTree(q.id, q.options[0].id); }
  body.tree_answers = s.treeAnswers();
  assert.ok(body.tree_answers.length >= 5, combo + ' ' + fit + ' has a tree');
  return body;
}

async function runTwoBatches(body) {
  const store = fakeStore(), seen = [], events = [];
  const queue = [first(), second()];
  // Point every option weight at this student's own allowed Courses (the validator only accepts those).
  const gemini = async (req) => {
    seen.push(req);
    const ids = promptData(req).allowed_courses.map(c => c.id);
    const out = queue.shift();
    for (const q of out.questions) for (const o of q.options || []) o.w = Object.fromEntries(Object.values(o.w).map((v, k) => [ids[(Number(o.id.at(-1).charCodeAt(0)) + k) % 3], v]));
    return { output: out, tokensIn: 1000, tokensOut: 500 };
  };
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const handler = createGenerateSectionHandler({ store, mode: 'ai', spend: spend(), gemini, questionMode: 'counsellor', log: e => events.push(e) });
  const one = await (await handler(request(body))).json();
  assert.ok(one.ai_session_id, JSON.stringify(one));
  const section_answers = Object.fromEntries(one.section.questions.filter(q => q.type === 'choice').map(q => [q.id, [q.options[0].id]]));
  const written = Object.fromEntries(one.section.questions.filter(q => q.type === 'written').map(q => [q.id, 'I enjoyed making the school fest poster with my friends.']));
  queue[0].labels = Object.fromEntries(Object.keys(written).map(id => [id, 'genuine']));
  const res = await handler(request({ ai_session_id: one.ai_session_id, section_answers, written }));
  return { res, two: await res.json(), seen, events, body };
}
const promptData = (req) => {
  const text = req.contents[0].parts.map(p => p.text || '').join('\n');
  return JSON.parse(text.match(/<student_text>([\s\S]*?)<\/student_text>/)[1].replaceAll('\\u003c', '<').replaceAll('\\u003e', '>'));
};

for (const [combo, fit] of [['commerce_ca', 'no'], ['humanities', 'no'], ['cs_math', 'yes'], ['bio_math', 'partly']]) {
  test(`${combo} Stream fit ${fit}: batch 2 is generated and its prompt carries every tree answer`, async () => {
    const { res, two, seen, events, body } = await runTwoBatches(treePayload(combo, fit));
    assert.equal(res.status, 200);
    assert.ok(!events.some(e => e.event === 'batch_stopped'), JSON.stringify(events.filter(e => e.event === 'batch_stopped')));
    assert.equal(seen.length, 2, 'the model is called for batch 2');
    assert.ok(two.section.questions.length > 0, 'batch 2 questions reach the student');
    const answers = promptData(seen[1]).answers;
    for (const t of body.tree_answers) {
      const item = answers.find(a => a.id === t.nodeId);
      assert.ok(item, 'tree node ' + t.nodeId + ' is in the batch-2 prompt');
      assert.deepEqual(item.option, [t.optionId]);
    }
  });
}

// The note call rebuilds the same quiz: tree students must reach the model (Explore notes all failed with "error").
for (const [combo, fit] of [['commerce_ca', 'no'], ['humanities', 'no'], ['cs_math', 'yes']]) {
  test(`${combo} Stream fit ${fit}: the note call reaches the model after a tree route`, async () => {
    const store = fakeStore(), events = [];
    let called = 0;
    const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
    const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
    const gen = await (await createGenerateSectionHandler({ store, mode: 'ai', spend: spend(), questionMode: 'counsellor', log: () => {},
      gemini: async (req) => { const ids = promptData(req).allowed_courses.map(c => c.id); const out = first();
        for (const q of out.questions) for (const o of q.options || []) o.w = Object.fromEntries(Object.values(o.w).map((v, k) => [ids[(o.id.at(-1).charCodeAt(0) + k) % 3], v]));
        return { output: out, tokensIn: 1000, tokensOut: 500 }; } })(request(treePayload(combo, fit)))).json();
    assert.ok(gen.ai_session_id && !gen.deterministic, JSON.stringify({ d: gen.deterministic, b: gen.batch }));
    const all = [...gen.section.questions, ...(gen.closing || [])];
    const section_answers = Object.fromEntries(all.filter(q => q.type === 'choice').map(q => [q.id, [q.options[0].id]]));
    const written = Object.fromEntries(all.filter(q => q.type === 'written').map(q => [q.id, 'I enjoyed making the school fest poster with my friends.']));
    const reason = createReasonHandler({ store, mode: 'ai', spend: spend(), log: e => events.push(e),
      gemini: async () => { called++; throw Object.assign(new Error('stop here'), { name: 'ProviderError' }); } });
    const rr = await reason(request({ ai_session_id: gen.ai_session_id, section_answers, written }));
    assert.equal(called, 1, 'the model is called for the note: ' + JSON.stringify(events.filter(e => e.event === 'reason_fallback')));
  });
}
