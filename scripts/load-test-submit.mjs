// DEPRECATED: pre-HANDOFF-21 School/Report ID contract; do not use for current pilot proof.
// Use tests/supabase/pilot-proof.test.js for Q-024 numeric Schools and submission keys.
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createSupabaseStore } from '../netlify/functions/lib/db.mjs';

export function summarize(results, persistedIds) {
  const accepted = results.filter(r => r.status === 201);
  const ids = accepted.map(r => r.report_id);
  const validIds = ids.filter(id => typeof id === 'string' && /^SC-[A-Z0-9-]+-[0123456789ABCDEFGHJKMNPQRSTVWXYZ]{4}$/.test(id));
  const persisted = new Set(persistedIds);
  const timings = accepted.map(r => r.ms).sort((a,b) => a-b);
  const report = { attempted:results.length, accepted201:accepted.length, throttled429:results.filter(r=>r.status===429).length,
    server5xx:results.filter(r=>r.status>=500&&r.status<=599).length, networkErrors:results.filter(r=>r.status===0).length,
    otherStatuses:results.filter(r=>r.status!==201&&r.status!==429&&r.status!==0&&!(r.status>=500&&r.status<=599)).length,
    successP95Ms:timings.length ? timings[Math.ceil(timings.length*.95)-1] : null,
    persisted: persistedIds.length, lost:ids.filter(id=>!persisted.has(id)).length,
    unexpectedRows:persistedIds.filter(id=>!ids.includes(id)).length, duplicateIds:ids.length-new Set(ids).size,
    invalidIds:ids.length-validIds.length };
  report.pass = accepted.length>0 && report.server5xx===0 && report.networkErrors===0 && report.otherStatuses===0 && report.lost===0 && report.unexpectedRows===0 && report.duplicateIds===0 && report.invalidIds===0 && report.successP95Ms<2000;
  return report;
}

const pause = ms => new Promise(resolve=>setTimeout(resolve,Math.max(0,ms)));
export async function runLoad({ endpoint='http://localhost:8990/.netlify/functions/submit', store=createSupabaseStore(), fetchImpl=fetch } = {}) {
  if (process.env.SUPABASE_ENV!=='DEV' || new URL(process.env.SUPABASE_URL).hostname!=='your-project-ref.supabase.co') throw new Error('Approved DEV required');
  const target=new URL(endpoint);
  if (!['localhost','127.0.0.1','[::1]'].includes(target.hostname) || target.protocol!=='http:') throw new Error('Local netlify dev endpoint required');
  const code=`LOAD-${randomUUID().slice(0,8).toUpperCase()}`;
  const payload={school_code:code,source:'synthetic',grade:12,stream_group:'math',quiz_version:'2',question_set_id:'issue-10-load',
    answers:{activities:{m_code:3,m_security:0,m_machines:0,m_maths:3,m_travel:0,m_design:0,m_chem:0,m_money:0,m_runbiz:0,m_people:0},tie_answers:{T1:'T1_aiml',T2:'T2_data'},field_pick:null}};
  await store.putSchool({code,name:'Synthetic load fixture',active:true});
  const all=[];
  async function send() {
    const start=performance.now();
    try {
      const response=await fetchImpl(target,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(20000)});
      const body=await response.json().catch(()=>({}));
      return {status:response.status,report_id:body.report_id,ms:performance.now()-start};
    } catch { return {status:0,ms:performance.now()-start}; }
  }
  const phases=[];
  try {
    for(const [name,count,duration] of [['burst',200,0],['paced',1000,120000]]) {
      const start=performance.now();
      const pending=[];
      for(let i=0;i<count;i++) {
        if(duration) await pause(start+duration*i/count-performance.now());
        pending.push(send());
      }
      const results=await Promise.all(pending);
      if(duration) await pause(start+duration-performance.now());
      all.push(...results);
      const rows=(await store.listResponses()).filter(row=>row.school_code===code);
      const phaseIds=new Set(results.filter(r=>r.status===201).map(r=>r.report_id));
      const persistedIds=rows.filter(row=>phaseIds.has(row.report_id)).map(row=>row.report_id);
      const phase={phase:name,durationMs:performance.now()-start,...summarize(results,persistedIds)};
      phases.push(phase); console.log(JSON.stringify(phase));
    }
    const rows=(await store.listResponses()).filter(row=>row.school_code===code);
    const report={school:code,storedSource:'synthetic',sharedIpLimitPerMinute:30,phases,overall:summarize(all,rows.map(row=>row.report_id))};
    console.log(JSON.stringify(report));
    return report;
  } finally {
    // Scope cleanup to this run, including writes whose HTTP response was lost.
    const rows=(await store.listResponses()).filter(row=>row.school_code===code);
    for(const row of rows) await store.deleteResponse(row.report_id);
    await store.deleteSchool(code);
  }
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  runLoad({endpoint:process.argv[2]}).then(r=>{if(!r.overall.pass)process.exitCode=1;}).catch(()=>{console.error('DEV load test failed; check local runtime and DEV configuration.');process.exitCode=1;});
}
