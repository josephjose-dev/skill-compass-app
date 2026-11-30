const test=require('node:test');const assert=require('node:assert/strict');const Scoring=require('../../scoring.js');const CATALOG=require('../../catalog.js');
test('dynamic choices add selected points and the question maximum to the scoring numerator and denominator',()=>{
 const cat={...CATALOG,courses:null,COURSES:[{id:'alpha',field:'tech',eligibleGroups:['math'],activityW:{x:1}}],ACTIVITY_SETS:{math:['x']},TIEBREAKERS:{tech:[{id:'Q',question:'Pick a task',options:[{id:'Qa',text:'First',w:{alpha:3}},{id:'Qb',text:'Second',w:{alpha:1}}]}]},FIELD_JOINS:{},JOIN_OPTIONS:{},SCORING:{...CATALOG.SCORING,W1:0.6}};
 const session=Scoring.createSession('math',cat);session.rate('x',1);session.answer('Q','Qb');
 assert.equal(session.result()[0].pct,33);
 session.addDynamicAnswers([{questionId:'N1',optionId:'N1a',w:{alpha:3},max:{alpha:3}}]);
 assert.equal(session.result()[0].pct,47);assert.equal(session.result()[0].tiePts,4);
 session.addDynamicAnswers([{questionId:'N1',optionId:'other',w:{},max:{alpha:3}}]);
 assert.equal(session.result()[0].pct,27);assert.equal(session.result()[0].tiePts,1);
});
test('empty dynamic answers preserve every existing ranking byte for byte for all Subject groups',()=>{
 for(const {id} of CATALOG.SUBJECT_GROUPS){const s=Scoring.createSession(id);s.activities().forEach(a=>s.rate(a,2));const before=JSON.stringify(s.result());s.addDynamicAnswers([]);assert.equal(JSON.stringify(s.result()),before);}
});
test('reason re-scores choices from stored weights and produces a note for the updated ranking',async()=>{
 const {payload,request,fakeStore}=require('./fixtures.js');
 const {createGenerateSectionHandler}=await import('../../netlify/functions/generate-section.mjs');
 const {createReasonHandler}=await import('../../netlify/functions/reason.mjs');
 const store=fakeStore(),fixed=payload();
 const result=await (await createGenerateSectionHandler({store})(request(fixed))).json();
 const row=await store.getAiSession(result.ai_session_id), choices=Object.fromEntries(row.questions.questions.filter(q=>q.type==='choice').map(q=>[q.id,q.options[0].id]));
 await store.updateAiSession(row.session_id,{source:'ai'});
 const response=await createReasonHandler({store})(request({ai_session_id:row.session_id,section_answers:choices,written:{}}));
 assert.equal(response.status,200);const reasoned=await response.json();
 assert.notDeepEqual(reasoned.ranking,row.ranking);
 const saved=await store.getAiSession(row.session_id);assert.deepEqual(saved.ranking,reasoned.ranking);assert.equal(saved.status,'reasoned');
});
