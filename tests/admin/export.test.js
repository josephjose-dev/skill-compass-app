const test = require('node:test');
const assert = require('node:assert/strict');
function unzip(zip) {
  const files = {}; let at = 0;
  while (zip.readUInt32LE(at) === 0x04034b50) {
    const size = zip.readUInt32LE(at + 18), len = zip.readUInt16LE(at + 26), extra = zip.readUInt16LE(at + 28);
    const name = zip.subarray(at + 30, at + 30 + len).toString();
    const start = at + 30 + len + extra;
    files[name] = zip.subarray(start, start + size).toString(); at = start + size;
  }
  return files;
}
const rows = Array.from({length: 30}, (_, i) => ({report_id: `SC-TEST-${i}`, source:'synthetic', created_at:'2026-10-10T10:00:00Z', school_code:i < 22 ? 'TEST-A' : 'TEST-B',
  question_set_id:'q1', answers:{activity:3}, written:{q:'I enjoy designing'}, final_top3:[{id:'bca'}],
  cost_inr:1, ai_status:'fallback_timeout', feedback:{felt_right:2, wanted_course_id:'bcom', why:'creative creative'}, review:null}));
const options = { rows, questionSets:[{id:'q1',items:[{id:'activity',text:'Rate this activity'}]}], filters:{source:'synthetic'}, adminEmail:'owner@example.invalid', exportedAt:'2026-10-10T12:00:00Z', spend:{spent_inr:30,cap_inr:3000} };
test('30 synthetic journeys across two schools produce five lossless files and an Excel CSV', async () => {
  const {createExportBundle} = await import('../../netlify/functions/lib/exportBundle.mjs');
  const files = unzip(createExportBundle(options));
  assert.deepEqual(Object.keys(files).sort(), ['manifest.json','question_sets.json','responses.csv','responses.jsonl','summary.html']);
  const journeys = files['responses.jsonl'].trim().split('\n').map(JSON.parse);
  assert.equal(journeys.length,30); assert.deepEqual(journeys[0],rows[0]);
  assert.match(files['responses.csv'], /answer:activity/);
  assert.equal(JSON.parse(files['manifest.json']).row_count,30);
  assert.deepEqual(JSON.parse(files['question_sets.json']),options.questionSets);
});
module.exports = {unzip, rows, options};
test('export manifest classifies legacy real rows at reserved test Schools consistently with admin reads', async () => {
  const {createExportBundle} = await import('../../netlify/functions/lib/exportBundle.mjs');
  for (const code of ['900', '999', 'TEST-A']) {
    const files = unzip(createExportBundle({...options,rows:[{...rows[0],source:'real',school_code:code}]}));
    assert.equal(JSON.parse(files['manifest.json']).testData,true,code);
  }
});
test('export removes identifying fields and text, neutralizes formulas and suppresses small groups', async () => {
  const {createExportBundle} = await import('../../netlify/functions/lib/exportBundle.mjs');
  const dirty = {...rows[0], name:'Secret Student', school_name:'Secret School', phone:'9876543210', email:'student@example.invalid',
    answers:{activity:'=HYPERLINK("bad")'}, written:{q:'=HYPERLINK("bad")',long:'x'.repeat(700)}, feedback:{felt_right:1,why:'Secret School student@example.invalid 9876543210 <script>alert(1)</script>'},
    review:{note:'Secret School',reviewer:'student@example.invalid'}};
  const files = unzip(createExportBundle({...options,rows:[dirty],schoolNames:['Secret School']}));
  for (const content of Object.values(files)) assert.doesNotMatch(content,/Secret Student|Secret School|student@example.invalid|9876543210/);
  assert.match(files['responses.csv'], /'=HYPERLINK/);
  assert.equal(JSON.parse(files['responses.jsonl']).written.long.length,700);
  assert.match(files['summary.html'], /fewer than 10/);
  assert.doesNotMatch(files['summary.html'], /<script|SC-TEST|alert|TEST-A|bca|(?:src|href)\s*=/i);
});
test('summary measures student themes once each, protects rare course pairs and escapes HTML', async () => {
  const {createExportBundle} = await import('../../netlify/functions/lib/exportBundle.mjs');
  const data = rows.map((row,i)=>({...row,feedback:{...row.feedback,why:i<9?'rareword':'<creative>',wanted_course_id:i<9?'rare-course':'<wanted>'}}));
  const html=unzip(createExportBundle({...options,rows:data}))['summary.html'];
  assert.doesNotMatch(html,/rareword|rare-course|<wanted>|<creative>/);
  assert.match(html,/creative \(21\)/); assert.match(html,/&lt;wanted&gt;/);
  assert.match(html,/class="red"/); assert.match(html,/100\.0%/);
});
test('authenticated export uses all filtered rows, resolves question sets and audits before download', async () => {
  const {createAdminHandler} = await import('../../netlify/functions/admin-api.mjs');
  const now=()=>Date.parse(options.exportedAt), audit=[];
  const claims={sub:'owner',session_id:'11111111-1111-4111-8111-111111111111',email:options.adminEmail,aal:'aal2',iat:now()/1000-1,exp:now()/1000+3600};
  const store={isAdmin:async()=>true,getSessionFirstSeen:async()=>options.exportedAt,listJourneys:async()=>rows,
    getQuestionSet:async()=>options.questionSets[0],getSchoolNames:async()=>[],getSpend:async()=>options.spend,recordAudit:async row=>audit.push(row)};
  const handler=createAdminHandler({store,verifyToken:async()=>claims,now});
  const request=query=>new Request('https://example.invalid/admin-api?'+query,{headers:{Authorization:'Bearer test'}});
  const response=await handler(request('op=export&source=synthetic&school=TEST-A'));
  assert.equal(response.status,200); assert.equal(response.headers.get('content-type'),'application/zip');
  const files=unzip(Buffer.from(await response.arrayBuffer())); assert.equal(JSON.parse(files['manifest.json']).row_count,22);
  assert.equal(audit[0].action,'export'); assert.equal(audit[0].detail.row_count,22); assert.equal(audit[0].detail.via,'api');
  const real=await handler(request('op=export'));assert.equal(JSON.parse(unzip(Buffer.from(await real.arrayBuffer()))['manifest.json']).row_count,0);
  store.recordAudit=async()=>{throw Error('private storage detail');};
  const failure=await handler(request('op=export&source=all'));assert.equal(failure.status,503);assert.doesNotMatch(await failure.text(),/private storage/);
  assert.equal((await handler(new Request('https://example.invalid/admin-api?op=export'))).status,401);
});
test('CLI shares filtering, ZIP bytes and auditing with API, and rejects unsafe flags before storage', async () => {
  const {runBatch,parseArgs} = await import('../../scripts/export-batch.mjs');
  const {createExportBundle} = await import('../../netlify/functions/lib/exportBundle.mjs');
  const audit=[]; let saved;
  const store={isAdmin:async()=>true,listJourneys:async()=>rows,getQuestionSet:async()=>options.questionSets[0],getSchoolNames:async()=>[],getSpend:async()=>options.spend,recordAudit:async row=>audit.push(row)};
  await runBatch({args:['--env','dev','--source','synthetic'],store,email:options.adminEmail,now:()=>new Date(options.exportedAt),writeBundle:async bytes=>{saved=bytes;}});
  assert.deepEqual(saved,createExportBundle(options));assert.equal(audit[0].action,'export'); assert.equal(audit[0].detail.via,'cli');
  assert.throws(()=>parseArgs(['--env','wrong']));assert.throws(()=>parseArgs(['--env','dev','--school','../../escape']));
  assert.throws(()=>parseArgs(['--env','dev','--source','all','--source','real']));
  assert.throws(()=>parseArgs(['--env','dev','--from','2026-10-20','--to','2026-10-10']));
  store.isAdmin=async()=>false;
  await assert.rejects(runBatch({args:['--env','dev'],store,email:options.adminEmail,writeBundle:async()=>assert.fail('must not write')}));
});
test('Written introductions are redacted while question identifiers are copied unchanged', async()=>{
  const {createExportBundle}=await import('../../netlify/functions/lib/exportBundle.mjs');
  const files=unzip(createExportBundle({...options, rows:[{...rows[0],written:{q:'I am Alice Smith. I am interested in science. I\'m Bob Jones', '32050100101':'answer'}}]}));
  assert.doesNotMatch(files['responses.jsonl'],/Alice|Smith|Bob|Jones/);
  assert.match(files['responses.jsonl'],/I am interested in science/);
});
test('CSV includes written and personalised answers as separate columns even when some rows lack them',async()=>{
 const {createExportBundle}=await import('../../netlify/functions/lib/exportBundle.mjs');
 const files=unzip(createExportBundle({...options,rows:[{...rows[0],ai_answers:{custom:'yes'}}]}));
 assert.match(files['responses.csv'],/written:q/);assert.match(files['responses.csv'],/ai_answer:custom/);
 const empty=unzip(createExportBundle({...options,rows:[],questionSets:[]}));assert.match(empty['responses.csv'],/report_id/);
});


test('Written answers preserve uncertainty and strengths but remove capitalised introductions and School names', async () => {
  const {createExportBundle} = await import('../../netlify/functions/lib/exportBundle.mjs');
  const written = {unsure: "I'm not sure", strength: "I'm good at maths", intro: "I'm Ravi Kumar", school: 'I attend Secret School', long: 'x'.repeat(1200)};
  const files = unzip(createExportBundle({...options, rows:[{...rows[0], written}], schoolNames:['Secret School']}));
  const result = JSON.parse(files['responses.jsonl']).written;
  assert.equal(result.unsure, "I'm not sure");
  assert.equal(result.strength, "I'm good at maths");
  assert.equal(result.intro, '[removed]');
  assert.equal(result.school, 'I attend [removed]');
  assert.equal(result.long, written.long);
});


test('export scrubs only text fields and preserves Report IDs, codes, choices and joins', async () => {
  const {createExportBundle} = await import('../../netlify/functions/lib/exportBundle.mjs');
  const id = 'SC-32050100101-1234', setId = '320501001011234';
  const row = {...rows[0], report_id:id, school_code:'32050100101', question_set_id:setId,
    answers:{'32050100101':'32050100101'}, ai_answers:{choice:'32050100101'},
    written:{'32050100101':"I'm good at maths. Call 9876543210"},
    feedback:{report_id:id, wanted_course_id:'32050100101', why:'Secret School', wanted_other:'9876543210'},
    review:{report_id:id, status:'32050100101', tags:['32050100101'], note:'Secret School'},
    override:{accepted:true, delta:-5, reason:'9876543210'}, created_at:'2026-10-10T10:00:00.123456Z'};
  const sets = [{id:setId, items:[{id:'32050100101', text:'Choose a Course', options:[{id:'32050100101'}]}]}];
  const filters = {source:'synthetic', school:'32050100101'};
  const files = unzip(createExportBundle({...options, rows:[row], questionSets:sets, filters, schoolNames:['Secret School']}));
  const result = JSON.parse(files['responses.jsonl']);
  assert.deepEqual(result, {...row, written:{'32050100101':"I'm good at maths. Call [removed]"},
    feedback:{...row.feedback, why:'[removed]', wanted_other:'[removed]'},
    review:{...row.review, note:'[removed]'}, override:{...row.override, reason:'[removed]'}});
  assert.deepEqual(JSON.parse(files['question_sets.json']), sets);
  assert.deepEqual(JSON.parse(files['manifest.json']).filters, filters);
  assert.match(files['responses.csv'], /SC-32050100101-1234/);
});


test('CSV preserves negative numbers while guarding formula-like strings', async () => {
  const {createExportBundle} = await import('../../netlify/functions/lib/exportBundle.mjs');
  const files = unzip(createExportBundle({...options, rows:[{...rows[0], delta:-5, written:{delta:-5, formula:'-5', link:'=1+1'}}]}));
  const csv = files['responses.csv'];
  assert.match(csv, /"-5"/);
  assert.match(csv, /"'-5"/);
  assert.match(csv, /"'=1\+1"/);
  assert.equal((csv.match(/"'-5"/g) || []).length, 1);
});


test('API allows 500 filtered journeys, rejects 501 with CLI guidance, and audits the refusal', async () => {
  const {createAdminHandler} = await import('../../netlify/functions/admin-api.mjs');
  const {runBatch} = await import('../../scripts/export-batch.mjs');
  const data = Array.from({length:501}, (_,i)=>({...rows[0], report_id:`SC-TEST-${i}`, question_set_id:null}));
  const audit = [];
  const store = {isAdmin:async()=>true, getSessionFirstSeen:async()=>options.exportedAt,
    listJourneys:async()=>data, getSchoolNames:async()=>[], getSpend:async()=>options.spend,
    recordAudit:async row=>audit.push(row)};
  const now = ()=>Date.parse(options.exportedAt);
  const claims = {sub:'owner', session_id:'11111111-1111-4111-8111-111111111111', email:options.adminEmail, aal:'aal2', iat:now()/1000-1, exp:now()/1000+3600};
  const handler = createAdminHandler({store, verifyToken:async()=>claims, now});
  const request = ()=>new Request('https://example.invalid/admin-api?op=export&source=synthetic', {headers:{Authorization:'Bearer test'}});
  const refusal = await handler(request());
  assert.equal(refusal.status,413);
  assert.match(await refusal.text(), /use the CLI/i);
  assert.equal(audit[0].detail.status,413);
  assert.equal(audit[0].detail.via,'api');
  let saved;
  await runBatch({args:['--env','dev','--source','synthetic'], store, email:options.adminEmail, now:()=>new Date(options.exportedAt), writeBundle:async bytes=>{saved=bytes;}});
  assert.equal(JSON.parse(unzip(saved)['manifest.json']).row_count,501);
  store.listJourneys = async()=>data.slice(0,500);
  const allowed = await handler(request());
  assert.equal(allowed.status,200);
  assert.equal(JSON.parse(unzip(Buffer.from(await allowed.arrayBuffer()))['manifest.json']).row_count,500);
});


for (const redirect of [false,true]) test(`CLI ${redirect ? 'rejects redirected batch directories' : 'saves from a symlinked checkout'}`, async t => {
  const fs = require('node:fs/promises'), path = require('node:path'), os = require('node:os');
  const {pathToFileURL} = require('node:url');
  const {promisify} = require('node:util');
  const execFile = promisify(require('node:child_process').execFile);
  const temp = await fs.mkdtemp(path.join(os.tmpdir(),'compass-export-'));
  t.after(()=>fs.rm(temp,{recursive:true,force:true}));
  const checkout = path.join(temp,'checkout'), alias = path.join(temp,'alias');
  await fs.mkdir(path.join(checkout,'scripts'),{recursive:true});
  const original = path.resolve(__dirname,'../../scripts/export-batch.mjs');
  const dependency = pathToFileURL(path.resolve(__dirname,'../../netlify/functions/admin-api.mjs')).href;
  const source = (await fs.readFile(original,'utf8')).replace('../netlify/functions/admin-api.mjs',dependency);
  await fs.writeFile(path.join(checkout,'scripts/export-batch.mjs'),source);
  await fs.symlink(checkout,alias,'junction');
  const batches = path.join(checkout,'analysis/batches');
  if (redirect) {
    const outside = path.join(temp,'outside');
    await fs.mkdir(outside);
    await fs.mkdir(path.dirname(batches),{recursive:true});
    await fs.symlink(outside,batches,'junction');
  }
  const moduleUrl = pathToFileURL(path.join(alias,'scripts/export-batch.mjs')).href;
  const code = `import {runBatch} from ${JSON.stringify(moduleUrl)};
    const store={isAdmin:async()=>true,listJourneys:async()=>[],getSpend:async()=>({}),getSchoolNames:async()=>[],recordAudit:async()=>{}};
    try { console.log(await runBatch({args:['--env','dev'],store,email:'owner@example.invalid'})); }
    catch { console.log('refused'); }`;
  const {stdout} = await execFile(process.execPath,['--preserve-symlinks','--input-type=module','-e',code]);
  if (redirect) {
    assert.equal(stdout.trim(),'refused');
    assert.deepEqual(await fs.readdir(path.join(temp,'outside')),[]);
  } else {
    assert.notEqual(stdout.trim(),'refused');
    assert.equal(path.dirname(await fs.realpath(stdout.trim())),await fs.realpath(batches));
    assert.equal(JSON.parse(unzip(await fs.readFile(stdout.trim()))['manifest.json']).row_count,0);
  }
});


test('Other answer text is scrubbed while its option ID remains unchanged', async () => {
  const {createExportBundle} = await import('../../netlify/functions/lib/exportBundle.mjs');
  const files = unzip(createExportBundle({...options, rows:[{...rows[0],
    answers:{choice:{option_id:'32050100101', other:{text:'9876543210', option_id:'32050100101'}}}}]}));
  assert.deepEqual(JSON.parse(files['responses.jsonl']).answers,
    {choice:{option_id:'32050100101', other:{text:'[removed]', option_id:'32050100101'}}});
});
