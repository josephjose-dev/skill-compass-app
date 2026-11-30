const test = require('node:test');
const assert = require('node:assert/strict');

const now = () => Date.parse('2026-10-11T12:00:00Z');
const claims = { sub: 'owner', session_id: '11111111-1111-4111-8111-111111111111',
  email: 'owner@example.invalid', aal: 'aal2', iat: now() / 1000 - 60, exp: now() / 1000 + 3600 };
const sessionId = '22222222-2222-4222-8222-222222222222';
const request = (query, authenticated = true) => new Request(`https://example.invalid/admin-api?${query}`, {
  headers: authenticated ? { Authorization: 'Bearer test-token' } : {}
});

test('admin REST transport links each Response to its own session using existing columns only', async () => {
  const { createAdminHandler, createSupabaseAdminStore } = await import('../../netlify/functions/admin-api.mjs');
  const session2 = '33333333-3333-4333-8333-333333333333';
  const rows = [fixture(null).row, { ...fixture(null).row, report_id: '0002-101', session_id: session2 }];
  const sessions = [{ session_id: sessionId, source: 'ai', labels: { q1: 'genuine' } },
    { session_id: session2, source: 'fallback', fallback_reason: 'cap', written: { N7: 'I enjoyed drawing a poster.' } }];
  const tables = { submissions: rows, ai_sessions: sessions, admins: [{ email: claims.email }], feedback: [], reviews: [] };
  const calls = [];
  const store = createSupabaseAdminStore({ url: 'https://dev.example.invalid', key: 'fake-service-key',
    fetchImpl: async (url, init) => {
      const endpoint = new URL(url);
      const table = endpoint.pathname.split('/').at(-1);
      calls.push({ table, endpoint, method: init.method });
      if (table === 'admin_session_first_seen') return Response.json(new Date(now()).toISOString());
      if (init.method === 'POST') return new Response(null, { status: 201 });
      let result = tables[table] || [];
      for (const column of ['report_id', 'session_id', 'email']) {
        if (endpoint.searchParams.has(column)) result = result.filter((row) => row[column] === endpoint.searchParams.get(column).slice(3));
      }
      if (endpoint.searchParams.get('session_id')?.startsWith('in.')) {
        const ids = endpoint.searchParams.get('session_id').slice(4, -1).split(',');
        result = tables[table].filter((row) => ids.includes(row.session_id));
      }
      const offset = Number(endpoint.searchParams.get('offset') || 0);
      return Response.json(result.slice(offset, offset + Number(endpoint.searchParams.get('limit') || 500)));
    } });
  const handler = createAdminHandler({ store, verifyToken: async () => claims, now });
  const list = await handler(request('op=list'));
  assert.equal(list.status, 200);
  const body = await list.json();
  assert.equal(body.rows[0].ai_session.source, 'ai');
  assert.equal(body.rows[1].ai_session.fallback_reason, 'cap');
  const detail = await (await handler(request('op=detail&report_id=0002-101'))).json();
  assert.equal(detail.row.ai_session.source, body.rows[1].ai_session.source);
  assert.equal(detail.row.ai_session.written.N7, 'I enjoyed drawing a poster.');
  const reads = calls.filter((call) => call.table === 'ai_sessions');
  assert.equal(reads.length, 2);
  assert.equal(reads[0].endpoint.searchParams.get('session_id'), `in.(${sessionId},${session2})`);
  assert.equal(reads[1].endpoint.searchParams.get('session_id'), `eq.${session2}`);
  for (const { endpoint, method } of reads) {
    assert.equal(method, 'GET');
    if (endpoint.searchParams.get('session_id').startsWith('in.')) {
      assert.doesNotMatch(endpoint.searchParams.get('select'), /\*|questions|written|extra_courses|adjustments|pick|note/);
    } else assert.equal(endpoint.searchParams.get('select'), '*');
    assert.equal(endpoint.searchParams.get('limit'), endpoint.searchParams.get('session_id').startsWith('in.') ? '2' : '1');
  }
});

function fixture(session) {
  const row = { report_id: '0001-101', source: 'real', session_id: sessionId,
    school_code: 'AAA', grade: 12, created_at: '2026-10-11T11:00:00Z', question_set_id: null };
  const store = {
    isAdmin: async () => true, getSessionFirstSeen: async () => new Date(now()).toISOString(),
    recordAudit: async () => {}, getJourney: async () => structuredClone(row),
    listJourneys: async () => [structuredClone(row)],
    getAiSession: async (id) => id === sessionId ? structuredClone(session) : null,
    getAiSessions: async (ids) => session && ids.includes(sessionId) ? [structuredClone(session)] : []
  };
  return { store, row };
}

test('admin list exposes only summaries while detail retains full AI and Fallback audit', async () => {
  const { createAdminHandler } = await import('../../netlify/functions/admin-api.mjs');
  for (const source of ['ai', 'fallback']) {
    const session = { session_id: sessionId, source, fallback_reason: source === 'ai' ? null : 'timeout',
      questions: { id: 'personalised', questions: [{ id: 'N7', type: 'written', text: 'Tell us about a project.' }] },
      section_answers: { N1: 'N1a' }, written: { N7: `I enjoy my friend's art & "design" <img src=x onerror=alert(1)>` },
      labels: { N7: 'genuine' }, extra_courses: [], model: 'gemini-3.8-flash',
      tokens_in: 1000, tokens_out: 500, cost_inr: 0.2363, generate_latency_ms: 850,
      reason_latency_ms: 4, reason_source: 'fallback', reason_fallback_reason: 'ai_off',
      prompt_version: 'handoff20-partB-2026-10-10.1', secret_internal: 'must not leave store' };
    const { store, row } = fixture(session);
    Object.assign(row, { ai_questions: session.questions, ai_answers: session.section_answers, written: session.written,
      honesty: session.labels, override: { quote: 'private evidence' }, ai_note: 'private note' });
    const handler = createAdminHandler({ store, verifyToken: async () => claims, now });
    const expected = { session_id: sessionId, source, fallback_reason: session.fallback_reason,
      questions: session.questions, section_answers: { N1: 'N1a' }, written: session.written,
      labels: { N7: 'genuine' }, extra_courses: [], adjustments: [], pick: null,
      prompt_version: 'handoff20-partB-2026-10-10.1', personalised_count: 1,
      generate: { source, fallback_reason: session.fallback_reason, model: 'gemini-3.8-flash',
        tokens_in: 1000, tokens_out: 500, cost_inr: 0.2363, latency_ms: 850 },
      reason: { source: 'fallback', fallback_reason: 'ai_off', model: null,
        tokens_in: null, tokens_out: null, cost_inr: null, latency_ms: 4 } };
    for (const query of ['op=list', 'op=detail&report_id=0001-101']) {
      const response = await handler(request(query));
      assert.equal(response.status, 200);
      const body = await response.json();
      if (body.row) assert.deepEqual(body.row.ai_session, expected);
      else {
        const summary = body.rows[0].ai_session;
        assert.deepEqual(summary, { session_id: sessionId, source, fallback_reason: session.fallback_reason,
          label_counts: { genuine: 1 },
          generate: { source, fallback_reason: session.fallback_reason, model: 'gemini-3.8-flash', cost_inr: 0.2363, latency_ms: 850 },
          reason: { source: 'fallback', fallback_reason: 'ai_off', model: null, cost_inr: null, latency_ms: 4 } });
        assert.doesNotMatch(JSON.stringify(body.rows), /Tell us about a project|friend|private evidence|private note/);
        for (const key of ['questions', 'section_answers', 'written', 'labels', 'extra_courses', 'adjustments', 'pick', 'ai_questions', 'ai_answers', 'honesty', 'override', 'ai_note']) {
          assert.ok(!Object.hasOwn(summary, key), key);
          assert.ok(!Object.hasOwn(body.rows[0], key), key);
        }
      }
      assert.doesNotMatch(JSON.stringify(body), /secret_internal|must not leave store/);
    }
  }
});

test('missing or legacy sessions are empty, storage outages fail closed and unauthenticated callers cannot read prose', async () => {
  const { createAdminHandler } = await import('../../netlify/functions/admin-api.mjs');
  const { store, row } = fixture(null);
  const handler = createAdminHandler({ store, verifyToken: async () => claims, now });
  let reads = 0;
  store.getAiSession = async () => { reads++; return null; };
  store.getAiSessions = async () => { reads++; return []; };
  assert.equal((await handler(request('op=list', false))).status, 401);
  assert.equal(reads, 0);
  for (const query of ['op=list', 'op=detail&report_id=0001-101']) {
    const body = await (await handler(request(query))).json();
    assert.equal((body.row || body.rows[0]).ai_session, null);
  }
  store.getAiSession = async () => ({ session_id: sessionId });
  store.getAiSessions = async () => [{ session_id: sessionId }];
  const legacy = (await (await handler(request('op=detail&report_id=0001-101'))).json()).row.ai_session;
  assert.deepEqual(legacy.labels, {});
  assert.deepEqual(legacy.written, {});
  assert.deepEqual(legacy.adjustments, []);
  assert.equal(legacy.pick, null);
  assert.equal(legacy.prompt_version, null); // Never stamp today's version on old output.
  store.getAiSession = async () => { throw new Error('private database details'); };
  store.getAiSessions = store.getAiSession;
  const unavailable = await handler(request('op=list'));
  assert.equal(unavailable.status, 503);
  assert.deepEqual(await unavailable.json(), { error: 'Admin service unavailable' });
  delete row.session_id;
  const unlinked = (await (await handler(request('op=list'))).json()).rows[0];
  assert.ok(!Object.hasOwn(unlinked, 'ai_session'));
});

test('admin list reads only sessions on the requested page', async () => {
  const { createAdminHandler } = await import('../../netlify/functions/admin-api.mjs');
  const { store, row } = fixture(null);
  store.listJourneys = async () => Array.from({ length: 51 }, (_, i) => ({ ...row,
    report_id: String(i).padStart(4, '0') + '-101', session_id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}` }));
  const seen = [];
  store.getAiSessions = async (ids) => { seen.push(ids); return ids.map((id) => ({ session_id: id, source: 'fallback' })); };
  store.getAiSession = async () => { throw new Error('List must not read sessions individually'); };
  const handler = createAdminHandler({ store, verifyToken: async () => claims, now });
  const body = await (await handler(request('op=list&page=2'))).json();
  assert.equal(body.total, 51);
  assert.equal(body.rows.length, 1);
  assert.deepEqual(seen, [['00000000-0000-4000-8000-000000000050']]);
});

test('student generate and reason payloads hide admin metadata while each new session records prompt version', async () => {
  const { payload, request: post, fakeStore } = require('./fixtures.js');
  const { output, spend } = require('./fixtures.js');
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  const { PROMPT_VERSION } = await import('../../netlify/functions/lib/aiPrompt.mjs');
  const { createAdminHandler } = await import('../../netlify/functions/admin-api.mjs');
  for (const mode of ['ai', 'fallback_only']) {
    const store = fakeStore();
    const generated = await (await createGenerateSectionHandler({ store, mode, spend: spend(),
      gemini: async () => ({ output: output(), tokensIn: 1000, tokensOut: 500 }) })(post(payload()))).json();
    assert.deepEqual(Object.keys(generated).filter(key => key !== 'thinking').sort(), ['ai_session_id', 'section']);
    const stored = await store.getAiSession(generated.ai_session_id);
    assert.equal(stored.prompt_version, PROMPT_VERSION);
    assert.equal(stored.source, mode === 'ai' ? 'ai' : 'fallback');
    const answers = Object.fromEntries(generated.section.questions.filter((q) => q.type === 'choice')
      .map((q) => [q.id, q.options[0].id]));
    const reasoned = await (await createReasonHandler({ store })(post({ ai_session_id: generated.ai_session_id,
      section_answers: answers, written: { N7: 'I enjoyed drawing a poster & trying new colours.' } }))).json();
    assert.deepEqual(Object.keys(reasoned).sort(), ['explain', 'links', 'note', 'pick', 'ranking']);
    assert.equal(reasoned.pick, null);
    for (const body of [generated, reasoned]) assert.doesNotMatch(JSON.stringify(body),
      /"(?:ai_session|source|fallback_reason|labels|adjustments|written|tokens_in|tokens_out|cost_inr|model|prompt_version|generate_latency_ms|reason_latency_ms|reason_source|reason_fallback_reason|w|max)":/);
    // Use the same durable session through the admin seam after reason fallback.
    const admin = fixture(null).store;
    admin.getJourney = async () => ({ ...fixture(null).row, session_id: generated.ai_session_id });
    admin.getAiSession = store.getAiSession;
    const detail = await (await createAdminHandler({ store: admin, verifyToken: async () => claims, now })(
      request('op=detail&report_id=0001-101'))).json();
    assert.equal(detail.row.ai_session.written.N7, 'I enjoyed drawing a poster & trying new colours.');
    assert.equal(detail.row.ai_session.reason.source, 'fallback');
  }
});

test('detail preserves raw student and AI evidence for escaping at the display boundary', async () => {
  const { createAdminHandler } = await import('../../netlify/functions/admin-api.mjs');
  const prose = `I like my friend's "art" & <img src=x onerror=alert(1)>`;
  const { store } = fixture({ session_id: sessionId, written: { N7: prose },
    adjustments: [{ answer_id: 'N7', course_id: 'vfx', delta: 6, quote: prose }],
    pick: { course_id: 'vfx', quote: prose }, reason_model: 'gemini-3.8-flash',
    reason_cost_inr: 0.15, reason_tokens_in: 100, reason_tokens_out: 50, reason_latency_ms: 120 });
  const body = await (await createAdminHandler({ store, verifyToken: async () => claims, now })(
    request('op=detail&report_id=0001-101'))).json();
  assert.equal(body.row.ai_session.written.N7, prose);
  assert.equal(body.row.ai_session.adjustments[0].quote, prose);
  assert.equal(body.row.ai_session.pick.quote, prose);
  assert.deepEqual(body.row.ai_session.reason, { source: null, fallback_reason: null,
    model: 'gemini-3.8-flash', cost_inr: 0.15, latency_ms: 120, tokens_in: 100, tokens_out: 50 });
});

test('legacy admin page escapes student prose and AI guidance at the actual dossier display sinks', () => {
  const { legacyAdminPage } = require('./fixtures.js');
  const { page, elements } = legacyAdminPage();
  const prose = `I like my friend's "art" & <img src=x onerror=alert(1)>`;
  const escaped = 'I like my friend&#039;s &quot;art&quot; &amp; &lt;img src=x onerror=alert(1)&gt;';
  assert.equal(page.escapeHtml(prose), escaped);
  page.renderDossier({ submission: { submission_id: 'synthetic', student_question: prose,
    counselor_answer: prose, counselor_notes: '</textarea><script>alert(1)</script>', activities: {} } });
  const html = elements.get('dossierContent').innerHTML;
  assert.ok(html.includes(`<div class="student-bubble">"${escaped}"</div>`));
  assert.ok(html.includes(`<div class="counselor-bubble">${escaped}</div>`));
  assert.ok(html.includes('&lt;/textarea&gt;&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.doesNotMatch(html, /<img|<script>/);
});

test('admin REST batch filters malformed session IDs before constructing its in query', async () => {
  const { createSupabaseAdminStore } = await import('../../netlify/functions/admin-api.mjs');
  const calls = [];
  const store = createSupabaseAdminStore({ url: 'https://dev.example.invalid', key: 'fake-service-key',
    fetchImpl: async (url) => { calls.push(new URL(url)); return Response.json([{ session_id: sessionId }]); } });
  const malformed = [null, 123, {}, '', '50', 'not-a-uuid', `${sessionId}),source.eq.ai`,
    ` ${sessionId}`, `${sessionId}\n`, 'zzzzzzzz-2222-4222-8222-222222222222'];
  assert.deepEqual(await store.getAiSessions([]), []);
  assert.deepEqual(await store.getAiSessions(malformed), []);
  assert.equal(calls.length, 0);
  const second = 'ABCDEFAB-3333-4333-8333-333333333333';
  const rows = await store.getAiSessions([...malformed, sessionId, second, sessionId]);
  assert.deepEqual(rows, [{ session_id: sessionId }]);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].searchParams.get('session_id'), `in.(${sessionId},${second})`);
  assert.equal(calls[0].searchParams.get('limit'), '2');
});
