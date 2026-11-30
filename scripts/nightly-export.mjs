import { mkdir, realpath, writeFile, appendFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const TABLES = ['schools', 'submissions', 'feedback', 'reviews', 'question_sets', 'spend', 'admins', 'admin_audit', 'admin_sessions', 'ai_sessions', 'submit_rate_limits', 'school_student_numbers'];
const orders = { schools: 'code', submissions: 'report_id', feedback: 'id', reviews: 'report_id', question_sets: 'id', spend: 'id', admins: 'email', admin_audit: 'id', admin_sessions: 'session_id', ai_sessions: 'session_id', submit_rate_limits: 'ip_hash,minute', school_student_numbers: 'school_code' };
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Operational DEV backup, not an anonymised analysis/share bundle. Never log rows or credentials.
// POSIX mode bits do not secure Windows files; the owner must protect the directory with ACLs.
export async function exportBackup({ root: checkout = root, url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY,
  environment = process.env.SUPABASE_ENV, fetchImpl = fetch, date = new Date().toISOString().slice(0, 10) } = {}) {
  if (environment !== 'DEV' || new URL(url).hostname !== 'your-project-ref.supabase.co' || new URL(url).protocol !== 'https:') throw new Error('Approved DEV project required');
  if (!key || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Invalid backup configuration');
  const batches = resolve(checkout, 'analysis', 'batches');
  await mkdir(batches, { recursive: true });
  if (await realpath(batches) !== resolve(await realpath(checkout), 'analysis', 'batches')) throw new Error('Unsafe backup directory');
  const directory = resolve(batches, `backup-${date}`);
  try { await mkdir(directory, { mode: 0o700 }); }
  catch (error) { if (error.code === 'EEXIST') throw new Error('Backup already exists'); throw error; }
  const counts = {};
  // Run with writes paused: Data API pagination is not a transaction-wide snapshot.
  // Source: https://supabase.com/docs/guides/api/pagination
  for (const table of TABLES) {
    const target = resolve(directory, `${table}.jsonl`);
    await writeFile(target, '', { flag: 'wx', mode: 0o600 });
    let count = 0, total;
    for (let offset = 0; ; offset += 500) {
      const endpoint = new URL(`/rest/v1/${table}`, url);
      endpoint.search = new URLSearchParams({ select: '*', order: orders[table], offset, limit: 500 }).toString();
      const response = await fetchImpl(endpoint, { headers: { apikey: key, Authorization: `Bearer ${key}`, Prefer: 'count=exact' }, signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error(`Backup read failed (${table}, HTTP ${response.status}); incomplete directory retained`);
      const currentTotal = Number(response.headers.get('content-range')?.split('/')[1]);
      if (!Number.isSafeInteger(currentTotal) || currentTotal < 0 || (total !== undefined && currentTotal !== total)) throw new Error('Backup count changed or unavailable; pause writes and retry on a new date');
      total = currentTotal;
      const rows = await response.json();
      if (!Array.isArray(rows)) throw new Error('Invalid backup page');
      if (table === 'submissions') {
        for (const row of rows) {
          delete row.dream;
          if (Array.isArray(row.matters_most)) {
            row.matters_most = row.matters_most.filter(x => typeof x === 'string');
          }
        }
      } else if (table === 'ai_sessions') {
        for (const row of rows) {
          delete row.dream;
          if (row.fixed_context && typeof row.fixed_context === 'object') {
            delete row.fixed_context.dream;
            if (Array.isArray(row.fixed_context.matters_most)) {
              row.fixed_context.matters_most = row.fixed_context.matters_most.filter(x => typeof x === 'string');
            }
          }
        }
      }
      if (rows.length) await appendFile(target, rows.map(row => JSON.stringify(row) + '\n').join(''));
      count += rows.length;
      if (rows.length < 500) break;
    }
    if (count !== total) throw new Error('Backup count mismatch; incomplete directory retained');
    counts[table] = count;
  }
  await writeFile(resolve(directory, 'manifest.json'), JSON.stringify({ complete: true, environment: 'DEV', exported_at: new Date().toISOString(), consistency: 'quiescent Data API export; not a transactional snapshot', counts }, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  return { directory, counts };
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  exportBackup().then(result => console.log(JSON.stringify(result))).catch(() => { console.error('DEV backup failed; inspect configuration and incomplete backup directory locally.'); process.exitCode = 1; });
}
