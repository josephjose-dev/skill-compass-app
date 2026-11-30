// Q-023 shared-fallback contract: prepare only the bank wording. No AI call,
// session, weights, selection rules or honesty labels cross this boundary.
import { json, readBody, fixedContext, buildFallback, studentSection, createAiSessionStore } from './lib/fallback.mjs';
import SchoolContract from '../../school-contract.js';

export function createClientFallbackHandler({ store } = {}) {
  return async (request, context = {}) => {
    if (request.method !== 'POST') return json(405, { error: 'POST required' });
    try {
      if (!await store.consumeSubmitLimit(context.ip || 'unknown', 'client-fallback')) return json(429, { error: 'Too many requests' });
      const body = await readBody(request), fixed = fixedContext(body);
      if (!fixed || !SchoolContract.schoolCodePattern.test(body.school_code || '') || !(await store.getSchool(body.school_code))?.active) {
        return json(400, { error: 'Invalid anonymous quiz payload' });
      }
      return json(200, { section: studentSection(buildFallback(fixed.session.result(), body.subject_group, body.maths_answer, body.subjects)) });
    } catch (error) {
      return json(error.status || 503, { error: 'Section unavailable' });
    }
  };
}

export default async function handler(request, context) {
  try { return await createClientFallbackHandler({ store: createAiSessionStore() })(request, context); }
  catch { return json(503, { error: 'Section unavailable' }); }
}
