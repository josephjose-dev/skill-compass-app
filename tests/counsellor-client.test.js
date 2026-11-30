// Ticket #53: the browser's waiting limits for the personalised section. The client script runs in a
// vm context with a stubbed fetch and mocked timers; no network, no provider.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const CATALOG = require('../catalog.js');
const SESSION = '11111111-1111-4111-8111-111111111111';
const bank = { section: { id: 'personalised', questions: ['a', 'b', 'c', 'd'].map(id => ({ id: 'F' + id, type: 'choice', text: 'Bank question ' + id, options: [{ id: 'F' + id + '1', text: 'one' }, { id: 'F' + id + '2', text: 'two' }] }))
  .concat([{ id: 'Fw1', type: 'written', text: 'Bank written one' }, { id: 'Fw2', type: 'written', text: 'Bank written two' }]) } };

function load(handler) {
  const calls = [];
  const fetch = (url, init) => {
    const endpoint = String(url).split('/').at(-1);
    const body = init?.body ? JSON.parse(init.body) : null;
    calls.push({ endpoint, body, signal: init?.signal });
    return handler(endpoint, body, init?.signal);
  };
  const context = vm.createContext({ fetch, setTimeout, clearTimeout, AbortController, AbortSignal, Promise, JSON, Date, Math, Number, Array, Object, Set, Error, URL,
    SchoolContract: require('../school-contract.js'), CATALOG, performance, console, window: {}, Response });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../school-section.js'), 'utf8'), context);
  return { SchoolSection: context.window.SchoolSection, calls };
}
const json = (data) => new Response(JSON.stringify(data), { status: 200 });
const hang = (signal) => new Promise((_, reject) => signal?.addEventListener('abort', () => reject(new Error('aborted'))));
const flush = async () => { for (let i = 0; i < 30; i++) await new Promise(r => setImmediate(r)); };
const fixed = { grade: 12, subject_group: 'math', ratings: {}, answers: {}, written: {} };

test('no time limit: after an hour the client still asks, and only the server can end the AI', async () => {
  const { SchoolSection, calls } = load(() => json({ deterministic: true }));
  const attempt = await SchoolSection.prepare({ ...fixed, elapsed_ms: 3600000 });
  assert.equal((await attempt.ready).deterministic, true, 'the server said deterministic');
  assert.equal(calls.length, 1);
  assert.equal((await SchoolSection.next(SESSION, {}, {}, 0, 3600000)).deterministic, true);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].body.elapsed_ms, 3600000);
  const source = fs.readFileSync(path.join(__dirname, '../school-section.js'), 'utf8') + fs.readFileSync(path.join(__dirname, '../school-quiz.js'), 'utf8');
  assert.doesNotMatch(source, /QUIZ_HARD_LIMIT|hardTimer/, 'no twenty-minute cut-off is left in the browser');
});

test('the first batch waits up to 46 s (the 40 s model limit plus 6 s for storage), then settles null so the student sees Try again', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { SchoolSection, calls } = load((endpoint, body, signal) => endpoint === 'client-fallback' ? json(bank) : hang(signal));
  const attempt = await SchoolSection.prepare(fixed);
  await flush();
  t.mock.timers.tick(45000);
  await flush();
  assert.equal(attempt.settled, false, 'still waiting for the model at 45 s');
  t.mock.timers.tick(1500);
  await flush();
  assert.equal(attempt.settled, true);
  assert.equal(await attempt.ready, null, 'Try again screen, not the template');
  assert.ok(calls.every(c => c.endpoint === 'generate-section'), 'no client-fallback request: its answer could never be used');
});

test('a failed first batch settles null (Try again), a server-deterministic one is deterministic, and the Fallback bank is never asked', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const [reply, serverSaid] of [[() => new Response('{}', { status: 503 }), false], [() => json({ deterministic: true }), true], [() => json({ nonsense: true }), false]]) {
    const { SchoolSection, calls } = load(reply);
    const attempt = await SchoolSection.prepare(fixed);
    // A 503 is now retried (up to 3 times with back-off) before the fallback, so let every back-off timer run.
    for (let i = 0; i < 6; i++) { await flush(); t.mock.timers.tick(8000); } await flush();
    const value = await attempt.ready;
    assert.equal(serverSaid ? value.deterministic : value, serverSaid ? true : null);
    assert.deepEqual([...new Set(calls.map(c => c.endpoint))], ['generate-section']);
  }
});

// Owner requirement: a class on one school Wi-Fi must not lose the AI to a rate limit. A 429 is retried with
// jittered back-off inside the call's own time budget before the client falls back.
test('a 429 on the first batch is retried with jittered back-off and then succeeds', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let n = 0;
  const { SchoolSection, calls } = load(() => ++n < 3 ? new Response('{}', { status: 429 }) : json({ ai_session_id: SESSION, section: { id: 'personalised', questions: [{ id: 'Nb1c1', type: 'choice', text: 'Q', options: [{ id: 'a', text: 'x' }, { id: 'b', text: 'y' }] }] }, batch: { index: 1, more: false, asked: 1 }, closing: [{ id: 'C1', type: 'choice', text: 'C', options: [{ id: 'a', text: 'x' }, { id: 'b', text: 'y' }] }, { id: 'C2', type: 'written', text: 'W' }] }));
  const attempt = await SchoolSection.prepare(fixed);
  await flush();
  assert.equal(calls.length, 1, 'waits before the retry');
  t.mock.timers.tick(2000); await flush();
  t.mock.timers.tick(4000); await flush();
  const value = await attempt.ready;
  assert.equal(calls.length, 3);
  assert.equal(value.ai_session_id, SESSION, 'the student got the AI, not the fallback');
});

// School run 2026-11-03: a hosted burst of 30 students got 503 "Session storage unavailable" on the first call for
// 9 of them. Nothing is stored before that answer, so the first batch retries a 503 like a 429.
test('a 503 on the first batch is retried with back-off and then succeeds; later batches do not retry a 503', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let n = 0;
  const { SchoolSection, calls } = load(() => ++n < 3 ? new Response('{"error":"Session storage unavailable","retryable":true}', { status: 503 }) : json({ ai_session_id: SESSION, section: { id: 'personalised', questions: [{ id: 'Nb1c1', type: 'choice', text: 'Q', options: [{ id: 'a', text: 'x' }, { id: 'b', text: 'y' }] }] }, batch: { index: 1, more: false, asked: 1 }, closing: [{ id: 'C1', type: 'choice', text: 'C', options: [{ id: 'a', text: 'x' }, { id: 'b', text: 'y' }] }, { id: 'C2', type: 'written', text: 'W' }] }));
  const attempt = await SchoolSection.prepare(fixed);
  await flush();
  t.mock.timers.tick(2000); await flush();
  t.mock.timers.tick(4000); await flush();
  const value = await attempt.ready;
  assert.equal(calls.length, 3);
  assert.equal(value.ai_session_id, SESSION, 'the student got the AI, not the fallback');
  const later = load(() => new Response('{}', { status: 503 }));
  const pending = later.SchoolSection.next(SESSION, { N1: ['N1a'] }, {}, 0);
  for (let i = 0; i < 5; i++) { await flush(); t.mock.timers.tick(5000); }
  await pending;
  assert.equal(later.calls.length, 1, 'a later batch never repeats a 503');
});

test('a 503 the server did not mark retryable (it may follow a paid call) is never repeated', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { SchoolSection, calls } = load(() => new Response('{"error":"Session storage unavailable"}', { status: 503 }));
  const attempt = await SchoolSection.prepare(fixed);
  for (let i = 0; i < 6; i++) { await flush(); t.mock.timers.tick(8000); } await flush();
  assert.equal((await attempt.ready), null);
  assert.equal(calls.length, 1, 'one call only');
});

test('a later batch and the reason pass also retry a 429 inside their budget, then fall back only when it never clears', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let n = 0;
  const { SchoolSection, calls } = load(() => new Response('{}', { status: 429 }));
  const pending = SchoolSection.next(SESSION, { N1: ['N1a'] }, {}, 0);
  for (let i = 0; i < 5; i++) { await flush(); t.mock.timers.tick(5000); }
  assert.equal((await pending), null);
  assert.equal(calls.length, 4, 'one try plus three jittered retries');
  const ranked = load(() => ++n < 2 ? new Response('{}', { status: 429 }) : json({ ranking: [{ id: 'bca', pct: 80 }, { id: 'aiml', pct: 70 }, { id: 'cyber', pct: 60 }], note: 'ok' }));
  const reasoning = ranked.SchoolSection.reason(SESSION, {}, {});
  await flush(); t.mock.timers.tick(3000); await flush();
  assert.equal((await reasoning).ranking.length, 3);
});

// HIGH-1: the real server 429 carries Retry-After (seconds to the next minute). The wait honours it, inside the budget.
const limited = (seconds) => new Response('{}', { status: 429, headers: { 'Retry-After': String(seconds) } });
const firstBatch = () => json({ ai_session_id: SESSION, section: { id: 'personalised', questions: [{ id: 'Nb1c1', type: 'choice', text: 'Q', options: [{ id: 'a', text: 'x' }, { id: 'b', text: 'y' }] }] }, batch: { index: 1, more: false, asked: 1 }, closing: [{ id: 'C1', type: 'choice', text: 'C', options: [{ id: 'a', text: 'x' }, { id: 'b', text: 'y' }] }, { id: 'C2', type: 'written', text: 'W' }] });

test('a 429 with Retry-After inside the budget is waited out and then succeeds', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let n = 0;
  const { SchoolSection, calls } = load(() => ++n < 2 ? limited(30) : firstBatch());
  const attempt = await SchoolSection.prepare(fixed);
  await flush();
  assert.equal(calls.length, 1, 'waiting for Retry-After');
  t.mock.timers.tick(29000); await flush();
  assert.equal(calls.length, 1, 'not before the server said');
  t.mock.timers.tick(5000); await flush();
  assert.equal(calls.length, 2);
  assert.equal((await attempt.ready).ai_session_id, SESSION, 'the student got the AI');
});

test('a later batch and the reason pass wait out a real Retry-After and succeed', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let n = 0;
  const batch = load(() => ++n < 2 ? limited(20) : json({ ai_session_id: SESSION, section: { id: 'personalised', questions: [{ id: 'Nb2c1', type: 'choice', text: 'Q', options: [{ id: 'a', text: 'x' }, { id: 'b', text: 'y' }] }] }, batch: { index: 2, more: false, asked: 2 } }));
  const pending = batch.SchoolSection.next(SESSION, { N1: ['N1a'] }, {}, 0);
  await flush(); t.mock.timers.tick(25000); await flush();
  assert.equal((await pending).batch.index, 2);
  assert.equal(batch.calls.length, 2);
  let m = 0;
  const ranked = load(() => ++m < 2 ? limited(30) : json({ ranking: [{ id: 'bca', pct: 80 }, { id: 'aiml', pct: 70 }, { id: 'cyber', pct: 60 }], note: 'ok' }));
  const reasoning = ranked.SchoolSection.reason(SESSION, {}, {});
  await flush(); t.mock.timers.tick(35000); await flush();
  assert.equal((await reasoning).ranking.length, 3);
});

test('a Retry-After longer than the time left falls back at once, without waiting past the budget', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { SchoolSection, calls } = load(() => limited(60));
  const attempt = await SchoolSection.prepare(fixed);
  await flush();
  assert.equal(attempt.settled, true, 'no wait was started: the 60 s wait cannot fit the 46 s budget');
  assert.equal((await attempt.ready), null);
  assert.equal(calls.length, 1);
  const later = load(() => limited(50));
  assert.equal((await later.SchoolSection.next(SESSION, { N1: ['N1a'] }, {}, 0)), null);
  assert.equal(later.calls.length, 1);
});

test('a wait never runs past what is left of the budget, keeping 2 s for the retried request', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { SchoolSection, calls } = load(() => limited(40));
  const pending = SchoolSection.next(SESSION, { N1: ['N1a'] }, {}, 0);
  await flush(); t.mock.timers.tick(39999); await flush();
  assert.equal(calls.length, 1, 'not before the server said');
  t.mock.timers.tick(5000); await flush();
  assert.equal(calls.length, 2, 'retried once the Retry-After passed, with budget left');
  for (let i = 0; i < 6; i++) { t.mock.timers.tick(50000); await flush(); }
  assert.equal((await pending), null);
});

test('retry delay grows, is jittered, honours Retry-After and stays finite', () => {
  const { SchoolSection } = load(() => json({}));
  const low = SchoolSection.retryDelay(0, 0, () => 0), high = SchoolSection.retryDelay(0, 0, () => 0.999);
  assert.ok(low >= 500 && high > low && high < 1000 + 1, [low, high].join());
  assert.ok(SchoolSection.retryDelay(2, 0, () => 0) > SchoolSection.retryDelay(0, 0, () => 0.999) - 1);
  assert.ok(SchoolSection.retryDelay(0, 9000, () => 0) >= 9000);
  assert.ok(Number.isFinite(SchoolSection.retryDelay(0, NaN, () => 0.5)));
});

test('an "Or write your own" tick with empty or whitespace-only text is not an answer', () => {
  const vmContext = vm.createContext({ window: {}, SchoolText: require('../school-text.js'), SchoolContract: require('../school-contract.js'), Scoring: require('../scoring.js') });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../school-written.js'), 'utf8'), vmContext);
  const { effectiveChoice } = vmContext.window.SchoolWritten;
  for (const text of ['', '   ', ' \n\t ', undefined]) {
    assert.deepEqual([...effectiveChoice(['other'], text)], [], JSON.stringify(text));
    assert.deepEqual([...effectiveChoice(['N1a', 'other'], text)], ['N1a'], 'the empty tick is dropped, the real pick stays');
  }
  assert.deepEqual([...effectiveChoice(['other'], 'I enjoy drawing')], ['other']);
  assert.deepEqual([...effectiveChoice([], 'I enjoy drawing')], ['other'], 'typing alone still counts');
  assert.deepEqual([...effectiveChoice(['N1a'], '')], ['N1a']);
});

test('the next batch gets a wait that fits a second 40 s call, never more than one call, and none when too little is left', async () => {
  const sent = [];
  const { SchoolSection } = load((endpoint, body) => {
    sent.push(body);
    return json({ ai_session_id: SESSION, section: { id: 'personalised', questions: [{ id: 'Nb2c1', type: 'choice', text: 'Follow-up', options: [{ id: 'Nb2c1a', text: 'x' }, { id: 'Nb2c1b', text: 'y' }] }] }, batch: { index: 2, more: false, asked: 5, max: 10 } });
  });
  const answers = { N1: ['N1a'] };
  const fresh = await SchoolSection.next(SESSION, answers, {}, 0);
  assert.ok(fresh && fresh.batch.index === 2);
  assert.equal(sent[0].wait_budget_ms, 46000, 'one call may use 46 s');
  await SchoolSection.next(SESSION, answers, {}, 96000);
  assert.equal(sent[1].wait_budget_ms, 42000, 'three calls have 138 s total wait allowance');
  assert.equal((await SchoolSection.next(SESSION, answers, {}, 136000)), null, 'under 3 s left: no request');
  assert.equal(sent.length, 2);
});

test('a hung second batch is given up after its wait and the student continues', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { SchoolSection } = load((endpoint, body, signal) => hang(signal));
  // AbortSignal.timeout is a real timer, so use the smallest budget the client allows (3 s) to keep the test fast.
  // The keep-alive interval stops Node exiting while the mocked setTimeout is the only other pending work.
  const keepAlive = setInterval(() => {}, 1000);
  try {
    const result = await SchoolSection.next(SESSION, { N1: ['N1a'] }, {}, 135000);
    assert.equal(result, null);
  } finally { clearInterval(keepAlive); }
});

test('reason gets the same 46 s as a model call, and no old 20 s wait is left', () => {
  const source = fs.readFileSync(path.join(__dirname, '../school-section.js'), 'utf8');
  assert.ok(source.includes("postPatient('reason', request, AbortSignal.timeout(REASON_DEADLINE_MS), REASON_DEADLINE_MS)"));
  assert.match(source, /CALL_DEADLINE_MS = 46000/);
  assert.doesNotMatch(source, /20000/);
});

// Ticket #55: the browser keeps the server's explanation only when it is well formed and matches the ranking.
test('reason keeps a well-formed explain for the shown Courses and drops a malformed or mismatched one', async () => {
  const part = { kind: 'activity', id: 'm_code', rating: 3, weight: 3, points: 0.2, gap: 0 };
  const ranking = [{ id: 'bca', pct: 80 }, { id: 'aiml', pct: 70 }, { id: 'cyber', pct: 60 }];
  const reply = explain => load(() => json({ ranking, note: 'You like making things.', pick: null, links: [], explain }));
  const good = ranking.map(r => ({ id: r.id, parts: [part], labels: 'ignored' }));
  const kept = await reply(good).SchoolSection.reason(SESSION, {}, {});
  assert.equal(kept.explain.length, 3);
  assert.deepEqual(JSON.parse(JSON.stringify(kept.explain[0].parts[0])), part);
  assert.equal(Object.hasOwn(kept.explain[0], 'labels'), false);
  assert.equal((await reply(undefined).SchoolSection.reason(SESSION, {}, {})).explain, null);
  assert.equal((await reply(good.slice().reverse()).SchoolSection.reason(SESSION, {}, {})).explain, null);
  assert.equal((await reply(good.map(e => ({ ...e, parts: [{ ...part, points: 'x' }] }))).SchoolSection.reason(SESSION, {}, {})).explain, null);
  assert.equal((await reply(good.map(e => ({ ...e, parts: [{ ...part, kind: 'secret' }] }))).SchoolSection.reason(SESSION, {}, {})).explain, null);
});

// Fix round 3 (LOW-1, MEDIUM-1): these fail on the round-1 client (the Retry-After-45 test below only guards against the round-1 behaviour; round 2 already passes it). The mock clock includes Date so elapsed time is real.
const mockClock = (t) => t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });

test('a Retry-After of 45 s with a 46 s budget falls back at once: the 2 s kept for the retried request does not fit', async (t) => {
  mockClock(t);
  const { SchoolSection, calls } = load(() => limited(45));
  const attempt = await SchoolSection.prepare(fixed);
  await flush();
  assert.equal(attempt.settled, true, 'no wait was started');
  assert.equal((await attempt.ready), null);
  t.mock.timers.tick(60000); await flush();
  assert.equal(calls.length, 1, 'no late retry');
  const later = load(() => limited(45));
  assert.equal((await later.SchoolSection.next(SESSION, { N1: ['N1a'] }, {}, 0)), null);
  assert.equal(later.calls.length, 1);
});

test('every request, first call and retry, sends the real remaining wait budget', async (t) => {
  mockClock(t);
  let n = 0;
  const { SchoolSection, calls } = load(() => ++n < 2 ? limited(40) : firstBatch());
  const attempt = await SchoolSection.prepare(fixed);
  await flush();
  assert.ok(Number.isInteger(calls[0].body.wait_budget_ms) && calls[0].body.wait_budget_ms > 45000 && calls[0].body.wait_budget_ms <= 46000, 'first call ' + calls[0].body.wait_budget_ms);
  t.mock.timers.tick(41000); await flush();
  assert.equal(calls.length, 2);
  assert.ok(calls[1].body.wait_budget_ms <= 6000, 'retry after a 40 s wait has at most 6 s left: ' + calls[1].body.wait_budget_ms);
  assert.ok(calls[1].body.wait_budget_ms >= 0);
  assert.equal((await attempt.ready).ai_session_id, SESSION);
});

test('a retry that starts with only the 2 s reserve left tells the server so (it then skips the model)', async (t) => {
  mockClock(t);
  let n = 0;
  const { SchoolSection, calls } = load(() => ++n < 2 ? limited(44) : firstBatch());
  await SchoolSection.prepare(fixed);
  await flush(); t.mock.timers.tick(44100); await flush();
  assert.equal(calls.length, 2, 'retried with the reserve left');
  assert.ok(calls[1].body.wait_budget_ms <= 2000, 'sent ' + calls[1].body.wait_budget_ms);
});

test('later batch and reason requests also send the remaining budget on a retry', async (t) => {
  mockClock(t);
  let n = 0;
  const batch = load(() => ++n < 2 ? limited(30) : json({ deterministic: true }));
  const pending = batch.SchoolSection.next(SESSION, { N1: ['N1a'] }, {}, 0);
  await flush();
  assert.ok(batch.calls[0].body.wait_budget_ms > 45000);
  t.mock.timers.tick(31000); await flush(); await pending;
  assert.ok(batch.calls[1].body.wait_budget_ms <= 16000, 'sent ' + batch.calls[1].body.wait_budget_ms);
  let m = 0;
  const ranked = load(() => ++m < 2 ? limited(30) : json({}));
  const reasoning = ranked.SchoolSection.reason(SESSION, {}, {}).catch(() => null);
  await flush();
  assert.ok(ranked.calls[0].body.wait_budget_ms > 45000);
  t.mock.timers.tick(31000); await flush(); await reasoning;
  assert.ok(ranked.calls[1].body.wait_budget_ms <= 16000, 'sent ' + ranked.calls[1].body.wait_budget_ms);
});

// Review 2026-11-19 (no time limit): the browser may give up on a later batch while the server still holds the session
// for up to 40 s. The note waits it out (15 x 3 s) instead of failing after 6 s and losing the answers.
test('reason waits out a busy session for about 45 s, then gets the note; it gives up after 15 busy retries', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const busy = () => new Response(JSON.stringify({ error: 'Session busy' }), { status: 409 });
  const ok = () => json({ ranking: [{ id: 'bca', pct: 80 }, { id: 'aiml', pct: 70 }, { id: 'cyber', pct: 60 }], note: 'ok' });
  let n = 0;
  const late = load(() => ++n <= 13 ? busy() : ok());
  const pending = late.SchoolSection.reason(SESSION, {}, {}, 1);
  for (let i = 0; i < 16; i++) { await flush(); t.mock.timers.tick(3000); }
  assert.equal((await pending).ranking.length, 3, 'note arrives after 39 s of busy');
  assert.equal(late.calls.length, 14);
  const never = load(() => busy());
  const failing = never.SchoolSection.reason(SESSION, {}, {}, 1).then(() => 'resolved', () => 'rejected');
  for (let i = 0; i < 20; i++) { await flush(); t.mock.timers.tick(3000); }
  assert.equal(await failing, 'rejected');
  assert.equal(never.calls.length, 16, 'one try plus 15 busy retries, then stop');
});
