const test = require('node:test');
const assert = require('node:assert/strict');

test('load evidence separates accepted latency, throttles, server errors and persisted IDs', async () => {
  const { summarize } = await import('../../scripts/load-test-submit.mjs');
  const results = [{status:201,report_id:'SC-LOAD-0001',ms:100},{status:201,report_id:'SC-LOAD-0002',ms:200},
    {status:429,ms:9000},{status:503,ms:10000},{status:0,ms:10000}];
  const report = summarize(results, ['SC-LOAD-0001','SC-LOAD-0002']);
  assert.equal(report.attempted,5); assert.equal(report.accepted201,2); assert.equal(report.throttled429,1);
  assert.equal(report.server5xx,1); assert.equal(report.networkErrors,1);
  assert.equal(report.successP95Ms,200); assert.equal(report.lost,0); assert.equal(report.duplicateIds,0);
  assert.equal(report.pass,false);
  assert.equal(summarize(results.slice(0,3),['SC-LOAD-0001','SC-LOAD-0002']).pass,true);
  assert.equal(summarize([results[0],results[0]],['SC-LOAD-0001']).duplicateIds,1);
  assert.equal(summarize(results.slice(0,2),['SC-LOAD-0001']).lost,1);
  assert.equal(summarize([{status:429,ms:20}],[]).pass,false);
});
