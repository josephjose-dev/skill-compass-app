# Skill Compass — Cost model

_Prepared 2026-09-25. Prices re-checked the same day against ai.google.dev/gemini-api/docs/pricing (page dated 2026-09-24) and the Apps Script quotas page (dated 2026-09-03). Re-verify before any live launch._

## Bottom line

| Item | Cost |
|---|---|
| Hosting the student page (Netlify free, GitHub Pages or a college web page) | **₹0** |
| Google Sheet + Apps Script backend (college Workspace) | **₹0**. Covered by the college's existing Workspace; see the quotas below |
| Local prototype (what HANDOFF-02 builds) | **₹0**. Gemini runs in mock mode and makes no API calls |
| Gemini "AI counselor note" (optional, for close results only) | **About ₹100–₹2,500 per campaign**, depending on student count, launch date and model settings. Hard-capped by the circuit breaker |

**The AI note is the only cost that grows with usage, and it has a hard ₹ ceiling.** When the ceiling is hit, students still get their full instant report. Only the extra AI note is skipped.

## ✅ Measured on 2026-09-25 (live test key, made-up profiles only)

| Measure | Result |
|---|---|
| Real prompt size | **~300–510 input tokens** (the estimate was 1,200). The prompt holds 3 course summaries, interests, skills and up to 6 scenario choices |
| Real answer size | **~165–180 output tokens** (~140 words) with thinking off |
| Actual cost per AI note | **≈ ₹0.11** (512 in / 168 out at 2026 Flash rates, ₹116/USD effective) |
| **5,000 students × 35% = 1,750 notes** | **≈ ₹200 in 2026, ≈ ₹400 from 2027-01-01**: well inside the ₹650 cap in both years |
| Reliability | Google's Flash models returned intermittent **503 "high demand"** errors. With the fallback chain `3.6-flash → 3.1-flash-lite → 3.8-flash`, **3 of 3 browser runs** and **5 of 5 API runs** produced a note in 3–10 s. When every model is busy, the card hides quietly and the results are unaffected |
| Models | `gemini-3.8-flash` **thinks even when told not to** (~380 hidden tokens, which cut its note off at 400). That's why 3.6-flash is the primary. `gemini-2.5-flash` returns **404 for new keys** |

The tables below are the original *planning* estimates. They're kept because they're the upper bound if thinking models get used.

## Assumptions (change these and the table moves)

| Assumption | Value | Confidence |
|---|---|---|
| Model | `gemini-3.8-flash` (paid tier only) | Verified 2026-09-25 |
| Price through 2026-12-31 | $0.75 per 1M input tokens / $3.75 per 1M output tokens | Verified |
| Price from **2027-01-01** | **$1.50 / $7.50 (double)** | Verified |
| "Thinking" tokens | Billed as output | Verified |
| Exchange rate | ₹95.5 / USD | **Assumption.** Check on billing day |
| GST 18% + card forex ~3.5% | ×1.215, so an effective **₹116.0 per USD** | **Assumption.** Confirm with college accounts |
| Students who get a "close result" (ambiguity trigger) | 35% | **Assumption.** The prototype will measure this |
| Tokens per AI call, lean | 1,200 in / 400 out | Estimate. The prompt is built server-side from course IDs |
| Tokens per AI call, with thinking | 1,200 in / 1,400 out | Estimate, if the model thinks ~1,000 tokens |

## Cost per AI call

| Period | Lean | With thinking |
|---|---|---|
| 2026 rates | $0.0024 ≈ **₹0.28** | $0.0062 ≈ **₹0.71** |
| 2027 rates | $0.0048 ≈ **₹0.56** | $0.0123 ≈ **₹1.43** |

## Campaign totals (35% of students trigger an AI call)

| Students | 2026, lean | 2026, thinking | 2027, lean | 2027, thinking |
|---|---|---|---|---|
| 1,000 | ₹97 | ₹250 | ₹195 | ₹500 |
| 5,000 | **₹487** | ₹1,249 | ₹975 | ₹2,498 |
| 10,000 | ₹975 | ₹2,498 | ₹1,949 | ₹4,995 |

How many AI calls a **₹650 cap** buys: 2,334 (2026 lean), 910 (2026 thinking), 1,167 (2027 lean), 455 (2027 thinking).

### What this means
1. **The old plan's "~₹490 for 5,000 students" only holds for the lean profile with a 2026 launch.** A campaign that runs into January 2027, or that leaves thinking uncapped, costs 2–5× more.
2. **Recommendation:** set the model's thinking to its lowest level and cap output tokens. In the first live test (synthetic data, college Cloud project), record the real token counts and replace the estimates above.
3. The breaker works in **rupees** as well as a call count. The backend reads the actual token counts Google returns with each response and adds up the real spend, so a wrong estimate can't overspend.

## Spending shield (four layers)

| Layer | Where | Setting (prototype default, owner may change) |
|---|---|---|
| 1. Daily call cap | Apps Script, under lock | `MAX_DAILY_GEMINI_CALLS = 300` |
| 2. Total spend cap | Apps Script, computed from actual token usage | `MAX_TOTAL_SPEND_INR = 650` |
| 3. Cloud quota | Google Cloud console, Generative Language API | Requests/day set just above layer 1 |
| 4. Billing budget alert | Google Cloud Billing | ₹650, with alerts at 50/80/100%. **This only alerts; it does not stop spending.** Layers 1–2 are the actual stop |

Only the backend can call Gemini. It only calls for results that really are close, and it recomputes that check itself instead of trusting the browser, so nobody can drain the budget by faking requests.

## Apps Script capacity (free, no extra cost)

| Quota | Workspace account | Personal Gmail |
|---|---|---|
| URL Fetch calls/day (Gemini calls) | 100,000 | 20,000 |
| Simultaneous executions | 30 per user, 1,000 per script | same |
| Properties reads/writes/day (breaker counters) | 500,000 | 50,000 |
| Runtime per request | 6 min | 6 min |

The limit that matters for a school-visit spike is **30 simultaneous executions per user**, since the web app runs as one account. A hall of 60 students submitting in the same second may see brief "busy, retrying" delays. The frontend retries automatically, and no data is lost.
