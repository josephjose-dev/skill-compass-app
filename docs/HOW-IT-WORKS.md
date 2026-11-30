# How the Skill Compass works

_For: the Director, the admissions team and future maintainers. Status: **Quiz v2 Prototype, running locally on a laptop.** Nothing is published to production. Last updated 2026-09-26._

## In one paragraph

A 12th-grade student selects their Plus Two subject group (5 official groups: Biology + Maths, Biology without Maths, Maths without Biology, Commerce, Humanities). After a brief honesty pause, they rate 10 daily activities on a 0–3 scale and answer targeted follow-up questions for their close career fields. Their browser scores them against eligible undergraduate courses using a unified scoring module (`scoring.js`) and **instantly** displays their top 3 matches, with verified BVM programmes and realistic example careers. BVM Holy Cross College appears as a spotlight card **only when BVM offers that exact degree**. When a student's top two matches are within 5 percentage points (`spread <= 5%`), a professional 4-paragraph AI counselor note helps them compare day-to-day study and work and suggests low-cost checks. Students can answer an optional closing question ("Did your top result feel right?"), and separately choose whether to receive their report and whether BVM admissions may contact them.

## The student's journey

```mermaid
flowchart TD
    A[Student opens the page] --> B[Picks Plus Two subject group: 5 official groups]
    B --> C[Honesty pause: encourage genuine answers]
    C --> D[Step 1: Rates 10 daily activities 0 to 3]
    D --> E[Step 2: Field picker if 3+ fields tie, then tie-breaker choices]
    E --> F[Scored instantly with shared scoring.js module]
    F --> G[Results: Top 3 eligible courses, verified BVM programmes, example careers]
    G --> H{Top two courses within 5 points?}
    H -- No --> I[Done — clear result, no AI note needed]
    H -- Yes --> J[AI counselor note generated in 4 paragraphs]
    G --> K[Optional anonymous pilot question: 'Did your top result feel right?']
    G --> L{Optional: 'Send my report'}
    L -- ticked --> M[Name + phone saved with DO_NOT_CONTACT]
    M --> N{Separate optional checkbox: 'BVM admissions may contact me'}
    N -- ticked --> O[Status updated to NEW for outreach]
```

Results never wait for the server and never require contact details.

## What happens behind the scenes

```mermaid
flowchart LR
    subgraph Browser [Student's browser]
      S[Shared scoring module: scoring.js]
    end
    subgraph Backend [Google Apps Script / Local Emulator]
      R[Router /exec] --> V[Validate.gs: strict whitelist, zero PII in AI payload]
      V --> SC[Server-side authoritative rescore via Scoring.gs]
      SC --> T[(Database: responses table - 117 columns)]
      V --> C[(Database: contacts table, only with explicit consent)]
      R --> B[Spending breaker] --> G[Gemini AI: system_instruction + data block]
      G --> AL[(Database: ai_log table with prompt_version)]
    end
    S -- "Request 1: anonymous reason payload (scores, activities, tie answers)" --> R
    S -- "Request 2: anonymous submit + optional contact" --> R
```

- **Two separate requests.** The AI request (`action: "reason"`) carries only anonymous course IDs, activity ratings and tie-breaker choices. The backend rejects the request immediately if it contains a name, phone, school or any unwhitelisted key.
- **Server-authoritative rescoring.** The server recomputes the student's ranking using `Scoring.gs` and stores the verified ranking. Client rankings are logged for parity checking.
- **Two database tables.** `responses` holds anonymous results for every student (117 columns in SQLite, `quiz_version: 2`) and is safe to export for analytics. `contacts` holds only students who ticked the report box, marking "DO_NOT_CONTACT" unless they explicitly ticked the admissions contact box.
- **Spending breaker.** Before any AI call, the backend checks a daily call limit and a total rupee limit. If either is reached, the AI note is skipped gracefully and everything else keeps working. Details and numbers are in [COST-MODEL.md](COST-MODEL.md).

## Fairness rules built into the design

1. **No forced steering.** BVM is shown only for courses BVM really offers (`isBvm: true`). Other students see honest national matches with no forced college affiliation.
2. **Neutral AI counselor.** The AI prompt (v2) is instructed to be impartial, address the student as "you", and never name any college or institution, BVM included.
3. **Verified course profiles.** Every course has sourced `studyCore` and `workDay` definitions from official syllabi and the National Career Service (ncs.gov.in) with verification dates.

## Privacy rules built into the design

- Results are free. Contact details are optional.
- There are two separate, unticked checkboxes: (A) send my report, and (B) BVM admissions may contact me.
- No name, phone or school is ever sent to Gemini or any third-party API.
- The backend protects against formula injection and invalid inputs.
- Privacy-first analytics: `/admin` dashboard applies $n < 10$ suppression on all small cohorts to prevent re-identification.

## Running the prototype

```powershell
node local/server.js
```

Then open `http://localhost:8787` for the quiz and `http://localhost:8787/admin` for the analytics dashboard.
To enable live AI generation during local development/eval:
```powershell
$env:LIVE_NETWORK="1"; node local/server.js
```
while `local/data/properties.json` has `ENV=DEV`, `GEMINI_MODE=live` and a valid test key.

## Where things live (code map)

| Concern | File |
|---|---|
| Student page, screens, results, Spotlights | `index.html` (inline script) |
| Courses, activities, tie-breakers, weights, `collegeLinks` | `catalog.js` |
| Authored English copy and shared note template | `school-text.js`; `catalog.js` reads it eagerly, so load Text first (including `SchoolText.gs` before `Catalog.gs` in Apps Script project order) |
| Scoring and the quiz session (`Scoring.createSession`) | `scoring.js` |
| Submit payload builder (`Submission.build`) | `submission.js` |
| Why each top Course fits and how the top 3 compare (`session.explain()`, then `SchoolReasons.build`) | `scoring.js`, `school-reasons.js`; server copy in `netlify/functions/reason.mjs` |
| BVM Offerings per Course (generated from the KB snapshot) | `bvm-offerings.js`, `data/bvm-college.snapshot.json` |
| Server: routing, validation and re-scoring, storage, AI call, breaker | `backend/src/*.gs` (`Router`, `Validate`, `Store`, `Gemini`, `Breaker`, `Dashboard`, `Config`) |
| Generated copies of the three shared files above (never edit) | `backend/src/Catalog.gs`, `Scoring.gs`, `BvmOfferings.gs`; refresh with `npm run sync` |
| Local emulator and admin dashboard | `local/server.js`, `local/admin.html`, `local/stubs/` |
| Netlify functions and demo deploy tooling | `netlify/functions/`, `scripts/deploy-demo.mjs`, `scripts/build-dist.js` |
| Owner admin sign-in and Overview | `netlify/functions/admin-page.mjs`, `assets/admin/`; protected reads through `admin-api.mjs` |
| Checks | `npm run check` (sync drift, then `tests/*.test.js`); browser checks `tests/e2e-handoff-*.js` |
| Terms | `GLOSSARY.md`; decisions `docs/adr/`; work orders `handoffs/` |

## Running the checks

- `npm run check` is the gate (sync drift, then every unit and handler test). A guard test fails if a test file is not reachable from `npm test`.
- `npm run e2e` runs the browser journeys in `tests/e2e-*.js` (needs Microsoft Edge, takes minutes, not in CI). Run it before handing a change that touches a student or admin page to review.
