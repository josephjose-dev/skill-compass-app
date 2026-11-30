const test = require('node:test');
const assert = require('node:assert/strict');
const { payload, request, fakeStore } = require('./fixtures.js');
test('a reasoned session refuses replay without replacing the first answers or note', async () => {
 const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
 const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
 const store = fakeStore();
 const section = await (await createGenerateSectionHandler({store})(request(payload()))).json();
 const body = {ai_session_id: section.ai_session_id, section_answers: Object.fromEntries(section.section.questions.filter(q=>q.type==='choice').map(q=>[q.id,q.options[0].id])), written:{N7:'I made a game at home'}};
 const handler = createReasonHandler({store});
 assert.equal((await handler(request(body))).status,200);
 const first = await store.getAiSession(body.ai_session_id);
 assert.equal((await handler(request({...body,written:{N7:'Replace my first answer'}}))).status,409);
 assert.deepEqual(await store.getAiSession(body.ai_session_id),first);
});
test('both endpoint rate buckets reject invalid requests before reading a body', async () => {
 const {createGenerateSectionHandler}=await import('../../netlify/functions/generate-section.mjs');
 const {createReasonHandler}=await import('../../netlify/functions/reason.mjs');
 for (const factory of [createGenerateSectionHandler,createReasonHandler]) {
  let read=false;
  const response=await factory({store:{async consumeSubmitLimit(){return false;}}})({method:'POST',get headers(){read=true; throw Error('must not parse');}}, {ip:'test'});
  assert.equal(response.status,429); assert.equal(read,false);
 }
});
test('note links include the official exam pages for the ranked Course IDs', async()=>{
 const {templateNote}=await import('../../netlify/functions/lib/noteTemplate.mjs');
 const {links}=templateNote([{id:'med',pct:90},{id:'nursing',pct:80},{id:'bpt',pct:70}],{});
 assert.ok(links.some(l=>l.course_id==='med' && l.url==='https://neet.nta.nic.in/'));
 assert.ok(!links.some(l=>l.course_id==='med' && l.url.includes('jeemain')));
});
test('simultaneous reason posts allow one writer and return 409 to the competing replay',async()=>{
 const {createGenerateSectionHandler}=await import('../../netlify/functions/generate-section.mjs');const {createReasonHandler}=await import('../../netlify/functions/reason.mjs');
 const store=fakeStore(),section=await (await createGenerateSectionHandler({store})(request(payload()))).json();
 const body={ai_session_id:section.ai_session_id,section_answers:Object.fromEntries(section.section.questions.filter(q=>q.type==='choice').map(q=>[q.id,q.options[0].id])),written:{N7:'I built a game'}};
 const handler=createReasonHandler({store});const results=await Promise.all([handler(request(body)),handler(request({...body,written:{N7:'A different answer'}}))]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
});
test('the BBA note also includes its catalog-listed IPMAT official page',async()=>{
 const {templateNote}=await import('../../netlify/functions/lib/noteTemplate.mjs');
 const {links}=templateNote([{id:'bba',pct:90},{id:'bcom',pct:80},{id:'fintech',pct:70}],{});
 assert.ok(links.some(l=>l.course_id==='bba'&&l.url.startsWith('https://iimidr.ac.in/')));
});
