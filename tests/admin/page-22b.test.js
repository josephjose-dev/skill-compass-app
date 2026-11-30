const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
test('admin shell uses strict CSP limited to its own origin and configured Auth, without inline handlers', async () => {
  const { createAdminPage } = await import('../../netlify/functions/admin-page.mjs');
  const response = await createAdminPage({
    url: 'https://fixture.supabase.co',
    key: 'sb_publishable_fixture'
  })(new Request('https://page.invalid/admin'));
  assert.equal(response.status, 200);
  const csp = response.headers.get('content-security-policy');
  assert.match(csp, /default-src 'none'/);
  assert.match(csp, /connect-src 'self' https:\/\/fixture.supabase.co;/);
  assert.match(csp, /script-src 'self';/);
  assert.match(csp, /style-src 'self';/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval|\*/);
  const html = await response.text();
  assert.doesNotMatch(html, /\son[a-z]+\s*=|<script[^>]*>[^<]+/i);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
  assert.equal(
    (
      await createAdminPage({ url: 'https://fixture.supabase.co', key: 'sb_publishable_fixture' })(
        new Request('https://page.invalid/admin', { method: 'POST' })
      )
    ).status,
    405
  );
});
test('admin shell fails closed on missing config, service/secret keys and hostile Auth origins', async () => {
  const { createAdminPage } = await import('../../netlify/functions/admin-page.mjs');
  const service =
    'header.' +
    Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url') +
    '.sig';
  for (const [url, key] of [
    ['https://fixture.supabase.co', undefined],
    ['https://fixture.supabase.co', service],
    ['https://fixture.supabase.co', 'sb_secret_private'],
    ['http://untrusted.invalid', 'sb_publishable_fixture'],
    ['https://user:pass@fixture.supabase.co', 'sb_publishable_fixture'],
    ['https://fixture.supabase.co/path', 'sb_publishable_fixture']
  ]) {
    const response = await createAdminPage({ url, key })(new Request('https://page.invalid/admin'));
    assert.equal(response.status, 503);
    assert.doesNotMatch(await response.text(), /private|service_role|pass@/);
  }
});
test('Netlify routes only the new admin shell and removes the unauthenticated demo function', () => {
  const toml = fs.readFileSync(path.join(root, 'netlify.toml'), 'utf8');
  assert.match(toml, /from = "\/admin"\s+to = "\/\.netlify\/functions\/admin-page"/);
  assert.doesNotMatch(toml, /from = "\/admin\/\*"|from = "\/api\/kpis"|"local\/admin.html"/);
  assert.equal(fs.existsSync(path.join(root, 'netlify/functions/admin.mjs')), false);
  // Emulator imports these; removing shared files is outside the permitted removal condition.
  assert.equal(fs.existsSync(path.join(root, 'local/admin.html')), true);
  assert.equal(fs.existsSync(path.join(root, 'runtime/kpis.js')), true);
});
test('browser and server admin policy share one session deadline and test-School rule', async () => {
  const { ADMIN_SESSION_MS, isTestSchool } = await import('../../assets/admin/admin-policy.mjs');
  assert.equal(ADMIN_SESSION_MS, 8 * 60 * 60 * 1000);
  for (const code of ['900', '950', '999', 'TEST-AAA']) assert.equal(isTestSchool(code), true);
  for (const code of ['899', '1000', '101', null]) assert.equal(isTestSchool(code), false);
  for (const name of ['assets/admin/admin.mjs', 'netlify/functions/lib/adminAuth.mjs']) {
    const source = fs.readFileSync(path.join(root, name), 'utf8');
    assert.match(source, /import.*ADMIN_SESSION_MS.*from.*admin-policy\.mjs/);
    assert.doesNotMatch(source, /28800000/);
  }
  const api = fs.readFileSync(path.join(root, 'netlify/functions/admin-api.mjs'), 'utf8');
  assert.match(api, /import.*isTestSchool.*from.*admin-policy\.mjs/);
});
test('admin source stays readable with lines below 200 characters', () => {
  for (const name of ['assets/admin/admin.mjs', 'netlify/functions/admin-page.mjs']) {
    const longLines = fs
      .readFileSync(path.join(root, name), 'utf8')
      .split('\n')
      .filter((line) => line.length > 200);
    assert.equal(longLines.length, 0, name + ' has compressed long lines');
  }
});
