// Owner 2026-11-30: the link is on the owner's resume, so it must work on any day. Supabase's free plan pauses a
// project after 7 days without activity (it happened twice). One tiny read a day keeps it awake.
// A Netlify scheduled function: it runs on the published deploy only and cannot be called from a browser.
import { createSupabaseStore } from './lib/db.mjs';

export const config = { schedule: '@daily' };

export function createKeepAwake({ store, log = (event) => console.warn(JSON.stringify(event)) }) {
  return async function keepAwake() {
    try {
      await store.getSchool('100');
      return new Response(null, { status: 204 });
    } catch {
      log({ event: 'keep_awake_failed' }); // no error text: it may contain connection details
      return new Response(null, { status: 503 });
    }
  };
}

export default async function handler() {
  try { return await createKeepAwake({ store: createSupabaseStore() })(); }
  catch { console.warn(JSON.stringify({ event: 'keep_awake_failed', stage: 'store' })); return new Response(null, { status: 503 }); }
}
