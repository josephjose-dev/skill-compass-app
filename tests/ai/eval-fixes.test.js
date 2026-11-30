const test = require('node:test');
const assert = require('node:assert/strict');
test('adapter and evaluator retain sanitised provider errors and never leak keys', async () => {
  const { createGemini } = await import('../../netlify/functions/lib/gemini.mjs');
  const { captureProvider } = await import('../../scripts/ai-eval.mjs');
  const key = 'synthetic-secret';
  for (const payload of [JSON.stringify({error:{status:'INVALID_ARGUMENT',message:`key=${key} AIza${'X'.repeat(35)} ` + 'x'.repeat(500)}}), 'not JSON']) {
    const errors = [];
    const provider = captureProvider(createGemini({key, fetchImpl: async () => new Response(payload,{status:400})}), {key, onError:e=>errors.push(e)});
    await assert.rejects(provider({}), e => e.status === 400 && e.message.length <= 300 && !e.message.includes(key));
    assert.equal(errors.length,1);
    assert.equal(errors[0].status,400);
    assert.equal(errors[0].error.status, payload === 'not JSON' ? null : 'INVALID_ARGUMENT');
    assert.ok(errors[0].message.length <=300);
    assert.ok(!JSON.stringify(errors).includes(key));
    assert.ok(!JSON.stringify(errors).includes('AIza'));
  }
  const errors=[];
  const provider=captureProvider(async()=>{throw new Error(`transport ${key}`)}, {key,onError:e=>errors.push(e)});
  await assert.rejects(provider({}), /transport \[REDACTED\]/);
  assert.equal(errors[0].message,'transport [REDACTED]');
});

// Official supported subset re-fetched 2026-10-11 via Agent Reach/Jina:
// https://ai.google.dev/gemini-api/docs/structured-output#json-schema-support
// pattern/maxLength are absent from the documented subset. Server checks retain them.
test('both provider schemas use the documented type-specific subset and reason avoids rejected maxItems', async () => {
 const {GENERATE_SCHEMA,REASON_SCHEMA}=await import('../../netlify/functions/lib/aiSchema.mjs');
 const common=['type','title','description'];
 const specific={object:['properties','required','additionalProperties'], string:['enum','format'],integer:['enum','minimum','maximum'],number:['enum','minimum','maximum'],array:['items','prefixItems','minItems','maxItems'],boolean:[]};
 const visit=s=>{
  assert.ok(specific[s.type]);
  for(const k of Object.keys(s))assert.ok([...common,...specific[s.type]].includes(k),`${s.type}.${k}`);
  for(const v of Object.values(s.properties||{}))visit(v);
  if(s.items)visit(s.items);
  if(s.additionalProperties && typeof s.additionalProperties==='object')visit(s.additionalProperties);
 };
 visit(GENERATE_SCHEMA);visit(REASON_SCHEMA);
 assert.equal(REASON_SCHEMA.properties.adjustments.maxItems,undefined);
 assert.deepEqual(REASON_SCHEMA.properties.adjustments.items.properties.delta.enum,[0,4,5,6]);
});

test('quota rejections cannot dilute model-reaching p95, unknown reach fails closed',async()=>{
 const {summarize}=await import('../../scripts/ai-eval.mjs');
 const rows=Array.from({length:25},(_,i)=>({valid:i<10,generateReachedModel:i<10,generateLatencyMs:i===9?12032: i<10?7900:1,generateCostInr:0,reasonCostInr:0}));
 assert.equal(summarize(rows).p95GenerationMs,12032);
 assert.equal(summarize(rows).generationMeasuredCount,10);
 assert.equal(summarize(rows).passed,false);
 rows[0].generateReachedModel=null;
 assert.equal(summarize(rows).p95GenerationMs,null);
 assert.equal(summarize(rows.map(r=>({...r,generateReachedModel:false}))).p95GenerationMs,null);
});

test('fixtures vary ratings within every group and interleave all five groups',async()=>{
 const {loadProfiles}=await import('../../scripts/ai-eval.mjs');const profiles=loadProfiles();
 for(let i=0;i<25;i+=5)assert.equal(new Set(profiles.slice(i,i+5).map(p=>p.subject_group)).size,5);
 for(const group of new Set(profiles.map(p=>p.subject_group)))assert.equal(new Set(profiles.filter(p=>p.subject_group===group).map(p=>JSON.stringify(p.ratings))).size,5);
});
test('sanctioned archive preserves the old report, refuses overwrite and permits fresh evidence claim',async()=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
 const {archiveLiveRun,claimLiveRun}=await import('../../scripts/ai-eval.mjs');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'compass-archive-'));const report=path.join(dir,'eval.md');
 try {fs.writeFileSync(report,'old report');archiveLiveRun(report,'first');assert.equal(fs.readFileSync(path.join(dir,'eval-first.md'),'utf8'),'old report');claimLiveRun(report,'today');assert.throws(()=>archiveLiveRun(report,'first'));assert.match(fs.readFileSync(report,'utf8'),/IN PROGRESS/);assert.throws(()=>archiveLiveRun(report,'../outside'));}finally{fs.rmSync(dir,{recursive:true,force:true})}
});

test('adapter scrubs transport failures before returning them to any caller',async()=>{
 const {createGemini}=await import('../../netlify/functions/lib/gemini.mjs');
 const key='synthetic-transport-key';const provider=createGemini({key,fetchImpl:async()=>{throw new Error(`transport ${key}`)}});
 await assert.rejects(provider({}),e=>e.message==='transport [REDACTED]');
});

test('real handler evaluation excludes HTTP quota rejection and preserves sanitised diagnostics',async()=>{
 const {runEval,loadProfiles}=await import('../../scripts/ai-eval.mjs');
 const {createGemini}=await import('../../netlify/functions/lib/gemini.mjs');
 const key='synthetic-eval-key';
 const result=await runEval({profiles:[loadProfiles()[0]],key,gemini:createGemini({key,fetchImpl:async()=>Response.json({error:{status:'RESOURCE_EXHAUSTED',message:`quota ${key}`}},{status:429})})});
 const row=result.rows[0];assert.equal(row.generateReachedModel,false);assert.equal(row.reasonReachedModel,null);assert.equal(result.p95GenerationMs,null);
 const errors=row.events.filter(e=>e.event==='provider_error');assert.equal(errors.length,1);assert.deepEqual(errors.map(e=>e.phase),['generate']);
 assert.equal(errors[0].status,429);assert.equal(errors[0].error.status,'RESOURCE_EXHAUSTED');assert.equal(errors[0].message,'quota [REDACTED]');
});
