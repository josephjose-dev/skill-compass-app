const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('0006 feedback migration enforces one row per Response and server-only table/sequence access', () => {
  const sql = fs.readFileSync('supabase/migrations/0006_feedback.sql', 'utf8');
  assert.match(sql, /begin;[\s\S]*commit;/i);
  assert.match(sql, /create table public\.feedback/i);
  assert.match(sql, /report_id text not null unique references public\.submissions\(report_id\) on delete cascade/i);
  assert.match(sql, /felt_right smallint not null check \(felt_right between 1 and 5\)/i);
  assert.match(sql, /recommend smallint not null check \(recommend between 0 and 10\)/i);
  assert.match(sql, /learned_new boolean not null/i);
  assert.match(sql, /followup_interest text check \(followup_interest in \('yes',\s*'maybe',\s*'no'\)\)/i);
  for (const field of ['wanted_other', 'why']) assert.match(sql, new RegExp(`char_length\\(${field}\\) <= 300`, 'i'));
  assert.match(sql, /alter table public\.feedback enable row level security/i);
  assert.match(sql, /revoke all on public\.feedback from public, anon, authenticated/i);
  assert.match(sql, /revoke all on public\.feedback from service_role/i);
  assert.match(sql, /revoke all on sequence public\.feedback_id_seq from service_role/i);
  assert.match(sql, /revoke all on sequence public\.feedback_id_seq from public, anon, authenticated/i);
  assert.match(sql, /grant select, insert on public\.feedback to service_role/i);
  assert.doesNotMatch(sql, /grant[^;]*\bdelete\b[^;]*to service_role/i);
  assert.match(sql, /grant usage, select on sequence public\.feedback_id_seq to service_role/i);
  assert.match(sql, /create index feedback_felt_right on public\.feedback\(felt_right\)/i);
  assert.doesNotMatch(sql, /create\s+policy|grant[^;]*to\s+(?:anon|authenticated)|alter table public\.(?:schools|submissions)/i);
});

test('DEV feedback accepts service-role writes and rejects anon table reads', {
  skip: process.env.RUN_DEV_FEEDBACK_TESTS !== '1' && 'Owner-applied migration 0006 and explicit live-test opt-in required; no live claim'
}, async (t) => {
  assert.equal(process.env.SUPABASE_ENV, 'DEV');
  assert.ok(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.SUPABASE_ANON_KEY);
  const { createSupabaseStore } = await import('../../netlify/functions/lib/db.mjs');
  const { generateReportId } = await import('../../netlify/functions/lib/ids.mjs');
  const { createFeedbackHandler } = await import('../../netlify/functions/feedback.mjs');
  const store = createSupabaseStore();
  const report_id = generateReportId('WEB');
  await store.insertResponse({ report_id, source: 'staff_test', school_code: 'WEB', grade: 12 });
  t.after(() => store.deleteResponse(report_id)); // FK cascade cleans feedback too.
  const body = { report_id, felt_right: 5, learned_new: true, recommend: 10, why: 'student@example.invalid' };
  const req = () => new Request('https://example.invalid/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const handler = createFeedbackHandler({ store });
  assert.equal((await handler(req())).status, 201);
  assert.equal((await handler(req())).status, 409);
  assert.equal((await store.getFeedback(report_id)).why, '[removed]');
  const response = await fetch(new URL('/rest/v1/feedback?select=*&limit=1', process.env.SUPABASE_URL), {
    headers: { apikey: process.env.SUPABASE_ANON_KEY, Authorization: `Bearer ${process.env.SUPABASE_ANON_KEY}` },
    signal: AbortSignal.timeout(10000)
  });
  if (response.ok) assert.deepEqual(await response.json(), []);
  else assert.ok([401, 403].includes(response.status));
  // Authenticated denial is guaranteed by the grant contract above; requires a real user JWT to exercise live.
});
