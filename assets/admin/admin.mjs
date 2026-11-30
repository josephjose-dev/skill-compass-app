import { createResponses, setTestDataBanner } from './responses.mjs';
import qrcode from './qrcode-2.0.4.mjs';
import { ADMIN_SESSION_MS } from './admin-policy.mjs';
const $ = (id) => document.getElementById(id);
const origin = document.querySelector('meta[name=auth-origin]').content;
const key = document.querySelector('meta[name=auth-key]').content;
const refusal =
  'Access refused. Sign in with an authorised account and complete two-factor authentication.';
let responses;
let session = null,
  email = '',
  factor = '',
  started = 0,
  endTimer,
  busy = false,
  nextFocus = null,
  epoch = 0;
const text = (id, value) => {
  $(id).textContent = value;
};
const show = (id, visible) => {
  $(id).hidden = !visible;
};
function clearSecret() {
  text('secret', '');
  const c = $('qr');
  c.getContext('2d').clearRect(0, 0, c.width, c.height);
  show('enrolment', false);
}
function reset(message = '') {
  epoch++;
  responses?.reset();
  show('admin-nav', false);
  setTestDataBanner(false);
  session = null;
  email = '';
  factor = '';
  started = 0;
  clearTimeout(endTimer);
  clearSecret();
  $('totp').value = '';
  for (const id of ['totp-form', 'overview', 'signout', 'restart'])
    show(id, false);
  show('signin', true);
  show('email-form', true);
  $('test-data').checked = false;
  $('schools').replaceChildren();
  $('breakdowns').replaceChildren();
  text('spend', '');
  text('updated', '');
  text('message', message);
}
// Native Auth HTTP contract: https://github.com/supabase/auth/blob/master/openapi.yaml
// OTP: https://supabase.com/docs/guides/auth/auth-email-passwordless
// MFA: https://supabase.com/docs/guides/auth/auth-mfa/totp
async function auth(
  path,
  body,
  method = body === undefined ? 'GET' : 'POST',
  token = session?.access_token
) {
  const response = await fetch(origin + '/auth/v1/' + path, {
    method,
    headers: {
      apikey: key,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {})
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error('Sign-in failed. Check your code and try again.');
  return response.status === 204 ? {} : response.json();
}
async function endSession(message = '') {
  const token = session?.access_token;
  reset(message);
  if (token) {
    try {
      await auth('logout?scope=local', {}, 'POST', token);
    } catch {
      /* Local credentials stay cleared even if Auth is unavailable. */
    }
  }
}
function setSession(value) {
  if (typeof value?.access_token !== 'string' || typeof value?.refresh_token !== 'string')
    throw new Error('Sign-in failed. Start again.');
  session = {
    access_token: value.access_token,
    refresh_token: value.refresh_token,
    expires: Date.now() + Number(value.expires_in || 3600) * 1000
  };
}
function isAal2() {
  try {
    return (
      JSON.parse(atob(session.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
        .aal === 'aal2'
    );
  } catch {
    return false;
  }
}
async function action(task) {
  if (busy) return;
  busy = true;
  text('message', 'Working…');
  const controls = [...document.querySelectorAll('button,input,select')];
  controls.forEach((c) => (c.disabled = true));
  try {
    await task();
  } catch (e) {
    text(
      'message',
      e.message === 'refused'
        ? refusal
        : e.message === 'unavailable'
          ? 'Overview could not be loaded. Try Refresh.'
          : 'Sign-in failed. Check your code and try again.'
    );
  } finally {
    busy = false;
    controls.forEach((c) => (c.disabled = false));
    responses?.syncControls();
    if (nextFocus) {
      $(nextFocus).focus();
      nextFocus = null;
    }
  }
}
function drawQr(uri) {
  if (typeof uri !== 'string' || !uri.startsWith('otpauth://totp/') || uri.length > 2048)
    throw new Error('Authenticator setup failed. Start again.');
  const qr = qrcode(0, 'M');
  qr.addData(uri);
  qr.make();
  const canvas = $('qr'),
    n = qr.getModuleCount(),
    scale = 5,
    pad = 4;
  canvas.width = canvas.height = (n + pad * 2) * scale;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000';
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      if (qr.isDark(y, x)) ctx.fillRect((x + pad) * scale, (y + pad) * scale, scale, scale);
}
$('email-form').addEventListener('submit', (e) => {
  e.preventDefault();
  action(async () => {
    email = $('email').value.trim().toLowerCase();
    try {
      await auth('otp?redirect_to=' + encodeURIComponent(location.origin + '/admin'), { email, create_user: false });
    } catch {
      /* Keep the account's existence private. */
    }
    show('email-form', false);
    show('restart', true);
    text('message', 'If this address is authorised, a sign-in link was sent. Open it to continue.');
    nextFocus = 'restart';
  });
});
async function startAuthenticator() {
  const user = await auth('user');
  const factors = Array.isArray(user.factors) ? user.factors : [];
  const verified = factors.find((f) => f.factor_type === 'totp' && f.status === 'verified');
  if (verified) factor = verified.id;
  else {
    // Recover abandoned first-time setup; never remove a verified authenticator.
    for (const f of factors.filter((f) => f.factor_type === 'totp' && f.status === 'unverified'))
      await auth('factors/' + encodeURIComponent(f.id), undefined, 'DELETE');
    const setup = await auth('factors', { factor_type: 'totp', issuer: 'SkillCompass' });
    factor = setup.id;
    if (typeof setup.totp?.secret !== 'string' || setup.totp.secret.length > 256)
      throw new Error('Authenticator setup failed. Start again.');
    drawQr(setup.totp.uri);
    text('secret', setup.totp.secret);
    show('enrolment', true);
  }
  if (typeof factor !== 'string' || !factor)
    throw new Error('Authenticator setup failed. Start again.');
  show('email-form', false);
  show('restart', true);
  show('totp-form', true);
  text('message', 'Enter the current code from your authenticator.');
  nextFocus = 'totp';
}
$('totp-form').addEventListener('submit', (e) => {
  e.preventDefault();
  action(async () => {
    const challenge = await auth('factors/' + encodeURIComponent(factor) + '/challenge', {});
    setSession(
      await auth('factors/' + encodeURIComponent(factor) + '/verify', {
        challenge_id: challenge.id,
        code: $('totp').value
      })
    );
    $('totp').value = '';
    clearSecret();
    if (!isAal2()) {
      reset(refusal);
      throw new Error('refused');
    }
    started = Date.now();
    endTimer = setTimeout(() => {
      void endSession('Session ended. Sign in again.');
    }, ADMIN_SESSION_MS);
    await loadOverview();
  });
});
const format = (value, digits = 1) => Number(value).toFixed(digits);
const labels = {
  not_recorded: 'Not recorded',
  near_home: 'Near home',
  kerala: 'Kerala',
  outside_ok: 'Outside Kerala OK',
  prefer_not: 'Prefer not to say',
  outside_kerala: 'Outside Kerala',
  not_sure: 'Not sure',
  '5plus': '5+ years'
};
const pairs = (values = {}) =>
  Object.entries(values)
    .map(([key, value]) => `${Object.hasOwn(labels, key) ? labels[key] : key}: ${value}`)
    .join(' · ') || 'Not recorded';
function definition(dl, label, value) {
  const dt = document.createElement('dt'),
    dd = document.createElement('dd');
  dt.textContent = label;
  dd.textContent = value;
  dl.append(dt, dd);
}
async function adminRequest(params) {
  const currentEpoch = epoch;
  if (!session || Date.now() - started >= ADMIN_SESSION_MS) {
    await endSession(refusal);
    throw new Error('refused');
  }
  if (session.expires - Date.now() < 60000) {
    const refreshed = await auth('token?grant_type=refresh_token', {
      refresh_token: session.refresh_token
    });
    if (currentEpoch !== epoch) return null;
    setSession(refreshed);
  }
  if (!isAal2()) {
    reset(refusal);
    throw new Error('refused');
  }
  const response = await fetch('/.netlify/functions/admin-api?' + params, {
    headers: { Authorization: 'Bearer ' + session.access_token },
    cache: 'no-store', credentials: 'omit', redirect: 'error',
    signal: AbortSignal.timeout(15000)
  });
  if (currentEpoch !== epoch) return null;
  if ([401, 403].includes(response.status)) {
    reset(refusal);
    throw new Error('refused');
  }
  if (response.status === 404) throw new Error('not_found');
  if (!response.ok) throw new Error('unavailable');
  const body = await response.json();
  return currentEpoch === epoch ? body : null;
}
async function loadOverview() {
  responses?.overview();
  $('schools').replaceChildren();
  $('breakdowns').replaceChildren();
  text('spend', '');
  text('updated', '');
  show('empty', false);
  const body = await adminRequest(new URLSearchParams({
    op: 'overview', source: $('test-data').checked ? 'all' : 'real'
  }));
  if (!body) return;
  for (const group of body.groups) {
    const tr = document.createElement('tr');
    for (const value of [
      group.school_code,
      group.date,
      group.count,
      group.avg_felt_right === null ? 'Not recorded' : format(group.avg_felt_right),
      format(group.ai_pick_pct) + '%',
      format(group.ai_fallback_pct) + '%',
      format(group.cost_inr, 2)
    ]) {
      const td = document.createElement('td');
      td.textContent = value;
      tr.append(td);
    }
    $('schools').append(tr);
    const section = document.createElement('section'),
      heading = document.createElement('h2'),
      dl = document.createElement('dl');
    heading.textContent = `School ${group.school_code} · ${group.date}`;
    definition(dl, 'Top Courses', pairs(group.top_courses));
    definition(
      dl,
      'AI guide interest',
      `Yes: ${group.ai_guide_interest.yes} · Maybe: ${group.ai_guide_interest.maybe} · No: ${group.ai_guide_interest.no} · Not recorded: ${group.ai_guide_interest.not_recorded}`
    );
    definition(
      dl,
      'Boxes marked "not sure yet"',
      `${group.skipped_boxes} boxes in ${group.skipped_responses} of ${group.count} Responses`
    );
    for (const [field, label] of [
      ['years', 'Years of study'],
      ['where', 'Where to study'],
      ['district', 'District']
    ])
      definition(dl, label, pairs(group.plans[field]));
    section.append(heading, dl);
    $('breakdowns').append(section);
  }
  text(
    'spend',
    `Total spend: ₹${format(body.spend.total_inr, 2)} / ₹${format(body.spend.cap_inr, 2)} cap`
  );
  text('updated', 'Updated ' + new Date().toLocaleTimeString());
  setTestDataBanner($('test-data').checked, body.testData);
  show('empty', body.groups.length === 0);
  show('signin', false);
  show('overview', true);
  show('signout', true);
  show('admin-nav', true);
  text('message', '');
  $('overview-title').focus();
}
$('test-data').addEventListener('change', () => {
  setTestDataBanner($('test-data').checked);
  action(() => responses.active() ? responses.loadList(1) : loadOverview());
});
$('refresh').addEventListener('click', () => action(loadOverview));
$('restart').addEventListener('click', () => action(() => endSession()));
$('signout').addEventListener('click', () => action(() => endSession('Signed out.')));
window.addEventListener('pagehide', () => reset());

responses = createResponses({request: adminRequest, run: action});
$('nav-overview').addEventListener('click', () => action(loadOverview));

// Source: https://supabase.com/docs/guides/auth/sessions/implicit-flow
// Local decoding is input validation only; Auth /user and the guarded API verify credentials.
function acceptSignInLink() {
  let fragment = window.takeAdminLink?.() || '';
  if (!fragment) return;
  const params = new URLSearchParams(fragment.slice(1));
  fragment = '';
  action(async () => {
    try {
      const access = params.get('access_token'), refresh = params.get('refresh_token');
      const lifetime = Number(params.get('expires_in'));
      if (params.has('error') || params.get('type') !== 'magiclink' || params.get('token_type') !== 'bearer' ||
          !access || access.length > 16384 || !refresh || refresh.length > 4096 ||
          !Number.isFinite(lifetime) || lifetime <= 0 || lifetime > 86400 ||
          ['access_token', 'refresh_token', 'expires_in', 'type', 'token_type'].some(name => params.getAll(name).length !== 1))
        throw new Error();
      const claims = JSON.parse(atob(access.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (!Number.isFinite(claims.exp) || claims.exp * 1000 <= Date.now()) throw new Error();
      setSession({ access_token: access, refresh_token: refresh, expires_in: lifetime });
      await startAuthenticator();
    } catch {
      reset('Sign-in failed. Request a new link and try again.');
    }
  });
}
acceptSignInLink();
