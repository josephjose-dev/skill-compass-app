const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// This parser is deliberately limited to the checked-in migration conventions.
// Expectations come from SQL, independently of the backup table list and docs.
function migrations() {
  const directory = path.join(__dirname, '../../supabase/migrations');
  return fs.readdirSync(directory).filter(name => name.endsWith('.sql')).sort().map(name => ({
    name, sql: fs.readFileSync(path.join(directory, name), 'utf8').replace(/--[^\n]*/g, '')
  }));
}

test('column inventory documents migration additions through 0029 (0025 Stream fit + 0026 Dream + 0029 Slot) with purpose, PII class and retention', () => {
  const schema = fs.readFileSync(path.join(__dirname, '../../SCHEMA.md'), 'utf8');
  const inventory = fs.readFileSync(path.join(__dirname, '../../INVENTORY.md'), 'utf8');
  const expected = [];
  for (const { name, sql } of migrations().filter(({ name }) => Number(name.slice(0, 4)) >= 7)) {
    for (const [, table, body] of sql.matchAll(/alter table public\.(\w+)([\s\S]*?);/gi)) {
      for (const [, column] of body.matchAll(/add column\s+(?:if not exists\s+)?(\w+)/gi)) expected.push(`${table}.${column}`);
    }
    for (const [, table, body] of sql.matchAll(/create table public\.(\w+)\s*\(([\s\S]*?)\n\);/gi)) {
      for (const [, column] of body.matchAll(/^\s*(\w+)\s+(?:text|integer|uuid|jsonb|numeric|smallint|boolean|timestamptz)\b/gmi)) {
        expected.push(`${table}.${column}`);
      }
    }
  }
  assert.equal(expected.length, 52, 'Reassess documentation coverage when the migration contract changes');
  for (const column of expected) {
    const line = schema.split('\n').find(line => line.startsWith(`| \`${column}\` |`));
    assert.ok(line, `Missing inventory row: ${column}`);
    const cells = line.split('|').slice(1, -1).map(cell => cell.trim());
    assert.equal(cells.length, 5, column);
    assert.ok(cells[2].length > 10, `${column}: purpose required`);
    assert.match(cells[3], /anonymous|sensitive|pseudonymous|metadata/i, `${column}: PII class required`);
    assert.match(cells[4], /12 months.*delete/i, `${column}: retention required`);
  }
  assert.match(inventory, /0007[\s\S]*0014/, 'Inventory must distinguish current migration coverage from historical live proof');
});

test('untested restore instructions cover every application table in foreign-key order and retain ID state', async () => {
  const inventory = fs.readFileSync(path.join(__dirname, '../../INVENTORY.md'), 'utf8');
  const section = inventory.split('### Restore into a fresh project (untested)')[1]?.split('\n### ')[0];
  assert.ok(section, 'Restore must be explicitly labelled untested');
  const orderLine = section.split('\n').find(line => line.startsWith('Restore table order:'));
  assert.ok(orderLine, 'Documented restore order required');
  const order = [...orderLine.matchAll(/`(\w+)`/g)].map(match => match[1]);
  const tables = [];
  for (const { sql } of migrations()) {
    for (const [, table, body] of sql.matchAll(/create table public\.(\w+)\s*\(([\s\S]*?)\n\);/gi)) {
      tables.push(table);
      for (const [, parent] of body.matchAll(/references public\.(\w+)/gi)) {
        assert.ok(order.indexOf(parent) >= 0 && order.indexOf(parent) < order.indexOf(table), `${parent} must precede ${table}`);
      }
    }
  }
  assert.equal(order.length, 12);
  assert.deepEqual([...order].sort(), tables.sort(), 'Every table appears exactly once');
  const { TABLES } = await import('../../scripts/nightly-export.mjs');
  assert.deepEqual([...TABLES].sort(), [...order].sort(), 'Backup and restore must cover the same tables');
  assert.match(section, /manifest\.json[\s\S]*complete[\s\S]*count/i);
  assert.match(section, /jsonb_populate_record/);
  assert.match(section, /bound JSON parameter/i);
  assert.match(section, /feedback[\s\S]*admin_audit[\s\S]*setval/i);
  assert.match(section, /last_number[\s\S]*Report ID/);
  assert.match(section, /Auth[\s\S]*Storage/);
});
