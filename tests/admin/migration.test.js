const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('0004 adds server-only admin tables and append-only audit with explicit sequence privileges', () => {
  const sql = fs.readFileSync('supabase/migrations/0004_admin_read.sql', 'utf8');
  for (const table of ['admins', 'admin_audit', 'question_sets', 'reviews']) {
    assert.match(sql, new RegExp(`create table public\\.${table}\\b`, 'i'));
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`, 'i'));
    assert.match(sql, new RegExp(`revoke all on public\\.${table} from public, anon, authenticated`, 'i'));
    assert.match(sql, new RegExp(`grant select(?:, insert(?:, update, delete)?)? on public\\.${table} to service_role`, 'i'));
  }
  assert.match(sql, /grant usage, select on sequence public\.admin_audit_id_seq to service_role/i);
  assert.match(sql, /revoke all on sequence public\.admin_audit_id_seq from public, anon, authenticated/i);
  assert.match(sql, /report_id text primary key references public\.submissions\(report_id\)/i);
  assert.match(sql, /status in \('new', 'reviewed', 'actioned'\)/i);
  assert.doesNotMatch(sql, /create\s+policy|alter table public\.submissions|create table public\.(feedback|spend)|grant[^;]*(?:update|delete)[^;]*admin_audit/i);
});

test('session first-seen RPC inserts once without updating on conflict and is server-only', () => {
  const sql = fs.readFileSync('supabase/migrations/0004_admin_read.sql', 'utf8');
  assert.match(sql, /create table public\.admin_sessions\s*\([\s\S]*session_id uuid primary key[\s\S]*first_seen timestamptz not null default now\(\)/i);
  assert.match(sql, /alter table public\.admin_sessions enable row level security/i);
  assert.match(sql, /revoke all on public\.admin_sessions from public, anon, authenticated, service_role/i);
  assert.match(sql, /grant select, insert on public\.admin_sessions to service_role/i);
  assert.match(sql, /create function public\.admin_session_first_seen\(p_session_id uuid\)[\s\S]*security invoker set search_path = ''/i);
  assert.match(sql, /insert into public\.admin_sessions[\s\S]*on conflict \(session_id\) do nothing/i);
  assert.match(sql, /select first_seen[\s\S]*from public\.admin_sessions where session_id = p_session_id/i);
  assert.match(sql, /revoke all on function public\.admin_session_first_seen\(uuid\) from public, anon, authenticated/i);
  assert.match(sql, /grant execute on function public\.admin_session_first_seen\(uuid\) to service_role/i);
  assert.doesNotMatch(sql, /update\s+public\.admin_sessions|on conflict \(session_id\) do update/i);
});

test('audit mutation privileges are revoked even when table creation inherits ALL grants', () => {
  const sql = fs.readFileSync('supabase/migrations/0004_admin_read.sql', 'utf8');
  assert.match(sql, /revoke update, delete, truncate on public\.admin_audit from service_role, anon, authenticated/i);
  // Evaluate grant/revoke order against an adversarial default-ALL fixture.
  // This is an offline privilege-contract check, not a claim of live RLS proof.
  const privileges = ['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger'];
  const roles = ['public', 'anon', 'authenticated', 'service_role'];
  for (const table of ['admin_audit', 'question_sets', 'reviews']) {
    const acl = Object.fromEntries(roles.map((role) => [role, new Set(privileges)]));
    const statements = new RegExp(`(grant|revoke) ([a-z, ]+) on public\\.${table} (?:to|from) ([a-z_, ]+);`, 'gi');
    for (const match of sql.matchAll(statements)) {
      const permissions = match[2].toLowerCase().trim() === 'all' ? privileges : match[2].toLowerCase().split(/,\s*/);
      for (const role of match[3].toLowerCase().split(/,\s*/)) {
        for (const permission of permissions) {
          if (match[1].toLowerCase() === 'grant') acl[role].add(permission);
          else acl[role].delete(permission);
        }
      }
    }
    for (const role of ['public', 'anon', 'authenticated']) assert.deepEqual([...acl[role]], [], `${table}: ${role}`);
    assert.deepEqual([...acl.service_role].sort(), table === 'admin_audit' ? ['insert', 'select'] : ['select'], table);
  }
});
