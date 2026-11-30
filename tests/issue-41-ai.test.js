const test = require('node:test');
const assert = require('node:assert/strict');
const { payload, request, fakeStore, output, spend, attempt } = require('./ai/fixtures');

const data = received => JSON.parse(received.contents[0].parts[0].text.match(/<student_text>(.*?)<\/student_text>/s)[1]);

function withSubjects(extra = {}) {
  return { ...payload(), strongest_subjects: ['physics', 'other'], enjoyed_subject: 'computer_science',
    written: { strongest_subject: 'Ravi Kumar 9876543210 I like robotics club' }, ...extra };
}

test('generation sends Strongest subjects as data and treats Other subject text as a redacted Written answer', async () => {
  const { createGenerateSectionHandler } = await import('../netlify/functions/generate-section.mjs');
  let received; const store = fakeStore();
  const res = await createGenerateSectionHandler({ store, mode: 'ai', spend: spend(), log: () => {},
    gemini: async p => { received = p; const o = output(); o.labels.strongest_subject = 'genuine'; return { output: o, tokensIn: 100, tokensOut: 100 }; } })(request(withSubjects()));
  assert.equal(res.status, 200);
  const sent = data(received);
  assert.deepEqual(sent.strongest_subjects, ['physics', 'other']);
  assert.equal(sent.enjoyed_subject, 'computer_science');
  assert.doesNotMatch(JSON.stringify(received), /Ravi|Kumar|9876543210/);
  assert.ok(sent.written.some(w => w.id === 'strongest_subject' && /robotics/.test(w.text)));
  const row = await store.getAiSession((await res.json()).ai_session_id);
  assert.deepEqual(row.fixed_context.strongest_subjects, ['physics', 'other']);
  assert.equal(row.fixed_context.enjoyed_subject, 'computer_science');
});

test('reasoning also sees Strongest subjects, and a payload without them behaves exactly as before', async () => {
  const withIt = await attempt({ fixed: withSubjects({ written: { strongest_subject: 'robotics club' } }),
    output: { labels: { N7: 'genuine', strongest_subject: 'genuine' }, adjustments: [], note: require('./ai/fixtures').note } });
  assert.deepEqual(data(withIt.received).strongest_subjects, ['physics', 'other']);
  assert.equal(data(withIt.received).enjoyed_subject, 'computer_science');
  const without = await attempt();
  const sent = data(without.received);
  assert.ok(!('strongest_subjects' in sent)); assert.ok(!('enjoyed_subject' in sent));
});

test('generation rejects subjects outside the group or an Other subject without text', async () => {
  const { createGenerateSectionHandler } = await import('../netlify/functions/generate-section.mjs');
  const run = body => createGenerateSectionHandler({ store: fakeStore(), mode: 'ai', spend: spend(), log: () => {},
    gemini: async () => ({ output: output(), tokensIn: 1, tokensOut: 1 }) })(request(body));
  assert.equal((await run(withSubjects({ strongest_subjects: ['accountancy'] }))).status, 400);
  assert.equal((await run(withSubjects({ written: {} }))).status, 400);
});

test('admin shows Strongest subjects and the enjoyed subject, and old Responses show Not recorded', async () => {
  const { subjectFields } = await import('../assets/admin/responses.mjs');
  assert.deepEqual(subjectFields({ strongest_subjects: ['physics', 'computer_science'], enjoyed_subject: 'other' }),
    { 'Strongest subjects': 'Physics, Computer science', 'Enjoyed subject': 'Other' });
  assert.deepEqual(subjectFields({ strongest_subjects: [], enjoyed_subject: null }),
    { 'Strongest subjects': 'None chosen', 'Enjoyed subject': 'Not recorded' });
  assert.deepEqual(subjectFields({}), { 'Strongest subjects': 'Not recorded', 'Enjoyed subject': 'Not recorded' });
});
