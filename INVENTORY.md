## 2026-11-02 — Gemini fallback key (secret name only)

- `GEMINI_API_KEY_FALLBACK`: optional second prepaid Gemini key, read by netlify/functions/lib/gemini.mjs. Used only when the primary `GEMINI_API_KEY` returns 402 (credits depleted) or 429 RESOURCE_EXHAUSTED. Netlify secret env (deploy-trip passes it only in AI mode when set). Value never printed, logged or committed. Not yet set on any deploy.

## 2026-11-01 — Gemini price re-check and live smoke test (coordinator)

- Price page re-fetched 2026-11-01 (https://ai.google.dev/gemini-api/docs/pricing): `gemini-3.8-flash` paid Standard USD 0.75 input / 3.75 output per 1M tokens through 2026-12-31, USD 1.50 / 7.50 from 2027-01-01; thinking tokens bill as output. Unchanged since 2026-09-25.
- `local/.env` now holds `GEMINI_API_KEY1` (older test key) and `GEMINI_API_KEY2` (added by the owner 2026-11-01; tier not yet confirmed). Values never printed or committed. Runtime code still reads `GEMINI_API_KEY`; local tools pass a key explicitly.
- Owner approved a INR 100 live smoke test (2026-11-01, chat): six synthetic students through the current handlers on main, hard run cap INR 100 (`createRunBudget`), 8 s gap, synthetic data only.

## 2026-11-30 — open link (no school code) + no time limit + daily keep-awake published (owner: "publish")

- Publishing deploy `6b0d742516a09c4797aad604` (main 0762e02, build 4239efe8…; reviews NO-TIME-LIMIT PASS r2, OPEN-LINK PASS r2): link https://skill-compass.netlify.app opens on the welcome screen under open code 100 (30 AI/day); "Have a school code?" for schools; no quiz time limit; keep-awake(@daily) scheduled function for the free DEV Supabase. Keys: key 1 main, key 2 fallback (both model-info 200 before deploy). Prepare gate PASS, bundle scan 0 hits.
- **Rollback:** `6ae884d5b71dc5de06d9a296` (2026-11-19 code-entry version). Restore: netlify api restoreSiteDeploy --data {site_id: 00000000-0000-0000-0000-000000000000, deploy_id: 6ae884d5b71dc5de06d9a296}.
- Before: DEV Supabase auto-paused again (INACTIVE); owner restored it 2026-11-30.

## 2026-11-19 — one link + school-code entry published (owner: "publish", after asking what code entry is)

- Published deploy `6ae884d5b71dc5de06d9a296` (main 008277d; reviews CODE-ENTRY ACCEPT r2): one link https://skill-compass.netlify.app; every student types the school code; `?s=` ignored; no default code. Keys: key 1 main, key 2 fallback. Rollback: `6ae84b02a7dc3f70c5fc5384`.
- Before: DEV Supabase had auto-paused (INACTIVE, free tier) and the live school check returned 503; owner restored it 2026-11-18. Zero-cost readiness 2026-11-18: keys valid (model-info), spend 187.69/400, 1267/0 tests, e2e 10/10 with fake AI.

## 2026-11-02 — key failover published (owner: "YES PUBLISH")

- Published deploy `6ae84b02a7dc3f70c5fc5384` (main incl. key-failover, review KEY-FAILOVER APPROVE): GEMINI_API_KEY = key 1, GEMINI_API_KEY_FALLBACK = key 2 (both owner-confirmed paid prepaid projects; P4). Rollback: `6ae84a0bd0cf2d6c4684e703` (key 1 only).
- Live failover on a real 402 not provable tonight (cannot force Google's depleted reply); covered by 11 offline tests.

## 2026-11-02 — live key switched to key 1 (owner: "switch to key 1 now because key 2 doesn't have much funds")

- Published deploy `6ae84a0bd0cf2d6c4684e703` (same code as main 495587e, AI on) with GEMINI_API_KEY = the owner's key 1 (paid prepaid project; owner topped it up 2026-11-02). Rollback: `6ae8309296cbb6f1eef6bd03` (same code on key 2).

## 2026-11-02 — site renamed (owner: "change our main URL to not demo")

- Netlify site 00000000-0000-0000-0000-000000000000 renamed `bvm-skill-compass-demo-2-0` -> **`skill-compass`**. Live URL: **https://skill-compass.netlify.app** (school link `/?s=101`). Old URL now 404 (Netlify does not redirect); is.gd/skillcompass101 points at the old URL and is dead.
- Verified after rename: page 200, ai-mode-config aiMode "ai", school 101 active, 1 hosted synthetic student full AI + note. deploy-trip/smoke-trip DEMO_SITE_NAME updated in the same change.

## 2026-11-02 — school-run version published (owner: "publish this")

| Resource | Tag | State |
|---|---|---|
| Deploy `6ae8309296cbb6f1eef6bd03` (main e677460/dedf576, build 5a7d…) | DEMO, DEV database, AI on (counsellor mode, LOW thinking, note repair, batch repair, nearby 4b) | Published by the coordinator on the owner's chat instruction 2026-11-02 ("publish this"). Prepare gate PASS, key scan 0, hosted 5/5 full AI on this draft; same code 28/30 at 30 concurrent. Scripted smoke-trip is stale (fails at quiz-journey-390, not updated since #54), so the guarded publish was replaced by restoreSiteDeploy, as on 2026-10-14. Owner phone click-through not reported before the instruction. |
| Rollback | DEMO | `6acf1b83803e5eafc06d4702` (2026-10-14 AI-on). Backup candidate draft `6ae827453fcbd1daaaa171a6` (same AI fixes, no nearby 4b). |

Rollback command:

```powershell
netlify api restoreSiteDeploy --data '{"site_id":"00000000-0000-0000-0000-000000000000","deploy_id":"6acf1b83803e5eafc06d4702"}'
```

## 2026-11-02 — school run prep (DEV)

- DEV `public.spend.cap_inr` raised 118.15 -> **400.00** (owner, in chat, 2026-11-02; total used then 32.74). Reason: 30 concurrent students each hold a worst-case reservation (INR 6 per question call), about INR 180 at once.
- School code for the 2026-11-03 run: **101** (owner choice; active, default AI quota 60/day). Code 100 stays at 30/day.
- Gemini key2 confirmed **Tier 1 paid** by the owner (2026-11-02).
- Netlify CLI 27.12.0 (the reviewed version deploy-trip requires) installed in the coordinator's session scratch folder only; login already present on this machine.

## 2026-10-14 — v2 (spec #37) AI-on published

| Resource | Tag | State |
|---|---|---|
| Deploy `6acf1b83803e5eafc06d4702` (build 01db912e…, main f4ee56b) | DEMO, DEV database, AI on (counsellor mode, medium thinking, 40 s per call) | Published 2026-10-14 06:38 UTC by the coordinator on the owner's chat instruction ("do it like that fast"). Offline gate PASS, key scan 0 hits, timeout-40 reviewed (Sonnet ACCEPT). Live AI gate waived by owner (Q-030, Q-031); hosted smoke script not yet updated for the #54 flow. |
| Rollback | DEMO | `6acd472d5ec75fc0676c56d0` (2026-10-13 AI-on). |

Rollback command:

```powershell
netlify api restoreSiteDeploy --data '{"site_id":"00000000-0000-0000-0000-000000000000","deploy_id":"6acd472d5ec75fc0676c56d0"}'
```

## HANDOFF-28 / issue #36 — Demo 2.0 draft (2026-10-13)

| Resource | Tag | State |
|---|---|---|
| Existing Demo 2.0 Netlify site, `00000000-0000-0000-0000-000000000000` | DEMO; OWNER: PERSONAL — MIGRATE | Existing site only; HANDOFF-28 owner sign-off. No site-wide env edits. |
| Draft `6acd2e1cc3140982f61e237d` | DEMO, DEV database, fallback | Hosted smoke passed; not published. |
| Current published rollback candidate `6acc64aab321eae5b6777e31` | DEMO | Confirmed unchanged after draft smoke; refresh immediately before any publish. |
| `scripts/deploy-trip.mjs`, `scripts/trip-netlify-worker.mjs` | Operator/local → approved DEMO | Exact-build gate, ZIP-aware key scan, Functions-only per-deploy env, pinned site/DEV, separate approved publish and rollback recording. No legacy key file. |
| `scripts/smoke-trip.mjs` | DEMO + DEV | Two synthetic School 100 journeys, scoped DEV Response/feedback reads, admin shell without email/login, axe/screenshots/no third-party requests. |

Rollback command (owner/coordinator only; **not run** by #36):

```powershell
netlify api restoreSiteDeploy --data '{"site_id":"00000000-0000-0000-0000-000000000000","deploy_id":"6acc64aab321eae5b6777e31"}'
```

Publishing waits for Claude review, coordinator #34 decision and the owner's phone
click-through recorded in HANDOFF-28. The deploy script records the then-current
published ID in this inventory before publishing. No PROD resource involved.

# INVENTORY.md — Skill Compass

Last updated: 2026-10-11 (issue #10 review fixes: 12-table backup contract and current column inventory)

### Issue #10 — DEV operations and known limits

**2026-10-11 pilot proof (Q-024):** ten concurrent reservations and ten concurrent
local Netlify submits all succeeded; confirmed-only spend cleanup restored INR 0
and run-specific Responses/School/student-number counter were removed. Twelve
current tables refuse anon reads. Successful-submit p95 was 3.728 seconds; no
claim of meeting the historical two-second target. The 50/200 failures remain
recorded, deferred in `docs/LATER.md`. `tests/supabase/pilot-proof.test.js` is the
opt-in current-contract proof (`RUN_DEV_PILOT_PROOF=1`, DEV credentials, local
endpoint). The old load runner describes the pre-HANDOFF-21 contract and must not
be used for current numeric Schools/idempotency keys without a separate update.
The earlier live backup proof covered 11 tables before `school_student_numbers`
was added. The revised runner includes all 12 tables and has local mocked export
proof, including multi-page counter data; it has not been rerun live.
Netlify Dev used an ignored wrapper importing unchanged checkout source at runtime;
its static bundling could not locate fallback-bank.json. Hosted packaging was not
verified. Evidence: `handoffs/evidence/HANDOFF-19-issue-10-pilot-summary.md`.


Current migration inventory: 0001–0006 plus 0007, 0008, 0009, 0011 and 0014,
covering 105 columns in 12 application tables. SCHEMA.md documents each column's
purpose, PII class and retention. 0010 does not exist; 0012/0013 were unused.
The coordinator recorded 0001–0009 and 0011 applied to DEV; 0014 is an unapplied
draft in #21's recorded status. This supersedes historical "not applied" notes
only for those confirmed migrations; this fixes run performs no live inspection.
PROD exists per owner issue #2 and was
not accessed. Both projects remain **OWNER: PERSONAL — MIGRATE** until college
ownership is recorded. No hosted Function deployment occurred in #10.

| Resource / secret | Tag | Location, purpose and current proof |
|---|---|---|
| `SUPABASE_URL` | DEV server configuration | Ignored `local/.env`; DEV host pinned in new proof/backup/load tools. Owner sets corresponding DEV Function environment. |
| `SUPABASE_SERVICE_ROLE_KEY` | DEV secret | Ignored `local/.env`; only server Functions/operator tools. Never browser code, logs or commits. |
| `SUPABASE_ANON_KEY` | DEV test configuration | Ignored `local/.env`; used for live access-denial tests, not student-page DB access. |
| `SUPABASE_DB_PASSWORD` | DEV secret | Ignored `local/.env`; SQL schema/transactional rollback proof through DEV Mumbai session pooler. Never a command-line literal. |
| `SUPABASE_ENV` | Environment gate | Only exact `DEV` accepts synthetic/staff-test inputs. Every other value rejects them; `CONTEXT` does not select this gate. Do not set `DEV` on PROD. |
| PROD secrets | PROD — owner only | Belong only in the Netlify production Function environment at signed go-live (HANDOFF-24); never local/.env, Codex or browser code. Not inspected. |
| `scripts/load-test-submit.mjs` | Local/DEV | 200 simultaneous HTTP attempts, then 1,000 over 120 seconds against local Netlify Dev and DEV DB. Reports attempted/201/429/5xx/network errors, successful p95, persisted IDs and unexpected writes. Synthetic run-specific School; scoped cleanup. |
| `scripts/nightly-export.mjs` | Local/DEV | Copies all 12 public pilot tables, including school_student_numbers ordered by school_code to private JSONL, validates exact page counts, writes a completion manifest. DEV-only, no scheduled Function or deployment. |
| `analysis/batches/backup-YYYY-MM-DD/` | Private operational backup | UTC date; ignored by git. Includes institution metadata and staff identities. Never share as an analysis bundle. 12-month maximum retention; owner prunes old copies. |
| `scripts/export-batch.mjs` | Operator/DEV | Live 30-row, two-School synthetic proof completed. Five-file audited analysis ZIP in ignored batches. Actual staff identity remains only in the private original; evidence copy masks manifest operator email explicitly. |
| `tests/supabase/dev-proof.test.js` | Optional live DEV | `RUN_DEV_PROOF=1`; anon denial on all 12 tables (shares the backup TABLES list), owner-revised 50/500 reserve checks, feedback constraints and School projection. Run separately from npm test. |

**Known classroom limit, accepted for the 2026-10-16 pilot:** submit, feedback and
School lookup each permit **30 attempts per trusted IP per database-clock minute**,
in separate endpoint buckets. A School's shared NAT and localhost collapse students
into one IP allowance; missing `context.ip` collapses them into `unknown`. The owner
accepted this for the small pilot (originally **2–5**, now **3–6 students per School** under Q-024), in
[Q-016's decision](https://github.com/josephjose-dev/skill-compass/issues/10#issuecomment-6100018402).
Raise the allowance or key it per School before a full-class rollout, under a new
reviewed handoff. Do not spoof request headers or bypass the limiter to manufacture
load results. A 429 is reported as throttling, never counted as an accepted Response.
The default unpooled DEV burst also experienced network timeouts/5xx; that failed
evidence must remain visible and is not a full-class capacity claim.

Netlify CLI 27.12.0/Node 24.11.1 local probe verified a populated `context.ip`,
`CONTEXT=dev` and refusal to use supplied spoofed IP headers. This proves only
local Netlify Dev behavior, not hosted deployment behavior. Official
[Function configuration](https://docs.netlify.com/build/functions/configuration/)
documents a **60-second synchronous** limit (checked 2026-10-10), a 30-second
scheduled limit and a 15-minute background limit. Local tests do not prove the
hosted timeout. `CONTEXT` is documented as a build/deploy context and must not be
assumed present in deployed Functions; source gating uses `SUPABASE_ENV`.

Auth setup from owner issue #2: account MFA is on, the DEV OTP-only Auth user and
admins allowlist row exist, public signup is disabled, and TOTP is enabled.
**Actual OTP/TOTP sign-in and authenticator enrolment remain unverified**, explicitly
deferred by the owner to HANDOFF-22B. Account MFA and application-user TOTP are
different controls. Local auth rejection tests are not a live sign-in proof.

**Free-tier caveats:** [low-activity projects may pause after seven days](https://supabase.com/docs/guides/platform/free-project-pausing);
check DEV is awake before the visit. Free does not include the managed daily backups
available on paid plans; [Supabase recommends regular exports for Free](https://supabase.com/docs/guides/platform/backups).
The manual JSONL copy below covers application tables only, not Auth users, Storage
objects, SQL definitions, sequences or a tested restore procedure. Migrations remain
the schema source. It is not a replacement for a full DB backup before production.

Owner nightly/manual pilot procedure (from this checkout, writes paused):

```powershell
$env:SUPABASE_ENV='DEV'
node --env-file=local/.env scripts/nightly-export.mjs
```

Keep the machine/local directory private. On Windows, POSIX mode bits (0700/0600)
do not enforce access; use a private directory protected by Windows ACLs instead.
Verify `manifest.json` has `complete:true`
and all 12 table counts match JSONL line counts. Empty tables produce empty files.
Data API pages are not a transaction-wide snapshot: pause writes for a consistent
copy. Same-date overwrite is refused; a partial directory without a completion
manifest is not a backup. Inspect/move that exact partial folder within batches
before a same-day retry; never delete the whole batches directory. No scheduler or
automatic retention deletion is installed. Apply the documented 12-month policy
to backup files as well as live data. Never attach raw backups to GitHub.

### Restore into a fresh project (untested)

These are **untested owner/operator instructions**, not a restore proof. Do not
run them on the current DEV or PROD database. Use a fresh, isolated project with
writes stopped and the matching committed migrations applied in numeric order
(0001–0009, 0011, then 0014 when approved for the target schema). Keep the direct
DB connection credential private; an owner/operator DB role is needed because
service-role Data API grants do not permit inserting every backup table.

Restore table order: `schools` → `question_sets` → `admins` → `admin_sessions` → `spend` → `ai_sessions` → `school_student_numbers` → `submissions` → `feedback` → `reviews` → `admin_audit` → `submit_rate_limits`

1. Verify `manifest.json` has `complete:true`, exactly those 12 files, and every
   JSONL line count equals its manifest count. Refuse an incomplete or historical
   11-table backup: it cannot restore the School counter safely. Verify matching
   column names/types against the target migrations before importing.
2. Confirm all application tables in the fresh target are empty except the
   migration seed School WEB and spend singleton id=1. Remove only those two
   migration seeds inside the import transaction; stop if any other data exists.
   Never append to or merge with an existing project.
3. In one data transaction, read each file in the table order above, parse each
   nonblank line as one JSON object and insert that complete object using a
   **bound JSON parameter**. The SQL template below illustrates one row; replace
   `<table>` only with a name from the fixed order, never from backup contents.
   A parameter-capable PostgreSQL driver binds `$1` to that row's serialized JSON;
   this is a template, not a directly runnable psql command. Empty files insert
   zero rows. Preserve all explicit IDs, timestamps and counters; do not call
   submit handlers, next_student_number or save_school_response during import.

   ```sql
   INSERT INTO public.<table>
   SELECT * FROM jsonb_populate_record(NULL::public.<table>, $1::jsonb);
   ```

4. Before committing, compare every restored row count with the manifest, verify
   FK constraints and RLS/grants, and check each numeric School's `last_number`
   is at least the highest Student number in its restored Report IDs. A missing
   or lower counter is a failed restore: stop, rather than resetting it or
   deriving a lower value from a partial export. Verify spend matches the backup;
   outstanding reservations remain recorded, not automatically released.
5. After the data transaction commits, restore the two bigserial sequences
   (`feedback`, `admin_audit`) to their imported maxima with `setval` below.
   With an empty table, false makes the next allocation return 1. Sequence changes
   do not roll back with a data transaction, so finish this step successfully
   before enabling traffic. Other IDs are explicit text/UUID values; the School
   number state is the restored counter row, not a SQL sequence.

   ```sql
   SELECT setval('public.feedback_id_seq', COALESCE(MAX(id), 1), COUNT(*) > 0)
   FROM public.feedback;
   SELECT setval('public.admin_audit_id_seq', COALESCE(MAX(id), 1), COUNT(*) > 0)
   FROM public.admin_audit;
   ```

Auth users/factors/sessions and Storage objects are **not in these JSONL files**.
Reconfigure Auth, operator allowlists, secrets and Function settings separately;
restored admin_sessions metadata does not recreate an Auth login. Keep traffic
paused until an independently reviewed restore drill verifies access denial,
next-ID allocation, row counts and application behavior on the isolated target.
No such drill has been run. These exports are not a full database/PITR backup.

SQL references checked through Agent Reach/Jina: PostgreSQL
[JSON record expansion](https://www.postgresql.org/docs/current/functions-json.html#FUNCTIONS-JSON-PROCESSING-TABLE)
and [sequence state](https://www.postgresql.org/docs/current/functions-sequence.html).

### Local verification commands

Reproduce the live handler suite with serial test files (global row-count fixture
assertions interfere when run in parallel):

```powershell
$env:SUPABASE_ENV='DEV'
$env:RUN_DEV_FEEDBACK_TESTS='1'
node --env-file=local/.env --test --test-concurrency=1 tests/supabase/*.test.js
```

Add `RUN_DEV_PROOF=1` only for an idle DEV spend counter and the explicit race/
access proof. Never reset a nonzero spend counter to prepare a test; release only
confirmed test reservations and verify the starting total is restored.

### HANDOFF-22A / issue #8 — review writes (local, not deployed)

- `supabase/migrations/0005_admin_review.sql`: next migration after 0004;
  adds only INSERT/UPDATE on reviews and EXECUTE on the service-only invoker
  `admin_write_review(text,text,text[],text,text)` RPC. Not applied to DEV.
  Audit retains SELECT/INSERT only; no submission/feedback grants or mutations.
- `netlify/functions/admin-api.mjs`: authenticated `POST ?op=review` accepts
  exactly report_id, status (new/reviewed/actioned), tags (up to 20, each 1–50
  UTF-16 units, nonblank) and note (null or up to 2000 UTF-16 units).
  JSON body capped at 16 KiB while reading; extra fields/query parameters,
  NULs and unpaired surrogates rejected. Reviewer comes from existing verified
  adminAuth; updated_at comes from Postgres. No auth flow or session changes.
- Review and audit insert share one database transaction. Successful response:
  `{review, testData}`; missing Response: 404; invalid input: 400/413/415;
  wrong method: 405; storage failure: generic 503. Non-real/TEST Schools set
  testData. Authenticated failures use the existing audit append; pre-auth
  failures write no audits. Audit stores Report ID/status, never note or tags.
- `tests/admin/review.test.js`: public HTTP, REST transport and offline SQL
  privilege contracts. Live Postgres rollback/privilege proof belongs to #10.
  No new dependency, secret, UI, external student API, live write or deployment.


## Live resources

| Resource | ID / URL | Env tag | Owner account | Status |
|---|---|---|---|---|
| Google Sheet "BVM Skill Compass Responses" | unknown (not recorded) | **PROD / CRITICAL** | **UNVERIFIED — assume PERSONAL until confirmed** | Live, receiving real submissions. Runs the old 9-course script |
| Apps Script web app (bound to the sheet above) | `https://script.google.com/macros/s/<redacted>…RNSgQ/exec` | **PROD / CRITICAL** | UNVERIFIED. Deployed as *Execute as: Me*, *Access: Anyone* | Live. **Hardcoded in `index.html`**, so local testing writes to PROD |
| DEV Sheet | — | DEV | should be college Workspace | **Does not exist yet** (Q-002) |
| DEV Apps Script + `.clasp.json` | — | DEV | should be college Workspace | **Does not exist yet** |
| Netlify DEMO site (Director review) | `https://bvm-skill-compass-demo.netlify.app` (ID: `00000000-0000-0000-0000-000000000000`) | **DEMO** | **OWNER: PERSONAL — MIGRATE** (owner's personal account: `<netlify-team>`) | Linked. Draft deploy in progress. Real AI (owner test key Q-010), masked demo data, 14-day purge, noindex, no access code |
| Production hosting | — | PROD | must be college-owned | Not decided (Q-006) |
| Google Cloud project for Gemini | — | — | must be college Workspace, **paid tier** | Not created |
| BVM admissions WhatsApp | `wa.me/919447198765` (hardcoded) | PROD | — | **Unverified number** (it also appears as a "sample student" phone in the CSV) |

## Repo files

| File | Role | Keep? |
|---|---|---|
| `index.html` | Canonical frontend (28 courses, ~76 KB, single file, no build) | Keep, being fixed |
| `national-skill-compass.html` | Byte-identical duplicate of `index.html` | Remove (HANDOFF-01) |
| `bvm-skill-compass.html` | **Older, different** build (~67 KB) with `bvmMatch:{type:"allied"}` bridging. The README wrongly calls it a copy | Remove (HANDOFF-01) |
| `bvm-google-apps-script.js` | `doPost` webhook + `setupSpreadsheet()` dashboard (20-course, WARM/allied) | Rewrite in DEV (HANDOFF-01/02) |
| `bvm-skill-compass-template.csv` | Offline template; column order differs from the script | Regenerate from SCHEMA v2 later |
| `README.md` | Tells readers to drag the **whole folder** to Netlify, which would publish internal docs and the PNGs | Rewrite after HANDOFF-01 |
| `SESSION_LOG.md`, `TODO.md`, `GEMINI_WRAPPER_ARCHITECTURE_PLAN.md` | Prototype history | Move to `docs/archive/`; **not authoritative** |
| `BRISTO MATHEW POSTER.png`, `bristomathew_brochure.png` (~4 MB) | Unrelated to this project, and name a person | Move out of repo (Q-007) |
| `CLAUDE.md`, `AGENTS.md`, `SCHEMA.md`, `INVENTORY.md`, `handoffs/`, `docs/` | Workspace scaffold | Keep |

## Triggers

None. `doPost` runs only on web-app requests. No time-driven triggers exist.

## Secrets

### HANDOFF-19 / issue #3 — Supabase tracer (local, not deployed)

| Resource | Tag | Owner / location / status |
|---|---|---|
| skill-compass-dev (Supabase, ap-south-1) | DEV | Ref `your-project-ref`. Migrations 0001–0009 and 0011 recorded applied; 0014 draft unapplied. 12 tables checked for anon denial in the later #10 proof; historical 11-table schema/backup evidence retained. **OWNER: PERSONAL — MIGRATE**. Set exact `SUPABASE_ENV=DEV` on its DEV Netlify site. No deployment performed by #10. |
| skill-compass-prod (Supabase, ap-south-1) | PROD | Exists per owner setup issue #2; **OWNER: PERSONAL — MIGRATE** until college ownership is recorded. Untouched by Codex; no PROD URL, key, query or migration used for #10. PROD keys at go-live belong to HANDOFF-24. |
| SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY | DEV secret config | Owner supplies in ignored `local/.env`; server-only. No values committed. PROD values belong only in Netlify production environment; Codex never reads them |
| SUPABASE_ENV=DEV, SUPABASE_ANON_KEY | DEV test config | Exact DEV guard plus anon key in ignored local/.env for live denial checks; supplied and used in #10. No key value committed or printed. |
| Supabase Data API | Server dependency | Native fetch, no new package. One POST per Response; no upsert. 10-second timeout. Browser never receives keys or connects directly |
| supabase/migrations/0001_init.sql | DEV/local | Schools and Responses only, RLS enabled, no client policies; not applied live here |
| netlify/functions/submit.mjs, lib/db.mjs, lib/ids.mjs | Local Function modules | Anonymous fixed-choice tracer; shared handler uses injected memory/Supabase store and server scoring |
| tests/supabase/*.test.js | Local/optional DEV | Run separately with `node --test tests/supabase/*.test.js`; npm test includes root and admin tests |

Owner setup: apply the migration to **DEV only**, supply DEV values in `local/.env`
and set `SUPABASE_ENV=DEV`. Then run
`node --env-file=local/.env --test tests/supabase/*.test.js`. The live handler tests
write synthetic fixtures with randomly generated TEST codes, and delete only their
own Report IDs and School fixtures afterward. Do not point this command at PROD.
Without DEV credentials, live tests skip explicitly; transport and memory checks run.
Supabase free-tier caveats per ADR-0005: pause after seven idle days, no backups.
Nightly exports, production source rules, redaction and rate limiting are later
HANDOFF-19 tickets; no deployment or live database action was performed for #3.

None in the repo (checked 2026-09-25). The webhook URL is not a secret, but it is an unauthenticated write endpoint.

## External dependencies and pricing record

### HANDOFF-22A / issue #7 — admin read API (local, not deployed)

| File / dependency | Role / status |
|---|---|
| `netlify/functions/admin-api.mjs` | Server-only GET `?op=overview\|list\|detail`; mutations are audit appends and first-seen session registration. No submission changes, review write or export yet. |
| `netlify/functions/lib/adminAuth.mjs` | Supabase Auth `/auth/v1/user` verifies the bearer; verified JWT `aal2`, normalized allowlisted confirmed email, valid session_id, persisted first-seen under 8 hours, and unexpired `exp` required. Token refresh does not restart the window. Injectable verifier only in the handler factory used by tests. |
| `supabase/migrations/0004_admin_read.sql` | New `admins`, `admin_sessions`, `admin_audit`, `question_sets`, `reviews`; RLS enabled, no client policies, explicit service-role table/sequence/RPC grants. Audit default privileges explicitly revoked; question sets/reviews select only until later tickets. Not applied live. `0001` unchanged. |
| `tests/admin/*.test.js` | Included in `npm test` and `npm run check`; focused run: `node --test tests/admin/*.test.js`. Seeded anonymous fixtures and mocked external transport; no live calls. |
| Supabase Auth and Data API | Native server fetch, HTTPS outside localhost, 10-second request timeout. Uses existing `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` secrets; no new package, client key or runtime bypass. |

Owner one-time setup (**DEV only**, a separate approved live action): apply
`0004_admin_read.sql`, add only the owner's lower-case email to `admins`, enable
email OTP in Supabase Auth (use the OTP template for a code), enable TOTP MFA,
then sign in with email OTP and enrol/verify an authenticator-app TOTP factor.
The eventual admin UI must challenge that factor and send the resulting `aal2`
access token to the Function. A session at eight hours since its first authorized
API use is rejected; `admin_sessions.first_seen` is set atomically by the
server-only `admin_session_first_seen(uuid)` RPC and never updated on conflict.
It persists across refreshed tokens, concurrent requests and Function restarts;
the session must be renewed through sign-in with a new `session_id`. Supabase
account 2FA is separate from application-user TOTP. UI/sign-in screens are 22B.
Verified user and assurance references: [getUser](https://supabase.com/docs/reference/javascript/auth-getuser)
and [MFA](https://supabase.com/docs/guides/auth/auth-mfa).

API contract:
- `list`: `{rows, total, page, pageSize: 50, testData}`; newest `created_at` first,
  with ascending Report ID as tie-breaker. `page` is 1-based. Each row is the full
  anonymous submission plus nullable `feedback` and `review` objects.
- Filters (combined with AND): `school` = code, `grade` = 11/12, `stream` = stored
  Subject group ID, `felt_max` = 1–5, `overridden` and `wanted_mismatch` = true/false.
  `honesty_flag` accepts an exact per-answer label (string or `{label}`), or true
  for any non-`genuine` label / false for no such label. Missing desired/final
  Course is excluded from either mismatch filter; absent feedback is excluded
  from `felt_max`. Accepted overrides include JSON boolean true and string "true".
- `from`/`to`: UTC `YYYY-MM-DD` (whole dates, inclusive) or UTC ISO timestamps
  with seconds and optional milliseconds. Invalid/duplicate/unknown parameters
  return 400. `source` defaults to `real`; accepts each source or `all`. Legacy
  rows with `TEST-` School codes and source `real` are treated as `staff_test`
  for filtering and banners; the stored row is returned without rewriting it.
- `detail&report_id=...`: `{row, question_set, testData}`; matching set includes
  its `items`, or null if no set is stored. Same filters apply; excluded/missing
  Responses return 404. Missing or invalid Report ID returns 400.
- `overview`: `{groups, spend, testData}`. Groups use School code and UTC date;
  mean felt-right uses only available feedback (null with none), override/fallback
  percentages use all matching Responses, and `top_courses` counts final #1 IDs.
  `cost_inr` sums matching Response cost; `spend` is the global reserved/reconciled
  counter and cap, across sources, so it can differ from filtered Response cost.
- `testData` covers the entire filtered result, including non-real rows on other
  pages. An empty page retains true if its full filtered result has non-real rows.
  All responses use `Cache-Control: no-store` and vary by Authorization.
- Only authorized handler calls attempt an audit append: normalized allowlisted
  email, operation in `action`, filters/status/Report ID in `detail`. Rejected
  auth requests cause no audit writes, so unauthenticated requests cannot grow
  the table. Auth outages return generic 503; invalid tokens remain 401/403.
  No token or submitted text is logged. Audit failure returns generic 503 and
  releases no data; an unavailable database cannot persist that attempt.

Runtime integration needs HANDOFF-19's `feedback` (#5) and `spend` (#6) tables.
Until those migrations are present, dependent reads return generic 503 rather
than invented empty data. The admin adapter pages through the pilot's anonymous
Responses/feedback/reviews in 500-row batches and filters in memory; it does not
query `schools` or contacts. Database-side filtering can be considered for larger
volumes. This ticket neither applies migrations nor touches live resources.

| Dependency | Detail | Verified |
|---|---|---|
| Google Fonts | **Loaded from fonts.googleapis.com / fonts.gstatic.com** (`index.html` head). This is a third-party request from students' browsers; self-hosting is planned in HANDOFF-02B. (Corrects an earlier "none found" entry, which was an architect error.) | 2026-09-25 |
| Gemini — models in use (live-verified) | Chain `gemini-3.6-flash` → `gemini-3.1-flash-lite` → `gemini-3.8-flash` (`backend/src/Config.gs`), `thinkingBudget: 0`, `maxOutputTokens: 1200`, one pass per model on 429/503. Measured ≈ ₹0.11/note. Key: **owner's test key**, stored only in git-ignored `local/data/properties.json` (`GEMINI_API_KEY`). It was pasted in chat on 2026-09-25, so **ROTATE** it (Q-009). Paid or free tier unconfirmed (response shows `serviceTier: standard`) | 2026-09-25 |
| Local live mode | `LIVE_NETWORK=1 node local/server.js`, with `ENV=DEV` and `GEMINI_MODE=live` in `local/data/properties.json`. The emulator's `UrlFetchApp` reaches **only** `generativelanguage.googleapis.com`, via `local/stubs/fetch-helper.js`. Back to sample notes: set `GEMINI_MODE=mock` or start without `LIVE_NETWORK` | 2026-09-25 |
| BVM knowledge base | `../BVM/knowledge/bvm-college.json` (outside this repo; not on every machine). Compass uses the pinned `data/bvm-college.snapshot.json`, refreshed with `npm run sync:kb`. Rule W13 | 2026-09-25 |
| Vendored agent skills | 17 skills in `.claude/skills/`, pinned; see `VENDORED.md` | 2026-09-25 |
| Gemini API | Candidate model `gemini-3.8-flash`: $0.75 in / $3.75 out per 1M tokens through 2026-12-31; **$1.50 / $7.50 from 2027-01-01**. Thinking tokens bill as output. Free-tier data is used by Google, so **paid tier only**. Source: ai.google.dev/gemini-api/docs/pricing (page dated 2026-09-24) | 2026-09-25 |
| Gemini REST API spec | Endpoint: `POST https://generativelanguage.googleapis.com/v1beta/models/<MODEL_ID>:generateContent`. Header: `x-goog-api-key` (not in URL query param). Request fields: `contents: [{parts:[{text}]}]`, `generationConfig: { maxOutputTokens: 400, temperature: 0.2, thinkingConfig: { thinkingBudget: 0 } }`. Response usage metadata fields: `usageMetadata.promptTokenCount`, `usageMetadata.candidatesTokenCount`, `usageMetadata.thoughtsTokenCount`, `usageMetadata.totalTokenCount`. Source: `https://ai.google.dev/api/generate-content` | 2026-09-25 |

### HANDOFF-19 / issue #6 — atomic spend (local, not deployed)

| Resource | Tag | Role / status |
|---|---|---|
| supabase/migrations/0003_spend_cap.sql | DEV/local | New spend and ai_sessions tables, RLS and explicit service-only grants; service-only invoker RPCs reserve_spend/reconcile_spend; not applied live |
| netlify/functions/lib/spend.mjs, lib/db.mjs | Server/local | Reserve/reconcile API with memory and Supabase adapters; native fetch RPC, no new package or secret |
| tests/supabase/spend.test.js | Local | Cap, reconciliation, validation, transport, security-contract and 500-parallel memory tests |

Run `node --test tests/supabase/spend.test.js`. DEV migration application, actual
RLS enforcement and the Postgres race test remain ticket #9; the memory race is
not proof of a live Postgres run. No migration, deployment or live write performed.
HANDOFF-20 must reserve upper-bound costs and reconcile each successful reserve
exactly once; reconciliation records actual costs even if an estimate was too low.

### Issue #4 privacy additions (local / DEV only)

| Resource | Tag | Purpose / status |
|---|---|---|
| supabase/migrations/0002_submit_privacy.sql | Local / DEV | Atomic submit rate counter/RPC; RLS; server-only grants; not applied to a live project in this task |
| netlify/functions/lib/redact.mjs | Local Function module | Redacts written answers before storage; no external requests or dependency |
| submit_rate_limits, consume_submit_limit(text) | DEV schema additions | 30 POST attempts/IP/fixed minute across instances; daily keyed IP hash, opportunistic two-minute expiry; raw IP not stored |
| Netlify CONTEXT and runtime context.ip | Existing runtime inputs | Production Source gate and trusted IP; no client header used for IP |
| tests/supabase/privacy.test.js | Local | Submit privacy, Source, byte/contact and rate-limit behavior; run separately from root npm tests |

No new secret: keyed IP hashing uses existing server storage key. Issue #4 updates
the tracer's previously deferred redaction, Source and rate controls; other pilot
features and live verification remain later tickets. No deployment authorized.


### HANDOFF-19 / issue #5 — feedback and School lookup (local, not deployed)

| Resource | Environment | Details |
|---|---|---|
| supabase/migrations/0006_feedback.sql | DEV pending | New feedback table, unique Response FK, cascade deletion, RLS, service-only table/sequence grants, felt-right index; not applied live |
| netlify/functions/feedback.mjs | Local Function | Anonymous POST; strict bounded JSON, shared redaction for Written answers, unique/FK error mapping, isolated atomic feedback IP rate bucket, no Gemini |
| netlify/functions/school.mjs | Local Function | Public GET with code validation and exact four-field projection; no student data or internal School metadata |
| netlify/functions/lib/db.mjs | Server/local | Plain feedback INSERT/read adapters; optional limiter namespace preserves submit's existing bucket and behavior |
| tests/supabase/feedback.test.js, school.test.js, feedback-migration.test.js | Local tests | Handler/transport/SQL grant contracts; live service/anon test opt-in for #10 after owner applies 0006 |

No new dependency, key, external student API or UI. Existing Supabase credentials
stay server-side in ignored local/.env/Netlify environment variables. PROD untouched.
Run `node --test tests/supabase/*.test.js` and `npm run check` locally. The Supabase
suite is not included in npm test and must be run separately.
After the owner applies 0006 to DEV, #10 can run the new live test with
SUPABASE_ENV=DEV and RUN_DEV_FEEDBACK_TESTS=1 in an environment already holding the
DEV URL/service-role/anon keys: `node --test tests/supabase/feedback-migration.test.js`.
It creates one anonymous staff-test Response and deletes it (feedback cascades).
Authenticated denial and a live schema/RLS dump still require #10 verification.
Rollback before use: remove the two new Function modules; for an approved DEV-only
schema rollback, drop public.feedback (loses its data). Never reset the whole schema
for this ticket. No deployment or migration application was performed.

## HANDOFF-22A / issue #9 — local export bundle

- `netlify/functions/lib/exportBundle.mjs`: dependency-free, STORE-mode ZIP with CRC32; JSONL, BOM/CRLF CSV, question sets, standalone summary and manifest.
- `admin-api.mjs?op=export`: existing MFA/allowlist/session guard and validated filters; defaults to real; up to 500 matching journeys, deduplicated referenced sets, audit before download. Above 500, returns audited HTTP 413 with "use the CLI"; the CLI has no row cap. The API still loads journeys for filtering, so this cap bounds bundle construction, not database reads. No submission/feedback/review writes.
- `scripts/export-batch.mjs`: same filters/library/audit, service-key operator access; allowlisted admin email required. Export audits record `detail.via: api|cli`. CLI email is self-asserted by the service-key holder and is not proof of that person's identity; API identity comes from the verified session. Run `node scripts/export-batch.mjs --env dev --school TEST-A --source synthetic --from 2026-10-01 --to 2026-10-10`.
- DEV requires `SUPABASE_ENV=DEV` and the existing service URL/key from ignored `local/.env`; asks for the exporting admin email. Output is an exclusive random filename under ignored `analysis/batches/`, mode 0600 where supported; compares canonical checkout/batches paths, allowing a symlinked checkout but rejecting redirected batch directories. Never overwrites.
- PROD CLI support is owner-only after written release approval: URL/email prompted, service key read from a hidden interactive terminal, never loaded from local/.env or saved. No PROD run or deployment occurred in #9.
- Privacy: drop contact/name/phone/email/session/reviewer fields recursively; use shared redact.mjs for Written answers and named prose fields (Other text, why, note, reason, question text), with known School-name removal. Keys, IDs, codes, fixed-choice answers, enums, numbers and timestamps are copied unchanged. Export-only preserveLength avoids storage/AI truncation; default shared redaction stays capped at 300 characters. Capitalised I am/I'm introductions are removed; uncertainty/strength phrases survive. Manifest admin email is the required operator identity, not student contact data.
- Pattern redaction cannot identify every possible personal name or unknown School alias in prose; the forensic bundle stays restricted to the authorized build team. Do not share individual exports externally; only the suppressed summary is intended for aggregate review.
- CSV quotes all cells, escapes quotes, uses UTF-8 BOM/CRLF and neutralizes formula prefixes; answers/written/personalised answers each have individual columns plus lossless JSON columns.
- Summary uses escaped aggregates only, suppresses group labels/counts below 10, counts each feedback word once per student, has inline CSS/CSP and no script or external resource. Browser request verification and screenshot saved.
- No new dependency, schema migration, live database change or retention category. Applied migrations 0001–0006 untouched. Final seeded DEV proof remains ticket #10.

## HANDOFF-20 / issue #12 — local fallback path (not deployed)

- `netlify/functions/generate-section.mjs`, `reason.mjs`: injected handler/storage/clock seams, public anonymous POSTs, strict 64 KiB streamed JSON, generic errors, no-store/security headers and existing atomic rate buckets (`ai-generate`, `ai-reason`). No new auth or CORS flow.
- `lib/aiConfig.mjs`: single server kill switch `AI_MODE = 'fallback_only'`; future generate/reason reservations INR 4/3. Neither fallback handler reserves spend or calls Gemini. Fake Gemini injection is accepted to prove it stays unused.
- `lib/fallback.mjs`: loads the approved bank and one-liners verbatim; chooses close-course cluster, filters eligible weights, serves 3 usable choice questions + N0 + N7 + N8; student projection strips weights. Extends the existing storage adapter locally with service-key-only `ai_sessions` INSERT/GET/PATCH without changing db.mjs.
- Storage transport rejects redirects and uses 4-second fetch aborts, including School/rate operations: at most 3 sequential requests for generate (12 seconds) / 4 for reason (16 seconds), plus local parsing/computation. The 200 ms fake-storage path is tested for both handlers. No deployed latency, function-package or live-DB claim is made; client ceiling and real provider aborts remain #13/HANDOFF-21.
- `lib/noteTemplate.mjs`: approved clear/close wording and fixed closing, activity ties in catalog order, sparse-activity variant; official links by Course ID from the catalog's sourced `collegeLinks[].url` records with verifiedOn. No URL invention or new factual research.
- `lib/withReservation.mjs`: atomic existing spend API; reconciles success to validated cost and failure to zero exactly once; no work/settlement on cap refusal, no blind settlement retries. Rejects actual cost above the reservation.
- `supabase/migrations/0007_ai_fallback.sql`: next free number in this branch, nullable session columns only, pending owner-approved DEV application. No old migration edited.
- `tests/ai/*.test.js`: run `node --test tests/ai/*.test.js` explicitly. Existing package.json/check scope remains unchanged; this suite is separate, like the Supabase suite. Covers endpoints, privacy, data/catalog drift, Tie-breaker text/Jaccard meaningful-token similarity, all usable cluster/group combinations, note-length extremes, transport and 200 concurrent reservations.
- No new dependencies or keys. npm 11.18.0 / Node 24.11.1; native audit of committed lockfile: zero vulnerabilities. No install scripts executed. .clasp.json is absent, and no Apps Script action was taken.
- Skills actually run: tdd (tests/mocking); security-and-hardening (STRIDE, boundary/schema/privacy/headers/storage/spend checks and shared checklist); Agent Reach GitHub/gh for specs. Gemini docs/source-driven and live eval are deferred because this ticket has no Gemini code.
- Model/pricing/provider limits, actual Gemini output and dynamic scoring remain later HANDOFF-20 tickets. Parent READY status is retained; only T1 is DONE pending Claude Sonnet's independent review.

## HANDOFF-20 / issue #13 — provider contract (DEV, fetched 2026-10-10)
- Source: [Google pricing](https://ai.google.dev/gemini-api/docs/pricing), re-fetched through Agent Reach/Jina and checked against the official page before provider code.
- Model ID: `gemini-3.8-flash`. Standard paid prices per 1M tokens: USD 0.75 input, USD 3.75 output (including thinking) through 2026-12-31; USD 1.50 / 7.50 from 2027-01-01. Free tier input/output free, made-up test data only. INR 90/USD is the handoff's conservative budget conversion, not a live exchange-rate claim.
- Runtime: Node v24.11.1, npm 11.18.0; existing native fetch/ES modules, no new SDK dependency. Native REST `generateContent`, `x-goog-api-key`, JSON `responseMimeType` plus `responseJsonSchema`, server schema validation. [API contract](https://ai.google.dev/api/generate-content), [structured output](https://ai.google.dev/gemini-api/docs/structured-output), [thinking](https://ai.google.dev/gemini-api/docs/thinking), fetched 2026-10-10.
- Small thinking uses `thinkingLevel: LOW` (the official recommendation for Gemini 3+); it stays enabled. Output ceilings: generate 3000, reason 1500 including thinking. Reserve INR 4 / 3; (generate changed by #53: HIGH, 12000, INR 6; see the #53 section at the end) charge rounded-up four-decimal actual usage even on invalid output, retain the full estimate after send if usage is unknown, refund only before send. Above-estimate cost is charged and logged.
- [Netlify function configuration](https://docs.netlify.com/build/functions/configuration/), checked 2026-10-10: synchronous execution 60 seconds, not configurable. Provider abort 12 seconds (30 s since #53); generation reserves a bounded storage budget within 20 seconds (see #53). Client ceiling remains HANDOFF-21.
- Default kill switch remains `fallback_only`. No live key read, Gemini call, deployment or migration application in #13. #16 owns the approved live practice run. No change to the older prototype model chain.

### Source and scope notes for #13
- Atomic reason admission uses PostgREST filtered PATCH and `Prefer: return=representation`: [tables/views update](https://docs.postgrest.org/en/stable/references/api/tables_views.html#update), [preferences](https://docs.postgrest.org/en/stable/references/api/preferences.html). Existing service-role access is retained.
- Generation/reason store deadlines are 1 second; submit retains its previous 10-second database allowance. No school/classroom limiter capacity was changed.
- Runtime assets added: server-only `gemini.mjs`, `aiPrompt.mjs`, `aiSchema.mjs`, `honesty.mjs`; nullable migration `0008_ai_generation.sql` (unapplied). No new dependency, auth flow, external telemetry, or student asset request.

### Issue #13 review fixes — sources re-checked 2026-10-11
- Agent Reach/Jina re-fetched [pricing](https://ai.google.dev/gemini-api/docs/pricing) and [structured output](https://ai.google.dev/gemini-api/docs/structured-output). Model remains `gemini-3.8-flash`: standard USD 0.75 input / 3.75 output including thinking per 1M tokens until 2026-12-31; USD 1.50 / 7.50 from 2027-01-01. No pricing or cap change.
- PostgREST docs site returned a security-verification page; verified filtered PATCH against [official documentation source](https://github.com/PostgREST/postgrest/blob/main/docs/references/api/tables_views.rst). Reason now atomically persists `generated → reasoned`; submit atomically admits `reasoned → submitted`. Existing nullable status column; no migration/index added.
- Provider usage is captured before output validation, including usage on HTTP errors; late responses cannot alter timeout settlement. Only numeric cost-over-estimate events and error names are logged. Tests use synthetic providers/stores, no live Gemini or database call.


## HANDOFF-21 / #18 — local implementation done; Claude review pending
- `index.html`, `school-quiz.js`, `school-quiz.css`: same-origin school-only student journey, local Jost, fixed college attribution, numeric School lookup, deterministic quiz/result and keyed save retries. Old contact/Spotlight/Counselor DOM and demo requests removed. Later screens remain #20–#22.
- `netlify/functions/submit.mjs`, `lib/db.mjs`: keyed school-save transaction and memory counterpart, staff-test classification, submitted-session recovery. Q-018 decision applied: all new saves require a key/numeric School; legacy unkeyed pre-insert claim removed.
- `lib/ids.mjs`, `feedback.mjs`: new/old Report ID validation. Admin/export already accept both, verified without changing their logic.
- `supabase/migrations/0011_school_report_ids.sql`: new counter/function, key/session unique indexes and atomic save RPC; 0009 reserved for #14, 0010 for #15. Not applied to any database.
- `tests/e2e-handoff-21.js`, `tests/supabase/school-submit.test.js`, `tests/admin/report-id-school.test.js`: real handlers with fake store; five Subject groups, 1280/390 widths, axe and network retries; no local .env loading or live calls.
- Evidence: `handoffs/evidence/HANDOFF-21-issue-18-*`. Existing Playwright/axe reused, no dependencies added. npm ci --ignore-scripts: zero audit vulnerabilities. local/.env is ignored and never printed/committed.


## HANDOFF-22B / issue #24 — local admin sign-in and Overview

- `netlify/functions/admin-page.mjs`: public GET-only admin shell; server-configured Auth origin and public `SUPABASE_ANON_KEY` (legacy anon or `sb_publishable_`), never the service-role key. Missing/invalid config fails closed. CSP permits scripts/styles on the page origin and connections only to that origin and the configured Auth origin; no inline handlers, frames or external QR/font service.
- `assets/admin/admin.mjs`, `admin.css`: native browser Auth HTTP flow (email OTP with `create_user:false`, first-time TOTP enrollment, challenge/verify every sign-in), memory-only access/refresh tokens, local QR drawing, eight-hour absolute UI expiry, read-only Overview. OTP failures advance with neutral text; sign-out, restart and timeout clear local state and request `logout?scope=local` even if Auth is unavailable. Refresh does not extend the UI deadline; the existing persisted server session guard is authoritative.
- `assets/admin/admin-policy.mjs`: one public source for `ADMIN_SESSION_MS` and `isTestSchool`, imported by browser and server. Server API source filtering and export manifest classification share the test-School rule; it also applies to list/detail/export, for #25/#26 consumers.
- Overview AI-pick rate now uses #14's non-null `ai_sessions.pick` linked by `submissions.session_id`, fetched server-side as `session_id,pick` in batches of 100; no pick quotes or AI-session rows reach the Overview browser. Existing override rate retained independently. Requires #14's existing migration 0009; this task does not apply it.
- `assets/admin/qrcode-2.0.4.mjs`: vendored unmodified `qrcode-generator@2.0.4` npm `dist/qrcode.mjs`, MIT, Kazuhiko Arase. SHA256 `ea91d7118a5395289170da848b7c6758b996163bfbccf312591ab65a4911b7c0`. Tarball fetched/unpacked outside the repo with scripts disabled; no dependency or lockfile change. License: `assets/admin/LICENSE-qrcode.txt`.
- `netlify.toml`: `/admin` now serves `admin-page`; removed `/admin/*`, `/api/kpis` demo redirects and demo HTML inclusion. Removed only `netlify/functions/admin.mjs` (no consumers). Retained `local/admin.html` and `runtime/kpis.js`, used by `local/server.js`; the legacy emulator is not the 22B test host.
- `tests/e2e-handoff-22b.js`: fake Auth HTTP server and the real page/API/token-verifier over an anonymous in-memory seed; desktop/390px evidence. Run `node tests/e2e-handoff-22b.js`; no `.env` loading or live access. Handler/security regressions are in `tests/admin/*22b.test.js` and run in `npm run check`.
- Owner setup after review/merge: retain only the owner application Auth account, disable public signups, add the same email to `admins`, set the email template to a one-time code (`{{ .Token }}`), enable TOTP, provide the public anon/publishable key alongside existing server config. An email code authenticates only an existing account; data access always checks the database allowlist after MFA. No changes to these live settings were made here.
- Source read 2026-10-11: https://supabase.com/docs/guides/auth/auth-email-passwordless ; https://supabase.com/docs/guides/auth/auth-mfa/totp ; https://github.com/supabase/auth/blob/master/openapi.yaml . Supabase's returned QR SVG is ignored; only the TOTP URI is encoded locally.
- No new migration. Existing `feedback.followup_interest` supplies guide-interest counts; missing future `plans` answers display as Not recorded. #20/#21 remain responsible for collecting/storing these fields. Live OTP/TOTP verification remains owner work in #10; no real enrollment or deployment performed.

### HANDOFF-20 / issue #15 (T4): local admin session audit
- `netlify/functions/admin-api.mjs`: existing authenticated service-only list/detail now project linked AI session audit; no deployment or new resource.
- `tests/ai/admin-fields.test.js`: fake-store and REST list/detail tests, privacy/prompt-version checks, existing display-escaping regression; made-up data only.
- `handoffs/evidence/HANDOFF-20-issue-15-*`: local RED/GREEN, privacy and full-check proof; no live student data or credentials.
- No migration, dependency, Gemini code, prompt wording, runtime key, student screen, export or hosting change. DEV migrations/deployment remain owner-controlled.

## HANDOFF-20 / issue #14 — local verified reasoning (not deployed)
- Read-only source refresh 2026-10-11 via Agent Reach/Jina: [Google pricing](https://ai.google.dev/gemini-api/docs/pricing), [structured outputs](https://ai.google.dev/gemini-api/docs/structured-output), [Netlify configuration](https://docs.netlify.com/build/functions/configuration/). Model remains `gemini-3.8-flash`; USD 0.75 input / 3.75 output including thinking per 1M through 2026-12-31, then USD 1.50 / 7.50. INR 90/USD remains the handoff conversion. Netlify synchronous limit is 60 seconds, not configurable; reason abort stays 12 seconds.
- `reason.mjs`: native reviewed provider/reservation adapter, verbatim COUNSELLOR_CORE + REASON_TASK, JSON schema, LOW thinking, 1500 output tokens, INR 3 reserve, per-call model/tokens/cost/latency. No new provider endpoint, SDK, dependency, auth/CORS/limiter change or external telemetry.
- `honesty.mjs`, `aiSchema.mjs`, `noteTemplate.mjs`: first-seen labels, verified evidence, repeat halving, others_wish zero, raw single pick (escaped on display) and checked note/template. `fallback.mjs` explicitly zeros bank choice weights/maxima and re-derives checked writing on submit; the existing scoring seam accepts a server-only written kind up to 6, choices still 3. Scoring.gs is generated with npm run sync.
- Review fixes: shared evidence/key/delta validation, punctuation-preserving delimited JSON, strongest-two selection, unique pre-call status claim with conditional release, and generation + reason totals/fallback status in existing Response fields. No new schema or dependencies.
- `supabase/migrations/0009_ai_reasoning.sql`: nullable adjustments/pick and reason usage/model only, unapplied. #15 runs separately; later merge renumbers if migration numbers collide.
- Default AI_MODE remains fallback_only. No .env values read/displayed, live Gemini call, live database action, deployment or push. Authored data/ai files, prompt wording, catalog, fixed quiz and student/admin screens have no diff.
- Evidence and questions record Q-018 (owner keeps short-answer rule) and Q-019 (pre-call claim added; outage/process-death recovery still needs storage-owner design). Semantic English/tone/contradiction follow-up quality belongs to owner evaluation in #16; final independent acceptance belongs to Claude.


### HANDOFF-21 / #18 review fixes (local, independent review pending)
- Main #14 merged before fixes; both documentation histories preserved. No authored weights, prompt or AI runtime changed.
- `scripts/build-dist.js` now copies both quiz files and shared `school-contract.js`; built-page tests and the browser suite serve `dist`.
- School lookup returns only active, unknown/inactive identical. Feedback returns uniform 200 for accepted/duplicate/unknown valid IDs, first write retained; malformed, PII, limits and errors remain checked.
- Key/session replay is bound to a canonical SHA-256 payload hash in memory and draft migration 0011; RPC acknowledgement validation and conflict/inactive-race mappings covered with stubbed fetch.
- Same-origin browser retries 429 with exponential back-off and Retry-After; final failure offers Try again with the identical serialized payload/key. Unsourced time and future-screen wording removed.
- Obsolete `tests/e2e-handoff-15.js` and `tests/e2e-handoff-16.js` removed as review requested; current five-group browser coverage supersedes their removed lead/Spotlight DOM assumptions.
- No new dependency or live resource action. SQL transaction/RLS still requires owner-run #10 checks; migration is unapplied.

## HANDOFF-21 / #20 — local feedback and print report
- `course-links.js`: pure shared browser/server Course-to-link resolver extracted under Q-020. Existing catalog entrance aliases, dated HTTPS college/exam records; no new research or catalog facts.
- `school-report.js`: optional feedback card, skip/retry states, reviewed template Counsellor note, sourced result links, next steps and browser-native print. `SchoolReport.mount({ranking, ratings, note?, quotes?})` accepts future #22 note/quote data and escapes it; `saved(reportId)` enables feedback/print after valid save acknowledgement.
- `school-quiz.css`: responsive native feedback controls and A4 print rules; no external fonts/scripts/PDF libraries. Print hides feedback/actions, keeps attribution and full URLs.
- `scripts/build-dist.js`: packages shared/report JS and generates dist-only `report-data.js` from reviewed exam records (id/name/officialUrl/verifiedOn only) and the existing note template. Dist asset test covers all loaded assets. Build required; legacy local emulator is outside this ticket.
- `tests/report-links.test.js`, updated `tests/e2e-handoff-21.js`: all-course URL provenance plus real handlers/memory store, feedback/skip/failure, print title/sections/PDF, template parity, hostile text and axe at desktop/390px. Existing note tests unchanged.
- No migration required: feedback columns and uniform 200 {ok:true} already exist. All resources local only; no deploy, push, live AI or database action. Independent Claude Sonnet 5.5 high review pending.
### HANDOFF-21 / #21 (local, Claude review pending)
- `school-written.js`: same-origin fixed-choice Other controls, escaped Written answers, live code-point counters, inline validation and selected-only payload collection.
- `school-plans.js`: browser/submit shared allowlist for the three plans keys and all enums; no scoring input.
- `school-plan-screen.js`, `school-inputs.css`: labelled native plans controls, preserved Back state and one-time optional district re-ask; trust-first 3/2/4, existing local Jost and palette.
- `index.html` loads these files; `scripts/build-dist.js` packages all four new assets. `school-quiz.js` has only journey/answer/payload integration changes to ease #20's parallel merge.
- `submit.mjs` validates/stores optional plans and standalone fixed Other answers, retaining redaction, server scoring, idempotency and linked-session authority.
- `supabase/migrations/0014_response_plans.sql`: nullable JSONB column with an exact-three-key object CHECK; unapplied. Existing transactional RPC already carries all record columns. No adapter or live database changes.
- `tests/supabase/plans.test.js` runs in npm test; `tests/e2e-handoff-21.js` extends the real-handler/in-memory browser journey, with no .env loading or external calls.
- New data inherits Response retention/deletion (SCHEMA). No new dependency, secret, external integration, deployment or push.
- #21 review fixes: submit reuses served-Other `validWritten` and checks nonempty writing after cleaning; `SchoolContract.writtenAnswerLimit` is shared by browser and server redaction. Exact spec #17 plans wording restored.
- Authenticated JSONL/CSV exports retain plans including district (SCHEMA). Per-student fixed-choice breadth is flagged to the owner in Q-022; bank-union coverage is not per-student coverage. No routing/questions/weights changed.

### HANDOFF-20 / issue #15 review fixes (local only)
- S1: one page-scoped, distinct-ID `in.(...)` query for session summaries; no per-row fan-out. Official PostgREST filter documentation re-fetched via Agent Reach/gh on 2026-10-11: https://github.com/PostgREST/postgrest/blob/main/docs/references/api/tables_views.rst (the `in` operator example).
- S2: lean list session summary with label counts and per-call source/model/cost/latency; full audit restricted to detail, including raw prose/evidence.
- `tests/ai/fixtures.js`: shared made-up provider/store helpers, registers no tests; consumers import helpers instead of test files. No new dependencies or runtime service.
- Explicit per-call latency keys; brittle HTML regex/VM extraction replaced by detail API prose/quote round-trip regression. Display implementation remains #25.
- Main/#14 merged locally; no new migration, applied migration, deploy, push or live resource action.


### HANDOFF-20 / issue #15 re-review of 9ffe11c (local fixes)
- Restored legacy admin display-sink coverage by running the full local/admin.html application script in a VM with inert DOM/network seams, then asserting escaped student prose, AI guidance and counsellor notes in renderDossier output. Page code and HTML/CSS are unchanged.
- getAiSessions independently filters UUID-shaped strings and deduplicates them before constructing its batch REST filter; an empty valid set performs no request.
- attempt/note helpers moved verbatim to tests/ai/fixtures.js; issue-14 tests no longer re-register through review helper imports. No new dependency, migration, runtime resource or external call.

## HANDOFF-20 / issue #16 — local practice evaluator
- Owner approved free-tier Gemini key, synthetic data only, on 2026-10-11 in the handoff header and issue comment. No database or deployment resource is used.
- `scripts/ai-eval.mjs`: explicit `node scripts/ai-eval.mjs --live Q-NNN --claude-reviewed --quota-reset`, real injected generate/reason handlers, ephemeral session/spend/rate-limit stores. Runtime switch, prompts, weights, model, thinking and abort unchanged. Never invoked by check/CI; offline tests import it without sending requests.
- `tests/ai/eval-profiles.json`: 25 authored synthetic profiles, five per Subject group, no names/schools/contact numbers; everyday experiences plus injection, repetition, vague writing, parental wish, contradiction, outside-candidate intent, Manglish and Malayalam. `tests/ai/eval.test.js` checks the public evaluation/report/admission seams with synthetic providers.
- Only `GEMINI_API_KEY` is obtained from ignored `local/.env` via Node v24.11.1 `util.parseEnv`; other credentials are not installed in process.env. Existing REST adapter puts the key in a header; errors never print it.
- Ignored `local/data/ai-eval-calls.json` holds a persistent UTC day/count, capped at 100 HTTP attempts; `.lock` prevents concurrent evaluator runs. Count increments durably before send, no retry. This ledger cannot count use by other tools/worktrees. A process crash leaves the lock fail-closed; coordinator intervention needed before further work.
- Evidence is claimed exclusively before the first send; existing `handoffs/evidence/HANDOFF-20-eval.md` prevents a second live run. Checkpoints are saved after each complete profile. INR 175 local conservative accounting limit (25 �- 4/3), independent of the untouched DEV spend cap. Attempts spaced 12 s outside measured handler clocks.
- Summary includes both-call source/fallback, latency, usage including thinking, reservation accounting, prompt/model; model-reaching nearest-rank p95 (sent timeouts included, HTTP rejections excluded) must be <12 s, valid output >=90%. Intentional zero/others_wish are expected guards, not invalid evidence. Missing latency fails closed. Below threshold or interrupted run writes QUESTIONS and stops without tuning.
- Sources re-fetched 2026-10-11 through Agent Reach/Jina: [pricing](https://ai.google.dev/gemini-api/docs/pricing), [structured output](https://ai.google.dev/gemini-api/docs/structured-output). Unchanged paid-equivalent USD 0.75/3.75 per million, INR 90/USD; the authorised free tier is free, no billing verification claimed. Failed sends with unavailable usage retain reservations; report labels those conservative amounts.
- Reviewer: Claude Sonnet 5.5 high. Owner judges ten full AI-generated sections for course separation and school-age relevance; insufficient AI samples are honestly labelled Fallback bank. No self-acceptance or automatic issue closure.


### HANDOFF-20 / issue #16 fixes (local only, reviewer pending)
- Provider errors capture HTTP status, error.status, message scrubbed before truncation to 300 characters; bounded error bodies, no key/stack/raw response printed. Eval wrapper stores sanitised events and interruption evidence.
- REASON_SCHEMA omits adjustments.maxItems:100 after accepted live diagnostic; both provider schemas omit pattern/maxLength, absent from today's documented subset. All server validators, deltas, caps and prompt wording unchanged.
- Three reason diagnostic attempts on one synthetic profile only. Evidence: HANDOFF-20-16-diagnostic-errors.json. No 50-call rerun.
- Synthetic fixtures have five distinct rating patterns per group, interleaved in five-group rounds. Explicit Q ID required; archive CLI exclusively saves prior report before releasing its report slot. Archive does not reset call ledger.
- Free-tier limits apply per Google project; RPD resets midnight Pacific. Numeric active quota not inspected; owner must verify in AI Studio before rerun. 100/day authorisation is distinct from provider quota. Official rate-limits docs re-fetched 2026-10-11 via Agent Reach/Jina, raw download outside repo.

### HANDOFF-21 / #20 review fixes after merging #21
- Shared pure `note-text.js` is used by both server templateNote and browser; shared `school-text.js` encodes quiz/report text. Both are same-origin dist assets. Existing source template words and link aliases are unchanged.
- `report-data.js` ships only public note variants clear/close/closing, plus the existing minimal exam fields; internal template rules/status stay server-side.
- Student save starts before optional report rendering; throwing mount/missing data/throwing saved UI cannot prevent the Report ID acknowledgement. The note now precedes all its resource links, matching the approved closing text.
- **For #22 reviewer:** `SchoolReport.mount` retains its existing optional note/quotes inputs. #22 must supply server-checked note/quote data and wire its own flow; #20 only escapes those strings. No generate-section/reason/provider change is part of these fixes.
- Combined browser suite retains all merged plans/Written and feedback/print assertions. New evidence uses HANDOFF-21-issue-20-fixes-*; original #20/#21 artefacts remain intact.

## HANDOFF-22B / issue #25 — local Responses list, detail and reprint
- `assets/admin/responses.mjs`: read-only list/filter/pagination, independent Report ID lookup, full anonymous journey and text-only student/AI audit rendering. Session reset clears all list/detail/print DOM. No Response edit/delete or #26 review/export controls.
- `admin-page.mjs`, `assets/admin/admin.mjs` / `admin.css`: Responses navigation, dense native filters, status/retry/back states, desktop/390px layout. Existing in-memory aal2 bearer/refresh/8-hour guards shared by all reads; strict CSP adds only self-hosted report assets and font-src self.
- Student results and admin print share `SchoolReport.base`/`title` in `school-report.js`; `school-quiz.js` and `responses.mjs` call it. Absent/null scores omit the line; zero remains visible. Print calls #20's `SchoolReport.mount`, `course-links.js`, `note-text.js`, `school-text.js` with the stored final ranking, ratings, note and AI pick; date/Report ID from storage. Uses existing build-generated public `report-data.js`; no new data source or dependency. Feedback/actions excluded; invalid/incomplete rankings fail visibly without printing. Admin print dates use UTC like the list; differing stored/current catalog versions show an escaped visible drift note.
- Focused additive `admin-api.mjs` change: boolean `ai_pick` filter uses linked session pick; Honesty filter reads linked session labels in batches of 100 after ordinary filters. One 100-ID batch helper serves label/pick reads. List projection omits plans/district and fixed answers; detail retains them. Existing legacy `overridden` and source policies remain; every read stays audited before data is released.
- Test Schools 900–999 and TEST- remain governed by unchanged shared `admin-policy.mjs`; all non-real data stays behind Include test data and TEST DATA banner, toggled through one shared UI helper.
- `tests/admin/responses-25.test.js`, `journey-25.js`, extended `tests/e2e-handoff-22b.js`: public handler/audit + real page/API, fake Auth and synthetic memory store; list/detail/escaping/print/PDF/failures/test-data/pagination/axe. Uses dist assets, never local/.env or a live service.
- No demo-admin removals in #25: #24 already removed the public demo function; imported emulator files remain. No migration created/applied, resource/deploy/push, secrets or new retention category. Review S4 authorizes the shared renderer extraction; question flow, scoring and catalog remain unchanged. Claude Sonnet 5.5 high review pending.

## HANDOFF-21 / #22 — local Personalised section, not deployed

- `school-section.js`: parallel same-origin text-only bank preparation with Retry-After/backoff, generation during plans, 20-second generation ceiling, late-response rejection and student-only reason result projection. No selection rules, weights or honesty labels in this asset.
- `school-personalised.js`: escaped ordered 4-choice/2-written form, Other on every choice, shared 300-code-point counters/validation and back-state preservation; trust-first 3/2/4, native controls and existing local styles.
- `school-quiz.js`: focused choice/plans/section/results integration; reports use #20's accepted `SchoolReport.mount({ ranking, ratings, note, quotes })` hook; one pick quote, no BVM field. Durable writes survive optional report failures; manual fallback-save recovery refreshes the authoritative Courses and note.
- `netlify/functions/client-fallback.mjs`: new shared-fallback companion under Q-023. Pre-parse namespaced rate limit, valid active numeric School and complete fixed quiz required; returns sanitized bank IDs/wording only. No session insert, provider call or raw writing response. Existing server bank selector reused without editing it.
- `netlify/functions/submit.mjs`: Q-023 no-session `client_fallback` contract, exact re-derived question/option validation, redacted writing, zero Fallback weights, template note, stored `fallback_client_deadline`. Existing linked path and audience Source classifications unchanged. No new migration/resource/key/dependency.
- `scripts/build-dist.js` / `index.html`: both new same-origin JS assets packaged/loaded; private repo files and server bank/rules stay outside dist.
- `tests/ai/client-fallback.test.js`, `tests/e2e-handoff-21.js`: local real-handler/memory and served-dist browser coverage. No local/.env, Gemini, Supabase, DEV/PROD writes, deploy or push. Browser uses the existing Playwright install via NODE_PATH from compass-merge; no dependency install/change.
# Issue #34 Gemini verification — 2026-10-12

- Model unchanged: `gemini-3.8-flash`, native REST, Node built-in fetch; no SDK added.
- Paid Standard per million: USD 0.75 input / 3.75 output (including thinking) through 2026-12-31; USD 1.50 / 7.50 from 2027-01-01. INR 100/USD. Single local practice run hard ceiling INR 60 across both phases, probes and retries included; owner's key limit INR 1,000 is separate.
- Re-fetched with Agent Reach/Jina on 2026-10-12: https://ai.google.dev/gemini-api/docs/pricing#gemini-3.8-flash, https://ai.google.dev/gemini-api/docs/troubleshooting, https://ai.google.dev/gemini-api/docs/structured-output. Raw research outside repo in `C:/Users/HP/.agent-reach/issue34-*.txt`.
- Retry only 429/503 once, jitter, at least 5 seconds left after delay; structured output still requires every existing semantic validator. No model/schema/prompt/privacy changes.
- Explicit external `--env-file` reads compass-merge/local/.env without copying or printing it. Key only in x-goog-api-key header. Local persistent run/send ledger; no live database, hosting or deploy.

## Issue #34 reopened verification - 2026-10-13
- Native Node fetch REST, model gemini-3.8-flash unchanged; npm ci installed lockfile versions, no SDK added.
- Paid Standard USD 0.75/3.75 per million input/output including thinking in 2026; USD 1.50/7.50 in 2027; INR_PER_USD=100. Re-fetched https://ai.google.dev/gemini-api/docs/pricing#gemini-3.8-flash.
- https://ai.google.dev/gemini-api/docs/billing#am-i-charged-for-failed-requests documents no token charge on failed 400/500 requests. Release explicit 400/500 plus owner-authorised overload 429/503; unknown transport outcomes remain reserved. Successful HTTP 200 rejected locally still costs tokens.
- https://cloud.google.com/php/docs/reference/common-protos/latest/Rpc.RetryInfo specifies minimum retry_delay. Parse google.rpc.RetryInfo retryDelay; skip retry if minimum cannot fit deadline, never retry early.
- https://ai.google.dev/gemini-api/docs/rate-limits#how-rate-limits-work documents per-project RPM/TPM/RPD and variable capacity. Tier 1 / 1K RPM / 2M TPM / 10K RPD are owner-inspected facts, not inspected by Codex.
- https://ai.google.dev/gemini-api/docs/troubleshooting documents 429/503. Raw Jina reads outside repo: C:/Users/HP/.agent-reach/issue34b-*.txt.
- Owner-authorised second run INR 30 across probes/generate/reason/retries; today target INR 50, hard ceiling INR 100, no additional run without coordinator authorisation. Explicit external env path only, header auth, no key output.

- Scope addition, 2026-10-13: https://ai.google.dev/gemini-api/docs/safety-settings#safety-filtering-per-request re-fetched through Jina. All requests explicitly set harassment/hate/sexually-explicit/dangerous BLOCK_LOW_AND_ABOVE; promptFeedback blockReason, blocked or empty candidates trigger safety_block Fallback. Three synthetic Other variants tested in both real handlers with mocked native HTTP responses; no claim of live moderation efficacy.
- Provider modelVersion captured from response (bounded identifier), token counts including thinking, retry index and fixed validator rule/path in each eval ledger entry and runtime ai_response_audit log. No schema migration or live store changes. Source: https://ai.google.dev/api/generate-content#generatecontentresponse. Missing metadata remains null, not guessed.
- Live --min-gap-ms defaults to 8000 and applies to actual sends including retries. At this default an 8s retry delay cannot leave the required 5s inside 12s, so it is refused; smaller explicitly configured gaps permit one retry. RetryInfo minimums are never shortened.

## HANDOFF-28 publish rollback
- Demo 2.0 (00000000-0000-0000-0000-000000000000), DEMO, OWNER: PERSONAL — MIGRATE. Previous published deploy: 6acc64aab321eae5b6777e31.
- Restore: netlify api restoreSiteDeploy --data '{"site_id":"00000000-0000-0000-0000-000000000000","deploy_id":"6acc64aab321eae5b6777e31"}'


### Ticket #39 - pricing recheck (2026-10-13)

Before the prompt-only change, re-fetched Google's official Gemini API pricing
page through Agent Reach / Jina Reader. `gemini-3.8-flash`: paid standard input
$0.75 and output (including thinking) $3.75 per million tokens through
2026-12-31; $1.50 / $7.50 from 2027-01-01. Existing runtime prices unchanged.
Source: https://ai.google.dev/gemini-api/docs/pricing#gemini-3.8-flash
No live model call or student data used.

Ticket #40 adds draft migration `0018_maths_answer.sql` for nullable anonymous `submissions.maths_answer`. It has not been applied to any project; the coordinator applies it to DEV only after review. The existing record-based save RPC and full-table backup carry the column when applied. Retention: 12 months, then delete.

Ticket #41 adds draft migration `0019_strongest_subjects.sql` for nullable anonymous `submissions.strongest_subjects` (jsonb, at most two subject IDs) and `submissions.enjoyed_subject`. It has not been applied to any project; the coordinator applies it to DEV only after review. The existing record-based save RPC and full-table backup carry the columns when applied. Any Other subject text is a Written answer under the ADR-0006 controls. Retention: 12 months, then delete.

Ticket #54 adds draft migration `0020_thinking_answers.sql` (not applied to any project; the coordinator applies it to DEV only after review): nullable `submissions.thinking_answers`, `submissions.skipped_boxes`, `submissions.quiz_feedback` and `feedback.discovered_course`, and makes `feedback.learned_new` optional so old rows stay readable. Stream thinking answers are fixed choices plus optional Other words under the ADR-0006 controls (redacted, 300 characters, delimited, never scored); "I'm not sure yet" saves only box IDs. No new third-party service. Retention: 12 months, then delete.

## Issue #42 — adaptive personalised section, server switch (2026-10-13, local, not deployed)
- Server env var `PERSONALISED_QUESTIONS_MODE` (read in `netlify/functions/lib/aiConfig.mjs`; clients cannot set it):
  - `four` (was the default until #53; today's behaviour): one call, 3 choice + 1 written model questions, section of 6 with the two closing questions. Nothing changes: same prompt, schema, stored row and response.
  - `adaptive` ("4 then up to 6"): the first call writes today's 4 and a `need_more` decision with a reason; the student's answers then go back in `POST generate-section {ai_session_id, section_answers, written, wait_budget_ms}` for the next batch (one more model call, its own spend reservation and 12 s budget cut by the client's remaining wait). At most 10 model questions in total and at most 3 batches.
  - `ten` ("all 10 at once"): one call, exactly 7 choice + 3 written.
- The two closing questions (N0, N8) are added once and are not counted in the 10.
- Prompt version for the batched modes: `<PROMPT_VERSION>+batches`. Stored in `ai_sessions.questions` (jsonb): `batches`, `mode`, `closed`. No new column, no migration (the admin count is derived), so nothing to apply to DEV.
- No new Gemini model, price or key. Pricing record above is unchanged (gemini-3.8-flash, checked 2026-10-10).
- Set the variable in Netlify only with the owner's sign-off in the deploy handoff.

## Issue #53 - counsellor mode, 30 s calls, maximum thinking (2026-10-14, local, not deployed)
- Pricing re-fetched 2026-10-14 (https://ai.google.dev/gemini-api/docs/pricing and https://ai.google.dev/gemini-api/docs/thinking, read through plain HTTP fetch, no key, no student data): `gemini-3.8-flash` paid Standard USD 0.75 input / 3.75 output (thinking bills as output) through 2026-12-31; USD 1.50 / 7.50 from 2027-01-01. Unchanged. Thinking levels supported by this model: low, medium, high; default medium; `minimal` not supported. Maximum = high. Research notes: docs/research/counsellor-questions-2026-10-14.md.
- Server env var `PERSONALISED_QUESTIONS_MODE`: new value `counsellor` is now the DEFAULT (unset or unknown = counsellor). `four`, `adaptive` and `ten` stay selectable. Counsellor: batch 1 = today's 4 questions (3 choice + 1 written, today's IDs); batch 2 = 1 to 6 follow-ups, ALWAYS requested after batch 1 succeeded (no `need_more` gate), written after reading the batch-1 answers; at most 10 AI questions, two batches, closing questions N0 and N8 as before. Each batch is validated and reserved separately; any failure in batch 2 keeps batch 1.
- Provider limit: `PROVIDER_TIMEOUT_MS` 12 s -> 30 s. `reason.mjs` imports the same constant, so reason's limit is now 30 s too (and the browser waits 36 s for it). Worst-case function time: 30 s provider plus the bounded storage budget (3 requests x 4 s) is about 42 s for generate and 46 s for reason, inside Netlify's 60 s synchronous limit. The browser waits 36 s per call (client `CALL_DEADLINE_MS`, 30 s model plus 6 s for storage, as the old 12 s call had 8 s) and 72 s for the whole section; the continuation accepts `wait_budget_ms` up to 72000 and cuts the call to the wait that is left minus 2 s.
- Thinking: one constant, `THINKING_LEVEL_MAX = 'HIGH'`, used by `GENERATE_THINKING_LEVEL` (generate and continuation). Reason also uses it (`REASON_THINKING_LEVEL = THINKING_LEVEL_MAX`, owner: maximum thinking): `REASON_MAX_OUTPUT_TOKENS` 1500 -> 8000 (the note of about 100 words plus adjustments is under about 1,500 tokens; the other ~6,500 are thinking), `REASON_RESERVATION_INR` 3 -> 4 (worst case 8,000 input + 8,000 output = INR 3.6, rounded up, tested; about INR 7.2 at 2027 prices). REST shape unchanged: `thinkingConfig: { thinkingLevel }`.
- Output ceiling: `GENERATE_MAX_OUTPUT_TOKENS` 3000 -> 12000 (thinking counts as output; six questions with options and labels are under about 2,500 tokens, so about 9,500 are for thinking). Reservation `GENERATE_RESERVATION_INR` 4 -> 6: worst case of one call is 6,000 input + 12,000 output tokens = about INR 4.95 at current prices (tested); at 2027 prices it would be about INR 9.9, so raise the reservation again before any campaign that runs into 2027. Expected cost per student rises from about INR 0.5 to a few rupees for two calls; the INR 3000 pilot cap and the hard breaker are unchanged.
- Dimensions: each AI question declares one of `interest, strength, values, work_style, lived_experience, doubt, admired_model` (the research file's seven). The server rejects a batch with a missing or unknown dimension, or with fewer than min(4, size) different dimensions (batch 1: all 4 different; batch 2 of 6: at least 4 different), and any question whose text is a near-duplicate (Dice overlap of content words >= 0.6, `lib/similarity.mjs`) of an earlier question: the fixed quiz questions, earlier batches, or one earlier in the same batch. The dimension is stored in `ai_sessions.questions` and never sent to students.
- Prompt: `PROMPT_VERSION` is now `handoff20-partB-2026-10-14.7`; counsellor rows store `<PROMPT_VERSION>+counsellor`. COUNSELLOR_CORE and the pinned generate task are unchanged. New separate parts: DIMENSION_RULE, COUNSELLOR_QUESTION_RULES, COUNSELLOR_FOLLOWUP_TASK. The live AI gate evidence must be re-bound to this prompt version before any AI-on deploy, and #43's live comparison is rerun on these settings (not done here: no live Gemini call).
- Client: new loading screen for every batch (Text IDs `personalised.loading.title`, `personalised.loading.detail`); no third-party requests, no new fonts.

## Thinking level (Q-029, 2026-10-14)

Generate, continuation and reason calls use `thinkingLevel: MEDIUM` (`THINKING_LEVEL` in `aiConfig.mjs`); `THINKING_LEVEL_MAX = 'HIGH'` is kept as a documented constant. Reason: Q-029 probe (`handoffs/evidence/issue-43-run2-probe.md`): HIGH took ~27 s with a third timing out at 30 s; MEDIUM took 17-22 s, all valid. Timeout stays 30 s; output ceilings and reservations unchanged; prompt text and `PROMPT_VERSION` unchanged. Supersedes the HIGH setting in the #53 section.

## Timeout 40 s (2026-10-14, owner decision, local, not deployed)
- `PROVIDER_TIMEOUT_MS` 30 s -> 40 s (owner, 2026-10-14). Shared by generate, continuation and reason. Worst-case function time: 40 s provider plus the bounded storage budget (3 requests x 4 s) is about 52 s for generate and 56 s for reason, still inside Netlify's 60 s synchronous limit.
- Browser: `CALL_DEADLINE_MS` 36 s -> 46 s per call (40 s model plus the unchanged 6 s storage margin); whole section 72 s -> 92 s; the continuation accepts `wait_budget_ms` up to 92000. Harness constants (`SECTION_WAIT_MS`, latency-probe `timerBaseMs`) follow.


## HANDOFF-33 / issue #66 — Gemini model and price refresh (2026-10-29)

- Current model (measured config observation): gemini-3.8-flash, from netlify/functions/lib/aiConfig.mjs. Generate/reason reservations INR 6/4; max output tokens 12000/8000; both thinking levels MEDIUM. Historical model-chain entries above describe older deployments, not this Function configuration.
- Official Standard paid prices (measured page observations): USD 0.75 input / 3.75 output including thinking per million tokens through 2026-12-31; USD 1.50 / 7.50 from 2027-01-01. No context-length price tiers appear in this model's Standard table. Maximum context capacity: null, not established by this pricing page.
- Source: https://ai.google.dev/gemini-api/docs/pricing#gemini-3.8-flash ; fetchedOn 2026-10-29; page last updated 2026-10-28 UTC; effective pricing change 2027-01-01 confirmed. Original announcement date: null, page does not state it.
- Free-tier page wording: “Content used to improve our products”; model table Free Yes / Standard Paid No. Separate Contributor paid tier says Yes; real students require ordinary Standard paid under P4. No billing-tier inspection was performed.
- Estimated INR conversion remains 100/USD from local config, not a measured FX rate. Dated estimates and measurement limits: docs/COST-MODEL-2026-10-29.md; official-source audit: handoffs/evidence/HANDOFF-33-research-log.md. No paid calls or price/config changes.

## HANDOFF-35 fix round 1 / issue #72: 40 students at once (2026-10-31)

Fetched with Agent Reach's web route (`r.jina.ai` reader) on 2026-10-31. No paid call, no setting changed, nothing applied.

- **Gemini rate limits** (https://ai.google.dev/gemini-api/docs/rate-limits, page published 2026-10-28 23:48 UTC), model in `aiConfig.mjs`: `gemini-3.8-flash`.
  - The page **no longer lists per-model RPM or TPM numbers**. It says limits "depend on a variety of factors (such as your usage tier) and can be viewed in Google AI Studio", and "specified rate limits are not guaranteed". RPM: not published on the page. TPM: not published on the page. The owner must read them for the college's project at https://aistudio.google.com/rate-limit once the paid key exists. Limits are per project, not per key.
  - What the page does state: spend-based limit over a rolling 10 minutes, USD 10 on Tier 1, 50 on Tier 2, 200 on Tier 3 (Free: not applicable). Tier 1 = a linked active billing account (billing cap USD 250); Tier 2 = paid USD 100 plus 3 days; Tier 3 = paid USD 1,000 plus 30 days. Hitting a limit returns `429 RESOURCE_EXHAUSTED`.
  - 40 students: three generate calls and a note each, worst case INR 18.45 in 2026 (the #72 estimate, INR 100/USD) gives about INR 738, or USD 7.38 for 40 students, even if every call used its full output allowance. Real calls are spread over up to 20 minutes, so a rolling 10-minute window sees less. **One class of 40 fits Tier 1's USD 10 limit; two classes at the same moment would not (worst case USD 14.76), so a second class at once needs Tier 2** (paid USD 100 and 3 days) or a limit increase request. 2027 prices double the worst case (USD 14.76 per class). The RPM/TPM fit cannot be confirmed from the page; the code already treats a provider 429 as a deterministic result, and the client retries our own 429 with jitter.
- **Netlify function timeout** (https://docs.netlify.com/build/functions/optional-configuration/ now at /build/functions/configuration/): synchronous execution limit **60 seconds**, "Configurable? No"; scheduled 30 s; background 15 minutes. It is listed as the default for every function and the page ties no figure to a plan, so **no plan upgrade is needed** for 60 s, and 60 s cannot be raised. The code relies on `PROVIDER_TIMEOUT_MS` = 40 s plus up to 3 storage requests of 4 s (about 52 s generate, 56 s reason, as recorded under "Timeout 40 s"). That leaves 4 to 8 s of margin, so do not raise `PROVIDER_TIMEOUT_MS` and treat extra storage retries as a risk. Buffered payload limit 6 MB (ours are far smaller).
- **Our own per-IP limiter** (owner requirement: a class of 40 shares one school IP, "no inequality: every student gets the same AI treatment"): the maximum per minute per IP per endpoint now lives in `netlify/functions/lib/rateLimits.mjs`, 600 for `ai-generate`, `ai-reason`, `client-fallback`, `school` and submit; 120 for `feedback`; 30 for any unknown name. Migration `0023_rate_limit_per_endpoint.sql` (file only, never applied) adds `consume_submit_limit_max(p_ip_hash, p_max)` and raises the counter check to 10000; `consume_submit_limit(text)` is kept. **Apply 0023 before deploying this code**, or every limiter call fails (the Function then returns 503).
