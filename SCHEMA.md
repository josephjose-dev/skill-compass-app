# SCHEMA.md — Skill Compass data model

## HANDOFF-28 / #30 — Open demo School (migration 0015)

`supabase/migrations/0015_open_demo_school.sql` inserts School code `100`, name
`Open demo`, active `true`. Its `ON CONFLICT (code) DO UPDATE` makes reapplication
idempotent. The coordinator recorded it applied to DEV on 2026-10-12 with the
owner's approval; the #30 implementer did not apply it or add a migration.
It adds no columns, PII category or retention policy. Since 2026-11-02 (owner
decision) there is one link for every School: the page ignores `?s=` and each
student types the School code on the first screen. The code must be valid and
active; there is no default code, so nothing falls back to 100. Typing `100` uses
the demo School with Source `real`; its Report IDs end in `-100`.
Rollback: mark School 100 inactive (coordinator/owner action); retain Responses.

PII class: **P0** means none. **P1** means derived, anonymized or quasi-identifying. **P2** means direct personal data (name, phone, school), treated as belonging to a minor.

---

## 1. PROD Sheet: "BVM Skill Compass Responses" — CURRENT (as-found, 2026-09-25)

Tag: **PROD / CRITICAL**. Owner: **UNVERIFIED** (see INVENTORY). The deployed script is the *old 9-course version*, according to SESSION_LOG §5. The repo's `bvm-google-apps-script.js` has **not** been deployed there.

### Tab `Responses` (columns per the repo script's `setupSpreadsheet()`, not yet confirmed against the live sheet)

| # | Column | Source field | PII | Notes / problems |
|---|---|---|---|---|
| A | Timestamp | server `new Date()` | P0 | Stored as a locale **string**, not a Date, so it can't be sorted or filtered reliably |
| B | Student Name | `name` | **P2** | No consent recorded |
| C | WhatsApp Number | `phone` | **P2** | No consent recorded; length-only validation |
| D | School / District | `school` | **P2** | |
| E | +2 Stream | `stream` | P1 | |
| F | Top Match Course | `topCourse` | P1 | Funnel tag is **concatenated into the course name** (`"... [🔥 HOT ...]"`) |
| G | Match % | `topPct` | P1 | |
| H | Funnel Category | derived in `doPost` | P1 | Includes **`⚡ WARM (Allied BVM Bridge Match)`**, which violates P1 |
| I | 2nd Match | `secondMatch` | P1 | |
| J | 3rd Match | `thirdMatch` | P1 | |
| K | Top 3 Interests | `topInterests[]` | P1 | Full label text, not IDs |
| L | Top 3 Skills | `topSkills[]` | P1 | Full label text, not IDs |
| M | Top Course Scores | `allScores[]` (top 8) | P1 | JSON string |
| N | Admissions Outreach Status | constant `"New WhatsApp Lead"` | P0 | Set for **every** row, whether or not the student agreed to be contacted |

Note: the CSV template (`bvm-skill-compass-template.csv`) has **12** columns in a different order (no Funnel Category or Scores). It is out of sync with the script.

### Tab `📊 Director's Dashboard`

It shows formula KPIs: total count, HOT count, **WARM count** (P1 violation), "BVM Funnel Share" (which is HOT+WARM), a 20-course COUNTIF table (stale, since the catalog has 28 courses) and stream counts. The COUNTIF wildcards overlap. For example, `*B.Com*` also matches the FinTech course's "B.Com FinTech".

Retention: **none defined.**

---

## 2. v2 schema. Status: ADOPTED for the local prototype (HANDOFF-02); retention still pending Q-004

**Decision 2026-09-25:** contact fields (`name`, `phone`, `district`, `consent_contact`, `consent_text_version`, `submitted_at`, `outreach_status`) live in a separate **`Contacts`** tab keyed by `submission_id`. `Responses` holds no PII. `school` is replaced by `district` pending Q-005. `outreach_status` is `NEW` only if `consent_contact`, otherwise `DO_NOT_CONTACT`. The table below lists every field; P2 fields are physically in `Contacts`.

### Tab `Responses` (one row per completed quiz, with or without contact)

| Column | Type | PII | Purpose | Retention |
|---|---|---|---|---|
| `submitted_at` | Date (server) | P0 | Ordering | Same as row |
| `submission_id` | UUID (client) | P0 | Dedupe and idempotency | Same as row |
| `app_version` | string | P0 | Know which catalog and scoring version produced the row | Same as row |
| `stream` | enum `Science\|Commerce\|Humanities` | P1 | Analytics | TBD (Q-004) |
| `top1_id`, `top1_pct` | course id, int | P1 | Analytics | TBD |
| `top2_id`, `top2_pct` | course id, int | P1 | Analytics / ambiguity tuning | TBD |
| `top3_id`, `top3_pct` | course id, int | P1 | Analytics | TBD |
| `match_type` | enum `DIRECT_BVM_MATCH\|NATIONAL_MATCH` | P1 | Funnel reporting (binary, no bridge) | TBD |
| `top_interest_ids` | csv of ids | P1 | Analytics | TBD |
| `top_skill_ids` | csv of ids | P1 | Analytics | TBD |
| `consent_report` | bool | P0 | Consent A: send my report | Same as row |
| `consent_contact` | bool | P0 | Consent B: BVM may contact me | Same as row |
| `consent_text_version` | string | P0 | Proves which wording the student saw | Same as row |
| `name` | string | **P2** | Only if `consent_report`; otherwise empty | TBD (Q-004) |
| `phone` | string (E.164, +91) | **P2** | Only if `consent_report` | TBD (Q-004) |
| `school` | string | **P2** | Only if `consent_report`. Is it needed at all? (Q-005) | TBD |
| `outreach_status` | enum | P0 | Set **only** if `consent_contact` is true; otherwise `DO_NOT_CONTACT` | Same as row |

Design choices:
- IDs, not labels, are stored for courses, interests and skills, so the dashboard can join to a static lookup tab and relabeling doesn't break COUNTIFs.
- All user strings are sanitized server-side. A leading `= + - @` gets an apostrophe prefix to block formula injection.
- PII could live in a separate `Contacts` tab keyed by `submission_id`, so analytics can be shared without contact data. This is recommended; decide it in HANDOFF-02.

### Tab `Dashboard` (v2)

Same KPIs minus WARM, plus: contact-consent rate, a 28-course table driven by `top1_id`, and a DEV-only ambiguity-rate cell (the share of rows with `top1_pct - top2_pct ≤ threshold`) to tune the Gemini trigger from real data.

### Script Properties (DEV and PROD, separately)

| Key | Purpose |
|---|---|
| `ENV` | `DEV` or `PROD`, echoed in responses for sanity checks |
| `MAX_DAILY_GEMINI_CALLS` | Circuit breaker (later handoff) |
| `GEMINI_CALLS_<yyyy-mm-dd>` | Daily counter (later handoff) |
| `GEMINI_API_KEY` | Later handoff. Paid-tier key, college-owned Cloud project |

---

## 3. Prototype analytics database (HANDOFF-06). ADOPTED 2026-09-25

**Anonymous only.** In the prototype there are no contact fields, no Contacts rows and no free text. Local store: SQLite `local/data/skill-compass.db` (git-ignored). Netlify demo: Blobs with the same tables. Production: a Google Sheet with the same columns.

| Table | Rows | Key columns | PII |
|---|---|---|---|
| `responses` | one per completed quiz | `submission_id`, stream, optional district, `src` campaign, device, duration, 12 interest + 9 skill ratings, 6 scenario answers, 28 course scores, top1–3, spread, match_type, bvm_featured_ids, ai_requested, is_synthetic | None (P0/P1). District is coarse and optional |
| `ai_log` (HANDOFF-05) | one per AI-note request | `logged_at`, `submission_id`, `status`, `model_used`, `attempts`, `attempt_codes`, `latency_ms`, `tokens_in`, `tokens_out`, `tokens_think`, `cost_inr_milli`, `mode`, `finish_reason` | None (P0). Zero contact or free-text fields. |

### Tab `AiLog` / Table `ai_log` Columns (HANDOFF-05)

| Column | Type | PII | Purpose |
|---|---|---|---|
| `logged_at` | Date / ISO string | P0 | Timestamp of the AI note request |
| `submission_id` | UUID | P0 | Joins with `responses` for impact analysis |
| `status` | enum `note\|unavailable\|not_ambiguous\|breaker_daily\|breaker_spend` | P0 | Request outcome and breaker status |
| `model_used` | string | P0 | Model that answered (e.g. `gemini-3.6-flash`, `mock`) |
| `attempts` | integer | P0 | Number of models attempted |
| `attempt_codes` | string | P0 | HTTP response codes tried (e.g. `503,200`) |
| `latency_ms` | integer | P0 | Latency in milliseconds from request to response |
| `tokens_in` | integer | P0 | Prompt token count reported by API |
| `tokens_out` | integer | P0 | Candidate token count reported by API |
| `tokens_think` | integer | P0 | Thinking token count reported by API |
| `cost_inr_milli` | integer | P0 | Estimated cost in milli-INR (0 for mock or failure) |
| `mode` | enum `mock\|live` | P0 | Execution mode |
| `finish_reason` | string | P0 | Model finish reason (e.g. `STOP`, `MAX_TOKENS`) |
| `prompt_version` | string | P0 | Version tag of the system prompt used (e.g. `2026-09-26.v2`) |

Full column list for responses: HANDOFF-06 §D3. Analysis: `npm run export:analysis`; survey and form analysis lives in `../BVM` (rule W14). Every reported breakdown suppresses groups with n < 10.
Retention for real (non-synthetic) rows: TBD with Q-004. Synthetic rows (`is_synthetic=1`) are demo-only and are excluded from all reporting by default.

---

## 4. Quiz v2 / v2.2 schema (HANDOFF-12, HANDOFF-13, HANDOFF-14). ADOPTED 2026-09-28

Full 122-column responses schema maintaining backwards compatibility with v1 responses (`quiz_version = 1`).

### Tab `Responses` / Table `responses` Columns (v2 / v2.1 / v2.2 additions)

| Column | Type | PII | Purpose | Retention |
|---|---|---|---|---|
| `quiz_version` | integer | P0 | Distinguishes quiz v1 (`1`) and quiz v2 (`2`) responses | Same as row |
| `subject_group` | enum `bio_math\|bio\|math\|commerce\|humanities` | P1 | Plus Two subject combination determining course eligibility | TBD (Q-004) |
| `act_code`..`act_build`, `act_acct`, `act_host`, `act_sport`, `act_lab` (14 cols) | integer (0–3) or NULL | P1 | Original 10 activity ratings (plus 4 legacy columns). Filled only when shown; stored as NULL otherwise | TBD (Q-004) |
| `activities_json` | TEXT (JSON) | P1 | Object mapping shown activity IDs to integer ratings (0–3) across all streams without adding 40 DB columns | TBD (Q-004) |
| `tie_answers` | JSON string | P1 | Option IDs selected during tie-breaker follow-up questions | TBD (Q-004) |
| `feel_right` | enum `Yes\|Partly\|No` (optional) | P0 | Anonymous pilot validation feedback | TBD (Q-004) |

| `rank_aiml`..`rank_civilservices` (28 cols) | integer (0–100) | P1 | Server-computed match percentages across all 28 degrees | TBD (Q-004) |

## 5. Supabase pilot tracer (HANDOFF-19 / issue #3)

Migration: `supabase/migrations/0001_init.sql`. These are the first two pilot tables;
later tickets add feedback, sessions, spend and admin tables. Both tables enable RLS,
revoke all privileges from anon/authenticated and have no client policies. Server
Functions use the service role only. Retention: **12 months, then delete** for every
column below. Student PII class: **none: anonymous; free text redacted** in the
completed pilot; this tracer accepts fixed choices only and rejects free text/contact
fields. School names/boards are institution metadata, not student records.

| Table | Columns (type) | Purpose |
|---|---|---|
| schools | code (text PK), name (text), board (text) | School identifier and institution metadata; code regex `^[A-Z0-9-]{3,16}$` |
| schools | is_paying (bool false), watermark_off (bool false), active (bool true) | School configuration; inactive codes cannot submit |
| schools | created_at (timestamptz) | Creation time |
| submissions | report_id (text PK), school_code (text FK) | Unique Report ID and School; historical `WEB` row retained for old records, new saves require numeric School links |
| submissions | source (text), grade (smallint), stream_group (text) | Data provenance, grade 11/12, Subject group |
| submissions | quiz_version, question_set_id, catalog_version (text) | Question and scoring versions; catalog version is server-owned |
| submissions | session_id (uuid), answers, written (jsonb) | Quiz session and answers; written/session fields reserved for later tickets |
| submissions | det_ranking, final_top3 (jsonb) | Server ranking (`[{id,pct}]`) and top three; client outputs ignored |
| submissions | ai_questions, ai_answers, honesty, override (jsonb) | Reserved AI questions, answers and evidence; never populated by this tracer |
| submissions | ai_status, ai_note, model (text) | Reserved AI status/note/provider metadata |
| submissions | tokens_in, tokens_out (int), cost_inr (numeric(10,4)) | Reserved AI usage and spend |
| submissions | created_at (timestamptz) | Submission time |

The anonymous POST contract uses `source`, optional `school_code`, `grade`,
`stream_group`, `quiz_version` (string), `question_set_id` (identifier), and
`answers: {activities: {activityId: 0..3}, tie_answers: {questionId: optionId},
field_pick: fieldId|null}`. All shown activities and tie-breakers must be answered.
Only catalog IDs are accepted. The server sets `catalog_version`; optional client
`det_ranking` and `final_top3` are ignored. Returns HTTP 201 `{report_id}` after the
insert completes; invalid School/payload returns 400, oversized body 413, wrong
media type 415, wrong method 405, storage/collision exhaustion 503.

Issue #3 establishes storage only. Production source separation, free-text redaction
and rate limiting remain later HANDOFF-19 tickets; this tracer is not release-ready.

## 7. Atomic AI spend and sessions (HANDOFF-19 / issue #6)

Migration: `supabase/migrations/0003_spend_cap.sql`; `0001` is unchanged.
Both tables enable RLS, have no client policies, and grant access only to the
server service role. Student PII class: **none: anonymous; free text redacted**.
Retention: **12 months, then delete** for every session column; the aggregate spend
counter is retained for the same pilot period and reset only by the owner.

| Table | Columns (type) | Purpose |
|---|---|---|
| spend | id (integer PK, only 1) | Singleton aggregate counter, seeded by migration |
| spend | total_inr (numeric(10,4), default 0) | Actual reconciled costs plus outstanding reservations; non-negative |
| spend | cap_inr (numeric(10,2), default 3000) | Maximum total allowed by a new reservation |
| ai_sessions | session_id (uuid PK), school_code (text FK), grade (smallint 11/12), stream_group (text) | Anonymous AI session, School and Subject group |
| ai_sessions | candidates, questions (jsonb) | Candidate Courses and questions; later HANDOFF-20 writes validated/redacted data |
| ai_sessions | status, model (text) | Session state and provider model |
| ai_sessions | tokens_in, tokens_out (integer), cost_inr (numeric(10,4)) | Provider usage and cost |
| ai_sessions | created_at (timestamptz, default now()) | Session creation time |

`lib/spend.mjs` exports `reserve(estimateInr)`, `reconcile(estimateInr, actualInr)`
and `createSpend({store})` for injected local tests. Reserve returns a boolean;
reconcile returns the updated total. Amounts must be non-negative finite numbers
below INR 1,000,000, with at most four decimal places. Database/transport errors
throw, rather than masquerading as a cap rejection; RPC mutations are not retried.
SQL RPCs use the caller's privileges and one atomic UPDATE per operation.

Reconciliation follows the handoff literally: add actual minus estimate, without
clamping the recorded cost. Callers must reserve a conservative upper bound and
reconcile each successful reservation exactly once (including zero actual cost on
failure); a denied reserve must never be reconciled. If actual exceeds its estimate,
reconcile can take the total above the cap and future reserves will fail. A hard
provider-spend guarantee therefore needs upper-bound estimates in HANDOFF-20.
The singleton counter is not a reservation ledger or an idempotency mechanism.
## 6. Submit privacy (HANDOFF-19 / issue #4)

The submit handler now accepts optional `written: {questionId: string}`. Each value
is redacted for phone/email/URL/simple self-introductions, trimmed, then capped at
300 characters before storage. Contact keys are rejected, including inside written
answers; unknown fields and nested values are rejected. AI fields remain outside
this endpoint's accepted payload. Simple patterns do not guarantee detection of
every identifying phrase. Fixed choices remain catalog-validated and server-scored.
Written answers have the same anonymous/redacted classification and **12-month**
retention as their Response. Display escaping belongs to the consuming UI.

### Malayalam and Manglish Written answers (issue #44, Phase A)

The shared `lib/redact.mjs` runs before both AI generate/reason provider calls.
It removes emails containing Unicode letters, combining marks or digits (including
Malayalam and mixed-script addresses), with ASCII `@` or fullwidth `＠`. Phone
patterns accept at least ten Unicode
decimal digits, including Malayalam U+0D66–U+0D6F mixed with ASCII, `+91`, spaces,
hyphens, parentheses, dots, slashes, commas and zero-width separators. Short numbers are preserved;
spelled-out numbers and obfuscated emails such as `arun at example dot com` are
not recognised by these patterns.

Matching first normalises to NFC, maps the six legacy virama+ZWJ chillus to their
atomic forms, and canonicalises the `ൻ്റ`/`ൻറ` variants of `ന്റ`. Name words include
combining marks and internal ZWJ/ZWNJ, so these cannot split a name or its surname.
Name detection is a bounded heuristic: one to four words (including dotted initials)
following `എന്റെ പേര്` / `എന്റെ പേരാണ്` / `ente peru` / `ente per` / `ente name`, or
between `ഞാൻ` / `njan` and `ആണ്` / `ആണു` / `aanu` / `anu` / `aan`.
English `my name is`, `naan`, `name:`, `I am` and `I'm` also remove whole Malayalam
names. Manglish matching is case-insensitive; name labels may use a colon with or
without a following space. After an explicit name label, removal takes precedence;
only a recognized following interest ending in `ishtam`/`ഇഷ്ടം` is retained.
For I-am phrases, the entire predicate must be ordinary vocabulary or degree
abbreviations such as `BCA`, `B.Tech`, `B.Com`, `B.Sc` and `M.Tech` to be preserved.
A single Course word inside a name cannot exempt it. Prior `[removed]` markers
are consumed with remaining name words when a handler has already scrubbed part
of the introduction. Catalog label tokens such as `Dev` are not exemptions.
This finite vocabulary is not a Malayalam grammar or a name database: unfamiliar
predicates may be removed, including `njan doctor aanu` / `ഞാൻ ഡോക്ടർ ആണ്`.
Names consisting entirely of recognized predicates in an I-am phrase remain
ambiguous. Bare names without an introduction cannot be caught reliably. Other
introduction phrases, spelling variants and names longer than four words are not
reliably caught; unpunctuated text after a name can also be consumed by the
heuristic. Redacted prose remains sensitive.

Student input may be Malayalam or Manglish; AI output validators remain Latin-only
in Phase A. Work remains bounded to 1,000 input code points before pattern matching
and 300 output code points for storage/AI; export redaction processes the full text
without truncation (normalisation can change its encoded length). Email/domain
patterns start only at token boundaries, avoiding retries of every suffix of long
tokens; regression probes exercise 100,000-character export inputs with a generous
two-second bound per input.
Mocked-provider tests cover both calls without sending any data to a live provider.

Only exact `SUPABASE_ENV=DEV` permits all four input Sources; other environments
permit `real` and `dry_run` only, regardless of Netlify CONTEXT. After that check,
Schools 900–999 are always stored as `staff_test`. No contact details are stored.
HANDOFF-21 retires new WEB/non-numeric School saves; existing records stay readable.

Historical #10 proof used TEST- codes before HANDOFF-21 adopted numeric School codes.

Migration `0002_submit_privacy.sql` adds the shared rate counter. Each POST attempt
consumes one of **30 requests per IP per fixed UTC minute**, including invalid
requests. Limits apply across Function instances via one atomic Postgres upsert;
429 includes `Retry-After: 60`. Rate-store failures return 503 without saving.
Use Netlify's trusted runtime `context.ip`; HTTP headers cannot change the bucket.
Local callers without runtime context share the conservative `unknown` bucket.

| Table | Column | Purpose | PII class | Retention |
|---|---|---|---|---|
| submit_rate_limits | ip_hash (text, composite PK) | Daily-rotated HMAC-SHA256 IP bucket, keyed with existing server storage secret; raw IP never sent/stored | Pseudonymous anti-abuse metadata, not a Response | Eligible for deletion after two minutes; removed on next limiter call |
| submit_rate_limits | minute (timestamptz, composite PK) | Database-clock fixed-minute window | None | Same as bucket |
| submit_rate_limits | requests (integer 1–30) | Atomic accepted-attempt counter | None | Same as bucket |

RLS is enabled, with no client policies. Only service_role has counter privileges
and execute permission on `consume_submit_limit(text)`. Expiry is opportunistic:
idle tables keep stale buckets until the next request. Apply 0002 to DEV before
testing there; do not edit/reapply 0001 or deploy as part of this issue.


## 8. Feedback and School lookup (HANDOFF-19 / issue #5)

New migration: `supabase/migrations/0006_feedback.sql`; 0001–0005 are unchanged.
RLS is enabled with no client policies. PUBLIC/anon/authenticated have no table
or sequence grants; service_role gets SELECT/INSERT on feedback and
USAGE/SELECT on its sequence after explicitly revoking default grants. No UPDATE.
Every feedback column retains **12 months, then delete**. PII class:
**none: anonymous; free text redacted** using the pilot patterns, which are not a
complete detector of identifying language. Purpose: improve questions and results.

| Column | Type | Purpose |
|---|---|---|
| id | bigserial PK | Internal feedback row identifier |
| report_id | text NOT NULL UNIQUE FK | One feedback per Response; Response deletion cascades to feedback |
| felt_right | smallint NOT NULL, 1–5 | Whether the result felt right |
| learned_new | boolean NOT NULL | Whether the student learned something new |
| recommend | smallint NOT NULL, 0–10 | Willingness to recommend the quiz |
| followup_interest | nullable text, yes/maybe/no | Interest in a future AI guide for result/course questions; not contact consent or a promise of follow-up |
| wanted_course_id | nullable text | Validated catalog Course ID; absent/empty/other becomes NULL |
| wanted_other | text NOT NULL, default empty, at most 300 Unicode characters | Redacted description of another wanted Course |
| why | text NOT NULL, default empty, at most 300 Unicode characters | Redacted explanation |
| created_at | timestamptz NOT NULL, default now() | Feedback time |

POST `/.netlify/functions/feedback` requires report_id, felt_right, learned_new
and recommend. wanted_course_id, wanted_other, why and followup_interest are optional.
followup_interest accepts only yes/maybe/no or NULL; omission stores NULL. Unknown keys
(including contact fields), invalid ranges, malformed IDs, NULs and unpaired
surrogates are rejected. Student Written answers pass through `lib/redact.mjs`
before storage; feedback never goes to Gemini. JSON is streamed up to 64 KiB.
Accepted, duplicate and unknown syntactically valid Report IDs: identical 200 `{ok:true}`; invalid payload: 400;
wrong method: 405; media type: 415; size: 413; rate: 429; storage failure: generic 503.
No upsert or read-before-write: FK/unique constraints settle conflicts atomically.

Feedback reuses the existing Postgres limiter from 0002 at 30 requests per IP per
minute, with a separate feedback namespace. Netlify context.ip selects the bucket;
headers cannot override it. HMAC hashes are daily rotated and expire as in 0002;
no raw IP reaches storage. Feedback does not consume the quiz submission budget.
Shared school networks can reach the per-IP allowance; validate classroom throughput
in #10 before deployment. Missing context.ip uses the shared unknown bucket.

GET `/.netlify/functions/school?s=CODE` validates one numeric School code (100–999)
using the browser/server shared `school-contract.js` constant. It returns only `{active}`.
Unknown and inactive Schools both return 200 `{active:false}` with identical headers;
submit continues to reject them. No School name or watermark metadata is exposed;
invalid/duplicate/extra parameters: 400; wrong method: 405; storage error: 503.
School lookup uses the same atomic 30/IP/minute limiter with a separate school
namespace and trusted Netlify context.ip. Exhaustion returns 429 with Retry-After: 60;
limiter failures return generic 503. It does not consume submit or feedback budgets.
Institution names are School metadata, not student Written answers. No board,
payment status, creation time or database secrets leave this endpoint.
Both endpoints send JSON, no-store, nosniff and restrictive CSP, without enabling CORS.
They are public per the ticket. A Report ID is not proof of ownership; guessing or
sharing a valid ID can allow someone else to occupy its feedback row. Throttling
bounds per-IP attempts but does not remove that contractual limitation.


## Column inventory through migration 0022 (HANDOFF-19 / issue #10, extended by tickets #54 and #72)

This column inventory combines the original 79 columns from migrations 0001–0006
with all 35 additions from committed migrations 0007, 0008, 0009, 0011, 0014, 0018, 0019, 0020 and 0022:
**114 columns across 12 tables**. It describes the current migration contract,
not a claim that every migration is applied live. There is no 0010; 0012 and 0013
were reserved but unused. Earlier sections describe each ticket in detail.

The original 79-column live schema proof is dated 2026-10-10. The coordinator
recorded 0007–0009 and 0011 applied on 2026-10-11; 0014, 0018, 0019 and 0020 remain unapplied drafts
in the recorded #21 status. The later #10 read-only proof confirms anon denial on
all 12 current tables. RLS/grants come from the committed migrations; this fixes
run makes no live claim beyond that retained evidence. Service-role grants vary
by table. No new table or migration is introduced by these #10 fixes.

**Deploy order for 0022 (issue #72): apply migration 0022 before deploying this code; otherwise every Response insert fails.**
The Function always writes `submissions.ai_questions_asked` and `submissions.elapsed_ms`, and PostgREST rejects an unknown column.

**Deploy order for 0023 (issue #72, owner requirement for 40 students on one school IP):** apply `0023_rate_limit_per_endpoint.sql` before deploying this code; otherwise every limiter call fails and each Function answers 503. It adds the function `consume_submit_limit_max(p_ip_hash, p_max)` and widens `submit_rate_limits.requests` to 1 through 10000; it adds no column to the inventory below. The old `consume_submit_limit(text)` is kept. File only, not applied.

**Deploy order for 0024 (issue #72 fix round 3, owner decision 2026-10-31: one school a day, first visit 30 students):** apply `0022`, `0023` and `0024_school_ai_quota.sql` before deploying this code; otherwise every new AI session answers 503. 0024 adds the nullable column `schools.ai_daily_quota` (integer, 0 through 1000; null means the default of 60, the open demo code `100` gets 30, `WEB` gets 0), the columns `schools.ai_quota_day` and `schools.ai_quota_used` (an anonymous per-School-code counter for the India calendar day) and the function `consume_school_ai_quota(p_school_code, p_max)` (service_role only). File only, not applied.

Student field classification **none: anonymous; free text redacted** means no
contact fields are accepted, not a guarantee that free text is impossible to identify.
Report IDs and School codes are labels/joins, never authorization credentials.
Staff identity fields are direct staff PII; they are not student PII. IP hashes
and Auth session IDs are pseudonymous security metadata. Institution names are
School metadata and are removed from shared analysis exports.

Retention for every column is **12 months, then delete**, except the anti-abuse
minute buckets which expire earlier (eligible after two minutes, deleted on the
next limiter call). The table rows below use that shorter period explicitly.
An eight-hour Auth lifetime is an access limit, not an implemented data-deletion
schedule. Question-set deletion must preserve references in retained Responses;
remove dependent reviews/feedback before Responses, then unreferenced sets/sessions.
The spend singleton is reset only by owner decision, never automatic test cleanup.
Retention is the pilot policy; no scheduled 12-month deletion job is claimed.
Operational backup copies share the same retention and must be pruned by the owner.

| Table.column | Type / nullable | Purpose | PII class | Retention |
|---|---|---|---|---|
| `admin_audit.id` | bigint; NOT NULL | Append-only audit row key | none: anonymous; free text redacted | 12 months, then delete |
| `admin_audit.email` | text; nullable | Verified/allowlisted operator identity (CLI self-asserted) | P2: staff identity, never student contact data | 12 months, then delete |
| `admin_audit.action` | text; NOT NULL | Authorized operation name | none: anonymous; free text redacted | 12 months, then delete |
| `admin_audit.detail` | jsonb; NOT NULL | Operation status, filters and Report ID; never student contact fields | none: anonymous; free text redacted | 12 months, then delete |
| `admin_audit.at` | timestamp with time zone; NOT NULL | Audit append time | none: anonymous; free text redacted | 12 months, then delete |
| `admin_sessions.session_id` | uuid; NOT NULL | Verified Auth session identifier | P1: pseudonymous security metadata | 12 months, then delete |
| `admin_sessions.first_seen` | timestamp with time zone; NOT NULL | First authorized API use; anchors 8-hour session lifetime | none: security metadata | 12 months, then delete |
| `admins.email` | text; NOT NULL | Normalized staff email allowlist for admin API and operator CLI | P2: staff identity, never student contact data | 12 months, then delete |
| `ai_sessions.session_id` | uuid; NOT NULL | Anonymous AI session key | none: anonymous; free text redacted | 12 months, then delete |
| `ai_sessions.school_code` | text; nullable | School FK | none: anonymous; free text redacted | 12 months, then delete |
| `ai_sessions.grade` | smallint; nullable | Class 11 or 12 | none: anonymous; free text redacted | 12 months, then delete |
| `ai_sessions.stream_group` | text; nullable | Subject group | none: anonymous; free text redacted | 12 months, then delete |
| `ai_sessions.candidates` | jsonb; nullable | Validated candidate Course IDs | none: anonymous; free text redacted | 12 months, then delete |
| `ai_sessions.questions` | jsonb; nullable | Validated Personalised question data. Ticket #53: in `counsellor` mode (`mode: 'counsellor'`) each AI question also carries `dimension` (one of interest, strength, values, work_style, lived_experience, doubt, admired_model); it is never sent to students. No new column, no migration | none: anonymous; free text redacted | 12 months, then delete |
| `ai_sessions.status` | text; nullable | Generation/fallback state | none: anonymous; free text redacted | 12 months, then delete |
| `ai_sessions.model` | text; nullable | Provider model identifier | none: anonymous; free text redacted | 12 months, then delete |
| `ai_sessions.tokens_in` | integer; nullable | Input-token count | none: anonymous; free text redacted | 12 months, then delete |
| `ai_sessions.tokens_out` | integer; nullable | Output-token count | none: anonymous; free text redacted | 12 months, then delete |
| `ai_sessions.cost_inr` | numeric; nullable | AI session cost in INR | none: anonymous; free text redacted | 12 months, then delete |
| `ai_sessions.created_at` | timestamp with time zone; NOT NULL | AI session creation time | none: anonymous; free text redacted | 12 months, then delete |
| `feedback.id` | bigint; NOT NULL | Internal feedback row key | none: anonymous; free text redacted | 12 months, then delete |
| `feedback.report_id` | text; NOT NULL | Unique parent Response FK; ON DELETE CASCADE | none: anonymous; free text redacted | 12 months, then delete |
| `feedback.felt_right` | smallint; NOT NULL | Perceived fit, integer 1–5 | none: anonymous; free text redacted | 12 months, then delete |
| `feedback.learned_new` | boolean; NOT NULL | Whether student learned something new | none: anonymous; free text redacted | 12 months, then delete |
| `feedback.recommend` | smallint; NOT NULL | Recommendation likelihood, integer 0–10 | none: anonymous; free text redacted | 12 months, then delete |
| `feedback.followup_interest` | text; nullable | yes/maybe/no interest, separate from consent; nullable | none: anonymous; free text redacted | 12 months, then delete |
| `feedback.wanted_course_id` | text; nullable | Preferred Course ID, when provided | none: anonymous; free text redacted | 12 months, then delete |
| `feedback.wanted_other` | text; NOT NULL | Redacted description of another Course, at most 300 characters | none: anonymous; free text redacted | 12 months, then delete |
| `feedback.why` | text; NOT NULL | Redacted feedback explanation, at most 300 characters | none: anonymous; free text redacted | 12 months, then delete |
| `feedback.created_at` | timestamp with time zone; NOT NULL | Feedback creation time | none: anonymous; free text redacted | 12 months, then delete |
| `question_sets.id` | text; NOT NULL | Versioned question-set identifier | none: anonymous; free text redacted | 12 months, then delete |
| `question_sets.version` | text; nullable | Question-bank version | none: anonymous; free text redacted | 12 months, then delete |
| `question_sets.stream` | text; nullable | Subject group to which set applies | none: anonymous; free text redacted | 12 months, then delete |
| `question_sets.items` | jsonb; nullable | Question content and fixed-choice options | none: anonymous; free text redacted | 12 months, then delete |
| `question_sets.approved_by` | text; nullable | Approving staff identity, if recorded | P2: staff identity, never student contact data | 12 months, then delete |
| `question_sets.created_at` | timestamp with time zone; NOT NULL | Question-set creation time | none: anonymous; free text redacted | 12 months, then delete |
| `reviews.report_id` | text; NOT NULL | One review per parent Response FK | none: anonymous; free text redacted | 12 months, then delete |
| `reviews.status` | text; NOT NULL | new/reviewed/actioned workflow state | none: anonymous; free text redacted | 12 months, then delete |
| `reviews.tags` | ARRAY; NOT NULL | Up to 20 admin review tags | none: anonymous; free text redacted | 12 months, then delete |
| `reviews.note` | text; nullable | Admin note, redacted at handler boundary | none: anonymous; free text redacted | 12 months, then delete |
| `reviews.reviewer` | text; nullable | Allowlisted staff email recording who reviewed | P2: staff identity, never student contact data | 12 months, then delete |
| `reviews.updated_at` | timestamp with time zone; NOT NULL | Last review change time | none: anonymous; free text redacted | 12 months, then delete |
| `schools.code` | text; NOT NULL | Numeric pilot School code; WEB/TEST- are legacy records | none: institution metadata | 12 months, then delete |
| `schools.name` | text; nullable | Institution display name; never student identity | none: institution metadata | 12 months, then delete |
| `schools.board` | text; nullable | Institution board metadata | none: institution metadata | 12 months, then delete |
| `schools.is_paying` | boolean; nullable | Paid-school configuration | none: institution metadata | 12 months, then delete |
| `schools.watermark_off` | boolean; nullable | Whether school branding removes watermark | none: institution metadata | 12 months, then delete |
| `schools.active` | boolean; NOT NULL | Whether submissions may use this School code | none: institution metadata | 12 months, then delete |
| `schools.ai_daily_quota` | integer; nullable; 0 through 1000 | Daily quota of new AI sessions for this School code; null means the default (0024 draft, not applied) | none: institution metadata | 12 months, then delete |
| `schools.ai_quota_day` | date; nullable | India calendar day the AI session counter belongs to (0024 draft, not applied) | none: institution metadata | 12 months, then delete |
| `schools.ai_quota_used` | integer; NOT NULL; 0 through 1000 | New AI sessions started today for this School code (0024 draft, not applied) | none: institution metadata | 12 months, then delete |
| `schools.created_at` | timestamp with time zone; NOT NULL | School configuration creation time | none: institution metadata | 12 months, then delete |
| `spend.id` | integer; NOT NULL | Singleton key, always 1 | none: aggregate operational data | 12 months, then delete |
| `spend.total_inr` | numeric; NOT NULL | Recorded costs plus outstanding reservations | none: aggregate operational data | 12 months, then delete |
| `spend.cap_inr` | numeric; NOT NULL | Atomic reservation ceiling, default INR 3000 | none: aggregate operational data | 12 months, then delete |
| `submissions.report_id` | text; NOT NULL | Current Student number–School number label; legacy SC- IDs remain readable; never a bearer secret | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.source` | text; NOT NULL | real/synthetic/staff_test/dry_run provenance | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.school_code` | text; nullable | School FK; numeric Schools required for new pilot saves, WEB is legacy | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.grade` | smallint; NOT NULL | Class 11 or 12 | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.stream_group` | text; nullable | Subject group for course eligibility | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.quiz_version` | text; nullable | Quiz contract version | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.question_set_id` | text; nullable | Question set used for this journey | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.catalog_version` | text; nullable | Server-owned scoring/catalog version | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.session_id` | uuid; nullable | AI session linkage | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.answers` | jsonb; nullable | Validated fixed-choice Activity/Tie-breaker answers | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.written` | jsonb; nullable | Redacted Written answers, at most 300 characters each | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.det_ranking` | jsonb; nullable | Shared server-computed Course ranking | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.ai_questions` | jsonb; nullable | Personalised questions presented | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.ai_answers` | jsonb; nullable | Answers to Personalised questions | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.ai_status` | text; nullable | AI completion or fallback state | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.honesty` | jsonb; nullable | Per-answer Honesty labels and evidence | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.override` | jsonb; nullable | Validated AI pick metadata and evidence | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.final_top3` | jsonb; nullable | Final three Course IDs and scores | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.ai_note` | text; nullable | Counsellor note; display HTML-escaped | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.model` | text; nullable | Provider model identifier | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.tokens_in` | integer; nullable | Input-token count | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.tokens_out` | integer; nullable | Output-token count | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.cost_inr` | numeric; nullable | Recorded journey AI cost in INR | none: anonymous; free text redacted | 12 months, then delete |
| `submissions.created_at` | timestamp with time zone; NOT NULL | Response creation time | none: anonymous; free text redacted | 12 months, then delete |
| `submit_rate_limits.ip_hash` | text; NOT NULL | Daily HMAC of trusted IP plus endpoint namespace; raw IP never stored | P1: pseudonymous security metadata | Earlier expiry: eligible after 2 minutes; opportunistic deletion |
| `submit_rate_limits.minute` | timestamp with time zone; NOT NULL | Database-clock fixed-minute window | none: security metadata | Earlier expiry: eligible after 2 minutes; opportunistic deletion |
| `submit_rate_limits.requests` | integer; NOT NULL | Accepted-attempt counter, 1–30 | none: security metadata | Earlier expiry: eligible after 2 minutes; opportunistic deletion |

| `ai_sessions.source` | text; nullable | AI versus fallback path provenance; AI-off is captured as a fallback reason | none: anonymous path metadata | 12 months, then delete |
| `ai_sessions.fallback_reason` | text; nullable | Admin-only explanation of section fallback | none: anonymous path metadata | 12 months, then delete |
| `ai_sessions.fixed_context` | jsonb; nullable | Validated Activity ratings, Tie-breaker option IDs and inferred Field pick | none: anonymous quiz data | 12 months, then delete |
| `ai_sessions.written` | jsonb; nullable | Redacted fixed/section Written answers, capped per answer; service-only prose | sensitive: redacted student prose, potentially identifying | 12 months, then delete |
| `ai_sessions.section_answers` | jsonb; nullable | Personalised-section choice IDs or Other, submitted for reasoning | none: anonymous quiz data | 12 months, then delete |
| `ai_sessions.ranking` | jsonb; nullable | Server-scored eligible Courses and Match scores | none: anonymous derived results | 12 months, then delete |
| `ai_sessions.note` | text; nullable | Template/provider counsellor note, escaped on display | sensitive: derived student prose, service-only | 12 months, then delete |
| `ai_sessions.links` | jsonb; nullable | Catalog-sourced official Course and exam links for results | none: anonymous derived results | 12 months, then delete |
| `ai_sessions.generate_latency_ms` | integer; nullable | Section generation/fallback duration before final storage | none: anonymous operational metadata | 12 months, then delete |
| `ai_sessions.reason_latency_ms` | integer; nullable | Reasoning/fallback duration before final storage | none: anonymous operational metadata | 12 months, then delete |
| `ai_sessions.prompt_version` | text; nullable | Prompt revision used for audit; null on paths without a prompt | none: anonymous operational metadata | 12 months, then delete |
| `ai_sessions.labels` | jsonb; nullable | Per-answer Good/Vague labels and redacted feedback evidence | sensitive: redacted student evidence, service-only | 12 months, then delete |
| `ai_sessions.extra_courses` | jsonb; nullable | Validated additional eligible Course IDs mentioned in answer prose | none: anonymous derived quiz data | 12 months, then delete |
| `ai_sessions.reason_source` | text; nullable | Reasoning path provenance for admin audit | none: anonymous operational metadata | 12 months, then delete |
| `ai_sessions.reason_fallback_reason` | text; nullable | Admin-only reason for using deterministic reasoning fallback | none: anonymous operational metadata | 12 months, then delete |
| `ai_sessions.adjustments` | jsonb; nullable | Validated evidence-backed Course score changes, checked server-side | sensitive: redacted student evidence, service-only | 12 months, then delete |
| `ai_sessions.pick` | jsonb; nullable | Validated AI Course pick and evidence metadata; distinct from student acceptance | sensitive: redacted student evidence, service-only | 12 months, then delete |
| `ai_sessions.reason_tokens_in` | integer; nullable | Reasoning input-token usage for cost auditing | none: anonymous operational metadata | 12 months, then delete |
| `ai_sessions.reason_tokens_out` | integer; nullable | Reasoning output-token usage for cost auditing | none: anonymous operational metadata | 12 months, then delete |
| `ai_sessions.reason_cost_inr` | numeric; nullable | Recorded reasoning cost in INR | none: anonymous operational metadata | 12 months, then delete |
| `ai_sessions.reason_model` | text; nullable | Provider model used for reasoning audit | none: anonymous operational metadata | 12 months, then delete |
| `submissions.submission_key` | uuid; nullable | Client-generated idempotency claim for retries; mandatory on new saves | P1: pseudonymous request metadata, never an access credential | 12 months, then delete |
| `submissions.payload_hash` | text; nullable | Canonical validated-payload SHA-256 for detecting conflicting replay | P1: pseudonymous integrity metadata, never an access credential | 12 months, then delete |
| `submissions.plans` | jsonb; nullable | Optional study years, location preference and district; never scoring input (0014 draft) | sensitive: anonymous preferences/location may aid identification | 12 months, then delete |
| `submissions.maths_answer` | text; nullable; yes/no | Anonymous Maths answer used by Course eligibility (0018 draft, not applied) | sensitive: anonymous subject information | 12 months, then delete |
| `submissions.strongest_subjects` | jsonb; nullable; array of at most two subject IDs | Anonymous Strongest subjects: small equal Course boost when the AI is off, and data for the AI (0019 draft, not applied) | sensitive: anonymous subject information | 12 months, then delete |
| `submissions.enjoyed_subject` | text; nullable | Anonymous subject the student would genuinely enjoy studying more (0019 draft, not applied) | sensitive: anonymous subject information | 12 months, then delete |
| `submissions.subjects` | jsonb; nullable; array of 1 to 18 subject IDs | Anonymous subjects the student actually studies; drives eligibility and the legacy stream_group (0021 draft, not applied) | sensitive: anonymous subject information | 12 months, then delete |
| `submissions.stream_fit` | text; nullable; yes / partly / no | Anonymous Stream fit answer restricting ranking eligibility (0025 draft, not applied) | sensitive: anonymous student preference | 12 months, then delete |
| `submissions.filled_places` | jsonb; nullable; array of at most 3 items | Anonymous array of top-3 courses that filled an empty place under Stream fit (0025 draft, not applied) | sensitive: anonymous student preference | 12 months, then delete |
| `submissions.thinking_answers` | jsonb; nullable; array of at most four items | The four Stream thinking questions with the words chosen and any redacted Other words (300 characters at most); zero fixed points, sent only to the reason call (0020 draft, not applied) | sensitive: anonymous written answers | 12 months, then delete |
| `submissions.skipped_boxes` | jsonb; nullable; array of at most 40 box IDs | IDs of written boxes the student answered "I'm not sure yet"; no text, only a count for the admin (0020 draft, not applied) | anonymous: box IDs only | 12 months, then delete |
| `submissions.quiz_feedback` | jsonb; nullable; object with personal, easy_to_understand, say_what_you_think, length | Four optional tick-only answers about the quiz itself, asked before the result; never sent to the AI (0020 draft, not applied) | anonymous: fixed choices | 12 months, then delete |
| `feedback.discovered_course` | text; nullable; yes / no / not_sure | Results card: did the student discover a Course they had not thought about; replaces learned_new for new rows (0020 draft, not applied) | anonymous: fixed choice | 12 months, then delete |
| `submissions.ai_questions_asked` | integer; nullable; 0 through 15 | Number of AI questions shown, excluding server-authored closing questions (0022 draft, not applied) | anonymous: count | 12 months, then delete |
| `submissions.elapsed_ms` | integer; nullable; 0 through 1200000 | Elapsed quiz time in milliseconds capped at twenty minutes (0022 draft, not applied) | anonymous: duration | 12 months, then delete |
| `submissions.dream` | text; nullable; at most 300 characters | Optional student dream job or life in mind; never exported; sent only to section call (0026 draft, not applied) | sensitive: anonymous written answers | 12 months, then delete |
| `submissions.matters_most` | jsonb; nullable; array of at most two items | Optional ordered priorities (option IDs or written item); written item never exported (0026 draft, not applied) | sensitive: anonymous student preferences | 12 months, then delete |
| `submissions.tree_answers` | jsonb; nullable; array of 5 to 8 items | Anonymous Deep-dive tree question and option IDs or cleaned written answers (0027 draft, not applied) | sensitive: anonymous written answers and preferences | 12 months, then delete |
| `submissions.dream_course_id` | text; nullable; catalog course ID format | Validated Course ID mapped from the student dream; null when AI did not map, or on fallback (0029 draft, not applied) | anonymous: course ID | 12 months, then delete |
| `submissions.dream_slot_applied` | boolean; NOT NULL; default false | True if an allowed dream course outside top 3 was placed at slot #3 (0029 draft, not applied) | anonymous: slot flag | 12 months, then delete |
| `submissions.clash_answers` | jsonb; nullable; object or array | Clash question answers with option IDs and cleaned text capped at 300 chars (0029 draft, not applied) | sensitive: anonymous written answers | 12 months, then delete |
| `ai_sessions.dream_course_id` | text; nullable; catalog course ID format | Validated Course ID mapped from student dream; null when AI did not map, or on fallback (0029 draft, not applied) | anonymous: course ID | 12 months, then delete |
| `ai_sessions.dream_mapping` | jsonb; nullable; array of at most 2 items | AI dream mapping array with up to 2 items (course_id, quote); null when not mapped (0029 draft, not applied) | sensitive: anonymous quote metadata | 12 months, then delete |
| `ai_sessions.dream_clash` | boolean; nullable | True if dream mapped only to ineligible or stream-mismatched courses; null/false otherwise (0029 draft, not applied) | anonymous: operational flag | 12 months, then delete |
| `ai_sessions.dream_slot_applied` | boolean; NOT NULL; default false | True if allowed dream course outside top 3 was placed at slot #3 (0029 draft, not applied) | anonymous: slot flag | 12 months, then delete |
| `ai_sessions.clash_answers` | jsonb; nullable; object or array | Clash question answers captured in reason handler; null when no clash talk occurred (0029 draft, not applied) | sensitive: anonymous written answers | 12 months, then delete |
| `school_student_numbers.school_code` | text; NOT NULL | Numeric School PK/FK, with cascade deletion; parent of the per-School counter | none: institution metadata | 12 months, then delete |
| `school_student_numbers.last_number` | integer; NOT NULL | Highest allocated Student number, 0–9999; preserve in backup/restore to prevent Report ID reuse | none: aggregate institution metadata | 12 months, then delete |

Counter retention must follow its School and retained Responses: never delete or
reset last_number while a School can still accept submissions or has retained IDs.
School deletion requires first removing dependent Responses; it then cascades the
counter. Restores preserve the counter rather than deriving a lower value from a
partial Response export. No automated 12-month deletion job is claimed.

Live schema/grants/constraints and rollback evidence:
`handoffs/evidence/HANDOFF-19-issue-10-live-schema.txt`. Free text is HTML-escaped
by consumers; feedback text never goes to Gemini. Written quiz text may go only
through the controls in P4/ADR-0006, under its separate handoff.

## 9. Personalised fallback sessions (HANDOFF-20 / issue #12)

Migration `0007_ai_fallback.sql` only adds nullable columns to `ai_sessions`.
0001–0006 and the existing service-only grants/RLS are unchanged. At the original
#12 handoff it was unapplied; the coordinator subsequently recorded DEV application
(see the current column inventory above). Existing `session_id`, School code, grade, Subject
group, candidates, questions, status and usage columns are reused.

| New column | Type | Purpose / data class |
|---|---|---|
| source, fallback_reason | text | Admin-only path audit: fallback / ai_off; non-personal |
| fixed_context | jsonb | Validated ratings, fixed option IDs and inferred Field pick; anonymous quiz data |
| written | jsonb | Fixed and section Written answers, redacted and capped at 300 Unicode code points each; sensitive student prose |
| section_answers | jsonb | Validated choice IDs or other; anonymous quiz data |
| ranking | jsonb | Server-computed eligible Course IDs and Match scores; anonymous results |
| note, links | text, jsonb | Approved template plus catalog-sourced official links; derived results |
| generate_latency_ms, reason_latency_ms | integer | Processing latency to immediately before the final storage operation; non-personal |
| prompt_version | text | NULL in T1 (no prompt/provider); later prompt traceability |

All fields inherit the pilot session retention: **12 months, then delete**, with
operational cleanup/backups belonging to the storage/go-live work. No new contact
category is collected. Stored prose uses shared redaction plus known School-name,
school-introduction and conservative two-part-name patterns. These patterns are
not a universal PII detector; stored prose remains sensitive and service-only.
Student responses never include Written answers, weights, source or fallback reason.
Future admin display must HTML-escape student text.

`POST generate-section`: `{grade, subject_group, school_code?, answers, ratings,
written?}`; answer IDs must belong to the fixed quiz actually served, and Written
choice text is accepted only for an Other selection. A Field pick is inferred
from the answered Tie-breaker question IDs when the fixed quiz requires it.
Returns `{ai_session_id, section:{id,questions}}`. Questions are stored with their
eligible weights; the browser receives only IDs, types, texts, options and allowOther.

`POST reason`: `{ai_session_id, section_answers, written?}`. The UUID is an unguessable
bearer reference, not an authenticated student account. It resolves only a stored
section and cannot return its stored prose. All four choice answers are required;
typed answers are optional and never weighted in T1. Returns
`{ranking,note,pick:null,links}` and retains prior fixed Written answers.
The additive choice-scoring seam and submit/session linkage are T2 (#13), as assigned
by the parent ticket table; T1 returns the byte-identical fixed-quiz ranking.

## 10. Generated sections and choice re-scoring (HANDOFF-20 / issue #13)

Migration `0008_ai_generation.sql` adds only nullable fields to `ai_sessions`;
it was unapplied at the original #13 handoff and is now recorded applied to DEV.
Old migrations, grants and RLS remain intact. These fields
inherit the same 12-month retention and service-only handling as section 9:

| Column | Type | Purpose / data class |
|---|---|---|
| labels | jsonb | First-seen fixed Written-answer labels, including deterministic pre-filter labels; sensitive derived student data |
| extra_courses | jsonb | At most two eligible outside-top-eight Course IDs, answer IDs and verified redacted quotes; sensitive derived prose |
| reason_source, reason_fallback_reason | text | Note-path audit separate from generation source; non-personal |

`source` and `fallback_reason` describe generation: `ai` or `fallback`, with
`ai_off`, `cap`, `timeout`, `error` or `invalid_output`. `model` records the attempted
model for AI calls (including failed calls); NULL when AI is switched off.
`prompt_version` records the approved Part B wording on every new row. Existing
usage columns count prompt plus output/thinking tokens and four-decimal INR cost.
Only a call that never started refunds to zero. Once sent, known usage is charged
even if output validation fails; unknown usage on timeout/error retains the full
estimate. Real cost above the estimate is charged and logged using numeric amounts
only. Fallback rows retain the charged cost and any known tokens. No prose or keys
are logged; generation storage failures log only the error name.
Issue #14 adds provider reasoning (section 11); generation provenance remains separate.

Generation passes only anonymous quiz context and redacted Written answers as
delimited data, capped at 300 Unicode code points. Deterministic injection/vague/troll
labels exclude those answers from the model request. Valid fixed-answer model labels
are stored once. Model JSON is strictly checked; invalid questions (including copies
of Tie-breakers) invalidate the generated set and return the complete bank. Invalid
extra-Course claims alone are dropped and logged without their prose.

All choice answers are required in reason. Prepare scoring, redaction and the note
before admission. Issue #14 now atomically claims `generated → reasoning:<request UUID>`
before reserving or calling the provider, then conditionally saves the full result
as `reasoned`. Concurrent/replayed requests receive 409. Failure releases only the
owning token; a committed result whose acknowledgement is lost stays `reasoned`.
Process death or a storage outage during release can strand a claim; see Q-019.
Template notes use the re-scored choices and verified institutional/exam pages from
catalog entrance associations and `data/research/exams-after12.json`.

`Scoring.createSession().addDynamicAnswers(records)` replaces the dynamic section.
Each server record contains `{questionId, optionId, w, max}`. `max` is derived from
all stored options for that question, not the selected option. Both numerator and
maximum include dynamic choices, including an Other selection with zero numerator.
Empty records preserve the fixed ranking byte for byte. Written adjustments remain
zero in #13. The existing Stage 1/Stage 2 blend is retained, including Stage 1's
baseline for Courses outside the asked Fields.

Submit accepts an optional `ai_session_id`, requires a reasoned or submitted session with matching
School, grade, Subject group, ratings, fixed answers and Field pick, and re-derives
weights from the stored section. It ignores client rankings and rejects client
weights. Existing submission `session_id`, `ai_questions`, `ai_answers`, `ai_note`,
`model`, usage and `ai_status` fields link the result; `det_ranking` remains the fixed
baseline, `final_top3` is the server's dynamic re-score. Stored redacted prose wins
over any client Written payload on a linked submission. HANDOFF-21/Q-018 replaces
the old pre-insert claim: every new save requires a UUID submission key and an active
numeric School; a transactional insert claims the key/session and allocates the
Report ID. Only after insertion does a conditional PATCH mark `reasoned → submitted`.
Sequential/concurrent retries receive 200 with the original Report ID. A submitted
session with no Response may insert. Q-017 still covers ambiguous spend settlement,
not Response recovery; migration 0011 adds the submission key/session uniqueness.

Timeout budget: body 1 second, five sequential generation storage operations at
1 second each, provider at 12 seconds. Node abort signals bound network/body reads;
the provider race also handles a transport ignoring abort. Normal timeout fallback
finishes within 18 seconds, below the 20-second client ceiling. A storage outage
returns generic 503 rather than a fabricated durable session. Latency columns are
sampled before the final storage write; endpoint tests also verify response completion.


## HANDOFF-21 / #18 — pending school Report ID migration 0011
Local implementation complete for #18; independent Claude review pending. Not applied to DEV. Numeric pilot Schools are 100–999. New Report IDs are a four-digit per-School Student number followed by the School number (`0007-101`), never roll/admission numbers. 900–999 force `source=staff_test`.

- `submissions.submission_key`: nullable UUID for historical rows, required for new numeric-school saves; partial unique index. Anonymous retry token, same retention as its Response; no student/contact identity.
- `submissions.payload_hash`: nullable SHA-256 hex for historic rows, required on new claims. Canonical validated request (recursive sorted object keys, array order retained), excluding submission_key; same Response retention. No raw additional student prose. A key/session replay must match this hash; different answers return 409 without allocating a number or overwriting the original.
- `submissions.session_id`: new partial unique index claims an AI session only once. Existing duplicate session IDs would prevent migration application; no live rows were inspected or changed.
- `school_student_numbers`: `school_code` text FK/PK, `last_number` integer 0–9999; counter lasts for the School lifecycle and is deleted with its School, no contact information. RLS and service-role-only SELECT/INSERT/UPDATE; no client policies.
- `next_student_number(text)`: atomic increment; refuses overflow after 9999.
- `save_school_response(jsonb)`: service-role-only transaction. Locks key and optional AI session, returns existing Report ID with `created=false`, or assigns the next number and inserts. Failure rolls back allocation; cross-School or mismatched-payload claim reuse refuses with 23505/HTTP 409. An inactive-School race raises 22023/HTTP 400. Database constraints remain the final uniqueness boundary.
- New numeric-school submit returns 201 first save and 200 retry; a submitted AI session with no Response may insert. The status update follows durable insertion.
- Legacy Report IDs remain readable by feedback/admin/export. Q-018 is resolved: all new saves require numeric School links and keys, and the old pre-insert claim/random-ID fallback is removed. No old data or migration was edited.


## HANDOFF-22B / issue #24 — additive Overview response (no database change)

The authenticated `GET /.netlify/functions/admin-api?op=overview` retains all
existing group, spend and audit fields. Each School/UTC-date group now adds:

| Field | Shape / meaning |
|---|---|
| `ai_pick_pct` | Percentage of Responses with a non-null `ai_sessions.pick`, joined by `submissions.session_id`; independent of legacy `overridden_pct` |
| `ai_guide_interest` | Counts `{yes, maybe, no, not_recorded}` from `feedback.followup_interest`; missing/unknown counts as not recorded |
| `plans` | Frequency maps `{years, where, district}` from each Response's nullable `plans`; each absent answer counts under `not_recorded` |

Frequency-map values are counts, never individual Written answers. Future
collection is owned by #20/#21; legacy rows without plans stay visible with honest
missing-data counts. This ticket neither adds columns nor changes collection,
retention, PII classification or scoring. All stored keys are displayed as text.
School codes `900`–`999` and `TEST-` codes are classified as `staff_test` for
legacy `source=real` rows; real-only reads exclude them, and included test rows
set `testData:true`. The UI also banners an explicitly selected test view when empty.

The Overview's server-only lookup reads only `session_id,pick`, in batches of
at most 100 distinct session IDs. Pick quotes are never returned in the Overview.
Missing session links or null picks count as no AI pick. The existing override
rate remains unchanged for compatibility. This uses #14's `0009` column and
does not create or apply any migration.

## 11. Admin personalised-section audit (HANDOFF-20 / issue #15, T4)

Authenticated, allowlisted AAL2 admin list/detail return an additive `ai_session`
object for Responses linked by `submissions.session_id`. The full audit is available
on **detail only**. The list returns a summary for each Response on the requested
page (at most 50), resolving all distinct linked IDs in **one** service-only
`ai_sessions?session_id=in.(...)` query. Empty/unlinked pages make no session query.
The batch SELECT retrieves only source/reason, labels for counts, model, cost and
latency fields; it does not fetch questions, Written answers or evidence quotes.
The filter uses server-created stored session UUIDs, not a browser parameter.
The REST adapter independently filters to UUID-shaped strings and deduplicates
valid IDs before building the in filter; no valid IDs means no session query.

Both modes retain existing auth, source filtering, feedback/review and audit logging.
An unlinked Response has no ai_session property; a missing linked session is null.
A session storage outage returns generic 503. Unknown fields are never projected.
Main now includes #14 and migration 0009; no new migration was added or applied.

| List ai_session field | Meaning / stored source | Data class |
|---|---|---|
| session_id | Linked session UUID | Anonymous reference |
| source, fallback_reason | Generation source and fallback reason | Non-personal |
| label_counts | Counts for present genuine/vague/troll/contradicts_mcq/injection labels, with no answer IDs; empty object if none | Sensitive aggregate per Response |
| generate | source, fallback_reason, model, cost_inr, latency_ms from generation fields | Non-personal usage |
| reason | Same summary shape from reason-prefixed fields, with reason_latency_ms | Non-personal usage |

The list has no questions, option weights, section answer IDs, Written answers,
individual labels, extra-course evidence, adjustments, pick/quotes, note, tokens or
prompt version inside ai_session. It also omits copied Response session fields
`ai_questions`, `ai_answers`, `written`, `honesty`, `override` and `ai_note`, so those
fields cannot bypass the summary restriction at the top level. List rows also omit
`plans` (including district) and fixed quiz `answers`, which the list UI does not
use; both remain available in full detail. Feedback and review are unchanged. Filtering still runs against
the full stored Response before the list projection.

| Detail ai_session field | Stored source / meaning | Data class |
|---|---|---|
| session_id, source, fallback_reason | Linked session UUID and generation path (ai/fallback; null/ai_off/cap/timeout/error/invalid_output) | Anonymous reference / non-personal |
| questions | Stored served section with questions, options and server weights, including N0/N8 | Derived quiz data |
| section_answers | Answered option IDs or other; empty object if absent | Anonymous quiz data |
| written | Redacted fixed and section Written answers, including fallback answers; empty object if absent | Sensitive student prose |
| labels | First-seen Honesty labels by answer ID; empty object if absent | Sensitive derived data |
| extra_courses | Verified generation Course evidence; empty array if absent | Sensitive derived prose |
| adjustments | Stored applied adjustments; empty array if absent | Sensitive derived data |
| pick | Stored Course/quote for “Based on what you wrote”; null if absent | Sensitive derived prose |
| prompt_version | Stored aiPrompt constant; historical unstamped rows stay null | Non-personal traceability |
| generate, reason | Per-call source, fallback_reason, model, cost_inr, latency_ms plus tokens_in/tokens_out | Non-personal usage |

Missing values stay null/empty. Reason usage is never inferred from generation or
invented as zero. Prompt version is persisted by generation in both AI and Fallback
modes. T4 exposes stored #14 fields and does not produce reasoning or scoring data.
Full detail keeps the original Response fields and the existing question-set lookup.
Exports, overview, submission and student payloads are untouched by these fixes.

API and stored prose remain raw JSON text, preserving apostrophes, ampersands and
quotes. HANDOFF-22B / #25 must escape on display every student/AI field (questions,
written, pick.quote, adjustments[].quote and note), using textContent or HTML escaping;
never interpolate these values as HTML. T4 creates no new screen or rendering sink.
The API round-trip regression preserves raw text. Legacy display coverage also
executes the complete local/admin.html application script in a VM with inert DOM
and network seams, then checks escaped prose and AI guidance in renderDossier
output. It does not extract escapeHtml or rendering function bodies. All session
fields inherit service-only handling and **12 months, then
delete** retention. No new personal-data category or external sharing is introduced.

## 12. Verified Written-answer reasoning (HANDOFF-20 / issue #14)

Migration `0009_ai_reasoning.sql` adds only nullable fields to `ai_sessions` and
was unapplied at the original #14 handoff and is now recorded applied to DEV.
The original naming constraint was: if #15 merges another 0009 first, the later merge must
renumber this migration and its references. Existing grants/RLS are unchanged.

| Column | Type | Purpose / data class |
|---|---|---|
| adjustments | jsonb | Verified answer ID, eligible Course ID, original 4–6 delta, redacted quote, false others_wish; sensitive derived prose |
| pick | jsonb | At most one new top-three Course ID and raw strongest verified redacted quote; sensitive derived prose |
| reason_tokens_in, reason_tokens_out | integer | Reason input and output including thinking tokens; non-personal |
| reason_cost_inr | numeric | Actual four-decimal INR cost or full reservation on unknown sent-call usage; non-personal |
| reason_model | text | Attempted reason model ID, NULL while switched off; non-personal |

Retention and deletion: all inherit **12 months, then delete** and the service-only
access/cleanup/backups policy in section 9. No new contact category is collected.
`labels` now contains first-seen labels for the whole quiz. Previously labelled
fixed answers cannot be relabelled; if generation was unavailable, reason labels
unlabelled fixed answers along with the new section answers. Deterministic labels
exclude their text from the provider. Student responses expose no labels, deltas,
source or usage; the single `pick.quote` and accepted model note remain raw.
All display code must escape student text (student textContent / HANDOFF-21;
admin #15 / HANDOFF-22B). Provider JSON preserves punctuation and neutralises only
markup delimiters with JSON Unicode escapes.

Reason reserves INR 3 with the reviewed #13 accounting seam, keeps LOW thinking,
limits output to 1500 tokens and aborts at 12 seconds. Unknown sent usage retains
3, known usage is charged even for invalid output, and unsent failure refunds.
The server drops invalid adjustments individually: unknown answers/Courses,
ineligible Courses, non-genuine labels, invented quotes, invalid bands/types,
others_wish and duplicates. The strongest two eligible Courses per answer survive,
ordered by delta with stable ties. Quotes match after whitespace normalisation and
require at least 3 words OR 15 characters, shared with generation. Per Course the strongest counts in full and every
other distinct answer counts half, floored; there is no total cap. Each written
record's maximum equals its verified (possibly halved) strength so the 4-point
floor outweighs a 3-point choice. Choice maxima remain at most 3.

Fallback bank option weights remain in the authored data for question selection,
but scoring explicitly replaces both their weights and maxima with empty maps.
An available reason call may still apply verified writing after generation falls
back; when reason is off/unavailable, writing adds zero and is retained for admin.
Submit re-checks stored quotes/labels/eligibility and re-derives the same records;
no client adjustment or weight is accepted.

The AI pick is the highest-ranked adjusted top-three Course absent from the top
three with the same choices and no writing. Its strongest verified quote is
raw; it has only `course_id` and `quote`, no BVM field. Notes accept 55–95 words
plus the data-authored 26-word closing. Failed length/content/contact/quote checks
return the template with sourced links; they do not discard otherwise valid
adjustments. Script/second-person/profanity checks reject obvious non-English or
abusive prose but do not prove semantic English or counselling quality (#16).
Only reason codes/labels/error names are logged, never student prose.

Reason claims the existing status column with a unique token before any paid work.
Only that token can complete or release the claim. Twenty concurrent synthetic
requests produce one reservation/provider call and nineteen 409 responses.
Claim-release outage/process-death recovery remains Q-019; no expiry is assumed.
Response cost/tokens sum generation and reason; its model uses the attempted reason
model when present, otherwise generation. Its ai_status records either stage
fallback (reason takes precedence), so existing batch exports count full spend and
fallbacks. Per-call provenance remains in ai_sessions. No live checks were run.

## HANDOFF-21 / #21 — Other Written answers and About your plans

Migration `0014_response_plans.sql` adds nullable `submissions.plans` (jsonb).
Written locally only, not applied. The existing `save_school_response` RPC populates
the table record dynamically and inserts `r.*`, so it carries this column while
preserving the transactional key/session claim and Student number allocation.
Historical rows and callers that omit plans retain NULL. RLS and grants are unchanged.
The draft `submissions_plans_shape` CHECK permits SQL NULL or a JSON object with
exactly the three required keys `years`, `where`, `district`. Arrays, scalars and
missing/extra keys are refused in the database; enum/type checks remain in submit.
0012 was assigned to #24 and 0013 to #20 but not used; the owner reserved 0014 for #21.

`plans` is an exact object with three required string keys when present:
- `years`: `3 | 4 | 5plus | not_sure`;
- `where`: `near_home | kerala | outside_ok`;
- `district`: `alappuzha | ernakulam | idukki | kannur | kasaragod | kollam |
  kottayam | kozhikode | malappuram | palakkad | pathanamthitta |
  thiruvananthapuram | thrissur | wayanad | outside_kerala | prefer_not`.

Unknown keys/values, missing keys, arrays, null and non-string values reject with
400 before saving. Plans describe broad study/location preferences for future
counselling and question improvement; they never affect deterministic or final
rankings in this slice. District is a coarse location, treated as sensitive
anonymous student data, never a home address. Same **12-month retention, then delete**
as the Response; deletion uses the existing Response deletion path. No new consent,
contact category or third-party API call is introduced. Plans are included in the
existing canonical payload hash, so changing them on a claimed key returns 409.

The authenticated **admin export includes `plans`**, including the student's coarse
`district`: it is retained in `responses.jsonl` and serialized into the `plans`
column in `responses.csv`. Contact/prose redaction does not remove these enum values.
Treat downloaded exports as sensitive anonymous student data with the same
12-month retention/deletion obligation, including local copies. W14 still governs
sharing beyond the build team: anonymous aggregates only, with groups below n=10
suppressed. A district-bearing per-Response export is not a public aggregate.

Every served fixed Tie-breaker accepts `other` with a nonblank Written answer keyed
by its question ID in `written`. Submit accepts only served question IDs answered
`other`, reusing `validWritten` (well-formed Unicode, no null bytes, at most 4000
UTF-16 units before bounded redaction). Writing attached to a fixed option or an
unasked key is rejected. Required Other text must remain nonempty after redaction
and the cap, not just before cleaning. The browser enforces a live 300-Unicode-code-point
counter (including astral characters); submit uses the existing server redactor
for phone/email/URL/simple self-introductions, trims and caps each stored answer at
300 code points. Redaction remains a bounded pattern detector, not proof that all
possible identifying prose has been removed. Text uses escaped textarea markup
and value/textContent assignments on display. Other carries no fixed score; no
Written-answer weights or provider calls are made by #21. Linked AI sessions still
use their server-owned Written answers, as defined by HANDOFF-20.

The browser asks about plans after fixed choices, remembers Back edits, and gently
re-asks district at most once per journey only for `near_home` + `prefer_not`.
`prefer_not` remains allowed after the re-ask. The re-ask flag is transient browser
state, never stored as a student profile field. Personalised section timing and
passing plans to reasoning belong to #22, not this slice.
The Field picker is a routing step, not a scored fixed Tie-breaker, and has no
Other box. Grade and Subject group similarly select quiz context. Every served
fixed Tie-breaker offers Other. Per-student routing breadth is flagged in Q-022.
The 300-code-point display/storage limit is shared in `SchoolContract.writtenAnswerLimit`.

## HANDOFF-22B / issue #25 — additive admin read filter
`ai_pick=true|false` is an optional authenticated read filter. It tests whether the
linked `ai_sessions.pick` is present, independently of legacy `override.accepted`.
`honesty_flag` keeps its existing boolean/label syntax and uses linked session
labels when available, otherwise historical Response honesty. Ordinary filters
are applied first; session summaries are read in batches of at most 100. List
responses keep #15's lean projection; no labels, quotes or Written answers are
added to that projection. Detail still returns the existing full audit and stored
question set. All calls retain source/test-School filtering and fail-closed audit.
Review fix S1 also removes `plans` and `answers` from list rows only. Detail and
overview still retain their required journey/aggregate fields. No storage column,
migration, student payload, retention or PII category changes.

## HANDOFF-21 / #22 — client-deadline section (Q-023)

No migration or new retention category. The same sensitive anonymous prose and
**12-month retention, then delete** rule apply to the bank section's answers.
`section: "client_fallback"`, `section_answers` and `section_written` are a new
no-session submit contract. Fixed `written` remains separate and validated against
the fixed quiz. Section question IDs, option IDs and required writing must match
the server's re-derived bank exactly; writing is school/contact-redacted and capped
at 300 code points. `section_weights` is rejected with 400; no client weight reaches scoring or hashing.

The existing JSONB columns store the section: `ai_questions` contains server-held
questions plus `source: "fallback"` and `fallback_reason: "client_deadline"`;
`ai_answers` contains its choices; `written` combines fixed and section writing;
`ai_note` is the template note; `ai_status` is `fallback_client_deadline`.
`session_id` remains absent. The Response's existing `source` classification stays
`real`/`staff_test` as before; fallback refers to its section, not its audience.
Admin can see the fallback status; student responses never expose it.

The coordinator correction to Q-023 requires every Fallback to add zero, including
this no-session path. Bank Choice and Written weights are zero; final_top3 equals
the deterministic top three. Submit returns only
Report ID, top-three ranking, template note, null pick and sourced links for the new
path. The original linked submit response remains Report ID only. Key/hash and
same-session uniqueness, pre-parse rate limiting and plans storage are unchanged.

The same-origin `client-fallback` companion selects and returns text-only bank
questions in parallel with generation. Its request omits writing. It does not write
a session or call a provider. Bank requests retry with backoff and honour Retry-After;
a failed bank request does not block a successful generated section. Generation
starts on validated choice submission, before plans; plans are not sent to either
generation or reason. A late generation response cannot replace the selected bank
form. Only failure of both sources shows Try again, preserving earlier answers.
Reason failures show the bank with writing retained for matching question IDs and
choice selections cleared, so answers are never reinterpreted under other wording.
The note and Why it fits appear immediately while saving; the displayed top three
remain stable after the save acknowledgement.
