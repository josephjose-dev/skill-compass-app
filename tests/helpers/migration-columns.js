const fs = require('node:fs');
const path = require('node:path');

let cachedColumns = null;

function getMigrationColumns() {
  if (cachedColumns) return cachedColumns;
  const dir = path.resolve(__dirname, '../../supabase/migrations');
  if (!fs.existsSync(dir)) {
    throw new Error('Migrations directory not found: ' + dir);
  }
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
  const cols = { ai_sessions: new Set(), submissions: new Set(), schools: new Set() };
  for (const f of files) {
    const sql = fs.readFileSync(path.join(dir, f), 'utf8').replace(/--[^\n]*/g, '');
    for (const [, t, b] of sql.matchAll(/create table public\.(\w+)\s*\(([\s\S]*?)\n\);/gi)) {
      if (!cols[t]) cols[t] = new Set();
      for (const [, col] of b.matchAll(/^\s*(\w+)\s+(?:text|integer|int|bigint|uuid|jsonb|numeric|smallint|boolean|date|timestamptz)(?:\([^)]+\))?(?:\[\])?\b/gmi)) {
        cols[t].add(col);
      }
    }
    for (const [, t, b] of sql.matchAll(/alter table public\.(\w+)([\s\S]*?);/gi)) {
      if (!cols[t]) cols[t] = new Set();
      for (const [, col] of b.matchAll(/add column\s+(?:if not exists\s+)?(\w+)/gi)) {
        cols[t].add(col);
      }
    }
  }
  cachedColumns = cols;
  return cols;
}

function assertKnownColumns(table, obj) {
  if (!obj || typeof obj !== 'object') return;
  const cols = getMigrationColumns()[table];
  if (!cols || cols.size === 0) return;
  for (const k of Object.keys(obj)) {
    if (!cols.has(k)) {
      throw new Error(`Unknown column "${k}" on table ${table}`);
    }
  }
}

module.exports = { getMigrationColumns, assertKnownColumns };
