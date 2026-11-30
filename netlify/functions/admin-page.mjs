// Public shell only. Student data always comes from the guarded admin API.
const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
export function createAdminPage({
  url = process.env.SUPABASE_URL,
  key = process.env.SUPABASE_ANON_KEY
} = {}) {
  return async (request) => {
    const headers = {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
      'Content-Security-Policy':
        "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
    };
    if (request.method !== 'GET') return new Response('GET required', { status: 405, headers });
    try {
      const auth = new URL(url);
      if (
        auth.protocol !== 'https:' &&
        !(['localhost', '127.0.0.1'].includes(auth.hostname) && auth.protocol === 'http:')
      )
        throw new Error();
      if (auth.username || auth.password || auth.pathname !== '/' || auth.search || auth.hash)
        throw new Error();
      // Only public publishable/legacy anon keys may reach the browser, never service keys.
      const publicKey =
        typeof key === 'string' &&
        (key.startsWith('sb_publishable_') ||
          (key.split('.').length === 3 &&
            JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role === 'anon'));
      if (!publicKey) throw new Error();
      headers['Content-Security-Policy'] = headers['Content-Security-Policy'].replace(
        "connect-src 'self'",
        `connect-src 'self' ${auth.origin}`
      );
      headers['Content-Type'] = 'text/html; charset=utf-8';
      return new Response(
        `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<script src="/assets/admin/auth-link.js"></script>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Skill Compass · Admin</title>
<meta name="description" content="Skill Compass owner overview">
<meta name="auth-origin" content="${escape(auth.origin)}">
<meta name="auth-key" content="${escape(key)}">
<link rel="stylesheet" href="/school-quiz.css">
<link rel="stylesheet" href="/assets/admin/admin.css">
<script defer src="/school-text.js"></script>
<script defer src="/catalog.js"></script>
<script defer src="/question-trees-data.js"></script>
<script defer src="/scoring.js"></script>
<script defer src="/course-links.js"></script>
<script defer src="/note-text.js"></script>
<script defer src="/report-data.js"></script>
<script defer src="/school-reasons.js"></script>
<script defer src="/school-report.js"></script>
<script type="module" src="/assets/admin/admin.mjs"></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header>
<div>
<strong>Skill Compass</strong>
<span>Admin</span>
</div>
<button id="signout" hidden>Sign out</button>
</header>
<main id="main">
<nav id="admin-nav" hidden aria-label="Admin views" class="toolbar">
<button id="nav-overview" class="secondary" aria-current="page">Overview</button>
<button id="nav-responses" class="secondary">Responses</button>
<label class="toggle"><input id="test-data" type="checkbox"> Include test data</label>
</nav>
<p id="test-banner" hidden>TEST DATA</p>
<section id="signin" class="signin" aria-labelledby="signin-title">
<p class="eyebrow">Owner access</p>
<h1 id="signin-title">Sign in</h1>
<p>Email verification and an authenticator code protect access to Responses.</p>
<form id="email-form">
<label for="email">Email address</label>
<input id="email" name="email" type="email" autocomplete="email" required maxlength="254">
<button>Send sign-in link</button>
</form>
<section id="enrolment" hidden>
<h2>Set up your authenticator</h2>
<p>Scan this code in your authenticator app, or enter the manual secret. Keep the secret private.</p>
<canvas id="qr" role="img" aria-label="Authenticator setup QR code">
</canvas>
<p>Manual secret</p>
<code id="secret" aria-label="Manual secret">
</code>
</section>
<form id="totp-form" hidden>
<label for="totp">Authenticator code</label>
<input id="totp" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required>
<button>Verify authenticator</button>
</form>
<button id="restart" class="secondary" hidden>Start again</button>
</section>
<p id="message" role="status" aria-live="polite">
</p>
<section id="overview" hidden aria-labelledby="overview-title">
<div class="toolbar">
<div>
<p class="eyebrow">School results</p>
<h1 id="overview-title" tabindex="-1">Overview</h1>
</div>
<button id="refresh" class="secondary">Refresh</button>
</div>
<p id="spend">
</p>
<p id="updated">
</p>
<p>Counts are grouped by School and UTC date. Felt-right averages use recorded feedback only.</p>
<div class="table-scroll" role="region" aria-label="School overview" tabindex="0">
<table>
<caption>Responses by School and date</caption>
<thead>
<tr>
<th scope="col">School</th>
<th scope="col">Date (UTC)</th>
<th scope="col">Responses</th>
<th scope="col">Felt right</th>
<th scope="col">AI pick</th>
<th scope="col">Fallback</th>
<th scope="col">Spend (₹)</th>
</tr>
</thead>
<tbody id="schools">
</tbody>
</table>
</div>
<p id="empty" hidden>No Responses yet for this view.</p>
<div id="breakdowns">
</div>
</section>
<section id="responses" hidden aria-labelledby="responses-title">
<h1 id="responses-title" tabindex="-1">Responses</h1>
<form id="response-filters" class="filter-grid">
<div><label for="filter-school">School</label>
<input id="filter-school" name="school" placeholder="School code" maxlength="16" pattern="[A-Z0-9-]{3,16}"></div>
<div><label for="filter-grade">Grade</label>
<select id="filter-grade" name="grade"><option value="">All grades</option>
<option value="11">11</option><option value="12">12</option></select></div>
<div><label for="filter-stream">Subject group</label>
<select id="filter-stream" name="stream"><option value="">All Subject groups</option>
<option value="bio_math">Biology and Maths</option><option value="bio">Biology without Maths</option>
<option value="math">Maths or Computer Science without Biology</option>
<option value="commerce">Commerce</option><option value="humanities">Humanities</option></select></div>
<div><label for="filter-felt">Felt right</label>
<select id="filter-felt" name="felt_max"><option value="">Any feedback</option>
<option value="2">2 or less</option></select></div>
<div><label for="filter-pick">AI pick present</label>
<select id="filter-pick" name="ai_pick"><option value="">Either</option>
<option value="true">Yes</option><option value="false">No</option></select></div>
<div><label for="filter-honesty">Honesty flag</label>
<select id="filter-honesty" name="honesty_flag"><option value="">Any label</option>
<option value="true">Flagged</option><option value="false">No flag</option>
<option value="genuine">Genuine</option><option value="vague">Vague</option><option value="troll">Troll</option>
<option value="contradicts_mcq">Contradicts MCQ</option><option value="injection">Injection</option></select></div>
<div><label for="filter-wanted">Wanted Course differs</label>
<select id="filter-wanted" name="wanted_mismatch"><option value="">Either</option>
<option value="true">Yes</option><option value="false">No</option></select></div>
<div><label for="filter-from">From date</label><input id="filter-from" name="from" type="date"></div>
<div><label for="filter-to">To date</label><input id="filter-to" name="to" type="date"></div>
<div class="filter-actions"><button>Apply filters</button>
<button id="reset-filters" type="button" class="secondary">Reset filters</button></div>
</form>
<form id="report-search" class="report-search">
<div><label for="search-report">Report ID</label>
<input id="search-report" name="report_id" required maxlength="80" pattern="[A-Za-z0-9._-]{1,80}" placeholder="0007-101"></div>
<button>Open Report ID</button></form>
<p id="responses-status" role="status" aria-live="polite"></p>
<div class="table-scroll" role="region" aria-label="Responses list" tabindex="0">
<table><caption>Responses matching your filters</caption>
<thead><tr><th scope="col">Report ID</th><th scope="col">School</th><th scope="col">Date (UTC)</th>
<th scope="col">Grade</th><th scope="col">Subject group</th><th scope="col">Top Course</th>
<th scope="col">Felt right</th></tr></thead><tbody id="response-rows"></tbody></table></div>
<div class="pagination"><button id="previous-page" class="secondary">Previous page</button>
<button id="next-page" class="secondary">Next page</button></div>
</section>
<section id="response-detail" hidden aria-labelledby="detail-title">
<div class="toolbar"><button id="back-responses" class="secondary">Back to Responses</button>
<button id="admin-print">Print report</button></div>
<h1 id="detail-title" tabindex="-1">Response</h1>
<p id="detail-status" role="status" aria-live="polite"></p>
<div id="journey"></div>
</section>
<section id="admin-report" class="school-quiz" hidden aria-label="Student take-home report">
<div id="quizMain" class="wrap"></div>
<footer>Built by BVM Holy Cross College</footer>
</section>
</main>
<footer>Built by BVM Holy Cross College</footer>
</body>
</html>`,
        { headers }
      );
    } catch {
      return new Response('Admin sign-in is unavailable. Contact the owner.', {
        status: 503,
        headers
      });
    }
  };
}
export default async function handler(request) {
  return createAdminPage()(request);
}
