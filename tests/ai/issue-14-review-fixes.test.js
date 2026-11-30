const { randomUUID } = require('node:crypto');
const test = require('node:test');
const assert = require('node:assert/strict');
const { attempt, note } = require('./fixtures.js');
const { payload, request, fakeStore } = require('./fixtures.js');

function studentData(body) {
  const serialized = body.contents[0].parts[0].text.match(/<student_text>(.*)<\/student_text>/s)[1];
  return JSON.parse(serialized);
}
test('M1: punctuation reaches both providers unchanged and their verbatim quotations count', async () => {
  const texts = ["I fixed my friend's laptop", 'I build apps & enjoy testing', 'I enjoy making "phone games"'];
  for (const text of texts) {
    const a = await attempt({ written: { N7: text }, output: { labels: { N7: 'genuine' }, adjustments: [
      { answer_id: 'N7', course_id: 'law', delta: 6, quote: text, others_wish: false }], note } });
    assert.equal(studentData(a.received).written.find(w => w.id === 'N7').text, text);
    assert.equal(a.saved.adjustments.length, 1);
    const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
    const { output, spend } = require('./fixtures.js');
    const fixed = payload(), id = Object.keys(fixed.answers)[0];
    fixed.answers[id] = 'other'; fixed.written[id] = text;
    let received;
    const response = await createGenerateSectionHandler({ store: fakeStore(), mode: 'ai', spend: spend(), gemini: async body => {
      received = body; const result = output(); result.labels[id] = 'genuine';
      return { output: result, tokensIn: 100, tokensOut: 100 };
    } })(request(fixed));
    assert.equal(response.status, 200);
    assert.equal(studentData(received).written.find(w => w.id === id).text, text);
  }
});


test('M2: a one-letter or short two-word quote cannot supply Written evidence', async () => {
  for (const quote of ['I', 'a', 'an app']) {
    const a = await attempt({ output: { labels: { N7: 'genuine' }, adjustments: [
      { answer_id: 'N7', course_id: 'law', delta: 6, quote, others_wish: false }], note } });
    assert.deepEqual(a.saved.adjustments, []);
    assert.equal(a.result.pick, null);
    assert.ok(a.events.some(e => e.reason === 'invalid_evidence'));
  }
  for (const quote of ['I enjoy art', 'abcdefghijklmno']) {
    const a = await attempt({ written: { N7: quote }, output: { labels: { N7: 'genuine' }, adjustments: [
      { answer_id: 'N7', course_id: 'law', delta: 6, quote, others_wish: false }], note } });
    assert.equal(a.saved.adjustments.length, 1);
  }
});


test('S1: notes and pick quotations remain raw in storage and the response for textContent display', async () => {
  const text = "I fixed my friend's laptop & enjoyed it";
  const a = await attempt({ written: { N7: text }, output: { labels: { N7: 'genuine' }, adjustments: [
    { answer_id: 'N7', course_id: 'law', delta: 6, quote: text, others_wish: false }], note: note.replace('I built an app', text) } });
  assert.equal(a.result.pick.quote, text);
  assert.equal(a.saved.pick.quote, text);
  assert.ok(a.result.note.startsWith(note.replace('I built an app', text)));
  assert.equal(a.saved.note, a.result.note);
  assert.doesNotMatch(a.result.note, /&quot;|&#39;|&amp;/);
});


test('S2: the strongest two eligible Courses win regardless of provider ordering', async () => {
  for (const list of [[['law', 4], ['psych', 5], ['bsw', 6]], [['law', 4], ['law', 6], ['psych', 5], ['bsw', 6]]]) {
    const a = await attempt({ output: { labels: { N7: 'genuine' }, adjustments: list.map(([course_id, delta]) => ({
      answer_id: 'N7', course_id, delta, quote: 'I built an app', others_wish: false })), note } });
    assert.deepEqual(a.saved.adjustments.map(x => [x.course_id, x.delta]), list.length === 3 ? [['bsw', 6], ['psych', 5]] : [['law', 6], ['bsw', 6]]);
  }
});


async function reasonFixture() {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const store = fakeStore();
  const section = await (await createGenerateSectionHandler({ store })(request(payload()))).json();
  return { store, body: { ai_session_id: section.ai_session_id, section_answers: Object.fromEntries(section.section.questions.filter(q => q.type === 'choice').map(q => [q.id, 'other'])), written: { N7: 'I built an app and enjoyed it.' } } };
}
test('S3: twenty simultaneous posts reserve and call the provider only once for one claimed session', async () => {
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  const { store, body } = await reasonFixture();
  let calls = 0, reserves = 0, release;
  const gate = new Promise(resolve => { release = resolve; });
  const handler = createReasonHandler({ store, mode: 'ai', log: () => {}, spend: { async reserve() { reserves++; return true; }, async reconcile() {} },
    gemini: async () => { calls++; await gate; return { output: { labels: { N7: 'genuine' }, adjustments: [], note }, tokensIn: 100, tokensOut: 100 }; } });
  const pending = Promise.all(Array.from({ length: 20 }, () => handler(request(body))));
  for (let i = 0; i < 200; i++) await Promise.resolve();
  release();
  const results = await pending;
  assert.equal(calls, 1); assert.equal(reserves, 1);
  assert.equal(results.filter(r => r.status === 200).length, 1);
  assert.equal(results.filter(r => r.status === 409).length, 19);
  assert.equal((await store.getAiSession(body.ai_session_id)).status, 'reasoned');
});

test('S3: failed final persistence releases only the owning claim and makes the session retryable', async () => {
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  const { store, body } = await reasonFixture();
  const failing = { ...store, async completeAiSession() { throw Error('storage unavailable'); } };
  assert.equal((await createReasonHandler({ store: failing, log: () => {} })(request(body))).status, 503);
  assert.equal((await store.getAiSession(body.ai_session_id)).status, 'generated');
  assert.equal((await createReasonHandler({ store, log: () => {} })(request(body))).status, 200);
  await store.updateAiSession(body.ai_session_id, { status: 'reasoning:another-request' });
  assert.equal(await store.releaseAiSession(body.ai_session_id, 'reasoning:loser'), false);
  assert.equal((await store.getAiSession(body.ai_session_id)).status, 'reasoning:another-request');
});


test('S4: Response totals include reason usage and its fallback status for batch exports', async () => {
  const { createSubmitHandler } = await import('../../netlify/functions/submit.mjs');
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  for (const source of ['ai', 'fallback']) {
    const a = await attempt({ fixed: { ...payload(), school_code: '101' }, mode: source === 'ai' ? 'ai' : 'fallback_only' });
    await a.store.updateAiSession(a.row.session_id, { model: 'generation-model', tokens_in: 200, tokens_out: 100, cost_inr: '0.1001',
      reason_model: 'reason-model', reason_tokens_in: 1000, reason_tokens_out: 500, reason_cost_inr: '0.2363', reason_source: source, reason_fallback_reason: source === 'fallback' ? 'timeout' : null });
    const store = { ...a.store, ...createMemoryStore() }, fixed = payload();
    await store.putSchool({ code: '101', active: true });
    const body = { school_code: '101', submission_key: randomUUID(), source: 'dry_run', grade: 12, stream_group: 'math', quiz_version: '2', question_set_id: 'fixed-v2',
      answers: { activities: fixed.ratings, tie_answers: fixed.answers, field_pick: a.row.fixed_context.field_pick }, ai_session_id: a.row.session_id };
    const response = await createSubmitHandler({ store })(request(body));
    assert.equal(response.status, 201);
    const row = await store.getResponse((await response.json()).report_id);
    assert.equal(row.cost_inr, 0.3364);
    assert.equal(row.tokens_in, 1200); assert.equal(row.tokens_out, 600);
    assert.equal(row.model, 'reason-model');
    assert.equal(row.ai_status, source === 'ai' ? 'ai' : 'fallback_timeout');
  }
});


test('S5: provider schemas and server validation share their authoritative adjustment contract', async () => {
  const common = await import('../../netlify/functions/lib/honesty.mjs');
  const { REASON_SCHEMA } = await import('../../netlify/functions/lib/aiSchema.mjs');
  const fallback = await import('../../netlify/functions/lib/fallback.mjs');
  assert.deepEqual(common.ADJUSTMENT_KEYS, ['answer_id', 'course_id', 'delta', 'quote', 'others_wish']);
  assert.deepEqual(common.ADJUSTMENT_DELTAS, [0, 4, 5, 6]);
  assert.equal(REASON_SCHEMA.properties.adjustments.items.required, common.ADJUSTMENT_KEYS);
  assert.equal(REASON_SCHEMA.properties.adjustments.items.properties.delta.enum, common.ADJUSTMENT_DELTAS);
  assert.equal(fallback.object, common.object);
  assert.equal(common.keys(null, ['a']), false);
  assert.equal(common.keys([], ['a']), false);
  assert.equal(common.keys({ a: 1, extra: 2 }, ['a']), false);
  assert.equal(common.normal('  I   enjoy\nart '), 'I enjoy art');
});


test('S6: unchanged reason guards retain repository formatting', () => {
  const { readFileSync } = require('node:fs');
  const reason = readFileSync('netlify/functions/reason.mjs', 'utf8');
  for (const fragment of [
    "Object.keys(body).some((key) =>",
    "const choice = questions.filter((q) =>",
    "choice.some((q) => {",
    "!choiceAnswer(q, body.section_answers[q.id])"
  ]) assert.ok(reason.includes(fragment), fragment);
  for (const file of ['aiSchema', 'noteTemplate']) {
    assert.equal(/\n\n\n/.test(readFileSync(`netlify/functions/lib/${file}.mjs`, 'utf8').replaceAll('\r\n', '\n')), false);
  }
});


test('S3: ambiguous claim acknowledgement releases its token; committed result acknowledgement never reopens admission', async () => {
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  for (const stage of ['claim', 'complete']) {
    const { store, body } = await reasonFixture();
    const broken = { ...store, ...(stage === 'claim' ? {
      async claimAiSession(id, claim) { await store.claimAiSession(id, claim); throw Error('lost acknowledgement'); }
    } : {
      async completeAiSession(id, row, claim) { await store.completeAiSession(id, row, claim); throw Error('lost acknowledgement'); }
    }) };
    assert.equal((await createReasonHandler({ store: broken, log: () => {} })(request(body))).status, 503);
    const saved = await store.getAiSession(body.ai_session_id);
    assert.equal(saved.status, stage === 'claim' ? 'generated' : 'reasoned');
    if (stage === 'complete') assert.ok(saved.note && saved.ranking);
    assert.equal((await createReasonHandler({ store, log: () => {} })(request(body))).status, stage === 'claim' ? 200 : 409);
  }
});

test('S3: storage adapter atomically claims generated rows and releases only the matching token', async () => {
  const { createAiSessionStore } = await import('../../netlify/functions/lib/fallback.mjs');
  const calls = [], id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', claim = 'reasoning:unique-request';
  const store = createAiSessionStore({ url: 'https://example.supabase.co', key: 'synthetic-key', fetchImpl: async (url, init) => {
    calls.push({ url: new URL(url), init }); return Response.json([{ session_id: id }]);
  } });
  assert.equal(await store.claimAiSession(id, claim), true);
  assert.equal(await store.completeAiSession(id, { status: 'reasoned' }, claim), true);
  assert.equal(await store.releaseAiSession(id, claim), true);
  assert.deepEqual(calls.map(c => c.url.searchParams.get('status')), ['eq.generated', `eq.${claim}`, `eq.${claim}`]);
  assert.deepEqual(calls.map(c => JSON.parse(c.init.body)), [{ status: claim }, { status: 'reasoned' }, { status: 'generated' }]);
  assert.ok(calls.every(c => c.init.method === 'PATCH' && c.init.headers.Prefer === 'return=representation'));
});
