const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('0007 only adds nullable AI-session fields, leaving the existing schema/grants intact', () => {
  const sql = fs.readFileSync(path.join(__dirname, '../../supabase/migrations/0007_ai_fallback.sql'), 'utf8')
    .replace(/--[^\n]*/g, '').trim();
  assert.doesNotMatch(sql, /\b(not null|default|drop|create|delete|update|grant|revoke)\b/i);
  const statements = sql.split(';').map((s) => s.trim()).filter(Boolean);
  assert.equal(statements.shift().toLowerCase(), 'begin');
  assert.equal(statements.pop().toLowerCase(), 'commit');
  assert.equal(statements.length, 1);
  assert.match(statements[0], /^alter table public\.ai_sessions\s+add column/i);
  for (const name of ['source', 'fallback_reason', 'fixed_context', 'written', 'section_answers',
    'ranking', 'note', 'links', 'generate_latency_ms', 'reason_latency_ms', 'prompt_version']) {
    assert.match(sql, new RegExp(`add column ${name}\\b`, 'i'));
  }
});
test('new generation audit fields are added only by a fresh nullable migration',()=>{
 const sql=fs.readFileSync(path.join(__dirname,'../../supabase/migrations/0008_ai_generation.sql'),'utf8').replace(/--[^\n]*/g,'');
 assert.doesNotMatch(sql,/\b(not null|default|drop|create|delete|update|grant|revoke)\b/i);
 for(const column of ['labels','extra_courses','reason_source','reason_fallback_reason'])assert.match(sql,new RegExp(`add column ${column}\\b`));
});
