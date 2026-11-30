const test = require('node:test');
const assert = require('node:assert/strict');
const clock = Date.parse('2026-10-10T12:00:00Z');
const claims = { sub: 'owner', session_id: '11111111-1111-4111-8111-111111111111',
  email: 'owner@example.invalid', aal: 'aal2', iat: clock / 1000 - 60, exp: clock / 1000 + 3600 };
test('admin detail/review and export preserve numeric and legacy Report IDs', async () => {
  const { createAdminHandler } = await import('../../netlify/functions/admin-api.mjs');
  const { createExportBundle } = await import('../../netlify/functions/lib/exportBundle.mjs');
  for (const report_id of ['0007-101', 'SC-WEB-7K4Q']) {
    const row = { report_id, source: 'real', school_code: '101', created_at: new Date(clock).toISOString(),
      det_ranking: [], final_top3: [], answers: {}, feedback: null, review: null };
    const store = { isAdmin: async () => true, getSessionFirstSeen: async () => new Date(clock).toISOString(),
      recordAudit: async () => {}, getJourney: async id => id === report_id ? row : null,
      async writeReview(review) { row.review = review; return { review, source: 'real', school_code: '101' }; } };
    const handler = createAdminHandler({ store, verifyToken: async () => claims, now: () => clock });
    const detail = await handler(new Request(`http://localhost/admin-api?op=detail&report_id=${report_id}`,
      { headers: { Authorization: 'Bearer fixture' } }));
    assert.equal(detail.status, 200); assert.equal((await detail.json()).row.report_id, report_id);
    const reviewed = await handler(new Request('http://localhost/admin-api?op=review', { method: 'POST',
      headers: { Authorization: 'Bearer fixture', 'Content-Type': 'application/json' },
      body: JSON.stringify({ report_id, status: 'reviewed', tags: [], note: '' }) }));
    assert.equal(reviewed.status, 200); assert.equal((await reviewed.json()).review.report_id, report_id);
    const bundle = createExportBundle({ rows: [row], questionSets: [], filters: {}, adminEmail: claims.email,
      exportedAt: new Date(clock).toISOString(), spend: { total_inr: 0, cap_inr: 3000 } });
    assert.ok(bundle.includes(Buffer.from(report_id)));
  }
});
