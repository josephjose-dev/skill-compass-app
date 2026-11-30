// Ticket #55: the reason result carries the per-Course explanation, built by the server session from stored data only.
const test = require('node:test');
const assert = require('node:assert/strict');
const { attempt, payload } = require('./fixtures.js');

test('the reason result explains the top three Courses in the same order as the ranking', async () => {
  const a = await attempt();
  assert.equal(a.response.status, 200);
  assert.deepEqual(a.result.explain.map(e => e.id), a.result.ranking.slice(0, 3).map(r => r.id));
  assert.equal(a.result.explain.length, 3);
  assert.doesNotMatch(JSON.stringify(a.result), /"(?:labels|source|adjustments)":/);
});

test('a checked Written change appears as a written part with the student\'s own quote, on the Course it lifted', async () => {
  const a = await attempt();
  const law = a.result.explain.find(e => e.id === 'law');
  const written = law.parts.find(p => p.kind === 'written');
  assert.equal(written.id, 'N7');
  assert.equal(written.quote, 'I built an app');
  assert.ok(written.points > 0);
});

test('a dropped (unchecked) adjustment never appears in the explanation', async () => {
  const a = await attempt({ output: { labels: { N7: 'genuine' }, adjustments: [{ answer_id: 'N7', course_id: 'law', delta: 6, quote: 'I won a court case', others_wish: false }], note: require('./fixtures.js').note } });
  assert.equal(a.result.explain.flatMap(e => e.parts).some(p => p.kind === 'written'), false);
});

test('with the AI off the explanation is still returned, from the deterministic session', async () => {
  const a = await attempt({ mode: 'off' });
  assert.equal(a.response.status, 200);
  assert.deepEqual(a.result.explain.map(e => e.id), a.result.ranking.slice(0, 3).map(r => r.id));
  assert.equal(a.result.explain.flatMap(e => e.parts).some(p => p.kind === 'written'), false);
});

test('explaining never changes the ranking the server returns', async () => {
  const a = await attempt();
  const { scoreSection } = await import('../../netlify/functions/lib/fallback.mjs');
  assert.deepEqual(scoreSection(a.saved, a.section_answers), a.result.ranking);
});

test('after a failed model call the explanation matches the fallback ranking', async () => {
  const a = await attempt({ provider: async () => { throw new Error('boom'); } });
  assert.deepEqual(a.result.explain.map(e => e.id), a.result.ranking.slice(0, 3).map(r => r.id));
});

test('the reason prompt carries a separate neutral instruction to explain the order, and the pinned core is untouched', async () => {
  const prompts = await import('../../netlify/functions/lib/aiPrompt.mjs');
  assert.match(prompts.EXPLAIN_ORDER_RULE, /first course is ahead of the second/);
  assert.match(prompts.EXPLAIN_ORDER_RULE, /rated low/);
  assert.doesNotMatch(prompts.EXPLAIN_ORDER_RULE, /BVM|Holy Cross/);
  assert.equal(prompts.PROMPT_VERSION, 'handoff20-partB-2026-11-02.20');
  assert.ok(!prompts.COUNSELLOR_CORE.includes('EXPLAINING THE ORDER'));
  assert.ok(!prompts.REASON_TASK.includes('EXPLAINING THE ORDER'));
  const a = await attempt();
  const parts = a.received.systemInstruction.parts.map(p => p.text);
  assert.ok(parts.includes(prompts.EXPLAIN_ORDER_RULE), 'its own system part');
  assert.equal(parts[0], prompts.COUNSELLOR_CORE + '\n\n' + prompts.REASON_TASK);
});

test('the note checks are unchanged: a note with an unquoted-evidence claim still falls back', async () => {
  const { note } = require('./fixtures.js');
  const a = await attempt({ output: { labels: { N7: 'genuine' }, adjustments: [], note: note + ' Your words "I never wrote this" matter.' } });
  assert.ok(a.events.some(e => e.event === 'note_fallback'));
});
