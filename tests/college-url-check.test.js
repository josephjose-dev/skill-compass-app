const test = require('node:test');
const assert = require('node:assert/strict');
const { classifyUrlCheck } = require('../scripts/check-college-urls.js');

const base = { url: 'https://www.example-college.edu.in/', name: 'Example College', status: 200, finalUrl: 'https://www.example-college.edu.in/', body: '<title>Example College, Kottayam</title>' };

test('a reachable site that stays on its own domain and names the college is kept', () => {
  assert.deepEqual(classifyUrlCheck(base), { ok: true, reasons: [] });
  // www and trailing-path redirects stay on the same site
  assert.equal(classifyUrlCheck({ ...base, finalUrl: 'https://example-college.edu.in/home' }).ok, true);
});

test('network failures are named: DNS, TLS, timeout', () => {
  assert.deepEqual(classifyUrlCheck({ ...base, status: null, errorCode: 'ENOTFOUND' }).reasons, ['dns-failure']);
  assert.deepEqual(classifyUrlCheck({ ...base, status: null, errorCode: 'CERT_HAS_EXPIRED' }).reasons, ['tls-error']);
  assert.deepEqual(classifyUrlCheck({ ...base, status: null, errorCode: 'ERR_TLS_CERT_ALTNAME_INVALID' }).reasons, ['tls-error']);
  assert.deepEqual(classifyUrlCheck({ ...base, status: null, errorCode: 'ABORT_TIMEOUT' }).reasons, ['timeout']);
});

test('4xx and 5xx responses fail', () => {
  assert.deepEqual(classifyUrlCheck({ ...base, status: 404 }).reasons, ['http-404']);
  assert.deepEqual(classifyUrlCheck({ ...base, status: 503 }).reasons, ['http-503']);
});

test('a redirect to an unrelated domain fails', () => {
  const out = classifyUrlCheck({ ...base, finalUrl: 'https://holisticwellnessspas.com/' });
  assert.equal(out.ok, false);
  assert.ok(out.reasons.includes('redirect-to-unrelated-domain'));
});

test('gambling or spam content fails even on the original host', () => {
  const out = classifyUrlCheck({ ...base, body: '<title>Example College</title> Judi Online Slot Gacor' });
  assert.equal(out.ok, false);
  assert.ok(out.reasons.includes('spam-content'));
});

test('a page that never names the college fails (parked or hijacked)', () => {
  const out = classifyUrlCheck({ ...base, body: '<title>Watch Thai series free</title>' });
  assert.equal(out.ok, false);
  assert.ok(out.reasons.includes('content-does-not-name-college'));
});

test('the college name appearing only inside links or attributes does not count (hijacked sites keep the old URL in markup)', () => {
  const hijacked = { ...base, name: "St. Xavier's College", url: 'https://www.stxavierscollegevaikom.org/', finalUrl: 'https://www.stxavierscollegevaikom.org/', body: '<link rel="canonical" href="https://www.stxavierscollegevaikom.org/"><script>var u="xavier"</script><title>Thai series online</title>' };
  assert.ok(classifyUrlCheck(hijacked).reasons.includes('content-does-not-name-college'));
  assert.equal(classifyUrlCheck({ ...hijacked, body: '<title>St. Xavier\'s College, Vaikom</title>' }).ok, true);
});
