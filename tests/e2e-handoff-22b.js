// Local only: fake Auth HTTP server + real page, verifier and admin handler.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const evidence = path.join(root, 'scratch/HANDOFF-28-issue-35-regression-');
fs.mkdirSync(path.join(root, 'scratch'), {recursive:true});
async function main() {
  require('node:child_process').execFileSync(process.execPath, ['scripts/build-dist.js'], {cwd:root});
  const { createAdminPage } = await import('../netlify/functions/admin-page.mjs');
  const { createAdminHandler } = await import('../netlify/functions/admin-api.mjs');
  const { createSupabaseTokenVerifier } = await import('../netlify/functions/lib/adminAuth.mjs');
  let email,
    enrolled = false,
    forceAal1 = false,
    expired = false,
    empty = false,
    outage = false,
    invalidVerify = false,
    otpStatus = 200,
    authCalls = [],
    audit = [],
    reads = 0;
  const jwt = (aal) =>
    'fake.' +
    Buffer.from(
      JSON.stringify({
        sub: 'owner-id',
        email,
        aal,
        session_id: '11111111-1111-4111-8111-111111111111',
        iat: Math.floor(Date.now() / 1000) - 5,
        exp: Math.floor(Date.now() / 1000) + 3600
      })
    ).toString('base64url') +
    '.fake';
  const session = (aal) => ({
    access_token: jwt(aal),
    refresh_token: 'fake-refresh',
    expires_in: 3600,
    user: { id: 'owner-id', email }
  });
  const send = (res, status, body, raw = false) => {
    res.writeHead(status, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Headers': 'apikey,authorization,content-type',
      'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS'
    });
    res.end(raw ? body : JSON.stringify(body));
  };
  const auth = http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') return send(res, 200, {});
    const parts = [];
    for await (const chunk of req) parts.push(chunk);
    const body = parts.length ? JSON.parse(Buffer.concat(parts)) : {};
    authCalls.push({
      path: req.url,
      method: req.method,
      body,
      authorization: req.headers.authorization || null
    });
    if (req.url.startsWith('/auth/v1/otp')) {
      assert.equal(body.create_user, false);
      email = body.email;
      return send(res, otpStatus, {});
    }
    if (req.url === '/auth/v1/user' && invalidVerify) return send(res, 200, 'private-fixture-value', true);
    if (req.url === '/auth/v1/user')
      return send(res, 200, {
        id: 'owner-id',
        email,
        email_confirmed_at: '2026-10-10T00:00:00Z',
        factors: enrolled ? [{ id: 'factor-1', factor_type: 'totp', status: 'verified' }] : []
      });
    if (req.url === '/auth/v1/factors' && req.method === 'POST')
      return send(res, 200, {
        id: 'factor-1',
        totp: {
          secret: 'JBSWY3DPEHPK3PXP',
          uri: 'otpauth://totp/SkillCompass:fixture?secret=JBSWY3DPEHPK3PXP&issuer=SkillCompass',
          qr_code: '<svg onload="alert(1)"></svg>'
        }
      });
    if (req.url === '/auth/v1/factors/factor-1/challenge')
      return send(res, 200, { id: 'challenge-1' });
    if (req.url === '/auth/v1/factors/factor-1/verify') {
      assert.equal(body.challenge_id, 'challenge-1');
      if (body.code !== '654321') return send(res, 400, {});
      enrolled = true;
      return send(res, 200, session(forceAal1 ? 'aal1' : 'aal2'));
    }
    if (req.url === '/auth/v1/token?grant_type=refresh_token')
      return send(res, 200, session('aal2'));
    if (req.url.startsWith('/auth/v1/logout')) return send(res, 200, {});
    return send(res, 404, {});
  });
  await new Promise((r) => auth.listen(0, '127.0.0.1', r));
  const authOrigin = 'http://127.0.0.1:' + auth.address().port;
  const rows = [
    {
      source: 'real',
      school_code: '101',
      created_at: '2026-10-11T10:00:00Z',
      feedback: { felt_right: 4, followup_interest: 'yes' },
      plans: { years: '3', where: 'near_home', district: 'kottayam' },
      override: { accepted: true },
      ai_status: 'ok',
      final_top3: [{ id: 'bca' }],
      cost_inr: 0.5
    },
    {
      source: 'real',
      school_code: '101',
      created_at: '2026-10-11T10:01:00Z',
      feedback: { felt_right: 2, followup_interest: 'maybe' },
      ai_status: 'fallback_timeout',
      final_top3: [{ id: 'bcom' }],
      cost_inr: 0.25
    },
    ...['900', '999', 'TEST-AAA'].map((school_code) => ({
      source: 'real',
      school_code,
      created_at: '2026-10-11T10:00:00Z',
      report_id: '0001-' + school_code
    }))
  ];
  rows.forEach((row, i) => {
    row.report_id ||= '000' + i + '-101';
  });
  rows[0].session_id = '11111111-1111-4111-8111-111111111111';
  const store = {
    isAdmin: async (e) => e === 'owner@example.invalid',
    getSessionFirstSeen: async () => new Date(Date.now() - (expired ? 28800000 : 0)).toISOString(),
    listJourneys: async () => {
      reads++;
      if (outage) throw new Error('private fixture backend details');
      return empty ? [] : rows;
    },
    getSpend: async () => ({ total_inr: 0.75, cap_inr: 3000 }),
    recordAudit: async (row) => audit.push(row)
  };
  store.getAiPicks = async () => [
    { session_id: rows[0].session_id, pick: { course_id: 'bca', quote: 'fixture words' } }
  ];
  require('./admin/journey-25.js').seed(rows, store);
  const api = createAdminHandler({
    store,
    verifyToken: createSupabaseTokenVerifier({ url: authOrigin, key: 'fake-server-key' })
  });
  const pageHandler = createAdminPage({ url: authOrigin, key: 'sb_publishable_fake' });
  const server = http.createServer(async (req, res) => {
    try {
      let response;
      if (req.url === '/admin') response = await pageHandler(new Request(origin + req.url));
      else if (req.url.startsWith('/.netlify/functions/admin-api?'))
        response = await api(new Request(origin + req.url, { headers: req.headers }));
      else if (req.url === '/tests/axe.min.js')
        response = new Response(fs.readFileSync(path.join(root,'tests/axe.min.js')),
          {headers:{'Content-Type':'text/javascript'}});
      else if (/^\/(?:assets\/[a-z0-9/.-]+|[a-z0-9.-]+\.(?:js|css))$/.test(req.url)) {
        const file = path.join(root, 'dist', req.url);
        if (fs.existsSync(file))
          response = new Response(fs.readFileSync(file), {
            headers: { 'Content-Type': req.url.endsWith('.css') ? 'text/css' : req.url.endsWith('.woff2') ? 'font/woff2' : 'text/javascript' }
          });
      }
      response ||= new Response('Not found', { status: 404 });
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch (e) {
      res.writeHead(500);
      res.end();
      console.error(e.message);
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const origin = 'http://127.0.0.1:' + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({ channel: 'msedge' });
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, timezoneId: 'Asia/Kolkata' });
    page.setDefaultTimeout(5000);
    await page.clock.install();
    const errors = [],
      unexpected = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (route) => {
      const u = new URL(route.request().url());
      if ([origin, authOrigin].includes(u.origin)) return route.continue();
      unexpected.push(u.origin);
      return route.abort();
    });
    async function emailLink(address = 'owner@example.invalid') {
      const response = await page.goto(origin + '/admin');
      assert.match(response.headers()['content-security-policy'], /script-src 'self';/);
      assert.doesNotMatch(
        response.headers()['content-security-policy'],
        /unsafe-inline|unsafe-eval/
      );
      await page.getByLabel('Email address', { exact: true }).fill(address);
      await page.getByRole('button', { name: 'Send sign-in link', exact: true }).click();
      await page.getByText('If this address is authorised, a sign-in link was sent. Open it to continue.', {exact:true}).waitFor();
      await page.clock.setSystemTime(Date.now());
      const fragment = new URLSearchParams({...session('aal1'), user: '', token_type:'bearer', type:'magiclink'});
      await page.goto('about:blank');
      await page.goto(origin+'/admin#'+fragment);
    }
    async function totp() {
      await page.getByLabel('Authenticator code', { exact: true }).fill('654321');
      await page.getByRole('button', { name: 'Verify authenticator', exact: true }).click();
    }
    for (const status of [200, 400, 429, 503]) {
      otpStatus = status;
      await page.goto(origin + '/admin');
      await page
        .getByLabel('Email address', { exact: true })
        .fill(status === 200 ? 'owner@example.invalid' : 'unknown@example.invalid');
      await page.getByRole('button', { name: 'Send sign-in link', exact: true }).click();
      await page
        .getByText('If this address is authorised, a sign-in link was sent. Open it to continue.', { exact: true })
        .waitFor();
      assert.equal(await page.locator('#totp-form').isVisible(), false);
      assert.equal(reads, 0);
    }
    otpStatus = 200;
    await emailLink();
    await page.getByText('Set up your authenticator', { exact: true }).waitFor();
    assert.equal(
      await page.getByLabel('Manual secret', { exact: true }).textContent(),
      'JBSWY3DPEHPK3PXP'
    );
    assert.ok(
      await page.locator('canvas').evaluate(
        (c) =>
          c.width > 0 &&
          c
            .getContext('2d')
            .getImageData(0, 0, c.width, c.height)
            .data.some((v) => v !== 0)
      )
    );
    await page.screenshot({ path: evidence + 'enrolment.png' });
    await totp();
    await page.getByRole('heading', { name: 'Overview', exact: true }).waitFor();
    const row = page
      .getByRole('row')
      .filter({ has: page.getByRole('cell', { name: '101', exact: true }) });
    assert.match(await row.textContent(), /2.*3\.0.*50\.0%.*50\.0%/);
    assert.match(await page.locator('#breakdowns').textContent(), /Yes: 1.*Maybe: 1/);
    assert.equal(await page.getByText('TEST DATA', { exact: true }).isVisible(), false);
    assert.equal(await page.getByRole('cell', { name: '900', exact: true }).count(), 0);
    await page.screenshot({ path: evidence + 'overview-desktop.png' });
    await require('./admin/journey-25.js').list(page, rows, audit, evidence);
    await require('./admin/journey-25.js').detail(page, rows, audit, evidence);
    await require('./admin/journey-25.js').print(page, rows, audit, evidence);
    await require('./admin/journey-25.js').regressions(page, rows, audit, evidence);
    await require('./admin/journey-25.js').failures(page, store, evidence);
    await page.getByRole('button', {name:'Overview',exact:true}).click();
    await page.getByLabel('Include test data', { exact: true }).check();
    await page.getByText('TEST DATA', { exact: true }).waitFor();
    await page.getByRole('cell', { name: '900', exact: true }).waitFor();
    await page.getByRole('cell', { name: '999', exact: true }).waitFor();
    await page.getByRole('cell', { name: 'TEST-AAA', exact: true }).waitFor();
    await page.screenshot({ path: evidence + 'test-data.png' });
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: evidence + 'overview-mobile.png', fullPage: true });
    outage = true;
    await page.getByRole('button', { name: 'Refresh', exact: true }).click();
    await page.getByText('Overview could not be loaded. Try Refresh.', { exact: true }).waitFor();
    assert.equal(await page.getByRole('cell', { name: '101', exact: true }).count(), 0);
    outage = false;
    empty = true;
    await page.getByRole('button', { name: 'Refresh', exact: true }).click();
    await page.getByText('No Responses yet for this view.', { exact: true }).waitFor();
    empty = false;
    // Stored strings remain text under the real CSP, including object keys.
    rows[0].plans.district = '<script>alert(1)</script>';
    await page.getByRole('button', { name: 'Refresh', exact: true }).click();
    await page.getByText('District', { exact: true }).first().waitFor();
    assert.match(
      await page.locator('#breakdowns').textContent(),
      /<script>alert\(1\)<\/script>: 1/
    );
    assert.equal(await page.locator('#breakdowns script').count(), 0);
    rows[0].plans.district = 'constructor';
    await page.getByRole('button', { name: 'Refresh', exact: true }).click();
    await page.waitForFunction(() => document.getElementById('message').textContent === '');
    assert.match(await page.locator('#breakdowns').textContent(), /constructor: 1/);
    rows[0].plans.district = 'kottayam';
    const beforeSignout = authCalls.filter((c) => c.path === '/auth/v1/logout?scope=local').length;
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await page.getByText('Signed out.', { exact: true }).waitFor();
    assert.equal(await page.locator('#journey, #quizMain, #response-rows').allTextContents().then(a=>a.join('')), '');
    assert.equal(
      authCalls.filter((c) => c.path === '/auth/v1/logout?scope=local').length,
      beforeSignout + 1
    );
    assert.equal(
      await page.getByRole('heading', { name: 'Overview', exact: true }).isVisible(),
      false
    );
    await emailLink();
    assert.equal(
      authCalls.filter((c) => c.path.startsWith('/auth/v1/otp')).at(-1).authorization,
      null,
      'new sign-in must not reuse a cleared token'
    );
    const restartLogout = page.waitForResponse(
      (r) => r.url() === authOrigin + '/auth/v1/logout?scope=local'
    );
    await page.getByRole('button', { name: 'Start again', exact: true }).click();
    await restartLogout;
    await page.getByLabel('Email address', { exact: true }).waitFor();
    await emailLink();
    assert.equal(
      authCalls.filter((c) => c.path.startsWith('/auth/v1/otp')).at(-1).authorization,
      null,
      'restart must clear the aal1 token'
    );
    assert.equal(
      await page.getByText('Set up your authenticator', { exact: true }).isVisible(),
      false
    );
    await totp();
    await page.getByRole('heading', { name: 'Overview', exact: true }).waitFor();
    assert.equal(
      authCalls.filter((c) => c.path === '/auth/v1/factors' && c.method === 'POST').length,
      1
    );
    // Refresh retains MFA without extending the absolute eight-hour UI window.
    await page.clock.fastForward(3590000);
    await page.getByRole('button', { name: 'Refresh', exact: true }).click();
    await page.waitForFunction(() => document.getElementById('message').textContent === '');
    assert.ok(authCalls.some((c) => c.path === '/auth/v1/token?grant_type=refresh_token'));
    const timeoutLogout = page.waitForResponse(
      (r) => r.url() === authOrigin + '/auth/v1/logout?scope=local'
    );
    await page.clock.fastForward(28800000 - 3590000);
    await page.getByText('Session ended. Sign in again.', { exact: true }).waitFor();
    await timeoutLogout;
    assert.equal(
      await page.getByRole('heading', { name: 'Overview', exact: true }).isVisible(),
      false
    );
    invalidVerify = true;
    await emailLink();
    await page
      .getByText('Sign-in failed. Request a new link and try again.', { exact: true })
      .waitFor();
    assert.doesNotMatch(await page.locator('#message').textContent(), /private-fixture/);
    invalidVerify = false;
    for (const scenario of ['outsider', 'aal1', 'expired']) {
      forceAal1 = scenario === 'aal1';
      expired = scenario === 'expired';
      const before = reads;
      await emailLink(
        scenario === 'outsider' ? 'outsider@example.invalid' : 'owner@example.invalid'
      );
      await totp();
      await page
        .getByText(
          'Access refused. Sign in with an authorised account and complete two-factor authentication.',
          { exact: true }
        )
        .waitFor();
      assert.equal(
        await page.getByRole('heading', { name: 'Overview', exact: true }).isVisible(),
        false
      );
      assert.equal(reads, before);
    }
    assert.deepEqual(
      await page.evaluate(() => [localStorage.length, sessionStorage.length]),
      [0, 0]
    );
    assert.equal(unexpected.length, 0);
    assert.deepEqual(errors, []);
    assert.ok(audit.length >= 3);
    console.log('PASS review regressions: neutral OTP outcomes, sign-out/restart/timeout logout, cleared bearer, safe inherited keys and generic Auth errors.');
    console.log(
      'PASS email magic link, locally drawn QR/manual secret, first and repeat TOTP, Overview seed, test Schools/banner, 390px, token refresh and absolute 8-hour UI expiry, allowlist/aal1/server-session refusals, memory-only session, audits; zero unexpected origins or browser errors.'
    );
  } finally {
    await browser?.close();
    await Promise.all([new Promise((r) => server.close(r)), new Promise((r) => auth.close(r))]);
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
