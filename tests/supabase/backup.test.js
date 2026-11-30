const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, readFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

test('nightly backup exports every table, paginates, and refuses to overwrite a dated backup', async (t) => {
  const { exportBackup, TABLES } = await import('../../scripts/nightly-export.mjs');
  const root = await mkdtemp(join(tmpdir(), 'compass-backup-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const rows = Array.from({ length: 1001 }, (_, i) => ({ report_id: `fixture-${i}` }));
  const counters = Array.from({ length: 501 }, (_, i) => ({ school_code: String(100 + i), last_number: i + 1 }));
  const counterOffsets = [];
  const fetchImpl = async (url) => {
    const u = new URL(url); const table = u.pathname.split('/').pop();
    const data = table === 'submissions' ? rows : table === 'school_student_numbers' ? counters : [{ fixture: table }];
    const offset = Number(u.searchParams.get('offset'));
    if (table === 'school_student_numbers') {
      assert.equal(u.searchParams.get('order'), 'school_code', 'Counter pagination must use its primary key');
      counterOffsets.push(offset);
    }
    return Response.json(data.slice(offset, offset + 500), { headers: { 'content-range': `*/${data.length}` } });
  };
  const options = { root, url: 'https://your-project-ref.supabase.co', key: 'test-key', environment: 'DEV', fetchImpl, date: '2026-10-10' };
  const result = await exportBackup(options);
  assert.equal(TABLES.length, 12);
  assert.ok(TABLES.includes('school_student_numbers'));
  assert.equal(result.counts.submissions, 1001);
  assert.equal(result.counts.school_student_numbers, 501);
  assert.deepEqual(counterOffsets, [0, 500]);
  for (const table of TABLES) {
    const lines = (await readFile(join(result.directory, `${table}.jsonl`), 'utf8')).trim().split('\n');
    assert.equal(lines.length, table === 'submissions' ? 1001 : table === 'school_student_numbers' ? 501 : 1);
    lines.forEach(line => JSON.parse(line));
  }
  assert.deepEqual((await readFile(join(result.directory, 'school_student_numbers.jsonl'), 'utf8')).trim().split('\n').map(JSON.parse), counters);
  const manifest = JSON.parse(await readFile(join(result.directory, 'manifest.json')));
  assert.equal(manifest.complete, true);
  assert.equal(manifest.counts.school_student_numbers, 501);
  assert.equal(Object.keys(manifest.counts).length, 12);
  await assert.rejects(exportBackup(options), /exists/);
  await assert.rejects(exportBackup({ ...options, environment: 'PROD' }), /DEV/);
  await assert.rejects(exportBackup({ ...options, url: 'https://other.supabase.co' }), /DEV/);
});
