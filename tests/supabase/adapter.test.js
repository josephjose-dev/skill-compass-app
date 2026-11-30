const test = require('node:test');
const assert = require('node:assert/strict');

test('Supabase stores one row with POST, preserves conflicts, and reads through the store interface', async () => {
  const { createSupabaseStore } = await import('../../netlify/functions/lib/db.mjs');
  const calls = [];
  const store = createSupabaseStore({ url: 'https://dev.invalid', key: 'test-only-placeholder', fetchImpl: async (url, init) => {
    calls.push({ url: new URL(url), init });
    if (init.method === 'POST') return Response.json({ code: '23505', message: 'private database detail' }, { status: 409 });
    return Response.json([{ report_id: 'SC-WEB-0000' }]);
  } });
  await assert.rejects(store.insertResponse({ report_id: 'SC-WEB-0000' }), { code: '23505' });
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.headers.Prefer, 'return=minimal'); // No upsert/merge that could overwrite.
  assert.deepEqual(JSON.parse(calls[0].init.body), { report_id: 'SC-WEB-0000' });
  assert.deepEqual(await store.getResponse('SC-WEB-0000'), { report_id: 'SC-WEB-0000' });
  assert.equal(calls[1].url.searchParams.get('report_id'), 'eq.SC-WEB-0000');
  assert.equal(calls[1].url.pathname, '/rest/v1/submissions');
});

test('School RPC uses the exact path and row envelope, validates acknowledgement and preserves claim conflicts', async () => {
  const { createSupabaseStore } = await import('../../netlify/functions/lib/db.mjs');
  const row = { school_code: '101', submission_key: '00000000-0000-4000-8000-000000000001', payload_hash: 'a'.repeat(64) };
  let reply = { report_id: '0001-101', created: true };
  let status = 200;
  const store = createSupabaseStore({ url: 'https://dev.invalid', key: 'test-only-placeholder', fetchImpl: async (url, init) => {
    assert.equal(new URL(url).pathname, '/rest/v1/rpc/save_school_response');
    assert.equal(new URL(url).search, '');
    assert.equal(init.method, 'POST');
    assert.equal(init.headers.Prefer, 'return=representation');
    assert.deepEqual(JSON.parse(init.body), { p_row: row });
    return Response.json(reply, { status });
  } });
  for (const created of [true, false]) {
    reply = { report_id: '0001-101', created };
    assert.deepEqual(await store.saveSchoolResponse(row), reply);
  }
  for (const malformed of [null, [], {}, { report_id: 'bad', created: true }, { report_id: '0001-101', created: 'true' }]) {
    reply = malformed;
    await assert.rejects(store.saveSchoolResponse(row), /Invalid save acknowledgement/);
  }
  reply = { code: '23505', message: 'private SQL' }; status = 409;
  await assert.rejects(store.saveSchoolResponse(row), { code: '23505' });
});

test('School RPC errors map claim conflicts to 409 and an inactive School race to 400 without leaking SQL', async () => {
  const { createSupabaseStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSubmitHandler } = await import('../../netlify/functions/submit.mjs');
  const { payload, request } = require('./school-submit.test.js');
  for (const [code, expected, message] of [
    ['23505', 409, 'Submission claim conflicts with this quiz'],
    ['22023', 400, 'Unknown or inactive School code'],
    ['XX000', 503, 'Response storage unavailable']
  ]) {
    const store = createSupabaseStore({ url: 'https://dev.invalid', key: 'test-only-placeholder', fetchImpl: async (url, init) => {
      const endpoint = new URL(url);
      if (endpoint.pathname.endsWith('/consume_submit_limit_max')) return Response.json(true);
      if (endpoint.pathname.endsWith('/schools')) return Response.json([{ code: '101', active: true }]);
      assert.equal(endpoint.pathname, '/rest/v1/rpc/save_school_response');
      assert.match(JSON.parse(init.body).p_row.payload_hash, /^[a-f0-9]{64}$/);
      return Response.json({ code, message: 'private SQL' }, { status: 400 });
    } });
    const response = await createSubmitHandler({ store })(request(payload()));
    assert.equal(response.status, expected);
    assert.deepEqual(await response.json(), { error: message });
  }
});
