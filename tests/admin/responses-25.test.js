const test = require('node:test');
const assert = require('node:assert/strict');
const now = () => Date.parse('2026-10-11T12:00:00Z');
const sid = '11111111-1111-4111-8111-111111111111';
const claims = { sub: 'owner', email: 'owner@example.invalid', aal: 'aal2',
  session_id: sid, iat: now()/1000 - 10, exp: now()/1000 + 3600 };
async function fixture() {
  const { createAdminHandler } = await import('../../netlify/functions/admin-api.mjs');
  const rows = [
    { report_id:'0001-101', source:'real', school_code:'101', grade:12,
      created_at:'2026-10-11T10:00:00Z', session_id:sid, override:{accepted:false},
      plans:{years:'3',where:'near_home',district:'kottayam'},
      answers:{activities:{code:3},tie_answers:{Q1:'other'},field_pick:'tech'} },
    { report_id:'0002-101', source:'real', school_code:'101', grade:11,
      created_at:'2026-10-11T11:00:00Z', override:{accepted:true} },
    ...['900','999','TEST-AAA'].map(code => ({report_id:'0001-'+code,
      source:'real', school_code:code, created_at:'2026-10-11T09:00:00Z'}))
  ];
  const session = {session_id:sid, pick:{course_id:'bca',quote:'student words'},
    labels:{W1:'injection'}, questions:{written:[{id:'W1',question:'Write something'}]},
    written:{W1:'<img src=x onerror=alert(1)>'}};
  const audits = [];
  const store = {
    isAdmin:async()=>true, getSessionFirstSeen:async()=>new Date(now()).toISOString(),
    recordAudit:async row=>audits.push(row), listJourneys:async()=>structuredClone(rows),
    getJourney:async id=>structuredClone(rows.find(row=>row.report_id===id)||null),
    getAiPicks:async()=>[session], getAiSessions:async()=>[session],
    getAiSession:async()=>session, getQuestionSet:async()=>null
  };
  const handler = createAdminHandler({store,verifyToken:async()=>claims,now});
  const call = query => handler(new Request('https://fixture.invalid/admin-api?'+query,
    {headers:{Authorization:'Bearer fixture'}}));
  return {call, store, audits};
}
test('AI pick and Honesty filters use the linked stored session, independently of legacy override', async()=>{
  const {call} = await fixture();
  for (const [filter,expected] of [
    ['ai_pick=true',['0001-101']], ['ai_pick=false',['0002-101']],
    ['honesty_flag=true',['0001-101']], ['honesty_flag=injection',['0001-101']],
    ['honesty_flag=false',['0002-101']]
  ]) {
    const response = await call('op=list&'+filter);
    assert.equal(response.status,200,filter);
    assert.deepEqual((await response.json()).rows.map(row=>row.report_id),expected,filter);
  }
  assert.equal((await call('op=list&ai_pick=yes')).status,400);
});
test('each successful, missing and denied-by-source detail is audited and audit failure withholds data', async()=>{
  const {call,store,audits} = await fixture();
  for (const [id,source,status] of [
    ['0001-101','real',200],['missing','real',404],['0001-900','real',404],
    ['0001-900','all',200],['0001-999','all',200],['0001-TEST-AAA','all',200]
  ]) {
    const response = await call(`op=detail&report_id=${id}&source=${source}`);
    assert.equal(response.status,status);
    assert.equal(audits.at(-1).action,'detail');
    assert.equal(audits.at(-1).detail.report_id,id);
    assert.equal(audits.at(-1).detail.status,status);
    if(status===200) assert.equal((await response.json()).testData,source==='all');
  }
  store.recordAudit = async()=>{throw new Error('private storage error');};
  const response = await call('op=detail&report_id=0001-101');
  assert.equal(response.status,503);
  assert.deepEqual(await response.json(),{error:'Admin service unavailable'});
});
test('Honesty filter batches session IDs and inspects only otherwise-matching Responses',async()=>{
  const {call,store} = await fixture();
  const rows = Array.from({length:121},(_,i)=>({report_id:'P-'+i,source:'real',school_code:'101',
    created_at:'2026-10-11T10:00:00Z',session_id:`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`}));
  rows.push({report_id:'other-school',source:'real',school_code:'102',
    created_at:'2026-10-11T10:00:00Z',session_id:'22222222-2222-4222-8222-222222222222'});
  store.listJourneys=async()=>rows;
  store.getAiSessions=async ids=>{
    assert.ok(ids.length<=100,'bounded summary REST query');
    assert.ok(!ids.includes('22222222-2222-4222-8222-222222222222'),'other School not needed');
    return ids.map(id=>({session_id:id,labels:{W1:'vague'}}));
  };
  const response=await call('op=list&school=101&honesty_flag=true');
  assert.equal(response.status,200);
  const body=await response.json();
  assert.equal(body.total,121);
  assert.equal(body.rows.length,50);
});

test('list excludes plans and fixed answers while detail preserves the whole journey',async()=>{
  const {call}=await fixture();
  const list=await (await call('op=list')).json();
  for(const row of list.rows) {
    assert.equal(Object.hasOwn(row,'plans'),false,'district is detail-only');
    assert.equal(Object.hasOwn(row,'answers'),false,'fixed answers are detail-only');
  }
  const {row}=await (await call('op=detail&report_id=0001-101')).json();
  assert.deepEqual(row.plans,{years:'3',where:'near_home',district:'kottayam'});
  assert.deepEqual(row.answers,{activities:{code:3},tie_answers:{Q1:'other'},field_pick:'tech'});
});

// Ticket #42: the Response detail says how many personalised questions the student was asked.
test('detail reports the number of personalised questions asked, closing questions excluded, from the stored section', async()=>{
  const {personalisedCount} = await import('../../assets/admin/admin-policy.mjs');
  const q = id => ({id, type:'choice'});
  assert.equal(personalisedCount({questions:[q('N1'),q('N2'),q('N3'),q('N7'),q('N0'),q('N8')]}), 4);
  assert.equal(personalisedCount({questions:[...Array.from({length:10},(_, i)=>q('Nb'+i)),q('N0'),q('N8')]}), 10);
  assert.equal(personalisedCount(null), null);
  assert.equal(personalisedCount({questions:'x'}), null);
  const {call, store} = await fixture();
  const session = await store.getAiSession();
  session.questions = {id:'personalised', questions:[q('N1'),q('N2'),q('N3'),q('N7'),q('Nb2c1'),q('Nb2c2'),q('N0'),q('N8')]};
  const body = await (await call('op=detail&report_id=0001-101&source=real')).json();
  assert.equal(body.row.ai_session.personalised_count, 6);
  const sourceText = require('node:fs').readFileSync(require('node:path').join(__dirname,'../../assets/admin/responses.mjs'),'utf8');
  assert.match(sourceText, /Personalised questions asked/);
});
