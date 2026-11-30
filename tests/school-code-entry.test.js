// 2026-11-02 owner decision: one link for everyone. 2026-11-30 (the link is on the owner's resume): the page opens on
// the welcome screen under the open code 100 with no code needed; a school types its own code via "Have a school code?".
// The page never reads ?s=, and a typed code that fails is never replaced by 100.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const Text = require('../school-text');

const NOT_FOUND = "We couldn't find that code. Check it with your teacher and try again.";

function page({ fetch, search = '?s=101', abortSignal = AbortSignal } = {}) {
  const nodes = new Map(), calls = [];
  const node = id => {
    if (!nodes.has(id)) nodes.set(id, { id, innerHTML: '', value: '', textContent: '', disabled: false, focus() {}, removeAttribute() {}, setAttribute(k, v) { this[k] = v; }, querySelectorAll: () => [] });
    return nodes.get(id);
  };
  let searchRead = false;
  const location = { get search() { searchRead = true; return search; }, get href() { searchRead = true; return 'https://skill-compass.netlify.app/' + search; } };
  const context = vm.createContext({ SchoolText: Text, CATALOG: require('../catalog'), Scoring: require('../scoring'),
    StreamListsData: require('../stream-lists-data'), SchoolContract: require('../school-contract'),
    SkillCompassAiMode: { resolve: () => 'fallback' }, document: { getElementById: node }, window: { scrollTo() {} },
    URLSearchParams, location, AbortSignal: abortSignal, AbortController, setTimeout, clearTimeout, performance,
    fetch: async (url, options) => { calls.push({ url: String(url), options }); return fetch(url, options); } });
  vm.runInContext(fs.readFileSync(require.resolve('../school-quiz'), 'utf8'), context);
  const html = () => node('quizMain').innerHTML;
  const enter = async code => { if (!node('schoolCodeForm').onsubmit) node('changeCode').onclick(); node('schoolCode').value = code; await node('schoolCodeForm').onsubmit({ preventDefault() {} }); };
  return { node, html, calls, enter, searchRead: () => searchRead };
}
const active = async () => ({ ok: true, json: async () => ({ active: true }) });

test('the link opens on the welcome screen with no code, under the open code, and ignores ?s=', () => {
  const open = page({ fetch: active });
  assert.match(open.html(), /id="start"/, 'no code screen first');
  assert.ok(open.html().includes(Text.t('code.have')));
  assert.doesNotMatch(open.html(), /School code: 100/);
  assert.equal(open.calls.length, 0, 'nothing is looked up for the open code');
  assert.equal(open.searchRead(), false, 'the link query is never read');
  open.node('changeCode').onclick();
  assert.match(open.html(), /id="codeBack"/);
  open.node('codeBack').onclick();
  assert.match(open.html(), /id="start"/, 'Back returns to the welcome screen under the open code');
});

test('"Have a school code?" shows the code form', () => {
  const p = page({ fetch: active });
  p.node('changeCode').onclick();
  assert.match(p.html(), /<h1>Enter your school code<\/h1>/);
  assert.ok(p.html().includes('Your teacher gives you this code.'));
  assert.match(p.html(), /<form id="schoolCodeForm"[^>]*>/);
  assert.match(p.html(), /<label for="schoolCode">/);
  assert.match(p.html(), /<input id="schoolCode"[^>]*aria-describedby="schoolCodeHelp schoolCodeError"/);
  assert.match(p.html(), /id="schoolCodeError"[^>]*aria-live="assertive"/);
  assert.match(p.html(), /<button type="submit" id="schoolCodeSubmit">/);
  assert.doesNotMatch(p.html(), /id="start"/, 'the form is shown, not the welcome screen');
  assert.equal(p.calls.length, 0, 'nothing is looked up before the student types a code');
  assert.equal(p.searchRead(), false, 'the link query is never read');
});

test('an invalid code shows the friendly error without a lookup, and the student can retry', async () => {
  const p = page({ fetch: active });
  await p.enter('abc');
  assert.equal(p.node('schoolCodeError').textContent, NOT_FOUND);
  assert.equal(p.calls.length, 0);
  assert.doesNotMatch(p.html(), /id="start"/);
  await p.enter('  101 ');
  assert.equal(p.calls.length, 1);
  assert.equal(p.calls[0].url, '/.netlify/functions/school?s=101');
  assert.ok(p.calls[0].options.signal, 'the lookup has a timeout signal');
  assert.match(p.html(), /id="start"/, 'a valid code continues to the welcome screen');
  assert.equal(p.searchRead(), false);
});

test('a valid code leads to the unchanged welcome and promise flow', async () => {
  const p = page({ fetch: active });
  await p.enter('100');
  assert.equal(p.calls[0].url, '/.netlify/functions/school?s=100', 'the demo code still works when typed');
  assert.ok(p.html().includes('How it works'));
  await p.node('start').onclick();
  assert.ok(p.html().includes('This is anonymous.'));
  assert.equal(p.calls.length, 1, 'Start does not look the code up again');
});

test('inactive or unknown codes are refused and never replaced by a default', async () => {
  for (const reply of [async () => ({ ok: true, json: async () => ({ active: false }) }), async () => ({ ok: false, status: 400, json: async () => ({}) })]) {
    const p = page({ fetch: reply });
    await p.enter('102');
    assert.equal(p.node('schoolCodeError').textContent, NOT_FOUND);
    assert.doesNotMatch(p.html(), /id="start"/);
    assert.deepEqual(p.calls.map(c => c.url), ['/.netlify/functions/school?s=102']);
    assert.equal(p.node('schoolCodeSubmit').disabled, false, 'the student can try again');
  }
});

test('a network failure does not default to code 100, and a retry can succeed', async () => {
  let fail = true;
  const p = page({ fetch: async () => { if (fail) throw new TypeError('Failed to fetch'); return active(); } });
  await p.enter('101');
  assert.equal(p.node('schoolCodeError').textContent, "We couldn't check your code because of a connection problem. Please try again.", 'a connection failure is not blamed on the code');
  assert.doesNotMatch(p.html(), /id="start"/);
  assert.ok(p.calls.every(c => !c.url.endsWith('s=100')), 'never falls back to the demo code');
  fail = false;
  await p.enter('101');
  assert.match(p.html(), /id="start"/);
});

test('the lookup still times out on browsers without AbortSignal.timeout', async () => {
  const OldSignal = function () {}; // an older browser: AbortSignal exists, AbortSignal.timeout does not
  const p = page({ fetch: active, abortSignal: OldSignal });
  await p.enter('101');
  assert.equal(p.calls.length, 1);
  assert.ok(p.calls[0].options.signal instanceof AbortSignal, 'falls back to AbortController');
  assert.match(p.html(), /id="start"/);
});

test('the school code is kept in page memory only', () => {
  const source = fs.readFileSync(require.resolve('../school-quiz'), 'utf8');
  assert.doesNotMatch(source, /localStorage|sessionStorage|document\.cookie|indexedDB/);
  assert.doesNotMatch(source, /location\.search|URLSearchParams/);
  // 2026-11-30: the open code is the one built-in code, declared once and used only for the open welcome screen.
  assert.equal((source.match(/['"]100['"]/g) || []).length, 1, 'one declaration of the open code');
  assert.match(source, /const OPEN_CODE = '100';/);
});

// Review CODE-ENTRY findings 1 and 2: a busy server is not blamed on the code, and an accepted code can be changed.
test('a 429 or 5xx says connection problem; an accepted code shows on the landing and can be changed', async () => {
  for (const status of [429, 503]) {
    const p = page({ fetch: async () => ({ ok: false, status, json: async () => ({}) }) });
    await p.enter('101');
    assert.equal(p.node('schoolCodeError').textContent, "We couldn't check your code because of a connection problem. Please try again.", String(status));
  }
  const unknown = page({ fetch: async () => ({ ok: true, status: 200, json: async () => ({ active: false }) }) });
  await unknown.enter('555');
  assert.equal(unknown.node('schoolCodeError').textContent, "We couldn't find that code. Check it with your teacher and try again.");
  const p = page({ fetch: active });
  await p.enter('101');
  assert.match(p.html(), /School code: 101/);
  p.node('changeCode').onclick();
  assert.match(p.html(), /<h1>Enter your school code<\/h1>/);
  assert.doesNotMatch(p.html(), /id="start"/);
});

// Review OPEN-LINK finding 3: Back from the code form keeps a typed school code; only a visitor without one returns to 100.
test('Back from "Change school code" keeps the typed code', async () => {
  const p = page({ fetch: active });
  await p.enter('101');
  assert.ok(p.html().includes(Text.t('code.current', { code: '101' })));
  p.node('changeCode').onclick();
  p.node('codeBack').onclick();
  assert.ok(p.html().includes(Text.t('code.current', { code: '101' })), 'still School 101, not the open code');
});
