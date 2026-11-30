const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('initial migration protects both tracer tables and seeds the WEB foreign key', () => {
  const sql = fs.readFileSync('supabase/migrations/0001_init.sql', 'utf8');
  for (const table of ['schools', 'submissions']) {
    assert.match(sql, new RegExp(`create table public\\.${table}\\b`, 'i'));
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`, 'i'));
    assert.match(sql, new RegExp(`revoke all on public\\.${table} from anon, authenticated`, 'i'));
  }
  assert.doesNotMatch(sql, /create\s+policy/i);
  assert.match(sql, /school_code text references public\.schools\(code\)/i);
  assert.match(sql, /insert into public\.schools[\s\S]*'WEB'/i);
  assert.match(sql, /report_id text primary key/i);
});

test('DEV anon cannot read either tracer table', {
  skip: !(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY) && 'DEV URL/anon key absent; live RLS not verified'
}, async () => {
  assert.equal(process.env.SUPABASE_ENV, 'DEV');
  for (const table of ['schools', 'submissions']) {
    const response = await fetch(new URL(`/rest/v1/${table}?select=*&limit=1`, process.env.SUPABASE_URL), {
      headers: { apikey: process.env.SUPABASE_ANON_KEY, Authorization: `Bearer ${process.env.SUPABASE_ANON_KEY}` },
      signal: AbortSignal.timeout(10000)
    });
    if (response.ok) assert.deepEqual(await response.json(), []);
    else assert.ok([401, 403].includes(response.status), `Unexpected response status ${response.status}`);
  }
});
