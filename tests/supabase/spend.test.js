const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('Supabase reserves and reconciles through single server-side RPCs', async () => {
  const { createSupabaseStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSpend } = await import('../../netlify/functions/lib/spend.mjs');
  const replies = [true, false, 12.3456];
  const calls = [];
  const store = createSupabaseStore({ url: 'https://dev.invalid', key: 'test-only-placeholder', fetchImpl: async (url, init) => {
    calls.push({ path: new URL(url).pathname, method: init.method, body: JSON.parse(init.body) });
    return Response.json(replies.shift());
  } });
  const spend = createSpend({ store });
  assert.equal(await spend.reserve(10), true);
  assert.equal(await spend.reserve(10), false);
  assert.equal(await spend.reconcile(10, 2.3456), 12.3456);
  assert.deepEqual(calls, [
    { path: '/rest/v1/rpc/reserve_spend', method: 'POST', body: { estimate_inr: 10 } },
    { path: '/rest/v1/rpc/reserve_spend', method: 'POST', body: { estimate_inr: 10 } },
    { path: '/rest/v1/rpc/reconcile_spend', method: 'POST', body: { estimate_inr: 10, actual_inr: 2.3456 } }
  ]);
});

test('database failure is an error, not a budget rejection, and details stay private', async () => {
  const { createSupabaseStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSpend } = await import('../../netlify/functions/lib/spend.mjs');
  const store = createSupabaseStore({ url: 'https://dev.invalid', key: 'test-only-placeholder', fetchImpl: async () =>
    Response.json({ code: '42501', message: 'private detail' }, { status: 403 }) });
  const spend = createSpend({ store });
  await assert.rejects(spend.reserve(1), { message: 'Response storage unavailable', code: '42501', status: 403 });
  await assert.rejects(spend.reconcile(1, 0), { message: 'Response storage unavailable', code: '42501', status: 403 });
});

test('malformed RPC results fail closed rather than authorizing AI work', async () => {
  const { createSupabaseStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSpend } = await import('../../netlify/functions/lib/spend.mjs');
  for (const reply of [null, [], 'true', {}]) {
    const store = createSupabaseStore({ url: 'https://dev.invalid', key: 'test-only-placeholder', fetchImpl: async () => Response.json(reply) });
    const spend = createSpend({ store });
    await assert.rejects(spend.reserve(1), /Invalid spend response/);
    await assert.rejects(spend.reconcile(1, 0), /Invalid spend response/);
  }
});

test('reconcile cannot make the counter negative and leaves it unchanged on failure', async () => {
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSpend } = await import('../../netlify/functions/lib/spend.mjs');
  const spend = createSpend({ store: createMemoryStore() });
  await assert.rejects(spend.reconcile(1, 0), /Spend counter cannot be negative/);
  assert.equal(await spend.reconcile(0, 0), 0);
});

test('0003 creates service-only spend and AI session tables and atomic invoker RPCs', () => {
  const sql = fs.readFileSync('supabase/migrations/0003_spend_cap.sql', 'utf8');
  for (const table of ['spend', 'ai_sessions']) {
    assert.match(sql, new RegExp(`create table public\\.${table}\\b`, 'i'));
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`, 'i'));
    assert.match(sql, new RegExp(`revoke all on public\\.${table} from public, anon, authenticated`, 'i'));
    assert.match(sql, new RegExp(`grant select, insert, update, delete on public\\.${table} to service_role`, 'i'));
  }
  for (const name of ['reserve_spend', 'reconcile_spend']) {
    assert.match(sql, new RegExp(`revoke all on function public\\.${name}\\([^;]+from public, anon, authenticated`, 'i'));
    assert.match(sql, new RegExp(`grant execute on function public\\.${name}\\([^;]+to service_role`, 'i'));
  }
  assert.doesNotMatch(sql, /create\s+policy|security\s+definer/i);
  assert.match(sql, /id integer primary key check \(id = 1\)/i);
  assert.match(sql, /cap_inr numeric\(10,2\) not null default 3000/i);
  assert.match(sql, /insert into public\.spend \(id\) values \(1\)/i);
  assert.match(sql, /update public\.spend set total_inr = total_inr \+ estimate_inr\s+where id = 1 and total_inr \+ estimate_inr <= cap_inr\s+returning total_inr/i);
  assert.match(sql, /total_inr = total_inr \+ \(actual_inr - estimate_inr\)/i);
  for (const column of ['session_id', 'school_code', 'grade', 'stream_group', 'candidates', 'questions', 'status', 'model', 'tokens_in', 'tokens_out', 'cost_inr', 'created_at']) {
    assert.match(sql, new RegExp(`\\b${column}\\b`));
  }
});

test('reserves reach the default INR 3000 cap and then return false', async () => {
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSpend } = await import('../../netlify/functions/lib/spend.mjs');
  const spend = createSpend({ store: createMemoryStore() });
  assert.equal(await spend.reserve(2000), true);
  assert.equal(await spend.reserve(1001), false);
  assert.equal(await spend.reserve(1000), true);
  assert.equal(await spend.reserve(0.0001), false);
});

test('invalid amounts cannot reduce or poison the spend counter', async () => {
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSpend } = await import('../../netlify/functions/lib/spend.mjs');
  const spend = createSpend({ store: createMemoryStore() });
  for (const amount of [-1, NaN, Infinity, '1', null, 0.00001, 1000000]) {
    await assert.rejects(spend.reserve(amount), /Invalid INR amount/);
    await assert.rejects(spend.reconcile(amount, 0), /Invalid INR amount/);
    await assert.rejects(spend.reconcile(0, amount), /Invalid INR amount/);
  }
  assert.equal(await spend.reserve(3000), true);
});

test('500 parallel reserves allow exactly 428 successes at INR 7 each', async () => {
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSpend } = await import('../../netlify/functions/lib/spend.mjs');
  const spend = createSpend({ store: createMemoryStore() });
  const results = await Promise.all(Array.from({ length: 500 }, () => spend.reserve(7)));
  assert.equal(results.filter(Boolean).length, 428);
  assert.equal(await spend.reconcile(0, 0), 2996);
});

test('fractional INR reserves reach the exact cap without floating point drift', async () => {
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSpend } = await import('../../netlify/functions/lib/spend.mjs');
  const spend = createSpend({ store: createMemoryStore({ capInr: 3 }) });
  const results = await Promise.all(Array.from({ length: 500 }, () => spend.reserve(0.1)));
  assert.equal(results.filter(Boolean).length, 30);
  assert.equal(await spend.reconcile(0, 0), 3);
});

test('reconcile releases unused estimate and charges actual above estimate', async () => {
  const { createMemoryStore } = await import('../../netlify/functions/lib/db.mjs');
  const { createSpend } = await import('../../netlify/functions/lib/spend.mjs');
  const spend = createSpend({ store: createMemoryStore() });
  await spend.reserve(3000);
  assert.equal(await spend.reconcile(100, 40), 2940);
  assert.equal(await spend.reserve(60), true);
  await spend.reconcile(100, 0);
  assert.equal(await spend.reconcile(40, 60), 2920);
  assert.equal(await spend.reserve(80), true);
  assert.equal(await spend.reserve(1), false);
});
