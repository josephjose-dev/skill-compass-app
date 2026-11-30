// HANDOFF-28 #34. Imports are offline; paid work requires the CLI's --live.
import {createHash} from 'node:crypto';
import CATALOG from '../catalog.js';
import gate from './eval-gate.js';
import {createGenerateSectionHandler} from '../netlify/functions/generate-section.mjs';
import {createReasonHandler} from '../netlify/functions/reason.mjs';
import {scoreSection,validWritten,choiceAnswer} from '../netlify/functions/lib/fallback.mjs';
import {sanitiseProviderError,isUnbilledStatus} from '../netlify/functions/lib/gemini.mjs';
import {usageCost} from '../netlify/functions/lib/aiConfig.mjs';

// A free-tier quota identity means the key is not on the paid tier (P4): stop, never keep sending.
export function freeTierEvidence(sends) {
  const found=[];
  for(const s of sends) for(const d of s.providerError?.details??[]) for(const v of d.violations??[])
    if(/free.?tier/i.test(String(v.quotaId??'')+String(v.quotaMetric??'')))found.push({id:s.id,phase:s.phase,quotaId:v.quotaId??null,quotaMetric:v.quotaMetric??null});
  return found;
}
// The run cap defaults to INR 30. A larger cap (30 to 150) is an explicit, owner-approved choice: the ledger keeps every earlier send.
export const RUN_LIMIT_MIN=30,RUN_LIMIT_MAX=150;
export function createRunBudget({state = {limit:30,sends:[]}, limit, save = () => {}, beforeTake = () => {}} = {}) {
  if (limit !== undefined) {
    if (!Number.isFinite(limit) || limit < RUN_LIMIT_MIN || limit > RUN_LIMIT_MAX) throw Error('Invalid run limit: INR 30 to 150');
    if (limit !== state.limit) {state.limit = limit; save(state);}
  }
  if (!Number.isFinite(state.limit) || state.limit < RUN_LIMIT_MIN || state.limit > RUN_LIMIT_MAX || !Array.isArray(state.sends) || state.sends.some(s=>!Number.isFinite(s.cost)||s.cost<0) || state.sends.reduce((n,s)=>n+s.cost,0)>state.limit) throw Error('Invalid run ledger');
  return {state,
    get cost() {return Math.round(state.sends.reduce((n,s)=>n+s.cost,0)*10000)/10000;},
    take(estimate, phase, id) {
      if (![3,4].includes(estimate) || this.cost+estimate>state.limit || state.sends.length>=100) throw Error('Hard run budget refuses send');
      beforeTake();
      const entry={phase,id,cost:estimate,status:null,usageKnown:false,modelVersion:null,tokensIn:null,tokensOut:null,retries:0,validatorCheck:null,validatorPath:null};state.sends.push(entry);save(state);return entry;
    },
    usage(entry,input,output) {entry.cost=usageCost(input,output);entry.tokensIn=input;entry.tokensOut=output;entry.usageKnown=true;save(state);},
    unbilled(entry) {entry.cost=0;entry.unbilled=true;save(state);},
    checkpoint() {save(state);}
  };
}

export function observedProvider(gemini,budget,phase,id,events) {
  const provider=async(body,options)=>{
    let entry,sends=0;
    const onStarted=()=>{entry=budget.take(phase==='reason'?3:4,phase,id);entry.retries=sends++;options.onStarted();};
    try {
      if (!gemini.tracksSend) onStarted();
      const result=await gemini(body,{...options,onStarted,
        onMetadata:metadata=>{entry.modelVersion=metadata.modelVersion;budget.checkpoint();options.onMetadata?.(metadata);},
        onProviderError:detail=>{entry.providerError=detail;budget.checkpoint();events.push({event:'provider_error_detail',phase,id,detail});},
        onResponse:status=>{entry.status=status;entry.reached=status<400; if(isUnbilledStatus(status))budget.unbilled(entry);budget.checkpoint();},
        onUsage:(input,output)=>{budget.usage(entry,input,output);options.onUsage(input,output);}});
      entry.status=200;entry.reached=true;
      if (!entry.usageKnown) budget.usage(entry,result.tokensIn,result.tokensOut);
      budget.checkpoint();return result;
    } catch(error) {
      const diagnostic=sanitiseProviderError(error);
      if(entry && isUnbilledStatus(diagnostic.status)) {budget.unbilled(entry);options.onUnbilled?.();}
      if(entry) {entry.status=diagnostic.status ?? entry.status;entry.reached=entry.status ? entry.status<400 : error.name==='ProviderTimeout'?true:null;budget.checkpoint();}
      events.push({event:'provider_error',phase,id,status:diagnostic.status,error:diagnostic.error,detail:error.detail??null,
        // Do not persist arbitrary messages which could contain returned model text.
        diagnosis:error.diagnosis || {stage:error.name==='InvalidOutput'?'provider_output':'provider_request'}});
      throw error;
    }
  };
  provider.tracksSend=true;return provider;
}

// Operator pacing sits outside the handler deadline; one native retry stays inside.
export function createPacer({minGapMs=8000,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms))}={}) {
  if(!Number.isFinite(minGapMs)||minGapMs<0)throw Error('Invalid minimum gap');
  let last=null;
  const pace=async()=>{if(last!==null){const delay=last+minGapMs-now();if(delay>0)await sleep(delay);}last=now();};
  pace.markSent=()=>{last=now();};
  return pace;
}
export function phaseMetrics(sessions,sends,phase) {
  const selected=sends.filter(s=>s.phase===phase);
  const measured=sessions.filter(r=>selected.some(s=>s.id===r.id&&(s.reached||s.status===200))||r.fallback==='timeout');
  const uncertain=selected.some(s=>s.reached===null);
  const latency=measured.map(r=>r.latency).sort((a,b)=>a-b);
  const valid=sessions.filter(r=>r.valid).length;
  const p95=latency.length&&!uncertain?latency[Math.ceil(latency.length*.95)-1]:null;
  return {valid,total:sessions.length,validPercent:valid/sessions.length*100,p95Ms:p95,measuredCount:measured.length,
    retries:selected.length-new Set(selected.map(s=>s.id)).size,passed:valid/sessions.length>=.9&&p95!==null&&p95<12000};
}
// Usage-derived actual token charge, not an inspected invoice. Unknown stays null.
export function studentCosts(personas,sends) {
  const round=n=>Math.round(n*10000)/10000;
  const cost=entries=>{
    const known=entries.filter(s=>s.usageKnown&&!s.unbilled),unknown=entries.filter(s=>!s.usageKnown&&!s.unbilled);
    return {sends:entries.length,retries:Math.max(0,entries.length-1),
      tokensIn:known.reduce((n,s)=>n+s.tokensIn,0),tokensOut:known.reduce((n,s)=>n+s.tokensOut,0),unknownOutcomes:unknown.length,
      actual2026Inr:unknown.length?null:round(known.reduce((n,s)=>n+usageCost(s.tokensIn,s.tokensOut,new Date('2026-10-13')),0)),
      actual2027Inr:unknown.length?null:round(known.reduce((n,s)=>n+usageCost(s.tokensIn,s.tokensOut,new Date('2027-01-01')),0)),
      accountedInr:round(entries.reduce((n,s)=>n+s.cost,0))};
  };
  const rows=personas.map(p=>{const entries=sends.filter(s=>s.id===p.id&&s.phase!=='probe');
    const generate=cost(entries.filter(s=>s.phase==='generate')),reason=cost(entries.filter(s=>s.phase==='reason'));
    return {id:p.id,...cost(entries),retries:generate.retries+reason.retries,generate,reason};});
  const stats=year=>{const values=rows.map(r=>r['actual'+year+'Inr']);return values.some(v=>v===null)?{mean:null,max:null}:{mean:round(values.reduce((a,b)=>a+b,0)/rows.length),max:Math.max(...values)};};
  const a=stats(2026),b=stats(2027);
  return {basis:'Usage-derived token charges at INR_PER_USD=100; invoice uninspected. Unknown outcomes null; probes excluded from per-student cost but included in run cap.',personas:rows,
    mean2026Inr:a.mean,max2026Inr:a.max,mean2027Inr:b.mean,max2027Inr:b.max,probes:cost(sends.filter(s=>s.phase==='probe'))};
}
export function flowTrace({fixture,phase1,result}) {
  const lines=['# Issue #34 full flow trace','',result?'Both phases complete; synthetic personas.':'Phase 1 complete; Haiku answers and Phase 2 pending.',''];
  for(const p of fixture.personas) {
    const served=phase1.answerPacket.personas.find(a=>a.id===p.id);
    const original=phase1.sessions.find(s=>s.session_id===served.ai_session_id),row=result?.rows.find(r=>r.id===p.id);
    const targets=[...new Set(original.questions.questions.flatMap(q=>(q.options||[]).flatMap(o=>Object.keys(o.w||{}))))];
    lines.push(`## ${p.id}`,'',`Group: ${p.subject_group}`,`Ratings: ${JSON.stringify(p.ratings)}`,`Field pick: ${p.field??'none'}`,`Fixed picks: ${JSON.stringify(p.answers)}`,
      `Pre-AI top 5: ${original.ranking.slice(0,5).map(c=>c.id+' ('+c.pct+')').join(', ')}`,`Courses targeted by section options: ${targets.join(', ')}`,
      `Served section: ${original.source==='ai'?'AI':'Fallback'}`,'');
    for(const q of served.section.questions){lines.push(`${q.id}: ${q.text}`);for(const o of q.options||[])lines.push(`- ${o.id}: ${o.text}`);if(q.allowOther)lines.push('- Other: write your own answer');lines.push('');}
    if(!row){lines.push('Haiku answers: pending','Score changes: pending','Reasoning note: pending',`AI-off top 3: ${original.ranking.slice(0,3).map(c=>c.id).join(', ')}`,'Final top 3: pending','');continue;}
    const session=row.session,before=scoreSection({...session,reason_source:'fallback'},session.section_answers,[]);
    lines.push(`Haiku choice answers: ${JSON.stringify(session.section_answers)}`,`Haiku written answers: ${JSON.stringify(session.written)}`,
      `Applied evidence-checked adjustments: ${JSON.stringify(session.adjustments)}`,'Score changes (pre-AI -> served-section choices -> final):');
    for(const c of session.ranking){const base=original.ranking.find(b=>b.id===c.id);lines.push(`- ${c.id}: ${base?.pct??0} -> ${before.find(b=>b.id===c.id)?.pct??0} -> ${c.pct}`);}
    lines.push('',`Full reasoning note (${row.reasonSource}):`,session.note,'',`AI-off top 3: ${row.aiOff.slice(0,3).join(', ')}`,`Final top 3: ${row.aiOn.slice(0,3).join(', ')}`,'');
  }
  return lines.join('\n')+'\n';
}

export function responseLog(budget,events,phase,id) {
  return event=>{
    events.push({...event,phase,id});
    if(event.event==='note_fallback' && event.rule){
      const entry=budget.state.sends.findLast(s=>s.phase===phase&&s.id===id);
      if(entry){entry.validatorCheck='invalid_note';entry.validatorPath='note';entry.validatorRule=event.rule;budget.checkpoint();}
    }
    if(event.event==='invalid_output_diagnosis' && event.check){
      const entry=budget.state.sends.findLast(s=>s.phase===phase&&s.id===id);
      if(entry){entry.validatorCheck=event.check;entry.validatorPath=event.path;if(event.rule)entry.validatorRule=event.rule;budget.checkpoint();}
    }
  };
}
// A new AI session needs an active School code (ticket #72); the offline harness uses this synthetic one.
export const EVAL_SCHOOL_CODE='EVAL';
export function sessionStore(initial=[]) {
  const rows=new Map(initial.map(row=>[row.session_id,structuredClone(row)]));
  return {async consumeSubmitLimit(){return true;},async getSchool(){return {name:'Zzyzx Evaluation Academy',active:true};},async consumeSchoolAiQuota(){return true;},
    async reserveSpend(){return true;},async reconcileSpend(){},
    async insertAiSession(row){rows.set(row.session_id,structuredClone(row));},
    async getAiSession(id){return structuredClone(rows.get(id));},
    async claimAiSession(id,claim){const row=rows.get(id);if(row?.status!=='generated')return false;row.status=claim;return true;},
    async releaseAiSession(id,claim){const row=rows.get(id);if(row?.status!==claim)return false;row.status='generated';return true;},
    async completeAiSession(id,patch,claim){const row=rows.get(id);if(row?.status!==claim)return false;rows.set(id,{...row,...structuredClone(patch)});return true;},
    snapshot(){return structuredClone([...rows.values()]);}
  };
}
export const request=body=>new Request('http://localhost/ai-gate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
export const publicPersona=p=>({id:p.id,grade:p.grade,subject_group:p.subject_group,sureness:p.sureness,profile:p.profile,written_answer_style:p.written_answer_style,ratings:p.ratings,field:p.field,fixed_answers:p.answers});

// phaseName 'recheck' keeps a later generation-only run apart from Phase 1 in the shared ledger.
// stopAtCap: never start a send the run cap could not cover; those personas are reported as not run.
export async function generatePhase({fixture,gemini,budget,onCheckpoint=()=>{},pace=async()=>{},phaseName='generate',stopAtCap=false}) {
  await gate.validatePersonas(fixture);
  const store=sessionStore(),events=[],sections=[],notRun=[];
  for(const p of fixture.personas) {
    if(freeTierEvidence(budget.state.sends).length)throw Error('Free-tier quota identity in the ledger; stopping before the next send');
    if(stopAtCap && budget.cost+4>budget.state.limit){notRun.push(p.id);continue;}
    await pace();
    const response=await createGenerateSectionHandler({store,mode:'ai',questionMode:'four',gemini:observedProvider(gemini,budget,phaseName,p.id,events),log:responseLog(budget,events,phaseName,p.id)})(request({grade:p.grade,subject_group:p.subject_group,ratings:p.ratings,answers:p.answers,written:{},school_code:EVAL_SCHOOL_CODE}));
    if(response.status!==200)throw Error(`Generation handler HTTP ${response.status}`);
    const data=await response.json();sections.push({...publicPersona(p),ai_session_id:data.ai_session_id,section:data.section});
    await onCheckpoint({sessions:store.snapshot(),sections,events});
  }
  const answerPacket={instructions:'Coordinator dispatches Claude Haiku 5.5. Answer in character, blind to expectations, scores and weights. Return {packetHash, personas:[{id,section_answers:{questionId:[optionId]},written:{questionId:text}}]}. Every written question requires an answer; Other requires written text. Do not open the session checkpoint. Commit answers before Phase 2.',personas:sections};
  const packetHash=hashOutputs(answerPacket);
  return {sessions:store.snapshot(),events,answerPacket,packetHash,fixtureHash:hashOutputs(fixture),budget:budget.state,notRun};
}

// Generation-only re-check report: validity over the sends actually made, validator
// check names (never model text), HTTP status counts and captured provider error details.
export function summariseRecheck({fixture,out,sends}) {
  const mine=sends.filter(s=>s.phase==='recheck');
  const rows=out.answerPacket.personas.map(p=>{const s=out.sessions.find(x=>x.session_id===p.ai_session_id);
    return {id:p.id,valid:s.source==='ai',latency:s.generate_latency_ms,fallback:s.fallback_reason};});
  const metrics=phaseMetrics(rows,mine,'recheck');
  const rejected=new Map();
  for(const s of mine) if(s.validatorCheck){const key=s.validatorCheck+'|'+s.validatorPath+'|'+(s.validatorRule??'');rejected.set(key,(rejected.get(key)||0)+1);}
  const http={};
  for(const s of mine){const key=String(s.status);http[key]=(http[key]||0)+1;}
  return {sent:rows.length,notRun:(out.notRun||[]).length,valid:metrics.valid,validPercent:metrics.validPercent,p95Ms:metrics.p95Ms,retries:metrics.retries,
    rejections:[...rejected].map(([key,count])=>{const [check,path,rule]=key.split('|');return {check,path,...(rule?{rule}:{}),count};}),
    http,providerErrors:mine.filter(s=>s.providerError).map(s=>({id:s.id,status:s.status,detail:s.providerError})),
    modelVersions:[...new Set(mine.map(s=>s.modelVersion).filter(Boolean))],
    fallbacks:rows.filter(r=>!r.valid).map(r=>({id:r.id,reason:r.fallback})),
    accountedInr:Math.round(mine.reduce((n,s)=>n+s.cost,0)*10000)/10000,
    tokensIn:mine.reduce((n,s)=>n+(s.usageKnown?s.tokensIn:0),0),tokensOut:mine.reduce((n,s)=>n+(s.usageKnown?s.tokensOut:0),0),
    total:fixture.personas.length};
}

export async function reasonPhase({fixture,phase1,answers,gemini,budget,onCheckpoint=()=>{},pace=async()=>{}}) {
  await gate.validatePersonas(fixture);
  if(phase1.fixtureHash!==hashOutputs(fixture) || phase1.packetHash!==hashOutputs(phase1.answerPacket) || answers.packetHash!==phase1.packetHash ||
    !Array.isArray(answers.personas) || answers.personas.length!==15 || new Set(answers.personas.map(p=>p.id)).size!==15 || answers.personas.some(p=>!fixture.personas.some(f=>f.id===p.id))) throw Error('Stale or incomplete coordinator answers');
  const store=sessionStore(phase1.sessions),events=[...phase1.events],rows=[],baseline=gate.replayPersonas(fixture);
  // Validate the whole committed answer file before allowing its first paid send.
  for(const p of fixture.personas) {
    const packet=phase1.answerPacket.personas.find(r=>r.id===p.id),answer=answers.personas.find(r=>r.id===p.id);
    const questions=packet.section.questions,choices=questions.filter(q=>q.type==='choice');
    if(!answer.section_answers || Object.keys(answer.section_answers).length!==choices.length || choices.some(q=>!choiceAnswer(q,answer.section_answers[q.id])) ||
      !validWritten(answer.written,questions,answer.section_answers) || questions.some(q=>(q.type==='written'||choiceAnswer(q,answer.section_answers[q.id])?.includes('other'))&&!answer.written?.[q.id]?.trim())) throw Error(`Invalid committed section answers: ${p.id}`);
  }
  for(const p of fixture.personas) {
    const packet=phase1.answerPacket.personas.find(r=>r.id===p.id), answer=answers.personas.find(r=>r.id===p.id);
    await pace();
    const response=await createReasonHandler({store,mode:'ai',gemini:observedProvider(gemini,budget,'reason',p.id,events),log:responseLog(budget,events,'reason',p.id)})(request({ai_session_id:packet.ai_session_id,section_answers:answer.section_answers,written:answer.written}));
    if(response.status!==200)throw Error(`Reason handler HTTP ${response.status} for ${p.id}`);
    const row=await store.getAiSession(packet.ai_session_id);
    const relevant=events.filter(e=>e.id===p.id && e.phase==='reason');
    const valid=row.reason_source==='ai' && !relevant.some(e=>e.event==='note_fallback'||(['adjustment_dropped','extra_course_dropped'].includes(e.event)&&!['zero','others_wish'].includes(e.reason)));
    const aiOn=row.ranking.map(c=>c.id);
    rows.push({id:p.id,expected:baseline.find(r=>r.id===p.id).expected,aiOff:baseline.find(r=>r.id===p.id).actual,aiOn,valid,
      actual:aiOn,real:scoreSection(row,row.section_answers,row.adjustments,gate.membershipCatalog(CATALOG)).map(c=>c.id),
      flipped:scoreSection(row,row.section_answers,row.adjustments,gate.flippedCatalog(CATALOG)).map(c=>c.id),
      generateSource:row.source,reasonSource:row.reason_source,generateFallback:row.fallback_reason,reasonFallback:row.reason_fallback_reason,
      generateLatencyMs:row.generate_latency_ms,reasonLatencyMs:row.reason_latency_ms,section:packet.section,session:row});
    await onCheckpoint({rows,events,sessions:store.snapshot()});
  }
  const phases={
    generate:phaseMetrics(rows.map(r=>({id:r.id,valid:r.generateSource==='ai',latency:r.generateLatencyMs,fallback:r.generateFallback})),budget.state.sends,'generate'),
    reason:phaseMetrics(rows.map(r=>({id:r.id,valid:r.valid,latency:r.reasonLatencyMs,fallback:r.reasonFallback})),budget.state.sends,'reason')
  };
  const p95=phases.generate.p95Ms,validPercent=Math.min(phases.generate.validPercent,phases.reason.validPercent);
  const rankings=gate.gradeRankings(rows);
  const calls=budget.state.sends.filter(s=>s.phase!=='probe');
  const retries=calls.length-new Set(calls.map(s=>s.phase+':'+s.id)).size;
  const outage=calls.length>0&&calls.every(s=>s.status===503);
  const twoPick=checkTwoPicks(rows);
  return {rows,events,validPercent,p95GenerationMs:p95,generationMeasuredCount:phases.generate.measuredCount,phases,retries,costInr:budget.cost,rankings,twoPick,outage,
    costPerStudent:studentCosts(fixture.personas,budget.state.sends),
    passed:phases.generate.passed&&phases.reason.passed&&rankings.passed&&twoPick.passed&&budget.cost<=budget.state.limit&&!outage};
}

// Observe the real scoring seam: a two-pick result must stay between the two
// corresponding one-pick scores. Same maxima and other answers in every replay.
export function checkTwoPicks(rows) {
  let pairs=0; const failures=[];
  for(const r of rows) for(const q of r.session.questions.questions.filter(q=>q.type==='choice')) {
    const score=ids=>scoreSection({...r.session,reason_source:'fallback'}, {...r.session.section_answers,[q.id]:ids},[]);
    for(let i=0;i<q.options.length;i++) for(let j=i+1;j<q.options.length;j++) {
      const a=score([q.options[i].id]),b=score([q.options[j].id]),both=score([q.options[i].id,q.options[j].id]);pairs++;
      if(both.some(c=>c.pct>Math.max(a.find(x=>x.id===c.id).pct,b.find(x=>x.id===c.id).pct)+.001))failures.push({id:r.id,question:q.id});
    }
  }
  return {passed:failures.length===0,pairs,failures};
}

export function randomSeed(seed) {
  let n=parseInt(hashOutputs(seed).slice(0,8),16);
  return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
}
export const shuffle=(items,random)=>{const out=[...items];for(let i=out.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;};
export function makePackets({fixture,phase1,result,seed}) {
  const outputHash=hashOutputs({fixtureHash:phase1.fixtureHash,packetHash:phase1.packetHash,rows:result.rows});
  const random=randomSeed(seed),mapping=[];
  const blind={outputHash,instructions:'Write verdict A, B, or tie and a reason per persona before opening the separate key. Report only; no gate.',personas:result.rows.map(row=>{
    const p=fixture.personas.find(p=>p.id===row.id), onFirst=random()<.5;
    mapping.push({id:p.id,A:onFirst?'AI-on':'AI-off',B:onFirst?'AI-off':'AI-on'});
    return {...publicPersona(p),A:(onFirst?row.aiOn:row.aiOff).slice(0,3),B:(onFirst?row.aiOff:row.aiOn).slice(0,3)};
  })};
  const judge={outputHash,instructions:'Claude Haiku 5.5: reason first then binary pass for separation (at least one question distinguishes close Courses) and relatability (every question fits Class 11–12 life). Judge each separately. Return {outputHash,grades:[{id,separation:{reason,pass},relatability:{reason,pass}}]}. Do not read expectations or grading keys.',personas:result.rows.map(row=>({id:row.id,profile:fixture.personas.find(p=>p.id===row.id).profile,courses:shuffle(row.session.candidates.map(c=>({id:c.id,description:CATALOG.courses[c.id].name})),random),section:row.session.questions,source:row.generateSource}))};
  const selected=fixture.personas.filter((p,i,a)=>a.findIndex(q=>q.subject_group===p.subject_group)===i).map(p=>p.id);
  const owner={outputHash,instructions:'Owner independently grades these five sections, reason then pass for both criteria. >=4/5 agreement per criterion calibrates the judge. If advisory, record explicit decision PASS or STOP after considering grades; no automatic acceptance.',grades:selected.map(id=>({id,section:result.rows.find(r=>r.id===id).section,separation:{reason:'',pass:null},relatability:{reason:'',pass:null}}))};
  const table='Persona | AI-off top 3 | hit | AI-on top 3 | hit\n'+result.rows.map(r=>`${r.id} | ${r.aiOff.slice(0,3).join(',')} | ${r.aiOff.slice(0,3).includes(r.expected[0])} | ${r.aiOn.slice(0,3).join(',')} | ${r.aiOn.slice(0,3).includes(r.expected[0])}`).join('\n');
  return {outputHash,blind,key:{outputHash,seed,mapping},judge,owner,table};
}

export const hashOutputs = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function gradeJudge({ids, outputHash, judgements, owner}) {
  const stop = reason => ({passed:false,result:'STOP',reason});
  const valid = grade => grade && ['separation','relatability'].every(k =>
    typeof grade[k]?.reason === 'string' && grade[k].reason.trim() && typeof grade[k].pass === 'boolean');
  if (!judgements) return stop('Missing judgements.json');
  if (judgements.outputHash !== outputHash) return stop('Stale judge hash');
  if (!Array.isArray(judgements.grades) || judgements.grades.length !== 15 ||
    new Set(judgements.grades.map(g=>g.id)).size !== 15 || judgements.grades.some(g=>!ids.includes(g.id)||!valid(g))) return stop('Invalid judge grades');
  if (!owner || owner.outputHash !== outputHash || !Array.isArray(owner.grades) || owner.grades.length !== 5 ||
    new Set(owner.grades.map(g=>g.id)).size !== 5 || owner.grades.some(g=>!ids.includes(g.id)||!valid(g))) return stop('Five hash-bound owner grades required; judge advisory');
  const matches = Object.fromEntries(['separation','relatability'].map(k=>[k,owner.grades.filter(g=>judgements.grades.find(j=>j.id===g.id)[k].pass===g[k].pass).length]));
  const calibrated = Object.values(matches).every(n=>n>=4);
  const both = judgements.grades.filter(g=>g.separation.pass && g.relatability.pass).length;
  const passed = calibrated ? both >= 12 : owner.decision === 'PASS';
  return {passed,result:passed?'PASS':'STOP',calibrated,matches,both,reason:calibrated?'Both criteria required on >=12/15':'Judge advisory; explicit owner decision required'};
}
