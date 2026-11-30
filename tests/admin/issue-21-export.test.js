const test = require('node:test');
const assert = require('node:assert/strict');

test('admin export retains plans including coarse district in JSONL and CSV', async () => {
  const { createExportBundle } = await import('../../netlify/functions/lib/exportBundle.mjs');
  const plans = { years: '4', where: 'near_home', district: 'kottayam' };
  const zip = createExportBundle({ rows: [{ report_id: '0001-101', school_code: '101', source: 'real', plans }],
    questionSets: [], filters: { source: 'real' }, adminEmail: 'owner@example.invalid',
    exportedAt: '2026-10-11T12:00:00Z', spend: { total_inr: 0, cap_inr: 3000 } });
  const files = {};
  let at = 0;
  while (zip.readUInt32LE(at) === 0x04034b50) {
    const size = zip.readUInt32LE(at + 18), nameLength = zip.readUInt16LE(at + 26), extra = zip.readUInt16LE(at + 28);
    const name = zip.subarray(at + 30, at + 30 + nameLength).toString();
    const start = at + 30 + nameLength + extra;
    files[name] = zip.subarray(start, start + size).toString();
    at = start + size;
  }
  assert.deepEqual(JSON.parse(files['responses.jsonl']).plans, plans);
  assert.match(files['responses.csv'], /"plans"/);
  assert.match(files['responses.csv'], /""district"":""kottayam""/);
});
