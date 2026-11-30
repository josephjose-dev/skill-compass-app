import { createSupabaseStore } from './lib/db.mjs';
import { reportIdPattern } from './lib/ids.mjs';
import { redact } from './lib/redact.mjs';
import CATALOG from '../../catalog.js';

const json = (status, body, headers = {}) => Response.json(body, { status, headers: {
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", ...headers
} });
const text = (value) => typeof value === 'string' && !value.includes('\u0000') && value.isWellFormed();

// Ticket #54: the results card is about the result: felt_right, discovered_course (yes / no / not_sure, replacing
// learned_new), recommend, the Course wanted and a comment. Feedback stored in the old shape (learned_new) is still accepted.
function validate(body) {
  const keys = ['report_id', 'felt_right', 'learned_new', 'recommend', 'discovered_course', 'wanted_course_id', 'wanted_other', 'why', 'followup_interest'];
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some((key) => !keys.includes(key))) return null;
  const old = body.learned_new !== undefined;
  if (typeof body.report_id !== 'string' || !reportIdPattern.test(body.report_id) ||
      !Number.isInteger(body.felt_right) || body.felt_right < 1 || body.felt_right > 5 ||
      !Number.isInteger(body.recommend) || body.recommend < 0 || body.recommend > 10 ||
      (old ? typeof body.learned_new !== 'boolean' || body.discovered_course !== undefined : !['yes', 'no', 'not_sure'].includes(body.discovered_course)) ||
      (body.followup_interest != null && !['yes', 'maybe', 'no'].includes(body.followup_interest)) ||
      (body.wanted_course_id != null && body.wanted_course_id !== '' && body.wanted_course_id !== 'other' &&
        !CATALOG.COURSES.some(({ id }) => id === body.wanted_course_id)) ||
      (body.wanted_other !== undefined && !text(body.wanted_other)) ||
      (body.why !== undefined && !text(body.why))) return null;
  return { report_id: body.report_id, felt_right: body.felt_right,
    ...(old ? { learned_new: body.learned_new } : { discovered_course: body.discovered_course }), recommend: body.recommend,
    wanted_course_id: !body.wanted_course_id || body.wanted_course_id === 'other' ? null : body.wanted_course_id,
    wanted_other: redact(body.wanted_other || ''), why: redact(body.why || ''),
    ...(body.followup_interest === undefined ? {} : { followup_interest: body.followup_interest }) };
}

async function readJson(request) {
  if (Number(request.headers.get('content-length')) > 65536) throw { status: 413 };
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) throw { status: 415 };
  const reader = request.body?.getReader();
  if (!reader) throw { status: 400 };
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 65536) { await reader.cancel(); throw { status: 413 }; }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } finally { reader.releaseLock(); }
}

export default async function handler(request, runtimeContext) {
  try { return await createFeedbackHandler({ store: createSupabaseStore() })(request, runtimeContext); }
  catch { return json(503, { error: 'Feedback storage unavailable' }); }
}

export function createFeedbackHandler({ store }) {
  return async function handler(request, runtimeContext = {}) {
    if (request.method !== 'POST') return json(405, { error: 'POST required' });
    // Netlify's context IP is trusted; headers cannot select a rate bucket.
    // https://docs.netlify.com/build/functions/api/#context-object
    try {
      if (!await store.consumeSubmitLimit(runtimeContext.ip || 'unknown', 'feedback')) {
        return json(429, { error: 'Too many requests' }, { 'Retry-After': '60' });
      }
    } catch { return json(503, { error: 'Feedback storage unavailable' }); }
    let body;
    try { body = await readJson(request); }
    catch (error) { return json(error.status || 400, { error: 'Invalid JSON request or body too large' }); }
    const row = validate(body);
    if (!row) return json(400, { error: 'Invalid anonymous feedback payload' });
    try {
      await store.insertFeedback(row);
      return json(200, { ok: true });
    } catch (error) {
      // Do not disclose whether this ID exists or already has feedback.
      if (['23505', '23503'].includes(error.code)) return json(200, { ok: true });
      return json(503, { error: 'Feedback storage unavailable' });
    }
  };
}
