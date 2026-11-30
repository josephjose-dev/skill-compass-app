import { createExportBundle } from './lib/exportBundle.mjs';
import { isTestSchool, personalisedCount } from '../../assets/admin/admin-policy.mjs';
import { createAdminAuth, createSupabaseTokenVerifier, normalizeAdminEmail } from './lib/adminAuth.mjs';

const json = (status, body) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store', 'Vary': 'Authorization' }
});

const AI_SESSION_BATCH_SIZE = 100;
async function readSessionBatches(ids, readBatch) {
  const sessions = [];
  for (let offset = 0; offset < ids.length; offset += AI_SESSION_BATCH_SIZE)
    sessions.push(...await readBatch(ids.slice(offset, offset + AI_SESSION_BATCH_SIZE)));
  return sessions;
}

const sources = ['real', 'synthetic', 'staff_test', 'dry_run', 'all'];
const filterNames = ['school', 'grade', 'stream', 'felt_max', 'overridden', 'ai_pick', 'honesty_flag', 'wanted_mismatch', 'from', 'to', 'source'];
const identifier = /^[A-Za-z0-9._-]{1,80}$/;
const accepted = (row) => row.override?.accepted === true || row.override?.accepted === 'true';
const sourceOf = (row) => row.source === 'real' && isTestSchool(row.school_code) ? 'staff_test' : row.source;
const sessionSummaryColumns = 'session_id,source,fallback_reason,labels,model,cost_inr,generate_latency_ms,reason_source,reason_fallback_reason,reason_model,reason_cost_inr,reason_latency_ms';

function callAudit(session, prefix, latencyKey) {
  return {
    source: session[prefix + 'source'] ?? null,
    fallback_reason: session[prefix + 'fallback_reason'] ?? null,
    model: session[prefix + 'model'] ?? null,
    cost_inr: session[prefix + 'cost_inr'] ?? null,
    latency_ms: session[latencyKey] ?? null
  };
}

// Admin-only projection. Missing T3 data stays empty; never guess reason usage
// from generation usage. Keep prose raw in JSON and escape at the display sink.
function sessionAudit(session) {
  const call = (prefix, latencyKey) => ({
    ...callAudit(session, prefix, latencyKey),
    tokens_in: session[prefix + 'tokens_in'] ?? null,
    tokens_out: session[prefix + 'tokens_out'] ?? null
  });
  return {
    session_id: session.session_id, source: session.source ?? null,
    fallback_reason: session.fallback_reason ?? null, questions: session.questions ?? null,
    section_answers: session.section_answers ?? {}, written: session.written ?? {},
    labels: session.labels ?? {}, extra_courses: session.extra_courses ?? [],
    adjustments: session.adjustments ?? [], pick: session.pick ?? null,
    prompt_version: session.prompt_version ?? null, personalised_count: personalisedCount(session.questions),
    generate: call('', 'generate_latency_ms'), reason: call('reason_', 'reason_latency_ms')
  };
}

function sessionSummary(session) {
  const counts = {};
  for (const label of Object.values(session.labels || {})) {
    if (['genuine', 'vague', 'troll', 'contradicts_mcq', 'injection'].includes(label)) counts[label] = (counts[label] || 0) + 1;
  }
  return {
    session_id: session.session_id, source: session.source ?? null,
    fallback_reason: session.fallback_reason ?? null, label_counts: counts,
    generate: callAudit(session, '', 'generate_latency_ms'), reason: callAudit(session, 'reason_', 'reason_latency_ms')
  };
}

function cleanAdminRow(row) {
  if (!row) return row;
  const clean = { ...row };
  delete clean.dream;
  if (Array.isArray(clean.matters_most)) {
    clean.matters_most = clean.matters_most.filter((x) => typeof x === 'string');
  }
  return clean;
}

async function withSessionAudit(store, row) {
  const clean = cleanAdminRow(row);
  if (!clean.session_id) return clean;
  const session = await store.getAiSession(clean.session_id);
  return { ...clean, ai_session: session ? sessionAudit(session) : null };
}

async function withSessionAudits(store, rows) {
  // Remove copied session prose/evidence too, not just the nested audit.
  rows = rows.map(({ plans, answers, ai_questions, ai_answers, written, honesty, override, ai_note, thinking_answers, skipped_boxes, quiz_feedback, dream, clash_answers, ...row }) => {
    if (Array.isArray(row.matters_most)) {
      row.matters_most = row.matters_most.filter((x) => typeof x === 'string');
    }
    return row;
  });
  const ids = [...new Set(rows.map((row) => row.session_id).filter(Boolean))];
  if (!ids.length) return rows;
  const sessions = new Map((await store.getAiSessions(ids)).map((session) => [session.session_id, session]));
  return rows.map((row) => !row.session_id ? row : {
    ...row, ai_session: sessions.has(row.session_id) ? sessionSummary(sessions.get(row.session_id)) : null
  });
}

function dateBound(value, end) {
  if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z)?$/.test(value)) throw new Error('Invalid date');
  const time = Date.parse(value);
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== value.slice(0, 10)) throw new Error('Invalid date');
  return time + (end && value.length === 10 ? 86399999 : 0);
}

export function parseFilters(params) {
  for (const key of params.keys()) {
    if (!['op', 'page', 'report_id', ...filterNames].includes(key) || params.getAll(key).length !== 1) throw new Error('Invalid parameter');
  }
  const filters = { source: params.has('source') ? params.get('source') : 'real' };
  if (!sources.includes(filters.source)) throw new Error('Invalid source');
  for (const key of filterNames.filter((key) => key !== 'source')) {
    if (!params.has(key)) continue;
    const value = params.get(key);
    if (['school', 'stream', 'honesty_flag'].includes(key) && !identifier.test(value)) throw new Error('Invalid identifier');
    if (key === 'school' && !/^[A-Z0-9-]{3,16}$/.test(value)) throw new Error('Invalid School code');
    if (key === 'grade' && !['11', '12'].includes(value)) throw new Error('Invalid grade');
    if (key === 'felt_max' && !/^[1-5]$/.test(value)) throw new Error('Invalid felt-right');
    if (['overridden', 'ai_pick', 'wanted_mismatch'].includes(key) && !['true', 'false'].includes(value)) throw new Error('Invalid boolean');
    if (['from', 'to'].includes(key)) dateBound(value, key === 'to');
    filters[key] = value;
  }
  if (filters.from && filters.to && dateBound(filters.from) > dateBound(filters.to, true)) throw new Error('Invalid range');
  const pageValue = params.get('page') ?? '1';
  const page = Number(pageValue);
  if (!/^[1-9]\d*$/.test(pageValue) || !Number.isSafeInteger(page) || page > 1000000) throw new Error('Invalid page');
  return { filters, page };
}

export function matches(row, filters) {
  if (filters.source !== 'all' && sourceOf(row) !== filters.source) return false;
  if (filters.school && row.school_code !== filters.school) return false;
  if (filters.grade && row.grade !== Number(filters.grade)) return false;
  if (filters.stream && row.stream_group !== filters.stream) return false;
  if (filters.felt_max && (row.feedback?.felt_right == null || row.feedback.felt_right > Number(filters.felt_max))) return false;
  if (filters.overridden && accepted(row) !== (filters.overridden === 'true')) return false;
  if (filters.ai_pick && Boolean(row.ai_pick_present) !== (filters.ai_pick === 'true')) return false;
  if (filters.honesty_flag) {
    const labels = Object.values(row.honesty || {}).map((value) => typeof value === 'string' ? value : value?.label);
    const flagged = labels.some((label) => label && label !== 'genuine');
    if (['true', 'false'].includes(filters.honesty_flag)) {
      if (flagged !== (filters.honesty_flag === 'true')) return false;
    } else if (!labels.includes(filters.honesty_flag)) return false;
  }
  if (filters.wanted_mismatch) {
    const wanted = row.feedback?.wanted_course_id;
    const final = row.final_top3?.[0]?.id;
    if (!wanted || !final || (wanted !== final) !== (filters.wanted_mismatch === 'true')) return false;
  }
  const time = Date.parse(row.created_at);
  if (filters.from && !(time >= dateBound(filters.from))) return false;
  if (filters.to && !(time <= dateBound(filters.to, true))) return false;
  return true;
}

// #25 filters inspect the stored session, not legacy override acceptance.
// Keep those labels/quotes out of the list projection.
async function filterJourneys(store, rows, filters) {
  if (!filters.ai_pick && !filters.honesty_flag) return rows.filter((row) => matches(row, filters));
  const { ai_pick, honesty_flag, ...basic } = filters;
  rows = rows.filter((row) => matches(row, basic));
  const ids = [...new Set(rows.map((row) => row.session_id).filter(Boolean))];
  const [picks, sessions] = await Promise.all([
    ai_pick && ids.length ? store.getAiPicks(ids) : [],
    honesty_flag ? readSessionBatches(ids, (batch) => store.getAiSessions(batch)) : []
  ]);
  const picksById = new Map(picks.map((session) => [session.session_id, session.pick]));
  const labelsById = new Map(sessions.map((session) => [session.session_id, session.labels]));
  return rows.filter((row) => matches({
    ...row, ai_pick_present: picksById.get(row.session_id) != null,
    honesty: labelsById.get(row.session_id) ?? row.honesty
  }, filters));
}

function overview(rows, picks) {
  const groups = new Map();
  for (const row of rows) {
    const date = new Date(row.created_at).toISOString().slice(0, 10);
    const key = JSON.stringify([row.school_code, date]);
    if (!groups.has(key)) groups.set(key, { school_code: row.school_code, date, count: 0, feedback_count: 0,
      felt_total: 0, skipped_boxes: 0, skipped_responses: 0, overridden: 0, ai_picks: 0, fallback: 0, cost_units: 0, top_courses: Object.create(null),
      ai_guide_interest: { yes: 0, maybe: 0, no: 0, not_recorded: 0 },
      plans: { years: Object.create(null), where: Object.create(null), district: Object.create(null) } });
    const group = groups.get(key);
    group.count++;
    if (row.feedback?.felt_right != null) { group.feedback_count++; group.felt_total += Number(row.feedback.felt_right); }
    if (Array.isArray(row.skipped_boxes) && row.skipped_boxes.length) { group.skipped_boxes += row.skipped_boxes.length; group.skipped_responses++; }
    if (accepted(row)) group.overridden++;
    if (picks.get(row.session_id) != null) group.ai_picks++;
    const interest = row.feedback?.followup_interest;
    group.ai_guide_interest[['yes', 'maybe', 'no'].includes(interest) ? interest : 'not_recorded']++;
    for (const key of ['years', 'where', 'district']) {
      const value = typeof row.plans?.[key] === 'string' && row.plans[key] ? row.plans[key] : 'not_recorded';
      group.plans[key][value] = (group.plans[key][value] || 0) + 1;
    }
    if (row.ai_status?.startsWith('fallback_')) group.fallback++;
    group.cost_units += Math.round(Number(row.cost_inr || 0) * 10000);
    const course = row.final_top3?.[0]?.id;
    if (course) group.top_courses[course] = (group.top_courses[course] || 0) + 1;
  }
  return [...groups.values()].map((group) => ({
    school_code: group.school_code, date: group.date, count: group.count, feedback_count: group.feedback_count,
    avg_felt_right: group.feedback_count ? group.felt_total / group.feedback_count : null,
    overridden_pct: group.overridden * 100 / group.count, ai_pick_pct: group.ai_picks * 100 / group.count,
    ai_fallback_pct: group.fallback * 100 / group.count,
    cost_inr: group.cost_units / 10000, top_courses: group.top_courses,
    ai_guide_interest: group.ai_guide_interest, plans: group.plans,
    skipped_boxes: group.skipped_boxes, skipped_responses: group.skipped_responses
  })).sort((a, b) => String(a.school_code).localeCompare(String(b.school_code)) || a.date.localeCompare(b.date));
}

async function parseReview(request, params) {
  if ([...params.keys()].some((key) => key !== 'op') || params.getAll('op').length !== 1) return { status: 400 };
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return { status: 415 };
  const reader = request.body?.getReader();
  if (!reader) return { status: 400 };
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 16384) { await reader.cancel(); return { status: 413 }; }
      chunks.push(value);
    }
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!body || Array.isArray(body) || typeof body !== 'object' ||
        Object.keys(body).length !== 4 || Object.keys(body).some((key) => !['report_id', 'status', 'tags', 'note'].includes(key)) ||
        typeof body.report_id !== 'string' || !identifier.test(body.report_id) ||
        !['new', 'reviewed', 'actioned'].includes(body.status) ||
        !Array.isArray(body.tags) || body.tags.length > 20 ||
        body.tags.some((tag) => typeof tag !== 'string' || !tag.trim() || tag.length > 50 || tag.includes('\u0000') || !tag.isWellFormed()) ||
        !(body.note === null || (typeof body.note === 'string' && body.note.length <= 2000 && !body.note.includes('\u0000') && body.note.isWellFormed()))) return { status: 400 };
    return { review: body };
  } catch { return { status: 400 }; }
  finally { reader.releaseLock(); }
}

export function createAdminHandler({ store, verifyToken, now = Date.now }) {
  const authenticate = createAdminAuth({ store, verifyToken, now });
  return async function handler(request) {
    const params = new URL(request.url).searchParams;
    const op = params.get('op') || '';
    let filters = { source: 'real' };
    let email = null;
    let response;
    let reviewAudited = false;
    try {
      const auth = await authenticate(request);
      if (auth.status !== 200) response = json(auth.status, { error: auth.status === 503 ? 'Admin service unavailable' : 'Unauthorized' });
      else {
        email = auth.email;
        if (op === 'review') {
          if (request.method !== 'POST') response = json(405, { error: 'POST required' });
          else {
            const parsed = await parseReview(request, params);
            if (parsed.status) response = json(parsed.status, { error: 'Invalid review' });
            else {
              const result = await store.writeReview(parsed.review, email);
              if (!result) response = json(404, { error: 'Response not found' });
              else {
                reviewAudited = true;
                response = json(200, { review: result.review, testData: sourceOf(result) !== 'real' });
              }
            }
          }
        } else if (request.method !== 'GET') response = json(405, { error: 'GET required' });
        else if (!['list', 'overview', 'detail', 'export'].includes(op)) response = json(400, { error: 'Invalid operation' });
        else {
          let parsed;
          try { parsed = parseFilters(params); }
          catch { response = json(400, { error: 'Invalid filters' }); }
          if (parsed) {
            filters = parsed.filters;
            if (op === 'detail') {
              const id = params.get('report_id');
              if (!id || !identifier.test(id)) response = json(400, { error: 'Invalid Report ID' });
              else {
                const row = await store.getJourney(id);
                if (!row || !(await filterJourneys(store, [row], filters)).length) response = json(404, { error: 'Response not found' });
                else response = json(200, { row: await withSessionAudit(store, row), question_set: row.question_set_id ? await store.getQuestionSet(row.question_set_id) : null,
                  testData: sourceOf(row) !== 'real' });
              }
            } else {
              const rows = (await filterJourneys(store, await store.listJourneys(), filters))
                .sort((a, b) => b.created_at.localeCompare(a.created_at) || a.report_id.localeCompare(b.report_id));
              if (op === 'export' && rows.length > 500) {
                response = json(413, { error: 'Export exceeds 500 rows; use the CLI' });
              } else if (op === 'export') {
                const bundle = await exportJourneys({ store, rows, filters, email, exportedAt: new Date(now()).toISOString(), via: 'api' });
                response = new Response(bundle, { headers: {
                  'Content-Type': 'application/zip', 'Content-Disposition': 'attachment; filename="compass-export.zip"',
                  'Cache-Control': 'no-store', 'Vary': 'Authorization', 'X-Content-Type-Options': 'nosniff'
                } });
                reviewAudited = true;
              } else if (op === 'overview') {
                const ids = [...new Set(rows.map((row) => row.session_id).filter(Boolean))];
                const sessions = ids.length ? await store.getAiPicks(ids) : [];
                const picks = new Map(sessions.map((session) => [session.session_id, session.pick]));
                response = json(200, { groups: overview(rows, picks), spend: await store.getSpend(),
                  testData: rows.some((row) => sourceOf(row) !== 'real') });
              }
              else {
                const pageRows = rows.slice((parsed.page - 1) * 50, parsed.page * 50);
                response = json(200, { rows: await withSessionAudits(store, pageRows), total: rows.length, page: parsed.page, pageSize: 50,
                  testData: rows.some((row) => sourceOf(row) !== 'real') });
              }
            }
          }
        }
      }
    } catch { response = json(503, { error: 'Admin service unavailable' }); }
    // Public/rejected requests cannot grow the audit table or force DB writes.
    if (!email || reviewAudited) return response;
    const detail = { filters, status: response.status };
    if (op === 'export') detail.via = 'api';
    if (op === 'detail' && identifier.test(params.get('report_id') || '')) detail.report_id = params.get('report_id');
    try { await store.recordAudit({ email, action: ['list', 'detail', 'overview', 'review', 'export'].includes(op) ? op : 'invalid', detail }); }
    catch { return json(503, { error: 'Admin service unavailable' }); }
    return response;
  };
}

// Separate from the Response writer: only review/audit and first-seen session
// RPCs mutate data. Native fetch keeps service keys server-side.
export function createSupabaseAdminStore({
  url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY, fetchImpl = fetch
} = {}) {
  if (!url || !key) throw new Error('Supabase server configuration missing');
  const base = new URL('/rest/v1/', url);
  if (base.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(base.hostname)) throw new Error('Supabase requires HTTPS');
  async function query(table, params = {}, body, representation = false) {
    const endpoint = new URL(table, base);
    endpoint.search = new URLSearchParams(params).toString();
    const response = await fetchImpl(endpoint, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: representation ? 'return=representation' : 'return=minimal' },
      body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error('Admin storage unavailable');
    return body === undefined || representation ? response.json() : undefined;
  }
  async function all(table, order) {
    const rows = [];
    for (let offset = 0; ; offset += 500) {
      const page = await query(table, { select: '*', order, offset, limit: 500 });
      rows.push(...page);
      if (page.length < 500) return rows;
    }
  }
  async function one(table, column, value) {
    return (await query(table, { select: '*', [column]: `eq.${value}`, limit: 1 }))[0] || null;
  }
  return {
    async isAdmin(email) { return !!await one('admins', 'email', normalizeAdminEmail(email)); },
    async getSessionFirstSeen(sessionId) {
      return query('rpc/admin_session_first_seen', {}, { p_session_id: sessionId }, true);
    },
    async recordAudit(row) { await query('admin_audit', {}, row); },
    async writeReview(review, email) {
      return query('rpc/admin_write_review', {}, {
        p_report_id: review.report_id, p_status: review.status, p_tags: review.tags,
        p_note: review.note, p_reviewer: email
      }, true);
    },
    async getAiPicks(sessionIds) {
      const ids = [...new Set(sessionIds)];
      if (ids.some((id) => !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))) {
        throw new Error('Invalid AI session ID');
      }
      return readSessionBatches(ids, (batch) => query('ai_sessions', {
        select: 'session_id,pick', session_id: `in.(${batch.join(',')})`, limit: AI_SESSION_BATCH_SIZE
      }));
    },
    async listJourneys() {
      const [rows, feedback, reviews] = await Promise.all([
        all('submissions', 'report_id'), all('feedback', 'report_id'), all('reviews', 'report_id')
      ]);
      const feedbackById = new Map(feedback.map((row) => [row.report_id, row]));
      const reviewsById = new Map(reviews.map((row) => [row.report_id, row]));
      return rows.map((row) => ({ ...row, feedback: feedbackById.get(row.report_id) || null, review: reviewsById.get(row.report_id) || null }));
    },
    async getJourney(id) {
      const row = await one('submissions', 'report_id', id);
      if (!row) return null;
      const [feedback, review] = await Promise.all([one('feedback', 'report_id', id), one('reviews', 'report_id', id)]);
      return { ...row, feedback, review };
    },
    async getQuestionSet(id) { return one('question_sets', 'id', id); },
    async getAiSession(id) { return one('ai_sessions', 'session_id', id); },
    async getAiSessions(ids) {
      ids = [...new Set(ids.filter((id) => typeof id === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)))];
      if (!ids.length) return [];
      return query('ai_sessions', { select: sessionSummaryColumns, session_id: `in.(${ids.join(',')})`, limit: ids.length });
    },
    async getSchoolNames() { return (await all('schools', 'code')).map(row => row.name).filter(Boolean); },
    async getSpend() {
      const row = await one('spend', 'id', 1);
      if (!row) throw new Error('Admin storage unavailable');
      return row;
    }
  };
}

export default async function handler(request) {
  try {
    return await createAdminHandler({ store: createSupabaseAdminStore(), verifyToken: createSupabaseTokenVerifier() })(request);
  } catch { return json(503, { error: 'Admin service unavailable' }); }
}

// Shared API/CLI orchestration: export only after every referenced set resolves and audit succeeds.
export async function exportJourneys({store, rows, filters, email, exportedAt, via = 'api'}) {
  if (!['api', 'cli'].includes(via)) throw new Error('Invalid export origin');
  const questionSets = [];
  for (const id of [...new Set(rows.map(row => row.question_set_id).filter(Boolean))].sort()) {
    const set = await store.getQuestionSet(id);
    if (!set) throw new Error('Referenced question set unavailable');
    questionSets.push(set);
  }
  const [spend, schoolNames] = await Promise.all([store.getSpend(), store.getSchoolNames()]);
  const bundle = createExportBundle({rows, questionSets, filters, adminEmail:email, exportedAt, spend, schoolNames});
  await store.recordAudit({email, action:'export', detail:{filters, status:200, row_count:rows.length, via}});
  return bundle;
}
