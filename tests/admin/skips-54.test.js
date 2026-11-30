// Ticket #54: the admin shows how many boxes students answered "I'm not sure yet", and the early feedback answers.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const now = () => Date.parse('2026-10-11T12:00:00Z');
const claims = { sub: 'owner', email: 'owner@example.invalid', session_id: '11111111-1111-4111-8111-111111111111', aal: 'aal2', iat: now() / 1000 - 60, exp: now() / 1000 + 3600 };
const base = { source: 'real', school_code: '101', created_at: '2026-10-11T10:00:00Z', final_top3: [{ id: 'bca' }] };
const rows = [
  { ...base, report_id: '0001-101', skipped_boxes: ['Nb2w1', 'activity_extra'], quiz_feedback: { personal: 'very', length: 'just_right' } },
  { ...base, report_id: '0002-101', skipped_boxes: ['N7'] },
  { ...base, report_id: '0003-101' }
];
async function setup() {
  const { createAdminHandler } = await import('../../netlify/functions/admin-api.mjs');
  const store = { isAdmin: async () => true, getSessionFirstSeen: async () => new Date(now()).toISOString(), listJourneys: async () => structuredClone(rows),
    getJourney: async id => structuredClone(rows.find(r => r.report_id === id) || null), getAiPicks: async () => [], getSpend: async () => ({ total_inr: 0, cap_inr: 3000 }),
    getAiSessions: async () => [], recordAudit: async () => {} };
  const handler = createAdminHandler({ store, verifyToken: async () => claims, now });
  return query => handler(new Request('https://example.invalid/.netlify/functions/admin-api?' + query, { headers: { Authorization: 'Bearer fake' } }));
}

test('the overview counts skipped boxes and the Responses that had any', async () => {
  const call = await setup();
  const group = (await (await call('op=overview')).json()).groups[0];
  assert.equal(group.skipped_boxes, 3);
  assert.equal(group.skipped_responses, 2);
  assert.equal(group.count, 3);
});

test('the detail returns the skipped box ids; the list does not carry them', async () => {
  const call = await setup();
  const detail = await (await call('op=detail&report_id=0001-101')).json();
  assert.deepEqual(detail.row.skipped_boxes, ['Nb2w1', 'activity_extra']);
  const list = await (await call('op=list')).json();
  assert.equal(list.rows.some(r => 'thinking_answers' in r || 'quiz_feedback' in r), false);
  assert.deepEqual(detail.row.quiz_feedback, { personal: 'very', length: 'just_right' });
});

test('the admin pages show the skipped count, the thinking answers and the quiz experience', () => {
  const responses = fs.readFileSync('assets/admin/responses.mjs', 'utf8');
  assert.match(responses, /Boxes skipped/);
  assert.match(responses, /block\('thinking'/);
  assert.match(responses, /block\('quiz'/);
  const admin = fs.readFileSync('assets/admin/admin.mjs', 'utf8');
  assert.match(admin, /group\.skipped_boxes/);
});
