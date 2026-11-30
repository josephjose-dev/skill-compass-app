import { createSupabaseStore } from './lib/db.mjs';
import SchoolContract from '../../school-contract.js';

const json = (status, body, headers = {}) => Response.json(body, { status, headers: {
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", ...headers
} });

export default async function handler(request, runtimeContext) {
  try { return await createSchoolHandler({ store: createSupabaseStore() })(request, runtimeContext); }
  catch { return json(503, { error: 'School lookup unavailable' }); }
}

export function createSchoolHandler({ store }) {
  return async function handler(request, runtimeContext = {}) {
    if (request.method !== 'GET') return json(405, { error: 'GET required' });
    // Trust Netlify's IP, never a client-selected header; isolate School lookup's budget.
    try {
      if (!await store.consumeSubmitLimit(runtimeContext.ip || 'unknown', 'school')) {
        return json(429, { error: 'Too many requests' }, { 'Retry-After': '60' });
      }
    } catch { return json(503, { error: 'School lookup unavailable' }); }
    const params = new URL(request.url).searchParams;
    const code = params.get('s');
    if (params.getAll('s').length !== 1 || [...params.keys()].some((key) => key !== 's') ||
        !SchoolContract.schoolCodePattern.test(code || '')) return json(400, { error: 'Invalid School code' });
    try {
      const school = await store.getSchool(code);
      return json(200, { active: school?.active === true });
    } catch { return json(503, { error: 'School lookup unavailable' }); }
  };
}
