const test = require('node:test');
const assert = require('node:assert/strict');

test('AI session adapter uses only the server key, UUID-filtered reads/updates and bounded storage requests', async () => {
  const { createAiSessionStore } = await import('../../netlify/functions/lib/fallback.mjs');
  const calls = [];
  const session_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const store = createAiSessionStore({ url: 'https://example.supabase.co', key: 'server-test-key',
    fetchImpl: async (url, init) => {
      calls.push({ url: new URL(url), init });
      return init.method === 'GET' ? Response.json([{ session_id }]) : new Response(null, { status: 204 });
    } });
  await store.insertAiSession({ session_id, source: 'fallback' });
  assert.deepEqual(await store.getAiSession(session_id), { session_id });
  await store.updateAiSession(session_id, { status: 'reasoned' });
  assert.deepEqual(calls.map((c) => c.init.method), ['POST', 'GET', 'PATCH']);
  for (const { url, init } of calls) {
    assert.equal(url.pathname, '/rest/v1/ai_sessions');
    assert.equal(init.headers.Authorization, 'Bearer server-test-key');
    assert.equal(init.headers.apikey, 'server-test-key');
    assert.ok(init.signal instanceof AbortSignal);
    assert.equal(init.redirect, 'error');
  }
  assert.equal(calls[1].url.searchParams.get('session_id'), `eq.${session_id}`);
  assert.equal(calls[2].url.searchParams.get('session_id'), `eq.${session_id}`);
  const unavailable = createAiSessionStore({ url: 'https://example.supabase.co', key: 'server-test-key',
    fetchImpl: async () => Response.json({ secret: 'internal' }, { status: 500 }) });
  await assert.rejects(unavailable.getAiSession(session_id), /^Error: Session storage unavailable$/);
});
// School run 2026-11-03: the bound is STORAGE_TIMEOUT_MS (raised 1 s -> 4 s after a hosted 30-student burst got 503s).
test('storage requests have a fixed short bound so paid generation has room to reconcile and persist',async()=>{
 const {STORAGE_TIMEOUT_MS}=await import('../../netlify/functions/lib/aiConfig.mjs');
 assert.equal(STORAGE_TIMEOUT_MS,4000);
 const {createAiSessionStore}=await import('../../netlify/functions/lib/fallback.mjs');
 const started=Date.now();const store=createAiSessionStore({url:'https://example.supabase.co',key:'made-up-key',fetchImpl:async(url,init)=>new Promise((resolve,reject)=>init.signal.addEventListener('abort',()=>reject(Error('bounded storage')),{once:true}))});
 const keepAlive=setInterval(()=>{},100);
 try{await assert.rejects(store.getAiSession('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'));assert.ok(Date.now()-started<STORAGE_TIMEOUT_MS+800);}finally{clearInterval(keepAlive);}
});
test('reason saves only the claimed reasoning session with one atomic conditional database PATCH',async()=>{
 const {createAiSessionStore}=await import('../../netlify/functions/lib/fallback.mjs');
 const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';const calls=[];
 const store=createAiSessionStore({url:'https://example.supabase.co',key:'made-up-key',fetchImpl:async(url,init)=>{calls.push({url:new URL(url),init});return Response.json(calls.length===1?[{session_id:id}]:[]);}});
 assert.equal(await store.completeAiSession(id,{status:'reasoned'}),true);assert.equal(await store.completeAiSession(id,{status:'reasoned'}),false);
 assert.equal(calls[0].init.method,'PATCH');assert.equal(calls[0].url.searchParams.get('status'),'eq.reasoning');
 assert.equal(calls[0].url.searchParams.get('session_id'),`eq.${id}`);assert.equal(calls[0].init.headers.Prefer,'return=representation');
 assert.deepEqual(JSON.parse(calls[0].init.body),{status:'reasoned'});
});
