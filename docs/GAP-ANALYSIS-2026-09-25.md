# Gap analysis: prototype vs. rules (2026-09-25)

Scope: `index.html`, `bvm-skill-compass.html`, `bvm-google-apps-script.js`, the CSV template, `README.md`, `SESSION_LOG.md`, `TODO.md` and `GEMINI_WRAPPER_ARCHITECTURE_PLAN.md`. Gemini pricing was re-verified live the same day.

Severity: **S1** means stop-ship or a legal/ethical risk. **S2** must be fixed before PROD. **S3** is cleanup.

## A. Environment and ownership (W2, W3)

| # | Sev | Finding | Where |
|---|---|---|---|
| A1 | **S1** | The **PROD webhook is hardcoded** in the frontend. Anyone who opens `index.html` locally and finishes the quiz writes a row to the live Sheet. There is no DEV environment at all. | `index.html:640` |
| A2 | **S1** | The owner of the live Sheet and script is unknown. It was deployed "Execute as: Me", **likely a personal account**. | SESSION_LOG §5; Q-003 |
| A3 | S2 | The deployed script is the old 9-course version and doesn't match the repo. The live `Funnel Category` column is unknown. | SESSION_LOG §5 |
| A4 | S2 | Not a git repo, so no diffs and no rollback. | — |
| A5 | S2 | The README says to drag the **whole folder** to Netlify. That would publish internal budget docs, the sample-lead CSV and two unrelated PNGs naming a person. | `README.md` |

## B. Bridging and honesty (P1, P2)

| # | Sev | Finding | Where |
|---|---|---|---|
| B1 | **S1** | The Apps Script still classifies leads as **`⚡ WARM (Allied BVM Bridge Match)`**, and the dashboard labels 10 non-BVM courses "Allied BVM Bridge" and counts WARM in the "BVM Funnel Share" KPI. | `bvm-google-apps-script.js:30-32, 141-145, 161-171` |
| B2 | **S1** | `bvm-skill-compass.html` is **not a copy**. It is an older build with `bvmMatch:{type:"allied"}` bridges (for example Psychology → BSW, MBBS → Clinical Nutrition, Law → Cyber Forensics). One accidental upload re-publishes forced bridging. | `bvm-skill-compass.html:779-878` |
| B3 | S1 | **BVM is inserted into the generic "Top Reputed Colleges" list** for all 10 BVM courses: next to the IITs and NIT for AI, and *first*, ahead of CMC Vellore, for Nutrition. That duplicates the spotlight and overstates standing. | `index.html:692-812, 1019` |
| B4 | S2 | **FinTech/ACCA → BVM B.Com Finance & Taxation** is marked a direct match. It is a different degree, so it's a soft bridge. The AI course is "B.Sc/**B.Tech** AI & DS" (IIT/JEE colleges) while BVM offers a B.Sc, so the match is broader than BVM's offering. | `index.html:1016`; Q-008 |
| B5 | S2 | There are no `verifiedOn` dates or sources on the college, exam or career data. Some trend stats are unsourced (for example "38% YoY Demand"). | `index.html` COURSES |
| B6 | S3 | `index.html` itself has already removed bridging and uses a clean `isBvm` spotlight. That's good, and B1–B4 are the leftovers. | `index.html:1358` |

## C. Consent and privacy (W5, P3)

| # | Sev | Finding | Where |
|---|---|---|---|
| C1 | **S1** | There is **no consent UI**: no checkboxes and no privacy notice. Name, phone and school are all `required`. | `index.html:571-578` |
| C2 | **S1** | **Results are gated** behind contact details. Consent conditional on the service it gates is a DPDP risk, especially for minors. | `index.html:563-580`; Q-001 |
| C3 | **S1** | Every row gets `"New WhatsApp Lead"` as its outreach status, so **every student is treated as contactable**. | `bvm-google-apps-script.js:48` |
| C4 | S1 | **Minors**: there is no age question and no parental-consent path. This needs legal guidance, not a guess. | Q-004 |
| C5 | S2 | The form says "to receive your roadmap", but **nothing sends a roadmap**. That's a misleading purpose statement. | `index.html:574` |
| C6 | S2 | Real student rows already exist in PROD with no consent record. | Q-003, Q-004 |
| C7 | S2 | The admissions WhatsApp `919447198765` is identical to a *sample student's* phone in the CSV. Placeholder or real? | Q-008 |

## D. Webhook robustness and security (S2 before PROD)

| # | Sev | Finding | Where |
|---|---|---|---|
| D1 | S2 | `lock.tryLock(10000)` result is **ignored**, so the script writes even when it failed to get the lock. `releaseLock()` runs on a lock it may not hold. | `bvm-google-apps-script.js:19-20, 59` |
| D2 | S2 | **Formula injection**: `appendRow` with user strings. A name like `=IMPORTXML(...)` is evaluated in the admissions team's Sheet. | `:34-49` |
| D3 | S2 | No validation, size limit, honeypot or throttle. The endpoint is "Anyone" and unauthenticated, so spam rows are trivial to create. Apps Script can't see IPs, so the mitigation is a server-side schema check, a CacheService global rate cap and a honeypot field. | `doPost` |
| D4 | S2 | The funnel tag is parsed from a **concatenated course-name string** (`indexOf("HOT")`). That's fragile. Send a `match_type` enum instead. | `index.html:1439`, script `:28` |
| D5 | S3 | The timestamp is stored as a locale string. The dashboard covers 20 courses, not 28. COUNTIF wildcards overlap (`*B.Com*` also matches FinTech). The CSV columns don't match the script. | script, CSV |
| D6 | S3 | `no-cors` means the client can't tell whether the submit succeeded. That's acceptable for now, but note it. | `index.html:1450` |

## E. Gemini plan (P4). Code not written yet (correct), but the plan is wrong in places

| # | Sev | Finding |
|---|---|---|
| E1 | ✅ | Model ID and prices **match** the live pricing page (fetched 2026-09-25): `gemini-3.8-flash` $0.75 / $3.75 through 2026-12-31, **$1.50 / $7.50 from 2027-01-01**. |
| E2 | **S1** | The plan's **free-tier strategy** ("100% of evaluations cost ₹0.00") breaks the paid-only rule. The pricing page marks free-tier data as used by Google to improve its products, which is not acceptable for minors' answers. |
| E3 | **S1** | The **prompt is biased**: "You are the Senior Career Counselor at BVM Holy Cross College… mention BVM… as a premier option". This violates P1 and P2. |
| E4 | S2 | The **circuit breaker is lifetime, not daily** (`EVAL_COUNT >= 5500`), and its read-increment is **not atomic** (no lock), so concurrent calls overshoot. The limits are also inconsistent across docs (5,500 vs 12,000 calls; 2,000 vs 2,500 per day; ₹600 vs ₹650). |
| E5 | S2 | The **API key is in the URL query string** (`?key=`), which gets logged. Use the `x-goog-api-key` header. |
| E6 | S2 | **2027 pricing doubles cost**: the plan's Tier-2 estimate (~₹488) becomes **~₹975** (1,750 calls × 1,200/400 tokens at $1.50/$7.50, ₹95.5/USD, +21.5%). That exceeds the ₹650 cap if the campaign runs after 2026-12-31. The 35% ambiguity rate is also an **assumption**. Measure it from DEV data. |
| E7 | S2 | Architecture risk: `studentData` must never share a payload with the lead webhook. The Gemini call needs its own endpoint or action that accepts only IDs and scores. |
| E8 | S3 | `maxOutputTokens: 400` with a thinking model: thinking tokens may eat the budget and truncate the answer. Check thinking-budget config against current docs at implementation time. |
| E9 | S3 | SESSION_LOG's "~₹0.08/student, full catalog in every prompt" contradicts the plan's own math (₹6,590 for 5k). The historical docs aren't reliable. They're archived as non-authoritative. |

## Recommended order

1. **HANDOFF-01** (local only, no network): repo hygiene, remove the PROD URL from the frontend, strip bridging leftovers, consent UI and a v2 payload shape (logged, not sent). Fixes A1, A4, B1–B3, C1–C3 and C5 (frontend side), plus D4.
2. **HANDOFF-02** (DEV Sheet and script on the college account; blocked by Q-002): v2 schema, `doPost` rewrite with lock, validation, sanitization, consent enforcement and a rate cap, plus the dashboard. Fixes D1–D5.
3. **HANDOFF-03**: data verification pass with `verifiedOn` and sources (B4, B5). Implementer researches, architect reviews.
4. **HANDOFF-04**: Gemini (paid, college Cloud project, daily breaker, neutral prompt, re-verify pricing first). Fixes E2–E8.
5. **PROD release**: only after sign-off, the Q-004 legal answer and the Q-003 ownership migration.
