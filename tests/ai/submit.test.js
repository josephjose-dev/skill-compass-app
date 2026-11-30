const { randomUUID } = require('node:crypto');
const test=require('node:test');const assert=require('node:assert/strict');const {payload,request,fakeStore}=require('./fixtures.js');
test('submit links a reasoned AI session and derives ranking from its stored section, ignoring forged client rankings',async()=>{
 const {createGenerateSectionHandler}=await import('../../netlify/functions/generate-section.mjs');const {createReasonHandler}=await import('../../netlify/functions/reason.mjs');const {createSubmitHandler}=await import('../../netlify/functions/submit.mjs');
 const ai=fakeStore(),{createMemoryStore}=await import('../../netlify/functions/lib/db.mjs');const store={...createMemoryStore(),...ai};
 const fixed={...payload(),school_code:'101'},generated=await (await createGenerateSectionHandler({store})(request(fixed))).json();
 const row=await store.getAiSession(generated.ai_session_id);const choices=Object.fromEntries(row.questions.questions.filter(q=>q.type==='choice').map(q=>[q.id,q.options[0].id]));
 const result=await (await createReasonHandler({store})(request({ai_session_id:row.session_id,section_answers:choices,written:{N7:'I made a game'}}))).json();
 const body={school_code:'101',submission_key:randomUUID(),source:'dry_run',grade:12,stream_group:'math',quiz_version:'2',question_set_id:'fixed-v2',answers:{activities:fixed.ratings,tie_answers:fixed.answers,field_pick:row.fixed_context.field_pick},ai_session_id:row.session_id,det_ranking:[{id:'med',pct:100}],final_top3:[{id:'med',pct:100}]};
 const handler=createSubmitHandler({store});
 const response=await handler(request(body));assert.equal(response.status,201);
 const saved=await store.getResponse((await response.json()).report_id);
 assert.equal(saved.session_id,row.session_id);assert.deepEqual(saved.final_top3,result.ranking.slice(0,3));assert.deepEqual(saved.ai_answers,Object.fromEntries(Object.entries(choices).map(([id, option]) => [id, [option]])));
 assert.deepEqual(saved.ai_questions,row.questions);assert.deepEqual(saved.det_ranking,result.ranking); // Fallback now explicitly contributes zero.
 assert.equal((await handler(request({...body,stream_group:'commerce'}))).status,400);
 assert.equal((await handler(request({...body,answers:{...body.answers,activities:{...fixed.ratings,m_code:3}}}))).status,409);
 assert.equal((await handler(request({...body,ai_session_id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'}))).status,404);
 assert.equal((await handler(request({...body,w:{med:40}}))).status,400);
});
