const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { performance } = require('node:perf_hooks');
const enabled = process.env.RUN_DEV_PILOT_PROOF === '1';

async function api(path, method = 'GET', body) {
  assert.equal(process.env.SUPABASE_ENV, 'DEV');
  assert.equal(new URL(process.env.SUPABASE_URL).hostname, 'your-project-ref.supabase.co');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const response = await fetch(new URL(`/rest/v1/${path}`, process.env.SUPABASE_URL), {
    method, headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10000)
  });
  assert.ok(response.ok, `DEV ${method}: HTTP ${response.status}`);
  return response.status === 204 ? null : response.json();
}

test('Q-024 DEV ten simultaneous reservations all succeed and confirmed-only cleanup leaves no orphans', { skip: !enabled }, async () => {
  const { createSupabaseStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSpend } = await import('../../netlify/functions/lib/spend.mjs');
  const read = async () => (await api('spend?id=eq.1'))[0];
  const initial = await read();
  assert.equal(initial.cap_inr, 3000);
  assert.ok(initial.total_inr >= 0 && initial.total_inr + 70 <= initial.cap_inr);
  const spend = createSpend({ store: createSupabaseStore() });
  let confirmed = 0;
  let results, after;
  try {
    results = await Promise.allSettled(Array.from({ length: 10 }, async () => {
      const accepted = await spend.reserve(7);
      if (accepted) confirmed++;
      return accepted;
    }));
    after = await read();
  } finally {
    if (confirmed) await spend.reconcile(confirmed * 7, 0);
  }
  const cleaned = await read();
  await new Promise(resolve => setTimeout(resolve, 11000));
  const settled = await read();
  console.log(JSON.stringify({ proof: 'pilot-reserve', attempts: 10, confirmed,
    errors: results.filter(r => r.status === 'rejected').map(r => r.reason.name),
    startInr: initial.total_inr, afterInr: after.total_inr, capInr: after.cap_inr,
    cleanupInr: cleaned.total_inr, settledCleanupInr: settled.total_inr }));
  assert.equal(confirmed, 10);
  assert.ok(results.every(r => r.status === 'fulfilled' && r.value === true));
  assert.equal(after.total_inr, initial.total_inr + 70);
  assert.ok(after.total_inr <= after.cap_inr);
  assert.equal(cleaned.total_inr, initial.total_inr);
  assert.equal(settled.total_inr, initial.total_inr);
});

test('Q-024 DEV ten simultaneous Netlify submits all persist once and fixture cleanup is complete', { skip: !enabled }, async () => {
  const endpoint = new URL(process.env.DEV_PILOT_ENDPOINT || 'http://localhost:8990/.netlify/functions/submit');
  assert.equal(endpoint.protocol, 'http:');
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname));
  const existing = await api('schools?select=code');
  const code = Array.from({ length: 100 }, (_, i) => String(900 + i)).find(c => !existing.some(s => s.code === c));
  assert.ok(code, 'Unused test School required; never overwrite a School');
  const { createSupabaseStore } = await import('../../netlify/functions/lib/db.mjs');
  const store = createSupabaseStore();
  const rows = () => api(`submissions?school_code=eq.${code}&select=report_id,source,submission_key`);
  await store.putSchool({ code, name: 'Synthetic Q-024 fixture', active: true });
  let results, persisted;
  try {
    results = await Promise.all(Array.from({ length: 10 }, async () => {
      const start = performance.now();
      const payload = { school_code: code, submission_key: randomUUID(), source: 'synthetic', grade: 12,
        stream_group: 'math', quiz_version: '2', question_set_id: 'fixed-v2',
        answers: { activities: { m_code: 3, m_security: 0, m_machines: 0, m_maths: 3, m_travel: 0,
          m_design: 0, m_chem: 0, m_money: 0, m_runbiz: 0, m_people: 0 },
          tie_answers: { T1: 'T1_aiml', T2: 'T2_data' }, field_pick: null } };
      try {
        const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload), signal: AbortSignal.timeout(20000) });
        const body = await response.json().catch(() => ({}));
        return { status: response.status, report_id: body.report_id, ms: performance.now() - start };
      } catch (error) { return { status: 0, error: error.name, ms: performance.now() - start }; }
    }));
    persisted = await rows();
  } finally {
    // Wait beyond the unchanged storage timeout before collecting late writes.
    await new Promise(resolve => setTimeout(resolve, 11000));
    for (const row of await rows()) await store.deleteResponse(row.report_id);
    await store.deleteSchool(code);
  }
  const remaining = await rows();
  const schoolRemaining = await api(`schools?code=eq.${code}&select=code`);
  const accepted = results.filter(r => r.status === 201);
  const ids = accepted.map(r => r.report_id);
  const timing = accepted.map(r => r.ms).sort((a, b) => a - b);
  console.log(JSON.stringify({ proof: 'pilot-submit', endpoint: endpoint.href, school: code, attempts: 10,
    accepted201: accepted.length, throttled429: results.filter(r => r.status === 429).length,
    server5xx: results.filter(r => r.status >= 500).length, networkErrors: results.filter(r => r.status === 0).length,
    statuses: results.map(r => r.status), successP95Ms: timing[Math.ceil(timing.length * .95) - 1],
    persisted: persisted.length, duplicateIds: ids.length - new Set(ids).size,
    remainingRows: remaining.length, remainingSchools: schoolRemaining.length }));
  assert.equal(accepted.length, 10);
  assert.equal(new Set(ids).size, 10);
  assert.ok(ids.every(id => /^\d{4,}-\d{3}$/.test(id)));
  assert.equal(persisted.length, 10);
  assert.deepEqual(persisted.map(r => r.report_id).sort(), [...ids].sort());
  assert.ok(persisted.every(r => r.source === 'staff_test'));
  assert.equal(new Set(persisted.map(r => r.submission_key)).size, 10);
  assert.equal(remaining.length, 0);
  assert.equal(schoolRemaining.length, 0);
});
