import {readFileSync,writeFileSync,existsSync,mkdirSync,readdirSync,renameSync} from 'node:fs';
import {resolve,relative,join,isAbsolute} from 'node:path';
import {execFileSync} from 'node:child_process';
import {parseEnv} from 'node:util';
import gate from './eval-gate.js';
import {createGemini,boundedProvider} from '../netlify/functions/lib/gemini.mjs';
import {MODEL_ID} from '../netlify/functions/lib/aiConfig.mjs';
import {createDailyCallBudget} from './ai-eval.mjs';
import {freeTierEvidence,generatePhase,reasonPhase,makePackets,hashOutputs,createRunBudget,observedProvider,gradeJudge,createPacer,phaseMetrics,studentCosts,flowTrace,summariseRecheck} from './ai-gate.mjs';

let prefix='handoffs/evidence/HANDOFF-28-issue-34b-';
const file=name=>resolve(prefix+name+'.txt');
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const write=(path,value)=>writeFileSync(path,JSON.stringify(value,null,2)+'\n');
const optional=path=>path&&existsSync(path)?read(path):undefined;
const fixturePath=resolve('tests/ai/personas-2026-10-12.json');

export function gradeJudgeFiles({ids,outputHash,judgeFile,ownerFile}) {
  return gradeJudge({ids,outputHash,judgements:optional(judgeFile),owner:optional(ownerFile)});
}

function runtimeSources() {
  return ['catalog.js','school-text.js','school-plans.js','scoring.js','bvm-offerings.js','school-contract.js','course-links.js','note-text.js',
    'netlify/functions/generate-section.mjs','netlify/functions/reason.mjs','scripts/ai-gate.mjs','scripts/ai-gate-cli.mjs','scripts/eval-gate.js',
    ...readdirSync('netlify/functions/lib').filter(f=>f.endsWith('.mjs')).sort().map(f=>'netlify/functions/lib/'+f),
    ...readdirSync('data/ai').sort().map(f=>'data/ai/'+f)];
}
// Bind subsequent phases and offline verification to the exact runtime sources.
export function runtimeHash() {
  return hashOutputs(runtimeSources().map(path=>[path,hashOutputs(readFileSync(path,'utf8'))]));
}
// Phase 1 served static Fallback sections, so generate-path fixes (prompt, provider schema, error capture,
// the gate scripts) cannot change what Phase 2 reasons about. Anything on the reason or scoring path may not move.
// The rebind is explicit (--rebind-phase1 <commit>) and recorded in the Phase 2 state.
const GENERATE_PATH_SOURCES=new Set(['netlify/functions/lib/aiPrompt.mjs','netlify/functions/lib/aiSchema.mjs','netlify/functions/lib/gemini.mjs',
  'netlify/functions/generate-section.mjs','scripts/ai-gate.mjs','scripts/ai-gate-cli.mjs']);
// A reason re-run (--rerun-reason) is the mirror case: the reason path may change, but nothing that
// produced the served sections or the scoring may.
const REASON_PATH_SOURCES=new Set(['netlify/functions/reason.mjs','netlify/functions/lib/noteTemplate.mjs','netlify/functions/lib/aiPrompt.mjs',
  'netlify/functions/lib/gemini.mjs','scripts/ai-gate.mjs','scripts/ai-gate-cli.mjs']);
export function rebindPhase1(changedFiles,{rerun=false}={}) {
  const allowed=rerun?REASON_PATH_SOURCES:GENERATE_PATH_SOURCES;
  const outside=changedFiles.filter(f=>!allowed.has(f));
  return {ok:outside.length===0,outside};
}
// The Phase 1 ledger must be an unchanged prefix of the persistent ledger; earlier reason sends are
// relabelled, never deleted, so the cap and total spend keep counting them.
export function ledgerHasPhase1Prefix(phase1Budget,state) {
  return phase1Budget.limit===state.limit && hashOutputs(state.sends.slice(0,phase1Budget.sends.length))===hashOutputs(phase1Budget.sends);
}
export function archiveReasonSends(state) {
  for(const s of state.sends)if(s.phase==='reason')s.phase='reason-run1';
}
function changedSources(ref) {
  const sources=runtimeSources(),git=args=>execFileSync('git',args,{encoding:'utf8'}).split('\n').map(f=>f.trim().replaceAll('\\','/')).filter(Boolean);
  return [...new Set([...git(['diff','--name-only',ref,'--',...sources]),...git(['ls-files','--others','--exclude-standard','--',...sources])])].sort();
}

export async function retestKey({gemini,budget,events,sleep=ms=>new Promise(r=>setTimeout(r,ms)),onProgress=()=>{},pace=async()=>{},attempts=4,noRetry=false}) {
  const body={contents:[{role:'user',parts:[{text:'Reply with OK only.'}]}],generationConfig:{maxOutputTokens:16,thinkingConfig:{thinkingLevel:'LOW'}}};
  for(let attempt=0;attempt<attempts;attempt++) {
    try {
      await pace();
      await boundedProvider(observedProvider(gemini,budget,'probe',String(attempt),events),body,12000,noRetry?{onRetry:()=>false}:undefined);
      onProgress(`Key re-test: accepted (probe ${attempt+1})`);return {passed:true,outage:false,probeOutputAccepted:true};
    } catch {
      const last=budget.state.sends.at(-1);
      onProgress(`Key re-test: HTTP ${last?.status ?? 'unavailable'} (probe ${attempt+1})`);
      if(last?.status===200 && last.modelVersion) {
        onProgress('Key authenticated; probe output unusable, continuing full generation test');
        return {passed:true,outage:false,probeOutputAccepted:false,reason:'Authenticated HTTP 200 with unusable tiny probe output; retain unknown reservation'};
      }
      if(![429,503].includes(last?.status)) return {passed:false,outage:false,reason:'Key re-test failed; no persona calls'};
      if(attempt<attempts-1) {
        onProgress('Provider overload; waiting about ten minutes before re-test');
        for(let minute=0;minute<10;minute++){await sleep(60000);onProgress(`Re-test wait ${minute+1}/10 minutes`);}
      }
    }
  }
  return {passed:false,outage:budget.state.sends.filter(s=>s.phase==='probe').every(s=>[429,503].includes(s.status)),reason:attempts===1?'Single key probe refused (HTTP '+(budget.state.sends.at(-1)?.status??'none')+'); no further sends':'Provider outage: key re-test still 429/503 after three ten-minute retries'};
}

// Continue only a probe-only run whose parsed HTTP 200 body identifies the model.
// No second practice run, new probe, cost reset, or generated packet replacement.
export function authenticatedProbeContinuation(claim,ledger) {
  return claim?.complete===false && claim.result==='STOP' && ledger?.limit===30 &&
    hashOutputs(claim.budget)===hashOutputs(ledger) && Array.isArray(ledger.sends) && ledger.sends.length>0 &&
    ledger.sends.every(s=>s.phase==='probe') && ledger.sends.at(-1).status===200 && !!ledger.sends.at(-1).modelVersion;
}

function options(argv) {
  const out={};
  for(let i=0;i<argv.length;i++){
    const key=argv[i];
    if(['--live','--verify','--continue-authenticated-probe','--recheck','--probe-only','--rerun-reason'].includes(key)){if(out[key])throw Error('Duplicate option');out[key]=true;}
    else if(['--phase','--env-file','--answers','--judgements','--owner','--min-gap-ms','--rebind-phase1','--run-tag','--daily-call-limit','--daily-call-limit-date','--approved-by'].includes(key)&&argv[i+1]&&!argv[i+1].startsWith('--')){if(out[key])throw Error('Duplicate option');out[key]=argv[++i];}
    else throw Error('Unknown or incomplete gate option');
  }
  if(out['--verify']) {if(out['--live']||out['--phase']||out['--env-file']||out['--answers']||out['--continue-authenticated-probe'])throw Error('Verification is offline');}
  else {
    if(!out['--live'])throw Error('Paid work requires explicit --live');
    if(!['generate','reason'].includes(out['--phase']))throw Error('--phase generate or reason required');
    if(!out['--env-file']||!isAbsolute(out['--env-file']))throw Error('Explicit absolute --env-file required');
    if(out['--continue-authenticated-probe']&&out['--phase']!=='generate')throw Error('Continuation applies only to probe-only generation');
    if(out['--probe-only']&&(out['--phase']!=='generate'||out['--continue-authenticated-probe']||out['--recheck']))throw Error('--probe-only is a single generation-phase probe');
    if(out['--run-tag']&&!/^34[a-z]$/.test(out['--run-tag']))throw Error('Run tag must look like 34c');
    if(out['--daily-call-limit']!==undefined) {
      const n=Number(out['--daily-call-limit']);
      if(!Number.isSafeInteger(n)||n<100||n>200)throw Error('Daily call limit override must be 100 to 200 (hard cap 200)');
      if(!/^\d{4}-\d{2}-\d{2}$/.test(out['--daily-call-limit-date']??''))throw Error('Override needs --daily-call-limit-date YYYY-MM-DD (UTC day it is valid for)');
      if(!out['--approved-by']||out['--approved-by'].length>120)throw Error('Override needs --approved-by "who authorised it"');
    } else if(out['--daily-call-limit-date']||out['--approved-by'])throw Error('--daily-call-limit-date and --approved-by apply only with --daily-call-limit');
    if(out['--recheck']&&(out['--phase']!=='generate'||out['--continue-authenticated-probe']))throw Error('--recheck is a generation-only run');
    if(out['--rebind-phase1']&&out['--phase']!=='reason')throw Error('--rebind-phase1 applies only to the reason phase');
    if(out['--rerun-reason']&&out['--phase']!=='reason')throw Error('--rerun-reason applies only to the reason phase');
    if(out['--phase']==='reason'&&!out['--answers'])throw Error('Committed --answers file required');
  }
  return out;
}

function committedFile(path) {
  const local=relative(process.cwd(),resolve(path)).replaceAll('\\','/');
  if(local.startsWith('../')||isAbsolute(local))throw Error('Answers must be committed in this worktree');
  let committed;
  try {committed=execFileSync('git',['show','HEAD:'+local],{encoding:'utf8',stdio:['ignore','pipe','ignore']});}
  catch {throw Error('Answers file is not committed at HEAD');}
  if(committed!==readFileSync(path,'utf8'))throw Error('Answers file differs from its committed version');
  return JSON.parse(committed);
}

export async function runCli(argv) {
  const opts=options(argv),fixture=read(fixturePath);
  const tag=opts['--run-tag']??'34b';
  prefix='handoffs/evidence/HANDOFF-28-issue-'+tag+'-';
  await gate.validatePersonas(fixture);
  const layer1=gate.gradeRankings(gate.replayPersonas(fixture));
  if(!layer1.passed)throw Error('Layer 1 FAIL; live work refused');
  if(opts['--verify']) {
    const {phase1,result,packets,sourceHash}=read(file('phase2-state'));
    if(sourceHash!==runtimeHash()||phase1.fixtureHash!==hashOutputs(fixture)||packets.outputHash!==makePackets({fixture,phase1,result,seed:phase1.packetHash}).outputHash)throw Error('Stale Layer 2 outputs');
    const judge=gradeJudgeFiles({ids:fixture.personas.map(p=>p.id),outputHash:packets.outputHash,judgeFile:opts['--judgements'],ownerFile:opts['--owner']});
    const passed=result.passed&&judge.passed;
    console.log(`Gate: ${passed?'PASS':'STOP'}; valid ${result.validPercent.toFixed(2)}%; generate ${result.phases.generate.validPercent.toFixed(2)}%, p95 ${result.phases.generate.p95Ms} ms; reason ${result.phases.reason.validPercent.toFixed(2)}%, p95 ${result.phases.reason.p95Ms} ms; judge ${judge.reason}`);
    write(file('gate-result'),{result:passed?'PASS':'STOP',judge,validPercent:result.validPercent,phases:result.phases,p95GenerationMs:result.p95GenerationMs,outputHash:packets.outputHash});
    return passed?0:1;
  }
  const phase=opts['--phase'];
  const minGapMs=opts['--min-gap-ms']===undefined?8000:Number(opts['--min-gap-ms']);
  if(!Number.isFinite(minGapMs)||minGapMs<0)throw Error('Invalid minimum gap');
  const pace=createPacer({minGapMs});
  const recheck=opts['--recheck']===true;
  const stateFile=file(recheck?'recheck-state':phase==='generate'?'phase1-state':'phase2-state');
  const continuing=opts['--continue-authenticated-probe']===true;
  const rerun=opts['--rerun-reason']===true;
  if(existsSync(stateFile)&&!continuing&&!rerun)throw Error('Single practice phase already claimed; refusing rerun');
  if(rerun&&(!existsSync(stateFile)||read(stateFile).complete!==true))throw Error('Re-run needs a completed first reason run');
  if(rerun&&existsSync(file('phase2-state-run1')))throw Error('Reason already re-run once; refusing another');
  if(continuing&&!existsSync(stateFile))throw Error('Continuation requires existing probe claim');
  const claimed=continuing?read(stateFile):null;
  const phase1=phase==='reason'?read(file('phase1-state')):null;
  let rebind=null;
  if(phase1&&phase1.sourceHash!==runtimeHash()) {
    if(!opts['--rebind-phase1'])throw Error('Stale Phase 1 source; --rebind-phase1 <commit> required');
    const changed=changedSources(opts['--rebind-phase1']),check=rebindPhase1(changed,{rerun});
    if(!check.ok)throw Error('Phase 1 rebind refused; changed outside the '+(rerun?'reason':'generate')+' path: '+check.outside.join(', '));
    rebind={baseRef:opts['--rebind-phase1'],from:phase1.sourceHash,to:runtimeHash(),changed};
  }
  if(phase1&&(phase1.fixtureHash!==hashOutputs(fixture)||phase1.complete!==true))throw Error('Stale or incomplete Phase 1');
  const completed1=recheck?read(file('phase1-state')):null;
  if(recheck&&completed1.complete!==true)throw Error('Re-check needs a completed Phase 1 ledger');
  const answers=phase==='reason'?committedFile(opts['--answers']):null;
  if(answers&&answers.packetHash!==phase1.packetHash)throw Error('Stale answers packet hash');
  // No key is copied, printed or included in artifacts. Only native adapter sees it.
  const env=parseEnv(readFileSync(opts['--env-file'],'utf8'));
  if(!env.GEMINI_API_KEY)throw Error('Explicit env file has no GEMINI_API_KEY');
  mkdirSync(resolve('local/data'),{recursive:true});
  const override=opts['--daily-call-limit']===undefined?null:{limit:Number(opts['--daily-call-limit']),limitDate:opts['--daily-call-limit-date'],approvedBy:opts['--approved-by']};
  const daily=createDailyCallBudget({file:resolve('local/data/issue34b-daily-calls.json'),...(override?{limit:override.limit,limitDate:override.limitDate}:{})});
  // Eval-CLI-only; the evidence records who authorised it and the before/after counts.
  const overrideEvidence=override?{...override,scope:'eval CLI only; default stays 100; deployed functions have no such guard',runTag:tag,callsBefore:daily.calls,effectiveLimit:daily.limit,callsAfter:null}:null;
  if(overrideEvidence)write(file('daily-call-override-'+(opts['--probe-only']?'probe':phase)),overrideEvidence);
  const budgetFile=resolve('local/data/issue'+tag+'-run-budget.json');
  try {
    if(phase==='generate'&&!continuing&&!recheck&&existsSync(budgetFile))throw Error('Existing run ledger; refusing a second practice run');
    if((phase==='reason'||continuing||recheck)&&!existsSync(budgetFile))throw Error('Phase 1 budget ledger missing');
    const save=state=>{write(budgetFile+'.tmp',state);renameSync(budgetFile+'.tmp',budgetFile);};
    const budget=createRunBudget({state:phase==='reason'||continuing||recheck?read(budgetFile):undefined,save,beforeTake:()=>daily.take()});
    if(phase1&&(rerun?!ledgerHasPhase1Prefix(phase1.budget,budget.state):hashOutputs(phase1.budget)!==hashOutputs(budget.state)))throw Error('Phase 1 ledger does not match persistent budget');
    if(continuing&&!authenticatedProbeContinuation(claimed,budget.state))throw Error('Unsafe or stale probe continuation');
    if(rerun){renameSync(stateFile,file('phase2-state-run1'));archiveReasonSends(budget.state);budget.checkpoint();}
    if(!continuing)writeFileSync(stateFile,JSON.stringify({complete:false,result:'STOP',sourceHash:runtimeHash()})+'\n',{flag:'wx'});
    const gemini=createGemini({key:env.GEMINI_API_KEY,minGapMs,onSend:pace.markSent});
    if(recheck) {
      // Generation only: no probe, no packet or flow-trace replacement, own ledger phase. Stops before the cap.
      const out=await generatePhase({fixture,gemini,budget,pace,phaseName:'recheck',stopAtCap:true,onCheckpoint:state=>write(stateFile,{...state,complete:false,result:'STOP',budget:budget.state})});
      const summary=summariseRecheck({fixture,out,sends:budget.state.sends});
      write(stateFile,{...out,minGapMs,sourceHash:runtimeHash(),complete:true,summary});
      write(file('recheck-result'),{label:'generation re-check',priorPhase1:{validPercent:0,rejection:'question_id/questions[0].id x2'},...summary,limitInr:30,ledgerInr:budget.cost});
      console.log(`Re-check: ${summary.valid}/${summary.sent} valid (${summary.validPercent.toFixed(2)}%); not run ${summary.notRun}; rejections ${JSON.stringify(summary.rejections)}; HTTP ${JSON.stringify(summary.http)}; ledger INR ${budget.cost.toFixed(4)} / 30`);
      return 0;
    }
    if(opts['--probe-only']) {
      // Exactly one send: no native retry, no waiting. A free-tier quota identity ends the run.
      const events=[];
      const probe=await retestKey({gemini,budget,events,pace,onProgress:console.log,attempts:1,noRetry:true});
      const identity=freeTierEvidence(budget.state.sends);
      write(file('key-retest'),{model:MODEL_ID,probe,events,sends:budget.state.sends,freeTierEvidence:identity,costInr:budget.cost,result:probe.passed&&!identity.length?'PASS':'STOP'});
      write(stateFile,{complete:false,result:'STOP',sourceHash:runtimeHash(),probe,budget:budget.state});
      const last=budget.state.sends.at(-1);
      const quota=(last?.providerError?.details??[]).filter(d=>d.type==='QuotaFailure').flatMap(d=>d.violations.map(v=>({quotaMetric:v.quotaMetric,quotaId:v.quotaId,quotaValue:v.quotaValue})));
      console.log(`Probe: HTTP ${last?.status}; modelVersion ${last?.modelVersion}; quota identity ${JSON.stringify(quota)}; free-tier evidence ${identity.length}`);
      return probe.passed&&!identity.length?0:1;
    }
    if(phase==='generate') {
      const events=[];
      const probe=continuing?{passed:true,outage:false,probeOutputAccepted:false,continued:true,reason:'Existing authenticated probe retained; no additional probe'}:await retestKey({gemini,budget,events,pace,onProgress:console.log});
      if(!continuing)write(file('key-retest'),{model:MODEL_ID,probe,events,sends:budget.state.sends,costInr:budget.cost,result:probe.passed?'PASS':'STOP'});
      if(!probe.passed){write(stateFile,{complete:false,result:'STOP',sourceHash:runtimeHash(),probe,budget:budget.state});console.log(`STOP: ${probe.reason}`);return 1;}
      const output=await generatePhase({fixture,gemini,budget,pace,onCheckpoint:state=>write(stateFile,{...state,complete:false,result:'STOP',budget:budget.state})});
      Object.assign(output,{minGapMs,probeContinuation:continuing,sourceHash:runtimeHash(),complete:true,result:'STOP',awaiting:'Coordinator Haiku answers; no final quality PASS yet'});
      write(stateFile,output);
      write(file('questions'),{packetHash:output.packetHash,...output.answerPacket});
      const generate=phaseMetrics(output.sessions.map((s,i)=>({id:fixture.personas[i].id,valid:s.source==='ai',latency:s.generate_latency_ms,fallback:s.fallback_reason})),budget.state.sends,'generate');
      writeFileSync(resolve('handoffs/evidence/HANDOFF-28-issue-34-flow-trace.md'),flowTrace({fixture,phase1:output}));
      write(file('cost-per-student'),studentCosts(fixture.personas,budget.state.sends));
      const ai=output.sessions.filter(s=>s.source==='ai').length;
      write(file('phase1-result'),{result:'STOP',awaiting:output.awaiting,aiSections:ai,total:15,generate,reason:{status:'pending',total:15},limitInr:30,costInr:budget.cost,sends:budget.state.sends.length,packetHash:output.packetHash});
      console.log(`Phase 1 saved: ${ai}/15 AI sections; INR ${budget.cost.toFixed(4)} accounted; STOP awaiting coordinator answers. Packet: ${file('questions')}`);
      return 0;
    }
    const result=await reasonPhase({fixture,phase1,answers,gemini,budget,pace,onCheckpoint:state=>write(stateFile,{...state,complete:false,result:'STOP',budget:budget.state})});
    writeFileSync(resolve('handoffs/evidence/HANDOFF-28-issue-34-flow-trace.md'),flowTrace({fixture,phase1,result}));
    write(file('cost-per-student'),result.costPerStudent);
    const packets=makePackets({fixture,phase1,result,seed:phase1.packetHash});
    write(stateFile,{complete:true,sourceHash:runtimeHash(),rebind,rerun:rerun?{of:'phase2-state-run1'}:null,phase1,result,packets,budget:budget.state});
    for(const name of ['blind','key','judge','owner'])write(file(name==='key'?'blind-key':name+'-packet'),packets[name]);
    const first=result.events.find(e=>e.event==='invalid_output_diagnosis');
    write(file('diagnosis-live'),{firstInvalidOutput:first||null,reason:first?'See bounded stage/finish reason; no raw provider text retained':'No invalid_output observed; no invented cause'});
    const summary=`Layer 2: ${result.passed?'PASS':'STOP'}\nValid: ${result.validPercent.toFixed(2)}% (>=90%)\nGenerate: ${result.phases.generate.validPercent.toFixed(2)}% valid; p95 ${result.phases.generate.p95Ms} ms; retries ${result.phases.generate.retries}\nReason: ${result.phases.reason.validPercent.toFixed(2)}% valid; p95 ${result.phases.reason.p95Ms} ms; retries ${result.phases.reason.retries}\nRetries: ${result.retries}\nAccounted INR: ${result.costInr.toFixed(4)} / 30 (both phases and probes; unknown usage retains reservation)\nHit: ${result.rankings.hits}/15; concentration failures: ${JSON.stringify(result.rankings.concentrated)}; neutrality failures: ${JSON.stringify(result.rankings.changed)}\nTwo-pick invariant: ${result.twoPick.passed?'PASS':'FAIL'} (${result.twoPick.pairs} pairs)\nProvider outage: ${result.outage}\nLayer 3: STOP — awaiting Haiku judge and five owner grades\n\n${packets.table}\n`;
    writeFileSync(file('live-table'),summary);
    console.log(summary);return 0;
  } finally {if(overrideEvidence){overrideEvidence.callsAfter=daily.calls;write(file('daily-call-override-'+(opts['--probe-only']?'probe':phase)),overrideEvidence);}daily.close();}
}
