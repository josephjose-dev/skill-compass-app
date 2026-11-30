const test = require('node:test');
const assert = require('node:assert/strict');
const { payload, request, fakeStore, output, spend } = require('./fixtures.js');

test('Activity writing reaches generation redacted and delimited, without changing fallback scores', async () => {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const fixed = payload();
  const baselineStore = fakeStore(), store = fakeStore();
  const baseline = await createGenerateSectionHandler({ store: baselineStore, mode: 'fallback' })(request(fixed));
  const baselineRow = await baselineStore.getAiSession((await baseline.json()).ai_session_id);
  fixed.written.activity_extra = 'I enjoy drawing stories. My phone is 9876543210.';
  let received;
  const generated = output(); generated.labels = { activity_extra: 'genuine' };
  const response = await createGenerateSectionHandler({ store, mode: 'ai', spend: spend(), log: () => {},
    gemini: async body => { received = body; return { output: generated, tokensIn: 100, tokensOut: 100 }; }
  })(request(fixed));
  assert.equal(response.status, 200);
  const row = await store.getAiSession((await response.json()).ai_session_id);
  assert.deepEqual(row.ranking, baselineRow.ranking);
  assert.match(row.written.activity_extra, /drawing stories/);
  assert.doesNotMatch(JSON.stringify(received), /9876543210/);
  assert.match(received.contents[0].parts[0].text, /<student_text>.*activity_extra/s);
});

test('reasoning gives a quoted Written answer more weight than a tick, within the existing caps', async () => {
  const { attempt } = require('./fixtures.js');
  const outcome = await attempt({ written: { N7: 'I enjoy drawing stories and making films.' },
    mutate: async (store, id) => {
      const row = await store.getAiSession(id);
      const choices = row.questions.questions.filter(q => q.type === 'choice');
      choices.forEach((q, i) => q.options.forEach(o => { o.w = i === 0 ? { law: 3 } : {}; }));
      await store.updateAiSession(id, { questions: row.questions });
    },
    select: section => Object.fromEntries(section.questions.filter(q => q.type === 'choice').map((q, i) => [q.id, i === 0 ? q.options[0].id : 'other'])),
    output: { labels: { N7: 'genuine' }, adjustments: [{ answer_id: 'N7', course_id: 'vfx', delta: 6,
      quote: 'drawing stories and making films', others_wish: false }],
      note: 'You enjoy drawing stories and making films, and your words "drawing stories and making films" moved this course up. You can explore how ideas become pictures and how a scene is put together. Try making a short scene with friends and notice which parts keep you interested. Ask a student what they make in a normal week and which tasks take patience.' }
  });
  assert.equal(outcome.response.status, 200);
  assert.equal(outcome.saved.adjustments[0].delta, 6);
  const prompt = outcome.received.systemInstruction.parts.map(p => p.text).join('\n');
  assert.match(prompt, /written words outweigh.*ticks/i);
  const { scoreSection } = await import('../../netlify/functions/lib/fallback.mjs');
  const answers = outcome.section_answers;
  const before = scoreSection({ ...outcome.saved, adjustments: [] }, answers, []);
  const after = scoreSection(outcome.saved, answers);
  assert.ok(before.findIndex(c => c.id === 'law') < before.findIndex(c => c.id === 'vfx'));
  assert.ok(after.findIndex(c => c.id === 'vfx') < after.findIndex(c => c.id === 'law'));
  assert.deepEqual(outcome.result.ranking, after);
});

test('Other Field pick and plans are saved as redacted Written answers with AI off', async () => {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const { createSubmitHandler } = await import('../../netlify/functions/submit.mjs');
  const { randomUUID } = require('node:crypto');
  const fixed = { ...payload(), school_code: '101', field_pick: 'other', answers: {},
    plans: { years: 'other', where: 'other', district: 'kottayam' },
    written: { activity_extra: 'I enjoy drawing stories.', field_pick: 'I love drawing and making stories.',
      plan_years: 'I want time to explore projects.', plan_where: 'My phone is 9876543210. I like quiet places.' } };
  const store = fakeStore();
  const response = await createGenerateSectionHandler({ store, mode: 'fallback' })(request(fixed));
  assert.equal(response.status, 200);
  let saved;
  store.saveSchoolResponse = async row => { saved = row; return { created: true, report_id: '0001-101' }; };
  const submit = await createSubmitHandler({ store })(request({ school_code: '101', source: 'real', grade: 12,
    stream_group: 'math', quiz_version: '2', question_set_id: 'fixed-v2', submission_key: randomUUID(),
    plans: fixed.plans, written: fixed.written,
    answers: { activities: fixed.ratings, tie_answers: {}, field_pick: 'other' } }));
  assert.equal(submit.status, 201);
  assert.match(saved.written.activity_extra, /drawing stories/);
  assert.doesNotMatch(saved.written.plan_where, /9876543210/);
  assert.deepEqual(saved.final_top3, saved.det_ranking.slice(0, 3));
  const { createAdminHandler } = await import('../../netlify/functions/admin-api.mjs');
  const now = () => Date.parse('2026-10-13T12:00:00Z');
  Object.assign(store, { isAdmin: async () => true, recordAudit: async () => {},
    getSessionFirstSeen: async () => new Date(now()).toISOString(),
    getJourney: async () => ({ ...saved, report_id: '0001-101' }), getQuestionSet: async () => null });
  const admin = createAdminHandler({ store, now, verifyToken: async () => ({ sub: 'owner',
    session_id: randomUUID(), email: 'owner@example.invalid', aal: 'aal2', iat: now() / 1000 - 60, exp: now() / 1000 + 3600 }) });
  const detail = await admin(new Request('http://localhost/admin-api?op=detail&report_id=0001-101', {
    headers: { Authorization: 'Bearer synthetic-token' } }));
  assert.equal(detail.status, 200);
  assert.deepEqual((await detail.json()).row.written, saved.written);
});

test('every new fixed Written answer reaches the AI capped and redacted; invalid placements are rejected', async () => {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const fixed = { ...payload(), field_pick: 'other', answers: {},
    plans: { years: 'other', where: 'other', district: 'kottayam' },
    written: Object.fromEntries(['activity_extra', 'field_pick', 'plan_years', 'plan_where'].map(id =>
      [id, 'I enjoy drawing stories. My phone is 9876543210. ' + 'I like making things. '.repeat(20)])) };
  const generated = output();
  generated.labels = Object.fromEntries(Object.keys(fixed.written).map(id => [id, 'genuine']));
  let received;
  const handler = createGenerateSectionHandler({ store: fakeStore(), mode: 'ai', spend: spend(), log() {},
    gemini: async body => { received = body; return { output: generated, tokensIn: 100, tokensOut: 100 }; } });
  assert.equal((await handler(request(fixed))).status, 200);
  const data = JSON.parse(received.contents[0].parts[0].text.match(/<student_text>([\s\S]*)<\/student_text>/)[1]);
  assert.deepEqual(data.written.map(a => a.id).sort(), ['activity_extra', 'field_pick', 'plan_where', 'plan_years']);
  for (const answer of data.written) {
    assert.ok(Array.from(answer.text).length <= 300);
    assert.doesNotMatch(answer.text, /9876543210/);
    assert.ok(answer.question);
  }
  for (const id of ['district', 'grade', 'code', 'unknown']) {
    assert.equal((await handler(request({ ...fixed, written: { [id]: 'I enjoy drawing stories.' } }))).status, 400);
  }
  assert.equal((await handler(request({ ...fixed, plans: { ...fixed.plans, years: '3' },
    written: { plan_years: 'I enjoy drawing stories.' } }))).status, 400);
});

test('a fabricated, short or misplaced quote on the new Written ids cannot change a score', async () => {
  const { attempt, payload, note } = require('./fixtures.js');
  const ids = ['activity_extra', 'field_pick', 'plan_years', 'plan_where'];
  const text = 'I enjoy drawing stories and making films with my friends.';
  const fixed = { ...payload(), field_pick: 'other', answers: {}, plans: { years: 'other', where: 'other', district: 'kottayam' },
    written: Object.fromEntries(ids.map(id => [id, text])) };
  const labels = Object.fromEntries(ids.map(id => [id, 'genuine']));
  const run = adjustments => attempt({ fixed, written: {}, output: { labels, adjustments, note } });
  const baseline = await run([]);
  assert.equal(baseline.response.status, 200);
  const real = await run([{ answer_id: 'activity_extra', course_id: 'vfx', delta: 6, quote: 'drawing stories and making films', others_wish: false }]);
  assert.deepEqual(real.saved.adjustments.map(a => a.answer_id), ['activity_extra'], 'a genuine quote is still accepted');
  for (const id of ids) {
    for (const [why, adjustment] of Object.entries({
      'made-up quote': { quote: 'I have wanted to direct animated movies since I was small' },
      'one-word quote': { quote: 'films' },
      'delta above the cap': { quote: 'drawing stories and making films', delta: 9 }
    })) {
      const outcome = await run([{ answer_id: id, course_id: 'vfx', delta: 6, others_wish: false, ...adjustment }]);
      assert.equal(outcome.response.status, 200, id + ' ' + why);
      assert.deepEqual(outcome.saved.adjustments, [], id + ' ' + why);
      assert.deepEqual(outcome.result.ranking, baseline.result.ranking, id + ' ' + why);
    }
  }
  const misplaced = await run([{ answer_id: 'district', course_id: 'vfx', delta: 6, quote: 'drawing stories and making films', others_wish: false }]);
  assert.deepEqual(misplaced.saved.adjustments, []);
  assert.deepEqual(misplaced.result.ranking, baseline.result.ranking);
});

test('the written-beats-ticks rule is worded for the call that receives it', async () => {
  const { attempt } = require('./fixtures.js');
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  let generate;
  await createGenerateSectionHandler({ store: fakeStore(), mode: 'ai', spend: spend(), log: () => {},
    gemini: async body => { generate = body; return { output: output(), tokensIn: 1, tokensOut: 1 }; } })(request(payload()));
  const generateRule = generate.systemInstruction.parts.map(p => p.text).find(t => /^WRITTEN ANSWERS AND TICKS/.test(t));
  const reasonRule = (await attempt()).received.systemInstruction.parts.map(p => p.text).find(t => /^WRITTEN ANSWERS AND TICKS/.test(t));
  for (const rule of [generateRule, reasonRule]) {
    assert.match(rule, /written words outweigh.*ticks/i);
    assert.match(rule, /Never invent evidence/);
    assert.doesNotMatch(rule, /\bBVM\b|college|promote/i);
  }
  // Generate writes questions: it never scores. Reason scores: it cannot ask anything.
  assert.match(generateRule, /question that tests/);
  assert.doesNotMatch(generateRule, /4 to 6|add zero|adds zero/);
  assert.match(reasonRule, /4 to 6/);
  assert.doesNotMatch(reasonRule, /first ask|write .*question/i);
  assert.match(reasonRule, /point 5 of the core/);
});
