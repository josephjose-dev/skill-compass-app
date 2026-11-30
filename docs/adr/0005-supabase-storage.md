# ADR-0005: Supabase (Postgres, Mumbai) for responses, feedback and the AI spend cap

- Status: Accepted (owner, 2026-10-10)
- Date: 2026-10-10

## Context
The Netlify demo stores all responses as one Blobs key that is rewritten on every submission, fire-and-forget. `LockService` is stubbed to always succeed (`runtime/stores/blobs.js`), so concurrent submissions silently overwrite each other. The pilot sends 100–200 students in bursts. The owner also needs:
- every response, feedback and written answer logged;
- the question set each batch saw, so questions can be improved batch by batch;
- forensic exports for the architect's analysis.

## Decision
- **Database:** Supabase Postgres in region `ap-south-1` (Mumbai). Free tier for the pilot; Pro (about $25/month) once the first school payment arrives (the free tier has no backups).
- **Writes:** browsers never talk to Supabase directly. All writes go through Netlify Functions using the service-role key, which is stored only in Netlify environment variables. Row-level security is on for every table, with no anon policies.
- **One row per submission,** keyed by a server-generated report ID (for example `SC-SJH25-7K4Q`), so no write can overwrite another.
- **Versioning:** every row stores `quiz_version`, `question_set_id`, `catalog_version`, the AI-generated questions and the student's answers to them.
- **AI spend cap:** an atomic counter in Postgres (a row lock or a single `UPDATE … RETURNING` within the function) replaces the fake LockService. Cap: ₹3,000 total.
- **Backups:** a nightly CSV/JSON export runs while on the free tier.
- **Pausing:** a free project pauses after 7 days idle. Check it before each school visit.

## Why
- Removes the lost-write bug at the root.
- SQL makes per-batch and per-question analysis cheap.
- India region; free at pilot scale.

## Alternatives rejected
- **Patching Blobs to one key per response:** it fixes the lost writes, but every analysis then means loading everything and slicing it in code, and there is still no atomic cap.
- **Google Sheets via Apps Script:** serialised writes, quota limits, and Q-002 (account ownership) is still open.

## Consequences
- New external dependency and secret. Record both in INVENTORY. `SUPABASE_SERVICE_ROLE_KEY` lives only in Netlify environment variables.
- Admin access and the dashboard: see plan §4 and HANDOFF-22A (owner-only, 2FA, reads only through a Netlify Function).
