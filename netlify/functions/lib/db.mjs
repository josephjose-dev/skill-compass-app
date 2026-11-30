import { createHmac } from 'node:crypto';
import { limitFor } from './rateLimits.mjs';

// Store interface shared by the local tracer and the server-only Supabase adapter.
export function createMemoryStore({ capInr = 3000, now = Date.now, assertColumns } = {}) {
  const schools = new Map();
  const responses = new Map();
  const feedback = new Map();
  const limits = new Map();
  const quotas = new Map();
  const studentNumbers = new Map();
  // Integer ten-thousandths match Postgres numeric(10,4).
  let totalUnits = 0;
  const capUnits = Math.round(capInr * 10000);
  return {
    async reserveSpend(estimateInr) {
      const estimateUnits = Math.round(estimateInr * 10000);
      if (totalUnits + estimateUnits > capUnits) return false;
      totalUnits += estimateUnits;
      return true;
    },
    async reconcileSpend(estimateInr, actualInr) {
      const nextUnits = totalUnits + Math.round(actualInr * 10000) - Math.round(estimateInr * 10000);
      if (nextUnits < 0) throw new Error('Spend counter cannot be negative');
      totalUnits = nextUnits;
      return totalUnits / 10000;
    },
    async consumeSubmitLimit(ip, namespace = '') {
      const bucket = namespace ? `${namespace}:${ip}` : ip;
      const minute = Math.floor(now() / 60000);
      for (const [key, entry] of limits) if (entry.minute < minute - 1) limits.delete(key);
      let entry = limits.get(bucket);
      if (!entry || entry.minute !== minute) { entry = { minute, count: 0 }; limits.set(bucket, entry); }
      if (entry.count >= limitFor(namespace)) return false;
      entry.count++;
      return true;
    },
    // Same atomic per-code, per-India-day counter as consume_school_ai_quota (0024); no await between check and write.
    async consumeSchoolAiQuota(code, max) {
      const day = new Date(now() + 5.5 * 3600000).toISOString().slice(0, 10), key = `${day}:${code}`;
      for (const old of quotas.keys()) if (!old.startsWith(day)) quotas.delete(old);
      const used = quotas.get(key) || 0;
      if (max <= 0 || used >= max) return false;
      quotas.set(key, used + 1);
      return true;
    },
    async putSchool(row) { schools.set(row.code, structuredClone(row)); },
    async getSchool(code) { return structuredClone(schools.get(code) || null); },
    async saveSchoolResponse(row) {
      if (assertColumns) assertColumns('submissions', row);
      // No await between claim and insert: same transaction semantics as the RPC.
      const existing = [...responses.values()].find(r => r.submission_key === row.submission_key ||
        (row.session_id && r.session_id === row.session_id));
      if (existing) {
        if (existing.school_code !== row.school_code || existing.payload_hash !== row.payload_hash) {
          throw Object.assign(new Error('Claim conflict'), { code: '23505' });
        }
        return { report_id: existing.report_id, created: false };
      }
      const number = (studentNumbers.get(row.school_code) || 0) + 1;
      if (number > 9999) throw new Error('Student number exhausted');
      const report_id = `${String(number).padStart(4, '0')}-${row.school_code}`;
      if (responses.has(report_id)) throw new Error('Report ID collision');
      studentNumbers.set(row.school_code, number);
      responses.set(report_id, structuredClone({ ...row, report_id }));
      return { report_id, created: true };
    },
    async insertResponse(row) {
      if (assertColumns) assertColumns('submissions', row);
      if (responses.has(row.report_id)) throw Object.assign(new Error('Report ID collision'), { code: '23505' });
      responses.set(row.report_id, structuredClone(row));
    },
    async getResponse(id) { return structuredClone(responses.get(id) || null); },
    async insertFeedback(row) {
      if (!responses.has(row.report_id)) throw Object.assign(new Error('Unknown Report ID'), { code: '23503' });
      if (feedback.has(row.report_id)) throw Object.assign(new Error('Duplicate feedback'), { code: '23505' });
      feedback.set(row.report_id, structuredClone(row));
    },
    async getFeedback(id) { return structuredClone(feedback.get(id) || null); },
    async listResponses() { return structuredClone([...responses.values()]); }
  };
}

// No SDK dependency; native fetch talks to Supabase's server-side Data API.
export function createSupabaseStore({
  url = process.env.SUPABASE_URL,
  key = process.env.SUPABASE_SERVICE_ROLE_KEY,
  fetchImpl = fetch
} = {}) {
  if (!url || !key) throw new Error('Supabase server configuration missing');
  const base = new URL('/rest/v1/', url);
  if (base.protocol !== 'https:' && base.hostname !== '127.0.0.1' && base.hostname !== 'localhost') {
    throw new Error('Supabase requires HTTPS');
  }
  async function query(table, method = 'GET', params = {}, body, prefer = 'return=minimal') {
    const endpoint = new URL(table, base);
    endpoint.search = new URLSearchParams(params).toString();
    const response = await fetchImpl(endpoint, {
      method,
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: prefer },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) {
      let detail;
      try { detail = await response.json(); } catch { /* No database details leave this module. */ }
      throw Object.assign(new Error('Response storage unavailable'), { code: detail?.code, status: response.status });
    }
    return method === 'GET' || prefer === 'return=representation' ? response.json() : undefined;
  }
  return {
    async reserveSpend(estimateInr) {
      const result = await query('rpc/reserve_spend', 'POST', {}, { estimate_inr: estimateInr }, 'return=representation');
      if (typeof result !== 'boolean') throw new Error('Invalid spend response');
      return result;
    },
    async reconcileSpend(estimateInr, actualInr) {
      const result = await query('rpc/reconcile_spend', 'POST', {}, { estimate_inr: estimateInr, actual_inr: actualInr }, 'return=representation');
      if (typeof result !== 'number' || !Number.isFinite(result) || result < 0) throw new Error('Invalid spend response');
      return result;
    },
    async consumeSubmitLimit(ip, namespace = '') {
      // Keyed, daily-rotated hash: raw IPs never reach Supabase or the Response.
      const bucket = namespace ? `${namespace}:${ip}` : ip;
      const ip_hash = createHmac('sha256', key).update(`${new Date().toISOString().slice(0, 10)}:${bucket}`).digest('hex');
      return await query('rpc/consume_submit_limit_max', 'POST', {}, { p_ip_hash: ip_hash, p_max: limitFor(namespace) }, 'return=representation') === true;
    },
    async consumeSchoolAiQuota(code, max) {
      return await query('rpc/consume_school_ai_quota', 'POST', {}, { p_school_code: code, p_max: max }, 'return=representation') === true;
    },
    async putSchool(row) { await query('schools', 'POST', { on_conflict: 'code' }, row, 'resolution=merge-duplicates,return=minimal'); },
    async getSchool(code) { return (await query('schools', 'GET', { code: `eq.${code}`, select: '*' }))[0] || null; },
    async saveSchoolResponse(row) {
      const result = await query('rpc/save_school_response', 'POST', {}, { p_row: row }, 'return=representation');
      if (!result || typeof result.report_id !== 'string' || !/^[0-9]{4}-[1-9][0-9]{2}$/.test(result.report_id) ||
          typeof result.created !== 'boolean') throw new Error('Invalid save acknowledgement');
      return result;
    },
    async insertResponse(row) { await query('submissions', 'POST', {}, row); },
    // Plain INSERT: unique/FK constraints settle duplicates and unknown Report IDs atomically.
    async insertFeedback(row) { await query('feedback', 'POST', {}, row); },
    async getFeedback(id) { return (await query('feedback', 'GET', { report_id: `eq.${id}`, select: '*' }))[0] || null; },
    async getResponse(id) { return (await query('submissions', 'GET', { report_id: `eq.${id}`, select: '*' }))[0] || null; },
    async listResponses() {
      const rows = [];
      for (let offset = 0; ; offset += 500) {
        const page = await query('submissions', 'GET', { select: '*', order: 'report_id', offset, limit: 500 });
        rows.push(...page);
        if (page.length < 500) return rows;
      }
    },
    async deleteResponse(id) { await query('submissions', 'DELETE', { report_id: `eq.${id}` }); },
    async deleteSchool(code) { await query('schools', 'DELETE', { code: `eq.${code}` }); }
  };
}
