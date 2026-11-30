const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const enabled = process.env.RUN_DEV_PROOF === '1';

async function api(table, method = 'GET', body, key = process.env.SUPABASE_SERVICE_ROLE_KEY) {
  assert.equal(process.env.SUPABASE_ENV, 'DEV');
  assert.equal(new URL(process.env.SUPABASE_URL).hostname, 'your-project-ref.supabase.co');
  return fetch(new URL(`/rest/v1/${table}`, process.env.SUPABASE_URL), { method,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10000) });
}

test('DEV every pilot table refuses anon access and permits service-role reads', { skip: !enabled }, async () => {
  const { TABLES } = await import('../../scripts/nightly-export.mjs');
  // Keep denial coverage tied to backup coverage, including the Report ID counter.
  assert.ok(TABLES.includes('school_student_numbers'));
  assert.equal(TABLES.length, 12);
  for (const table of TABLES) {
    const service = await api(`${table}?select=*&limit=0`);
    assert.ok(service.ok, `${table}: service HTTP ${service.status}`);
    const anon = await api(`${table}?select=*&limit=1`, 'GET', undefined, process.env.SUPABASE_ANON_KEY);
    assert.ok([401, 403].includes(anon.status), `${table}: anon must be refused, got ${anon.status}`);
    console.log(`${table}: service=${service.status}, anon=${anon.status}`);
  }
});

for (const concurrency of [50, 500]) test(`DEV ${concurrency} concurrent reserves respect owner pass mark and leave no orphan reservations`, { skip: !enabled }, async () => {
  const { createSupabaseStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSpend } = await import('../../netlify/functions/lib/spend.mjs');
  const readSpend = async () => {
    const response = await api('spend?id=eq.1');
    assert.ok(response.ok);
    return (await response.json())[0];
  };
  const initial = [await readSpend()];
  assert.deepEqual(initial.map(({total_inr,cap_inr}) => [total_inr,cap_inr]), [[0,3000]], 'Idle DEV spend required; never reset existing spend to start a test');
  const spend = createSpend({ store: createSupabaseStore() });
  let succeeded = 0;
  const observations = [];
  let observing = true;
  const observer = (async () => {
    while (observing) {
      const { total_inr } = await readSpend();
      observations.push(total_inr);
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  })();
  let results, final, cleaned;
  try {
  results = await Promise.allSettled(Array.from({ length: concurrency }, async () => {
    const accepted = await spend.reserve(7);
    if (accepted) succeeded++;
    return accepted;
  }));
  observing = false;
  await observer;
  final = await readSpend();
  observations.push(final.total_inr);
  } finally {
    observing = false;
    await observer;
    // Release only confirmed reservations. Unconfirmed timeout writes must be detected, not reset away.
    if (succeeded) await spend.reconcile(succeeded * 7, 0);
    await new Promise(resolve => setTimeout(resolve, 1000));
    cleaned = await readSpend();
  }
  const errors = results.filter(r => r.status === 'rejected');
  const errorCounts = {};
  for (const {reason} of errors) errorCounts[reason.name] = (errorCounts[reason.name] || 0) + 1;
  console.log(JSON.stringify({attempts:concurrency, accepted:succeeded, capRefused:results.filter(r=>r.status==='fulfilled'&&!r.value).length, errorCounts, startInr:initial[0].total_inr, finalInr:final.total_inr, maxObservedInr:Math.max(...observations), capInr:3000, cleanupInr:cleaned.total_inr}));
  assert.ok(observations.every(total => total <= 3000));
  assert.equal(cleaned.total_inr, initial[0].total_inr, 'No orphan reservations after confirmed-only cleanup');
  assert.equal(final.total_inr, succeeded * 7, 'Each committed reservation must have a confirmed response');
  if (concurrency === 50) { assert.equal(errors.length, 0); assert.equal(succeeded, 50); }
  else { assert.ok(errors.every(({reason}) => reason.name === 'TimeoutError')); }
});

test('DEV feedback handler uses live unique/FK constraints, redacts text, and School returns only public metadata', { skip: !enabled }, async (t) => {
  const { createSupabaseStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createFeedbackHandler } = await import('../../netlify/functions/feedback.mjs');
  const { createSchoolHandler } = await import('../../netlify/functions/school.mjs');
  const { generateReportId } = await import('../../netlify/functions/lib/ids.mjs');
  const store = createSupabaseStore();
  const school = `TEST-${randomUUID().slice(0,8).toUpperCase()}`;
  const id = generateReportId(school);
  await store.putSchool({ code: school, name: 'Synthetic fixture', active: true, board: 'Private fixture' });
  t.after(async () => { await store.deleteResponse(id); await store.deleteSchool(school); });
  await store.insertResponse({ report_id: id, school_code: school, source: 'staff_test', grade: 12 });
  const handler = createFeedbackHandler({ store });
  const request = report_id => new Request('http://localhost/feedback', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ report_id, felt_right:5, learned_new:true, recommend:10, followup_interest:'maybe', why:'student@example.invalid' }) });
  const context = { ip: `fixture-${randomUUID()}` };
  const statuses = await Promise.all(Array.from({length:20}, async () => (await handler(request(id), context)).status));
  assert.equal(statuses.filter(s => s === 201).length, 1);
  assert.equal(statuses.filter(s => s === 409).length, 19);
  assert.equal((await handler(request(generateReportId('WEB')), context)).status, 400);
  const saved = await store.getFeedback(id);
  assert.equal(saved.why, '[removed]');
  assert.equal(saved.followup_interest, 'maybe');
  const response = await createSchoolHandler({ store })(new Request(`http://localhost/school?s=${school}`), context);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { code:school, name:'Synthetic fixture', watermark_off:false, active:true });
});
