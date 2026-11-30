const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../..');
const now = Math.floor(Date.now()/1000);
const claims = (aal = 'aal1') => ({ sub: 'owner', email: 'owner@example.invalid', aal,
  session_id: '11111111-1111-4111-8111-111111111111',
  iat: now, exp: now+3600 });
const token = (aal) => 'fixture.'+Buffer.from(JSON.stringify(claims(aal))).toString('base64url')+'.signature';
const refresh = 'fixture-refresh-private';
const link = (access = token('aal1')) => '#'+new URLSearchParams({
  access_token: access, refresh_token: refresh, expires_in: '3600', token_type: 'bearer', type: 'magiclink'
});
async function fixture(t) {
  const { createAdminPage } = await import('../../netlify/functions/admin-page.mjs');
  const { createAdminHandler } = await import('../../netlify/functions/admin-api.mjs');
  const state = { requests: [], audit: [], console: [], reads: 0, allowed: true, upgraded: true,
    userValid: true, enrolled: true };
  const api = createAdminHandler({ verifyToken: async value =>
    value === token('aal2') ? claims('aal2') : value === token('aal1') ? claims() : null,
    store: { isAdmin: async()=>state.allowed, getSessionFirstSeen: async()=>new Date().toISOString(),
      listJourneys: async()=>{ state.reads++; return []; }, getSpend: async()=>({total_inr:0,cap_inr:3000}),
      recordAudit: async row=>state.audit.push(row) } });
  let origin;
  const server = http.createServer(async (req,res) => {
    try {
      let body = ''; for await (const part of req) body += part;
      state.requests.push({ url:req.url, referer:req.headers.referer || '', body });
      let response;
      if (req.url === '/favicon.ico') response = new Response(null,{status:204});
      else if (req.url === '/admin') response = await createAdminPage({url:origin,key:'sb_publishable_fixture'})(new Request(origin+req.url));
      else if (req.url.startsWith('/.netlify/functions/admin-api'))
        response = await api(new Request(origin+req.url,{headers:req.headers}));
      else if (req.url.startsWith('/auth/v1/')) {
        if (req.url.startsWith('/auth/v1/otp')) response = Response.json({}, {status:state.allowed?200:400});
        else if (req.url === '/auth/v1/user') response = state.userValid
          ? Response.json({factors:state.enrolled?[{id:'factor',factor_type:'totp',status:'verified'}]:[]})
          : Response.json({message:'private provider error'}, {status:401});
        else if (req.url === '/auth/v1/factors') response = Response.json({id:'factor',
          totp:{secret:'fixture-manual-secret',uri:'otpauth://totp/fixture?secret=JBSWY3DPEHPK3PXP'}});
        else if (req.url.endsWith('/challenge')) response = Response.json({id:'challenge'});
        else if (req.url.endsWith('/verify')) response = Response.json({
          access_token:token(state.upgraded?'aal2':'aal1'),refresh_token:refresh,expires_in:3600 });
        else response = Response.json({});
      } else {
        const file = path.join(root,req.url.split('?')[0]);
        if (!file.startsWith(root+path.sep) || !fs.existsSync(file)) response = new Response('',{status:404});
        else {
          let content = fs.readFileSync(file);
          if (req.url === '/catalog.js') content = Buffer.concat([
            Buffer.from('window.hashAtFirstOtherScript = location.hash;\n'),content]);
          response = new Response(content,{headers:{'Content-Type':req.url.endsWith('.css')?'text/css':'text/javascript'}});
        }
      }
      res.writeHead(response.status,Object.fromEntries(response.headers)); res.end(Buffer.from(await response.arrayBuffer()));
    } catch { res.writeHead(500); res.end('Fixture failed'); }
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  origin = 'http://127.0.0.1:'+server.address().port;
  const browser = await chromium.launch({headless:true});
  t.after(async()=>{await browser.close(); await new Promise(resolve=>server.close(resolve));});
  const page = await browser.newPage();
  page.on('console',message=>state.console.push(message.text()));
  page.on('pageerror',error=>state.console.push(error.message));
  return {page,state,origin};
}
test('emailed link clears hash before other scripts, requires TOTP, then reads guarded Overview without token leaks', async t => {
  const {page,state,origin} = await fixture(t);
  await page.goto(origin+'/admin'+link());
  assert.equal(await page.evaluate(()=>window.hashAtFirstOtherScript),'');
  await page.locator('#totp-form').waitFor({state:'visible'});
  assert.equal(await page.locator('#overview').isVisible(),false);
  assert.equal(state.reads,0);
  await page.getByLabel('Authenticator code',{exact:true}).fill('123456');
  await page.getByRole('button',{name:'Verify authenticator'}).click();
  await page.locator('#overview').waitFor({state:'visible'});
  assert.equal(state.reads,1);
  assert.equal(state.audit[0].action,'overview');
  const storage = await page.evaluate(()=>({local:{...localStorage},session:{...sessionStorage},history:history.state}));
  assert.deepEqual(storage,{local:{},session:{},history:null});
  const sinks = JSON.stringify([state.console,state.audit,storage,state.requests.map(r=>[r.url,r.referer])]);
  for (const secret of [token('aal1'),token('aal2'),refresh]) assert.ok(!sinks.includes(secret));
  assert.equal(await page.evaluate(()=>location.hash),'');
});
test('garbled link fails generically and leaves no session or data', async t => {
  const {page,state,origin} = await fixture(t);
  await page.goto(origin+'/admin'+link('garbled-private-token'));
  await page.waitForFunction(()=>document.getElementById('message').textContent.startsWith('Sign-in failed.'));
  assert.equal(await page.locator('#totp-form').isVisible(),false);
  assert.equal(await page.locator('#overview').isVisible(),false);
  assert.equal(state.reads,0);
  assert.equal(await page.evaluate(()=>location.hash),'');
});
test('expired, incomplete, duplicate and Auth-rejected links share a generic error without leaking provider details', async t => {
  const {page,state,origin} = await fixture(t);
  const expired = 'fixture.'+Buffer.from(JSON.stringify({...claims(),exp:now-1})).toString('base64url')+'.signature';
  const invalid = [link(expired), '#error=access_denied&error_description=private-provider-error',
    '#access_token=private-incomplete',link()+'&access_token=duplicate',
    link().replace('expires_in=3600','expires_in=garbled'),link().replace(refresh,'')];
  let message;
  for (const fragment of invalid) {
    await page.goto('about:blank');
    await page.goto(origin+'/admin'+fragment);
    await page.waitForFunction(()=>document.getElementById('message').textContent.startsWith('Sign-in failed.'));
    message ??= await page.locator('#message').textContent();
    assert.equal(await page.locator('#message').textContent(),message);
    assert.equal(await page.locator('#totp-form').isVisible(),false);
    assert.equal(await page.evaluate(()=>location.hash),'');
  }
  state.userValid = false;
  await page.goto('about:blank');
  await page.goto(origin+'/admin'+link());
  await page.waitForFunction(()=>document.getElementById('message').textContent.startsWith('Sign-in failed.'));
  assert.equal(await page.locator('#message').textContent(),message);
  assert.equal(state.reads,0);
  assert.deepEqual(state.audit,[]);
  assert.doesNotMatch(JSON.stringify(state.console),/private-provider|private provider|fixture-refresh/);
});
test('requesting a link disables signup and gives the same generic message for unauthorized accounts', async t => {
  const {page,state,origin} = await fixture(t);
  let message;
  for (const allowed of [true,false]) {
    state.allowed = allowed;
    await page.goto(origin+'/admin');
    await page.getByLabel('Email address').fill(allowed?'owner@example.invalid':'stranger@example.invalid');
    await page.getByRole('button',{name:'Send sign-in link'}).click();
    await page.waitForFunction(()=>document.getElementById('message').textContent.startsWith('If this address'));
    message ??= await page.locator('#message').textContent();
    assert.equal(await page.locator('#message').textContent(),message);
    const request = state.requests.filter(r=>r.url.startsWith('/auth/v1/otp')).at(-1);
    assert.equal(JSON.parse(request.body).create_user,false);
    assert.equal(new URL(origin+request.url).searchParams.get('redirect_to'),origin+'/admin');
    assert.equal(await page.locator('#overview').isVisible(),false);
  }
  assert.equal(state.reads,0);
});
test('TOTP returning AAL1 and a non-allowlisted AAL2 session both refuse data', async t => {
  const {page,state,origin} = await fixture(t);
  for (const [upgraded,allowed] of [[false,true],[true,false]]) {
    state.upgraded = upgraded; state.allowed = allowed;
    await page.goto('about:blank');
    await page.goto(origin+'/admin'+link());
    await page.getByLabel('Authenticator code',{exact:true}).fill('123456');
    await page.getByRole('button',{name:'Verify authenticator'}).click();
    await page.waitForFunction(()=>document.getElementById('message').textContent.startsWith('Access refused.'));
    assert.equal(await page.locator('#overview').isVisible(),false);
    assert.equal(await page.locator('#admin-nav').isVisible(),false);
    assert.equal(state.reads,0);
  }
  for (const secret of [token('aal1'),token('aal2'),refresh])
    assert.ok(!JSON.stringify([state.audit,state.console]).includes(secret));
});
test('first-time authenticator setup remains required and its secret is cleared after verification and signout', async t => {
  const {page,state,origin} = await fixture(t);
  state.enrolled = false;
  await page.goto(origin+'/admin'+link());
  await page.locator('#enrolment').waitFor({state:'visible'});
  assert.equal(await page.locator('#secret').textContent(),'fixture-manual-secret');
  assert.equal(state.reads,0);
  await page.getByLabel('Authenticator code',{exact:true}).fill('123456');
  await page.getByRole('button',{name:'Verify authenticator'}).click();
  await page.locator('#overview').waitFor({state:'visible'});
  assert.equal(await page.locator('#secret').textContent(),'');
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await page.locator('#email-form').waitFor({state:'visible'});
  assert.equal(await page.locator('#overview').isVisible(),false);
  await page.reload();
  assert.equal(await page.locator('#totp-form').isVisible(),false);
  assert.equal(state.reads,1);
  assert.ok(!JSON.stringify(state.console).includes('fixture-manual-secret'));
});
