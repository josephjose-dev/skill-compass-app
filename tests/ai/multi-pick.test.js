const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { payload, request, fakeStore, output, spend, note, plainNote } = require('./fixtures.js');

test('new stored Responses normalise legacy single IDs to lists', async () => {
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSubmitHandler } = await import('../../netlify/functions/submit.mjs');
  const { fixedContext } = await import('../../netlify/functions/lib/fallback.mjs');
  const fixed = payload(), context = fixedContext(fixed);
  const store = createMemoryStore(); await store.putSchool({ code: '101', active: true });
  const response = await createSubmitHandler({ store })(request({ school_code: '101', submission_key: randomUUID(),
    source: 'dry_run', grade: 12, stream_group: 'math', quiz_version: '2', question_set_id: 'fixed-v2',
    answers: { activities: fixed.ratings, tie_answers: fixed.answers, field_pick: context.session.fieldPick() } }));
  assert.equal(response.status, 201);
  const saved = await store.getResponse((await response.json()).report_id);
  assert.deepEqual(saved.answers.tie_answers, Object.fromEntries(Object.entries(fixed.answers).map(([id, value]) => [id, [value]])));
});

test('two fixed picks survive generation, reasoning and durable submit; invalid lists use existing errors', async () => {
  const { fixedContext } = await import('../../netlify/functions/lib/fallback.mjs');
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  const { createSubmitHandler } = await import('../../netlify/functions/submit.mjs');
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const fixed = payload(); fixed.school_code = '101';
  const context = fixedContext(fixed), q = context.questions[0];
  fixed.answers = Object.fromEntries(Object.entries(fixed.answers).map(([id, value]) => [id, [value]]));
  fixed.answers[q.id] = q.options.slice(0, 2).map(o => o.id);
  const store = { ...fakeStore(), ...createMemoryStore() };
  await store.putSchool({ code: '101', active: true });
  const generatedResponse = await createGenerateSectionHandler({ store })(request(fixed));
  assert.equal(generatedResponse.status, 200);
  const generated = await generatedResponse.json();
  const row = await store.getAiSession(generated.ai_session_id);
  assert.deepEqual(row.fixed_context.answers, fixed.answers);
  const choices = Object.fromEntries(row.questions.questions.filter(q => q.type === 'choice').map(q => [q.id, [q.options[0].id, q.options[1].id]]));
  const reason = createReasonHandler({ store });
  const first = row.questions.questions.find(q => q.type === 'choice');
  for (const bad of [[], [first.options[0].id, first.options[0].id], first.options.slice(0, 3).map(o => o.id), ['unknown']]) {
    const response = await reason(request({ ai_session_id: row.session_id, section_answers: { ...choices, [first.id]: bad }, written: {} }));
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: 'Invalid section answers' });
  }
  assert.equal((await reason(request({ ai_session_id: row.session_id, section_answers: choices, written: {} }))).status, 200);
  const submit = createSubmitHandler({ store });
  const body = { school_code: '101', submission_key: randomUUID(), source: 'dry_run', grade: 12,
    stream_group: 'math', quiz_version: '2', question_set_id: 'fixed-v2',
    answers: { activities: fixed.ratings, tie_answers: fixed.answers, field_pick: row.fixed_context.field_pick }, ai_session_id: row.session_id };
  for (const bad of [[], [q.options[0].id, q.options[0].id], [q.options[0].id, q.options[1].id, 'other'], ['unknown']]) {
    const response = await submit(request({ ...body, answers: { ...body.answers, tie_answers: { ...fixed.answers, [q.id]: bad } } }));
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: 'Invalid anonymous quiz payload' });
  }
  const response = await submit(request(body));
  assert.equal(response.status, 201);
  const saved = await store.getResponse((await response.json()).report_id);
  assert.deepEqual(saved.answers.tie_answers, fixed.answers);
  assert.deepEqual(saved.ai_answers, choices);
});

test('generation and reasoning provider payloads carry only ID lists with split scores and no added writing', async () => {
  const { fixedContext, choiceWeights } = await import('../../netlify/functions/lib/fallback.mjs');
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  const fixed = payload();
  const q = fixedContext(fixed).questions[0];
  fixed.answers[q.id] = [q.options[0].id, 'other'];
  const seen = [];
  const provider = result => async body => {
    const text = body.contents[0].parts[0].text;
    seen.push(JSON.parse(text.match(/<student_text>([\s\S]*)<\/student_text>/)[1]));
    return { output: result, tokensIn: 10, tokensOut: 10 };
  };
  const store = fakeStore();
  const generated = await (await createGenerateSectionHandler({ store, mode: 'ai', spend: spend(),
    gemini: provider(output()), log() {} })(request(fixed))).json();
  assert.equal(seen.length, 1);
  assert.ok(seen[0].answers.every(a => Array.isArray(a.option) && a.option.every(id => typeof id === 'string')));
  assert.deepEqual(seen[0].written, []);
  assert.deepEqual(seen[0].answers.find(a => a.id === q.id).scores,
    Object.fromEntries(Object.entries(q.options[0].w).map(([id, w]) => [id, w / 2])));
  const row = await store.getAiSession(generated.ai_session_id);
  const choices = Object.fromEntries(row.questions.questions.filter(q => q.type === 'choice').map(q => [q.id, q.options.slice(0, 2).map(o => o.id)]));
  const response = await createReasonHandler({ store, mode: 'ai', spend: spend(),
    gemini: provider({ labels: {}, adjustments: [], note: plainNote }), log() {} })(request({ ai_session_id: row.session_id, section_answers: choices, written: {} }));
  assert.equal(response.status, 200);
  assert.equal(seen.length, 2);
  assert.ok(seen[1].answers.every(a => Array.isArray(a.option)));
  assert.deepEqual(seen[1].written, []);
  for (const question of row.questions.questions.filter(q => q.type === 'choice')) {
    assert.deepEqual(seen[1].answers.find(a => a.id === question.id).option, choices[question.id]);
    assert.deepEqual(seen[1].answers.find(a => a.id === question.id).scores, choiceWeights(question, choices[question.id]));
  }
});
