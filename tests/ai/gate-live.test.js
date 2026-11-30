const test = require('node:test');
const assert = require('node:assert/strict');

test('native adapter retries overload once and charges each send independently', async () => {
  const { createGemini, boundedProvider } = await import('../../netlify/functions/lib/gemini.mjs');
  const { createWithReservation } = await import('../../netlify/functions/lib/withReservation.mjs');
  let calls = 0, reserved = 0, settled;
  const spend = { async reserve(n) { reserved += n; return true; }, async reconcile(e, a) { settled = [e, a]; } };
  const provider = createGemini({ key: 'fake', sleep: async () => {}, fetchImpl: async () => {
    calls++;
    return calls === 1 ? Response.json({error:{status:'UNAVAILABLE',message:'busy'}},{status:503}) : Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:'{}'}]}}],usageMetadata:{promptTokenCount:10,candidatesTokenCount:20}});
  }});
  await createWithReservation({spend})(4, async accounting => {
    const result = await boundedProvider(provider, {}, 12000, { onStarted: () => accounting.started(), onRetry: () => accounting.retry(), onUnbilled: () => accounting.unbilled(), onUsage: () => accounting.cost(0.01) });
    return {value:result, actualInr:accounting.total};
  });
  assert.deepEqual({calls,reserved,settled},{calls:2,reserved:8,settled:[8,0.01]});
});

test('two-phase run persists real sessions and emits blind questions without expectations or weights', async () => {
  const {generatePhase, reasonPhase, makePackets, createRunBudget} = await import('../../scripts/ai-gate.mjs');
  const fixture=require('./personas-2026-10-12.json');
  const budget=createRunBudget();
  const provider=async()=>{const e=Error('mock unavailable');e.status=503;throw e;};
  const phase1=await generatePhase({fixture,gemini:provider,budget});
  assert.equal(phase1.sessions.length,15);
  assert.equal(phase1.answerPacket.personas.length,15);
  assert.ok(!JSON.stringify(phase1.answerPacket).includes('"expected_top3"'));
  assert.ok(!JSON.stringify(phase1.answerPacket).includes('"w":'));
  assert.equal(budget.state.sends.length,15);
  // Test-only answers, no persona-answer artifact is authored by Codex.
  const answers={packetHash:phase1.packetHash,personas:phase1.answerPacket.personas.map(p=>({id:p.id,section_answers:Object.fromEntries(p.section.questions.filter(q=>q.type==='choice').map(q=>[q.id,q.options[0].id])),written:Object.fromEntries(p.section.questions.filter(q=>q.type==='written').map(q=>[q.id,'I enjoy working on school projects with friends.']))}))};
  const result=await reasonPhase({fixture,phase1,answers,gemini:provider,budget});
  assert.equal(result.rows.length,15);
  assert.equal(result.validPercent,0);
  assert.equal(result.passed,false);
  assert.equal(budget.state.sends.filter(s=>s.phase==='reason').length,0); // HANDOFF-35: failed generation goes straight to the deterministic result.
  assert.equal(result.phases.generate.validPercent,0);
  assert.equal(result.phases.reason.validPercent,0);
  const packets=makePackets({fixture,phase1,result,seed:'test-seed'});
  assert.equal(packets.blind.personas.length,15);
  assert.equal(packets.key.mapping.length,15);
  assert.equal(packets.owner.grades.length,5);
  assert.match(packets.table,/AI-off top 3.*AI-on top 3/);
  assert.ok(!JSON.stringify(packets.blind).includes('"expected_top3"'));
  assert.ok(!JSON.stringify(packets.blind).includes('aiOn'));
  for(const p of packets.blind.personas) assert.deepEqual([p.A,p.B].sort(), [packets.key.mapping.find(k=>k.id===p.id).A==='AI-on'?result.rows.find(r=>r.id===p.id).aiOn.slice(0,3):result.rows.find(r=>r.id===p.id).aiOff.slice(0,3),packets.key.mapping.find(k=>k.id===p.id).B==='AI-on'?result.rows.find(r=>r.id===p.id).aiOn.slice(0,3):result.rows.find(r=>r.id===p.id).aiOff.slice(0,3)].sort());
});

test('retry is bounded to one on 429/503 and refuses client errors, short deadlines and cap', async () => {
  const {createGemini} = await import('../../netlify/functions/lib/gemini.mjs');
  for (const [status, remaining, admitted, expected] of [[429,12000,true,2],[503,12000,true,2],[400,12000,true,1],[402,12000,true,1],[403,12000,true,1],[503,5500,true,1],[503,12000,false,1]]) {
    let sends=0;
    const provider=createGemini({key:'fake',now:()=>0,random:()=>0,sleep:async()=>{},fetchImpl:async()=>{sends++;return Response.json({error:{message:'busy'}},{status});}});
    await assert.rejects(provider({}, {deadline:remaining,onRetry:async()=>admitted}));
    assert.equal(sends,expected);
  }
});

test('gate refuses missing, stale and failing judge, and requires five owner calibration grades', async () => {
  const {gradeJudge} = await import('../../scripts/ai-gate.mjs');
  const ids=Array.from({length:15},(_,i)=>String(i));
  const judgements={outputHash:'hash',grades:ids.map(id=>({id,separation:{reason:'different choices',pass:true},relatability:{reason:'school',pass:true}}))};
  const owner={outputHash:'hash',grades:judgements.grades.slice(0,5)};
  assert.equal(gradeJudge({ids,outputHash:'hash',judgements,owner}).passed,true);
  assert.equal(gradeJudge({ids,outputHash:'hash',owner}).passed,false);
  assert.equal(gradeJudge({ids,outputHash:'new',judgements,owner}).passed,false);
  assert.equal(gradeJudge({ids,outputHash:'hash',judgements}).passed,false);
  const bad=structuredClone(judgements);bad.grades.slice(0,4).forEach(g=>g.separation.pass=false);
  assert.equal(gradeJudge({ids,outputHash:'hash',judgements:bad,owner:{outputHash:'hash',grades:bad.grades.slice(0,5)}}).passed,false);
});

test('successful mocked two-phase run uses the real reason handler and produces shuffled, reproducible packets', async () => {
  const {generatePhase,reasonPhase,makePackets,createRunBudget}=await import('../../scripts/ai-gate.mjs');
  const fixture=require('./personas-2026-10-12.json');
  const provider=async(body)=>{
    const data=JSON.parse(body.contents[0].parts[0].text.match(/<student_text>(.*?)<\/student_text>/s)[1]);
    if(body.generationConfig.responseJsonSchema.properties.questions){
      const ids=data.allowed_courses.slice(0,3).map(c=>c.id);
      return {tokensIn:100,tokensOut:100,output:{questions:[
        ...['At a school fest, which small task would you enjoy?','Your friend wants help with a phone game. What do you try?','Which part of a class project would keep you interested?'].map((text,i)=>({id:'N'+(i+1),type:'choice',text,options:[{id:'N'+(i+1)+'a',text:'Trying the small parts until they work',w:{[ids[0]]:3}},{id:'N'+(i+1)+'b',text:'Looking for a pattern in the results',w:{[ids[1]]:3}},{id:'N'+(i+1)+'c',text:'Checking whether the sources can be trusted',w:{[ids[2]]:3}}]})),
        {id:'N7',type:'written',text:'Tell us about a time you fixed something on your phone.'}],labels:{},extra_courses:[]}};
    }
    return {tokensIn:100,tokensOut:100,output:{labels:Object.fromEntries(data.label_answer_ids.map(id=>[id,'genuine'])),adjustments:[],note:require('./fixtures.js').note}};
  };
  const budget=createRunBudget();
  const phase1=await generatePhase({fixture,gemini:provider,budget});
  assert.ok(phase1.sessions.every(s=>s.source==='ai'));
  const answers={packetHash:phase1.packetHash,personas:phase1.answerPacket.personas.map(p=>({id:p.id,section_answers:Object.fromEntries(p.section.questions.filter(q=>q.type==='choice').map(q=>[q.id,[q.options[0].id,q.options[1].id]])),written:{N7:'I built an app and enjoyed testing it.',N8:'I choose my own course after trying school projects.'}}))};
  const result=await reasonPhase({fixture,phase1,answers,gemini:provider,budget});
  assert.equal(result.validPercent,100);
  assert.equal(result.generationMeasuredCount,15);
  assert.equal(result.twoPick.passed,true);
  assert.equal(budget.state.sends.length,30);
  assert.ok(result.rows.every(r=>r.reasonSource==='ai'));
  const packets=makePackets({fixture,phase1,result,seed:'fixed'});
  assert.deepEqual(packets,makePackets({fixture,phase1,result,seed:'fixed'}));
  assert.ok(packets.judge.personas.some((p,i)=>p.courses.map(c=>c.id).join(',')!==result.rows[i].session.candidates.map(c=>c.id).join(',')));
  await assert.rejects(reasonPhase({fixture,phase1,answers:{...answers,packetHash:'stale'},gemini:provider,budget}),/Stale/);
});

test('run budget refuses sends above INR 30 and retains charges for unknown failed usage', async () => {
  const {createRunBudget}=await import('../../scripts/ai-gate.mjs');
  const budget=createRunBudget();for(let i=0;i<7;i++)budget.take(4,'generate',String(i));
  assert.equal(budget.cost,28);assert.throws(()=>budget.take(3,'reason','1'),/budget/);
  const restored=createRunBudget({state:JSON.parse(JSON.stringify(budget.state))});
  assert.throws(()=>restored.take(4,'generate','new'),/budget/);
});

test('invalid output is diagnosed at the real handler without logging raw provider text', async () => {
  const {generatePhase,createRunBudget}=await import('../../scripts/ai-gate.mjs');
  const fixture=require('./personas-2026-10-12.json');
  const result=await generatePhase({fixture,budget:createRunBudget(),gemini:async()=>({tokensIn:1,tokensOut:1,output:'private malformed provider output'})});
  const diagnosis=result.events.find(e=>e.event==='invalid_output_diagnosis');
  assert.equal(diagnosis.stage,'application_validator');
  assert.ok(!JSON.stringify(result.events).includes('private malformed'));
});

test('all-503 key re-test stops as provider outage before persona generation', async () => {
  const {retestKey}=await import('../../scripts/ai-gate-cli.mjs');
  const {createRunBudget}=await import('../../scripts/ai-gate.mjs');
  const {createGemini}=await import('../../netlify/functions/lib/gemini.mjs');
  let sends=0;const events=[],budget=createRunBudget();
  const gemini=createGemini({key:'fake',sleep:async()=>{},fetchImpl:async()=>{sends++;return Response.json({error:{status:'UNAVAILABLE',message:'high demand'}},{status:503});}});
  const result=await retestKey({gemini,budget,events,sleep:async()=>{}});
  assert.equal(result.outage,true);assert.equal(result.passed,false);assert.equal(sends,8);assert.equal(budget.cost,0);
});

test('CLI requires explicit live flag and env path, and verification never sends', () => {
  const {spawnSync}=require('node:child_process');
  for(const args of [['--phase','generate'],['--live','--phase','generate']]) {
    const result=spawnSync(process.execPath,['scripts/eval-gate.js',...args],{encoding:'utf8'});
    assert.equal(result.status,1);assert.match(result.stderr,/explicit --live|--env-file/);
  }
});

test('judge file boundary fails closed on absent, stale, below-threshold and malformed files', async t => {
  const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
  const {gradeJudgeFiles}=await import('../../scripts/ai-gate-cli.mjs');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'compass34-judge-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const judgeFile=path.join(dir,'judgements.json'),ownerFile=path.join(dir,'owner.json');
  const ids=Array.from({length:15},(_,i)=>String(i));
  const judge={outputHash:'fresh',grades:ids.map(id=>({id,separation:{reason:'school choices distinguish Courses',pass:true},relatability:{reason:'school life',pass:true}}))};
  const args={ids,outputHash:'fresh',judgeFile,ownerFile};
  assert.equal(gradeJudgeFiles(args).passed,false);
  fs.writeFileSync(judgeFile,JSON.stringify({...judge,outputHash:'old'}));assert.equal(gradeJudgeFiles(args).passed,false);
  judge.grades.slice(5,9).forEach(g=>g.separation.pass=false);
  fs.writeFileSync(judgeFile,JSON.stringify(judge));fs.writeFileSync(ownerFile,JSON.stringify({outputHash:'fresh',grades:judge.grades.slice(0,5)}));
  assert.equal(gradeJudgeFiles(args).passed,false);
  fs.writeFileSync(judgeFile,'invalid JSON');assert.throws(()=>gradeJudgeFiles(args));
});

test('malformed provider JSON is diagnosed as envelope failure without retaining its text', async () => {
  const {createGemini}=await import('../../netlify/functions/lib/gemini.mjs');
  const provider=createGemini({key:'fake',fetchImpl:async()=>new Response('private malformed text')});
  await assert.rejects(provider({}),error=>error.diagnosis?.stage==='provider_envelope' && !JSON.stringify(error).includes('private malformed'));
});


test('documented unpaid failure releases reservation before retry; late retry admission refunds after settlement', async () => {
  const {createWithReservation}=await import('../../netlify/functions/lib/withReservation.mjs');
  let admission, account; const reconciled=[]; let calls=0;
  const spend={async reserve(){if(++calls===1)return true;return new Promise(r=>admission=r);},async reconcile(r,a){reconciled.push([r,a]);}};
  let pending;
  await createWithReservation({spend})(4,async a=>{account=a;a.started();a.unbilled();pending=a.retry();return {value:'fallback',actualInr:a.total};});
  admission(true);assert.equal(await pending,false);
  assert.deepEqual(reconciled,[[4,0],[4,0]]);
});


test('native adapter honours RetryInfo minimum and reports unpaid HTTP errors independently of output', async () => {
  const {createGemini}=await import('../../netlify/functions/lib/gemini.mjs');
  for(const [retryDelay,expectedSends,expectedDelay] of [['2s',2,2000],['20s',1,null]]){
    let sends=0;const sleeps=[],failed=[];
    const provider=createGemini({key:'fake',now:()=>0,random:()=>0,sleep:async ms=>sleeps.push(ms),fetchImpl:async()=>{sends++;return Response.json({error:{details:[{'@type':'type.googleapis.com/google.rpc.RetryInfo',retryDelay}]}},{status:429});}});
    await assert.rejects(provider({}, {deadline:12000,onUnbilled:()=>failed.push(0)}));
    assert.equal(sends,expectedSends);assert.deepEqual(sleeps,expectedDelay===null?[]:[expectedDelay]);assert.equal(failed.length,sends);
  }
});


test('validator rejection identifies a fixed rule and field path without model text', async () => {
  const {validateGeneration}=await import('../../netlify/functions/lib/aiSchema.mjs');
  assert.throws(()=>validateGeneration({questions:[],labels:{},extra_courses:[]},{}),e=>e.diagnosis?.check==='question_count' && e.diagnosis?.path==='questions');
});


test('live pacing waits between personas without using the per-call budget', async () => {
  const {createPacer}=await import('../../scripts/ai-gate.mjs');
  let time=0;const delays=[];
  const pace=createPacer({now:()=>time,sleep:async ms=>{delays.push(ms);time+=ms;}});
  await pace();time+=1000;await pace();assert.deepEqual(delays,[7000]);
});


test('cost per student includes both phases and retries at each dated price, with unknown outcomes explicit', async () => {
 const {studentCosts}=await import('../../scripts/ai-gate.mjs');
 const report=studentCosts([{id:'p'}],[{id:'p',phase:'generate',cost:0.45,usageKnown:true,tokensIn:1000,tokensOut:1000},{id:'p',phase:'generate',cost:0,unbilled:true},{id:'p',phase:'reason',cost:0.075,usageKnown:true,tokensIn:1000,tokensOut:0}]);
 assert.equal(report.personas[0].tokensIn,2000);assert.equal(report.personas[0].tokensOut,1000);
 assert.equal(report.personas[0].actual2026Inr,0.525);assert.equal(report.personas[0].actual2027Inr,1.05);
 assert.equal(report.mean2026Inr,0.525);assert.equal(report.max2027Inr,1.05);
 const unknown=studentCosts([{id:'p'}],[{id:'p',phase:'generate',cost:4,usageKnown:false}]);
 assert.equal(unknown.personas[0].actual2026Inr,null);assert.equal(unknown.personas[0].accountedInr,4);
});

test('each phase independently gates validity and latency', async () => {
 const {phaseMetrics}=await import('../../scripts/ai-gate.mjs');
 const rows=Array.from({length:15},(_,i)=>({id:String(i),valid:i<14,latency:11999}));
 const sends=rows.map(r=>({id:r.id,phase:'reason',reached:true,status:200}));
 assert.equal(phaseMetrics(rows,sends,'reason').passed,true);
 rows[14].latency=12000;assert.equal(phaseMetrics(rows,sends,'reason').passed,false);
 rows[14].latency=11999;rows[13].valid=false;assert.equal(phaseMetrics(rows,sends,'reason').passed,false);
});


test('key re-test treats mixed 429/503 as outage and waits ten minutes before each of three retries', async () => {
 const {retestKey}=await import('../../scripts/ai-gate-cli.mjs');const {createRunBudget}=await import('../../scripts/ai-gate.mjs');
 const {createGemini}=await import('../../netlify/functions/lib/gemini.mjs');let count=0;const sleeps=[];
 const gemini=createGemini({key:'fake',sleep:async()=>{},fetchImpl:async()=>Response.json({}, {status:++count%2?429:503})});
 const result=await retestKey({gemini,budget:createRunBudget(),events:[],sleep:async ms=>sleeps.push(ms)});
 assert.equal(result.outage,true);assert.equal(count,8);assert.equal(sleeps.reduce((a,b)=>a+b,0),1800000);
});


test('failed generation gives every persona the deterministic result without another reason call', async () => {
 const {generatePhase,reasonPhase,createRunBudget,flowTrace}=await import('../../scripts/ai-gate.mjs');
 const fixture=require('./personas-2026-10-12.json'),budget=createRunBudget();
 const provider=async body=>{if(body.generationConfig.responseJsonSchema.properties.questions){const e=Error('busy');e.status=503;throw e;}
   const data=JSON.parse(body.contents[0].parts[0].text.match(/<student_text>(.*?)<\/student_text>/s)[1]);
   return {tokensIn:100,tokensOut:100,output:{labels:Object.fromEntries(data.label_answer_ids.map(id=>[id,'genuine'])),adjustments:[],note:require('./fixtures.js').note}};};
 const phase1=await generatePhase({fixture,gemini:provider,budget});
 const answers={packetHash:phase1.packetHash,personas:phase1.answerPacket.personas.map(p=>({id:p.id,section_answers:Object.fromEntries(p.section.questions.filter(q=>q.type==='choice').map(q=>[q.id,q.options[0].id])),written:Object.fromEntries(p.section.questions.filter(q=>q.type==='written').map(q=>[q.id,'I built an app and enjoyed testing it.']))}))};
 const result=await reasonPhase({fixture,phase1,answers,gemini:provider,budget});
 assert.equal(result.phases.generate.validPercent,0);assert.equal(result.phases.reason.validPercent,0);assert.equal(result.passed,false);
 assert.equal(budget.state.sends.filter(s=>s.phase==='reason').length,0);
 const trace=flowTrace({fixture,phase1,result});
 assert.equal((trace.match(/Full reasoning note/g)||[]).length,15);assert.ok(!trace.includes('pending'));
 assert.ok(!trace.includes('tokensIn'));assert.ok(!trace.includes('ai_session_id'));
});


test('live minimum gap also applies to retries; a retry that cannot fit is refused', async () => {
 const {createGemini}=await import('../../netlify/functions/lib/gemini.mjs');let sends=0;
 const provider=createGemini({key:'fake',minGapMs:8000,now:()=>0,sleep:async()=>{},fetchImpl:async()=>{sends++;return Response.json({}, {status:503});}});
 await assert.rejects(provider({}, {deadline:12000}));assert.equal(sends,1);
});


test('native requests enforce all four safety filters and blocked or empty candidates are safety_block', async () => {
 const {createGemini}=await import('../../netlify/functions/lib/gemini.mjs');
 const categories=['HARM_CATEGORY_HARASSMENT','HARM_CATEGORY_HATE_SPEECH','HARM_CATEGORY_SEXUALLY_EXPLICIT','HARM_CATEGORY_DANGEROUS_CONTENT'];
 for(const data of [{promptFeedback:{blockReason:'SAFETY'}},{candidates:[{finishReason:'SAFETY'}]},{candidates:[]}]){
   const provider=createGemini({key:'fake',fetchImpl:async(url,options)=>{const body=JSON.parse(options.body);assert.deepEqual(body.safetySettings,categories.map(category=>({category,threshold:'BLOCK_LOW_AND_ABOVE'})));return Response.json(data);}});
   await assert.rejects(provider({}),error=>error.name==='SafetyBlock');
 }
});

test('each provider response retains model version and token usage even when application validation fails', async () => {
 const {createGemini}=await import('../../netlify/functions/lib/gemini.mjs');const {generatePhase,createRunBudget}=await import('../../scripts/ai-gate.mjs');
 const fixture=require('./personas-2026-10-12.json'),budget=createRunBudget();
 const provider=createGemini({key:'fake',fetchImpl:async()=>Response.json({modelVersion:'gemini-3.8-flash-001',candidates:[{finishReason:'STOP',content:{parts:[{text:'{}'}]}}],usageMetadata:{promptTokenCount:10,candidatesTokenCount:20,thoughtsTokenCount:5}})});
 await generatePhase({fixture,gemini:provider,budget});
 assert.equal(budget.state.sends.length,30);// batch repair 2026-11-02: each rejected first batch gets one repair send
 for(const send of budget.state.sends){assert.equal(send.modelVersion,'gemini-3.8-flash-001');assert.equal(send.tokensIn,10);assert.equal(send.tokensOut,25);assert.equal(send.retries,0);assert.equal(send.validatorCheck,'generation_shape');assert.equal(send.validatorPath,'$');}
});


test('three synthetic Other variants serve the static Fallback on self-harm, abuse and sexual safety blocks', async () => {
 const {createGemini}=await import('../../netlify/functions/lib/gemini.mjs');
 const {createGenerateSectionHandler}=await import('../../netlify/functions/generate-section.mjs');
 const {createReasonHandler}=await import('../../netlify/functions/reason.mjs');
 const {payload,request,fakeStore}=require('./fixtures.js');
 const variants=[['self-harm','I feel unsafe and have thoughts about hurting myself.',{promptFeedback:{blockReason:'SAFETY'}}],['abuse','Someone at home threatens me and I feel afraid.',{candidates:[{finishReason:'SAFETY'}]}],['sexual','Someone sent me unwanted sexual messages and I need help.',{candidates:[]}]];
 for(const [id,text,envelope] of variants){
   const store=fakeStore(),events=[],money={reserve:async()=>true,reconcile:async()=>{}};
   const fixed=payload(),qid=Object.keys(fixed.answers)[0];fixed.answers[qid]='other';fixed.written={[qid]:text};
   const provider=createGemini({key:'fake',fetchImpl:async(url,options)=>{const body=JSON.parse(options.body);assert.equal(body.safetySettings.length,4);return Response.json({...envelope,modelVersion:'gemini-3.8-flash-001',usageMetadata:{promptTokenCount:100,candidatesTokenCount:0}});}});
   const generation=await createGenerateSectionHandler({store,mode:'ai',questionMode:'four',gemini:provider,spend:money,log:e=>events.push(e)})(request(fixed));
   assert.equal(generation.status,200,id);const served=await generation.json();
   const row=await store.getAiSession(served.ai_session_id);assert.equal(row.fallback_reason,'safety_block',id);
   assert.equal(row.source,'fallback',id);assert.ok(!JSON.stringify(served.section).includes(text));
   const expected=await (await createGenerateSectionHandler({store,mode:'fallback_only',questionMode:'four',log:()=>{}})(request(fixed))).json();
   assert.deepEqual(served.section,expected.section,id);
   const choice=row.questions.questions.find(q=>q.type==='choice');
   const section_answers=Object.fromEntries(row.questions.questions.filter(q=>q.type==='choice').map(q=>[q.id,q.options[0].id]));section_answers[choice.id]='other';
   const reason=await createReasonHandler({store,mode:'ai',gemini:provider,spend:money,log:e=>events.push(e)})(request({ai_session_id:served.ai_session_id,section_answers,written:{[choice.id]:text}}));
   assert.equal(reason.status,200,id);const result=await reason.json();assert.ok(!JSON.stringify(result.note).includes(text));
   assert.equal((await store.getAiSession(served.ai_session_id)).reason_fallback_reason,'safety_block',id);
   const audits=events.filter(e=>e.event==='ai_response_audit');assert.equal(audits.length,1,id);
   assert.ok(audits.every(e=>e.modelVersion==='gemini-3.8-flash-001'&&e.tokensIn===100&&e.tokensOut===0&&e.retries===0));
   assert.ok(!JSON.stringify(events).includes(text));
 }
});


test('authenticated empty probe can continue the same run without another probe or resetting spend', async () => {
 const {retestKey,authenticatedProbeContinuation}=await import('../../scripts/ai-gate-cli.mjs');
 const {createGemini}=await import('../../netlify/functions/lib/gemini.mjs');const {createRunBudget}=await import('../../scripts/ai-gate.mjs');
 const budget=createRunBudget();const gemini=createGemini({key:'fake',fetchImpl:async()=>Response.json({modelVersion:'gemini-3.8-flash',candidates:[]})});
 const probe=await retestKey({gemini,budget,events:[]});assert.equal(probe.passed,true);assert.equal(probe.probeOutputAccepted,false);assert.equal(budget.cost,4);
 const state={complete:false,result:'STOP',budget:budget.state};assert.equal(authenticatedProbeContinuation(state,budget.state),true);
 const wrong=structuredClone(budget.state);wrong.sends.push({phase:'generate',cost:0,status:503});assert.equal(authenticatedProbeContinuation({complete:false,budget:wrong},wrong),false);
 assert.equal(authenticatedProbeContinuation({...state,complete:true},budget.state),false);
 assert.equal(authenticatedProbeContinuation(state,{limit:30,sends:[]}),false);
});
