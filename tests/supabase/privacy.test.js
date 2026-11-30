const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

function payload(extra = {}) {
  return {
    school_code: '101', submission_key: randomUUID(), source: 'real', grade: 12, stream_group: 'math', quiz_version: '2', question_set_id: 'fixed-v2',
    answers: {
      activities: { m_code: 3, m_security: 0, m_machines: 0, m_maths: 3, m_travel: 0, m_design: 0, m_chem: 0, m_money: 0, m_runbiz: 0, m_people: 0 },
      tie_answers: { T1: extra.written && Object.hasOwn(extra.written, 'T1') ? 'other' : 'T1_aiml',
        T2: extra.written && Object.hasOwn(extra.written, 'T2') ? 'other' : 'T2_data' }, field_pick: null
    }, ...extra
  };
}
function request(body, ip = '192.0.2.1') {
  return new Request('http://localhost/submit', { method: 'POST',
    headers: { 'content-type': 'application/json', 'x-nf-client-connection-ip': ip }, body: JSON.stringify(body) });
}
async function setup(options = {}) {
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSubmitHandler } = await import('../../netlify/functions/submit.mjs');
  const store = createMemoryStore();
  await store.putSchool({ code: '101', active: true });
  return { store, handler: createSubmitHandler({ store, ...options }) };
}
test('written answers are redacted before a Response is stored', async () => {
  const { store, handler } = await setup();
  const response = await handler(request(payload({ written: { T1: 'Call +91 98765 43210' } })));
  assert.equal(response.status, 201);
  const row = await store.getResponse((await response.json()).report_id);
  assert.deepEqual(row.written, { T1: 'Call [removed]' });
});
const cases = [
  ['Indian mobile', '9876543210', '[removed]'],
  ['spaced mobile', '98765 43210', '[removed]'],
  ['prefixed mobile', '+91 98765 43210', '[removed]'],
  ['dashed mobile', '+91-98765-43210', '[removed]'],
  ['international', '+1 (202) 555-0199', '[removed]'],
  ['email', 'Ask learner@example.test today', 'Ask [removed] today'],
  ['uppercase email', 'A.User+quiz@EXAMPLE.TEST', '[removed]'],
  ['URL', 'See https://example.test/me?q=1', 'See [removed]'],
  ['www URL', 'www.example.test/me', '[removed]'],
  ['name', 'my name is Arun Kumar', '[removed]'],
  ['introduction', 'I am Meera', '[removed]'],
  ['Tamil introduction', 'naan Arun', '[removed]'],
  ['Malayalam', 'എനിക്ക് ഗണിതം ഇഷ്ടമാണ്', 'എനിക്ക് ഗണിതം ഇഷ്ടമാണ്'],
  ['no identifying text', 'I am interested in maths', 'I am interested in maths'],
  ['short number', 'grade 12, score 100', 'grade 12, score 100'],
  ['multiple identifiers', 'my name is Arun; x@example.test; +91 9876543210', '[removed]; [removed]; [removed]'],
  ['cap', 'x'.repeat(400), 'x'.repeat(300)],
  ['redact before cap', 'x'.repeat(295) + ' learner@example.test', 'x'.repeat(295) + ' [rem'],
  ['trim', '  maths  ', 'maths'],
  ['Malayalam digit phone', '൯൮൭൬൫൪൩൨൧൦', '[removed]'],
  ['fullwidth digit phone', '９８７６５４３２１０', '[removed]'],
  ['Arabic-Indic digit phone', '٩٨٧٦٥٤٣٢١٠', '[removed]'],
  ['zero-width phone separators', '98765\u200b43210', '[removed]'],
  ['phone glued to letters', 'call9876543210', 'call[removed]'],
  ['bare short URL', 'Visit bit.ly/abc', 'Visit [removed]'],
  ['bare social URL', 'instagram.com/arun_k', '[removed]'],
  ['B.Tech Course', 'I want to study B.Tech', 'I want to study B.Tech'],
  ['B.Com Course', 'I want to study B.Com', 'I want to study B.Com'],
  ['B.Sc Course', 'I want to study B.Sc', 'I want to study B.Sc'],
  ['M.Tech Course', 'I want to study M.Tech', 'I want to study M.Tech'],
  ['Ph.D. Course', 'I want to study Ph.D.', 'I want to study Ph.D.'],
  ['example abbreviation', 'I enjoy science, e.g. physics', 'I enjoy science, e.g. physics'],
  ['bare domain', 'See example.com today', 'See [removed] today'],
  ['bare short URL with x path', 'bit.ly/x', '[removed]'],
  ['dotted email', 'a.b@gmail.com', '[removed]'],
  ['lowercase name', 'my name is arun kumar', '[removed]'],
  ['uppercase name', 'MY NAME IS ARUN', '[removed]'],
  ['contracted introduction', "I'm Arun", '[removed]'],
  ['name label', 'name: Arun K', '[removed]'],
  ['capitalised interest is not a name', 'I am Interested in maths', 'I am Interested in maths'],
  ['lowercase ability is not a name', 'I am good at maths', 'I am good at maths'],
  ['capitalised full introduction', 'I am Ravi Kumar', '[removed]'],
  ['capitalised introduction keeps following prose', 'I am Ravi Kumar and like maths', '[removed] and like maths'],
  ['emoji at output boundary', 'x'.repeat(299) + '😀end', 'x'.repeat(299) + '😀'],
  ['emoji-only output uses code points', '😀'.repeat(1001), '😀'.repeat(300)]
];
for (const [name, input, expected] of cases) {
  test(`submit redaction: ${name}`, async () => {
    const { store, handler } = await setup();
    const response = await handler(request(payload({ written: { T1: input, T2: input } })));
    assert.equal(response.status, 201);
    const row = await store.getResponse((await response.json()).report_id);
    assert.deepEqual(row.written, { T1: expected, T2: expected });
  });
}
test('the first request over the submit maximum is limited across handlers, IPs are isolated, and the next minute resets', async () => {
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSubmitHandler } = await import('../../netlify/functions/submit.mjs');
  let time = 0;
  const store = createMemoryStore({ now: () => time });
  await store.putSchool({ code: '101', active: true });
  const handlers = [createSubmitHandler({ store }), createSubmitHandler({ store })];
  const { limitFor } = await import('../../netlify/functions/lib/rateLimits.mjs'), max = limitFor('');
  const statuses = await Promise.all(Array.from({ length: max + 1 }, (_, i) =>
    handlers[i % 2](request(payload(), `192.0.2.${i}`), { ip: '192.0.2.1' }).then(r => r.status)));
  assert.equal(statuses.filter(s => s === 201).length, max);
  assert.equal(statuses.filter(s => s === 429).length, 1);
  assert.equal((await store.listResponses()).length, max);
  assert.equal((await handlers[0](request(payload()), { ip: '192.0.2.2' })).status, 201);
  time = 60000;
  assert.equal((await handlers[0](request(payload()), { ip: '192.0.2.1' })).status, 201);
});
test('oversized byte bodies and School contact fields never create a Response', async () => {
  const { store, handler } = await setup();
  for (const field of ['name', 'phone', 'email', 'school_name', 'contact']) {
    const response = await handler(request(payload({ school_code: '101', [field]: 'identifying fixture' })));
    assert.equal(response.status, 400);
    assert.equal((await handler(request(payload({ school_code: '101', written: { [field]: 'identifying fixture' } })))).status, 400);
  }
  for (const written of [{ T1: 42 }, [], { T1: { phone: '9876543210' } }]) {
    assert.equal((await handler(request(payload({ written })))).status, 400);
  }
  for (const text of ['x'.repeat(65537), 'മ'.repeat(23000)]) {
    assert.equal((await handler(request(payload({ written: { T1: text } })))).status, 413);
  }
  const inflated = request(payload());
  inflated.headers.set('content-length', '65537');
  assert.equal((await handler(inflated)).status, 413);
  assert.deepEqual(await store.listResponses(), []);
});
test('rate storage failure refuses to store a Response', async () => {
  const { store, handler } = await setup();
  store.consumeSubmitLimit = async () => { throw new Error('private database detail'); };
  const response = await handler(request(payload()));
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'Response storage unavailable' });
  assert.deepEqual(await store.listResponses(), []);
});
test('Supabase rate transport sends only a keyed hash and returns the atomic decision', async () => {
  const { createSupabaseStore } = await import('../../netlify/functions/lib/db.mjs');
  const bodies = [];
  let allow = true;
  const store = createSupabaseStore({ url: 'https://dev.invalid', key: 'placeholder-only',
    fetchImpl: async (url, init) => {
      assert.equal(new URL(url).pathname, '/rest/v1/rpc/consume_submit_limit_max');
      assert.equal(init.method, 'POST');
      const body = JSON.parse(init.body);
      assert.deepEqual(Object.keys(body), ['p_ip_hash', 'p_max']);
      assert.match(body.p_ip_hash, /^[a-f0-9]{64}$/);
      assert.ok(!init.body.includes('192.0.2.1'));
      bodies.push(body);
      return Response.json(allow);
    } });
  assert.equal(await store.consumeSubmitLimit('192.0.2.1'), true);
  allow = false;
  assert.equal(await store.consumeSubmitLimit('192.0.2.1'), false);
  assert.deepEqual(bodies[0], bodies[1]);
});
test('privacy migration protects counters and limits RPC execution to the server', () => {
  const sql = require('node:fs').readFileSync('supabase/migrations/0002_submit_privacy.sql', 'utf8');
  assert.match(sql, /alter table public\.submit_rate_limits enable row level security/i);
  assert.match(sql, /revoke all on public\.submit_rate_limits from public, anon, authenticated/i);
  assert.match(sql, /revoke all on function public\.consume_submit_limit\(text\) from public, anon, authenticated/i);
  assert.match(sql, /grant execute on function public\.consume_submit_limit\(text\) to service_role/i);
  assert.doesNotMatch(sql, /create\s+policy|security\s+definer/i);
});
test('60 KB repetitive Written answer is refused before regex work', async (t) => {
  const { store, handler } = await setup();
  const body = request(payload({ written: { T1: 'a.'.repeat(30000) } }));
  const start = performance.now();
  const response = await handler(body);
  const elapsed = performance.now() - start;
  t.diagnostic(`60 KB a. submit took ${elapsed.toFixed(2)} ms (limit 500 ms)`);
  assert.equal(response.status, 400);
  assert.ok(elapsed < 500, `redaction blocked handler for ${elapsed.toFixed(2)} ms`);
  assert.deepEqual(await store.listResponses(), []);
});
test('only explicit SUPABASE_ENV=DEV permits non-production Sources in every deployment context', async () => {
  const before = { SUPABASE_ENV: process.env.SUPABASE_ENV, CONTEXT: process.env.CONTEXT };
  try {
    const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
    const { createSubmitHandler } = await import('../../netlify/functions/submit.mjs');
    for (const environment of [undefined, 'PROD', 'dev', 'DEV']) {
      if (environment === undefined) delete process.env.SUPABASE_ENV;
      else process.env.SUPABASE_ENV = environment;
      for (const context of [undefined, 'dev', 'production', 'deploy-preview', 'branch-deploy']) {
        if (context === undefined) delete process.env.CONTEXT;
        else process.env.CONTEXT = context;
        for (const [school_code, testSchool] of [['101', false], ['899', false], ['900', true], ['999', true]]) {
          for (const source of ['synthetic', 'staff_test', 'real', 'dry_run']) {
            const store = createMemoryStore();
            if (school_code) await store.putSchool({ code: school_code, active: true });
            const handler = createSubmitHandler({ store });
            const response = await handler(request(payload({ source, school_code })));
            const rejected = environment !== 'DEV' && ['synthetic', 'staff_test'].includes(source);
            assert.equal(response.status, rejected ? 400 : 201, `${environment}/${context}/${school_code}/${source}`);
            if (rejected) assert.deepEqual(await store.listResponses(), []);
            else assert.equal((await store.getResponse((await response.json()).report_id)).source,
              testSchool ? 'staff_test' : source);
          }
        }
      }
    }
  } finally {
    for (const [key, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
