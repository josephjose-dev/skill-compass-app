import { ADMIN_SESSION_MS } from '../../../assets/admin/admin-policy.mjs';

// verifyToken is a trust boundary: it must return claims only after Supabase
// verifies the bearer token. Tests inject a verifier, never a production bypass.
export const normalizeAdminEmail = (email) => email.trim().toLowerCase();

export function createAdminAuth({ store, verifyToken, now = Date.now }) {
  return async function authenticate(request) {
    const match = /^Bearer ([^\s]+)$/i.exec(request.headers.get('authorization') || '');
    if (!match) return { status: 401 };
    let claims;
    try { claims = await verifyToken(match[1]); }
    catch { return { status: 503 }; }
    const time = now() / 1000;
    if (!claims || typeof claims.sub !== 'string' || !claims.sub ||
        typeof claims.email !== 'string' || !claims.email.trim() ||
        typeof claims.session_id !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(claims.session_id) ||
        !Number.isInteger(claims.iat) || claims.iat > time ||
        !Number.isInteger(claims.exp) || claims.exp <= time) return { status: 401 };
    if (claims.aal !== 'aal2') return { status: 403 };
    const email = normalizeAdminEmail(claims.email);
    if (!await store.isAdmin(email)) return { status: 403 };
    // Persisted atomically, never updated on token refresh or a cold start.
    const firstSeen = Date.parse(await store.getSessionFirstSeen(claims.session_id));
    if (!Number.isFinite(firstSeen)) throw new Error('Admin session storage unavailable');
    if (now() - firstSeen >= ADMIN_SESSION_MS) return { status: 401 };
    return { status: 200, email };
  };
}

export function createSupabaseTokenVerifier({
  url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY, fetchImpl = fetch
} = {}) {
  if (!url || !key) throw new Error('Supabase server configuration missing');
  const endpoint = new URL('/auth/v1/user', url);
  if (endpoint.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(endpoint.hostname)) throw new Error('Supabase requires HTTPS');
  return async function verifyToken(token) {
    if (token.split('.').length !== 3) return null;
    // /user validates the JWT signature and expiry with Supabase Auth. Decoding
    // alone is never verification; MFA/session claims are trusted only afterward.
    const response = await fetchImpl(endpoint, {
      method: 'GET', headers: { apikey: key, Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) {
      if ([400, 401, 403].includes(response.status)) return null;
      throw new Error('Admin authentication unavailable');
    }
    const user = await response.json();
    let claims;
    try { claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')); }
    catch { return null; }
    if (!user.email_confirmed_at || claims?.sub !== user.id ||
        typeof claims?.email !== 'string' || typeof user.email !== 'string' ||
        normalizeAdminEmail(claims.email) !== normalizeAdminEmail(user.email)) return null;
    return { sub: user.id, session_id: claims.session_id, email: normalizeAdminEmail(user.email), aal: claims.aal, iat: claims.iat, exp: claims.exp };
  };
}
