# Plan: school pilot MVP (visit 2026-10-16)

Status: **APPROVED (owner, 2026-10-10).**
- **Written and ready for Codex now:** HANDOFF-19 (Supabase), HANDOFF-22A (admin API and export), HANDOFF-23 (research).
- **Claude handoffs, still to write in a later session:** HANDOFF-20 (AI section spec), HANDOFF-21 (quiz screens), HANDOFF-22B (admin screens), HANDOFF-24 (go-live).
Decisions: ADR-0004 (SaaS direction), ADR-0005 (Supabase), ADR-0006 (AI section and override), ADR-0007 (rea waiver, after the visit).

## 1. Goal and success test

Run 2–4 Class 11/12 students per school as a supervised demo on 2026-10-16 (amended 2026-10-10; scale up at a school only if it likes it). Every submission must be stored with no losses, every student must get a personalised and sourced result, and the feedback must be analysable afterwards.

**Pilot success** means all of these:
- 0 lost submissions.
- Average "felt right" of at least 4.0 out of 5.
- Fewer than 10% of students fall back to the static question bank because of AI errors.
- AI spend under ₹3,000.

## 2. Student flow (school mode)

`?s=SCHOOLCODE` → notice (what we collect: anonymous answers only) → **grade (11 or 12)** → stream → fixed sections, with "Other" plus a text box on every opinion or approach question → [on entering the second-last section, Gemini generates the last section] → **personalised last section** (multiple choice with "Other", plus 2–3 written questions) → instant deterministic results → AI reasoning note, possibly with an evidence-checked override shown openly → feedback (felt right 1–5, learned something new, 0–10 recommend, **which course did you want** (list or "Other"), optional "why?") → **report ID**, PDF, share link.

School mode differences: no BVM spotlight, no contact form, and a "Built by BVM" watermark that can be removed per school.

## 3. Data model (Supabase, ap-south-1)

| Table | Key columns |
|---|---|
| `schools` | `code` PK, `name`, `board`, `is_paying`, `watermark_off`, `active` |
| `submissions` | `report_id` PK, `school_code`, `grade`, `stream_group`, `quiz_version`, `question_set_id`, `catalog_version`, `answers` jsonb, `written` jsonb (redacted), `det_ranking` jsonb, `ai_questions` jsonb, `ai_answers` jsonb, `ai_status` (`ok`, `fallback_timeout`, `fallback_error`, `fallback_cap`), `honesty` jsonb (label per written answer), `override` jsonb (course, quotes, answer IDs, accepted, reject reason), `final_top3` jsonb, `ai_note`, `model`, `tokens_in`, `tokens_out`, `cost_inr`, `created_at` |
| `feedback` | `report_id` FK, `felt_right`, `learned_new`, `recommend_0_10`, `wanted_course_id`, `wanted_other` (redacted), `why` (redacted), `created_at` |
| `reviews` | `report_id` FK, `status` (`new`, `reviewed`, `actioned`), `tags[]`, `note`, `reviewer`, `updated_at` |
| `question_sets` | `id`, `version`, `stream`, `items` jsonb, `approved_by`, `created_at` |
| `spend` | single row: `total_inr`, `cap_inr`; updated atomically with `UPDATE … RETURNING` |
| `admins` | `email` allowlist |
| `admin_audit` | `email`, `action` (`login`, `view`, `export`), `filter`, `at` |

Students never get direct database access. Every write goes through Netlify Functions using the service key, and row-level security is on for every table with no anon policies.

## 4. Admin dashboard (new; owner request 2026-10-10)

Owner answers, 2026-10-10:
- **Q-016a:** the owner is the only admin for now.
- **Q-016b:** all reads go through a Netlify Function; the backend stays closed to browsers.
- **Q-016c:** admins can view, filter, review and export, with no edit or delete. **AI-tested and synthetic responses are kept apart from real ones.**
- **Q-016d:** export formats are the architect's choice, plus a human-readable report.

**Separation of test and real data, on three layers:**
1. **Two Supabase projects.** `skill-compass-dev` holds tests, synthetic runs and the free-tier Gemini key. `skill-compass-prod` holds real students only and uses the college's paid key. They have different keys and different Netlify deploy contexts. This matches rule W2.
2. **Every row carries `source`:** `real`, `synthetic`, `staff_test` or `dry_run`. The prod submit function accepts `real` and `dry_run` only.
3. **School codes starting `TEST-` are always treated as non-real.** The dashboard shows real data only by default, and test data has a clear "TEST DATA" banner.

**Owner's full access to responses:**
- Normally, through `/admin`, which shows every response with filters, a detail view and export.
- In an emergency, through the Supabase dashboard (owner account with 2FA on). Never shared.

**Export bundle** (one click, current filter) = a single zip containing:
1. **`responses.jsonl`:** one line per student holding the whole journey, nested and lossless. It holds the answers, the AI questions and answers, the honesty labels, the deterministic and final ranking, the override evidence, and the feedback. This is the architect's forensic input.
2. **`responses.csv`:** flat, one row per student, for Excel.
3. **`question_sets.json`:** the exact questions each batch saw.
4. **`summary.html`:** a plain-language report anyone can read. It covers headline numbers with traffic lights, what students wanted vs what they got, the top reasons for dissatisfaction, and suggested question changes. Groups with n < 10 are suppressed.

Recommended design:
- **Sign-in:** Supabase Auth with an emailed one-time code, limited to the `admins` allowlist, with **authenticator-app 2FA required** and an 8-hour session.
- **Page:** `/admin` on the same site. It reads data **through a Netlify Function** that verifies the admin's token and the allowlist, so the browser never queries the database directly.
- **Screens:**
  1. **Overview, per school and batch:** submissions, average felt-right, % overridden, % fallback, spend against the cap, and the distribution of top courses.
  2. **Responses:** filter by school, grade, stream, felt-right ≤ 2, overridden, honesty flag, wanted course ≠ got, and date.
  3. **Response detail:** the whole journey on one page. Answers, the AI questions and answers, deterministic vs final ranking, override evidence, the note, and the feedback.
  4. **Review queue:** dissatisfied students and students who "wanted something else" come first. Status, tags and notes.
  5. **Question sets:** versions, and which batch saw which.
  6. **Export:** the current filter as **JSONL and CSV**, anonymised (no school name, only codes, already redacted). Every export is recorded in `admin_audit`. This is the input to the architect's forensic analysis.
- **No editing or deleting of submissions from the UI.** Admins can only add reviews.

## 5. Handoffs (routing per MODEL_ROUTING.md)

| # | Handoff | Implementer | Reviewer | Due |
|---|---|---|---|---|
| 19 | Supabase schema and RLS, submit function, report ID, school codes, atomic spend cap, nightly export, **test with 200 simultaneous submissions** | Codex Sol | Claude Sonnet | Oct 12 |
| 20 | AI section: contract, prompts and schema (**Opus writes the spec**); generate-questions and reasoning functions; honesty screen; injection controls; evidence-checked override; static fallback bank | **Codex Sol** (spec by Claude) | Claude Sonnet | Oct 13 |
| 21 | Quiz UX: grade split, "Other" on opinion questions, feedback including the wanted course, PDF and share link, school mode and watermark (design skills required) | **Codex Sol** (spec by Claude) | Claude Sonnet | Oct 13 |
| 22 | Admin dashboard, auth with 2FA, review queue, export, audit log | **Codex Sol** (22A API, then 22B screens; spec by Claude) | Claude Sonnet | Oct 14 |
| 23 | Course expansion (about 45 courses) and exam database (about 60 exams). **Research is paused.** It needs Sonnet research agents, Haiku for extraction only, Opus to set the weights, and Codex to audit the sources. | Agents + Opus | Codex Sol | Oct 13 if restarted by Oct 11 |
| 24 | Go-live: college paid Gemini key, Supabase health check, deploy with owner sign-off, dry run with 2–3 teachers | Owner + **Codex Sol** | Claude Sonnet | Oct 15 |

Codex handoffs are opened by the owner in Codex. One writer per ticket.

## 6. Schedule

| Day | Work |
|---|---|
| Oct 10–11 | Approve this plan. Opus writes the HANDOFF-19 and HANDOFF-20 specs, prompts, schema and fallback bank. Codex starts HANDOFF-19. **Research (HANDOFF-23) restarts Oct 11 (owner).** |
| Oct 12 | HANDOFF-19 done and reviewed. Sonnet works on HANDOFF-20 and HANDOFF-21. |
| Oct 13 | HANDOFF-20 and HANDOFF-21 done. Exam and course data loaded, if researched. |
| Oct 14 | HANDOFF-22 (admin). Full `npm run check`, rerun of the 200-submission test, model student-profile evaluation. **Code freeze in the evening.** |
| Oct 15 | HANDOFF-24: key swap, deploy, teacher dry run, go/no-go. |
| Oct 16 | School visit. |

**Cut order if we slip:**
1. watermark-removal setting (use a manual flag)
2. question-set version screen
3. live AI questions (the static bank alone)
4. new courses (keep the 28)

**Never cut:**
- no lost writes
- college key
- only sourced exam and course data
- feedback capture
- admin login with 2FA

## 7. Risks

- **Research is paused.** Exams and courses are the biggest schedule risk. If research isn't restarted by Oct 11, the MVP ships with the current 28 courses and exams.
- **AI latency.** The generation has to finish within the time a student spends on the second-last section. The 8-second fallback handles stragglers.
- **Supabase free tier pauses after 7 days idle.** Check it before each visit.
- **Gemini prices double on 2027-01-01.** Redo the cost figures for any batch after that date.

## 8. Docs still to update once the plan is approved

- QUESTIONS.md: resolve Q-005 (replaced by the school code); partly resolve Q-002 and Q-006 (college owns it, personal hosting in the interim); Q-004 stays open for the paid version.
- INVENTORY.md: add the Supabase project, Netlify env secrets, college Gemini key, admin accounts.
- SCHEMA.md: add the tables above, with purpose and retention (12 months).
