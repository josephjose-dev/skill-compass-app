# AI budget for the new quiz — 2026-10-29

All money below is **estimated**, not an invoice. Token observations are explicitly **measured** from existing synthetic runs. No new AI calls were made. Dates, IDs and settings identify evidence rather than predictions.

Plan for a **typical estimated range of about ₹3 to ₹13.50 per student in 2026, doubled to about ₹6 to ₹27 in 2027**. The ₹2.92 lower proxy assumes batch 2 equals batch 1 and reuses an older LOW-thinking note, so it likely understates current usage. The upper end uses the two-batch-plus-note output allowances and assumed inputs below; this is a planning range, not a measured journey or a guaranteed bound.

## Verified prices and conversion

Official source: https://ai.google.dev/gemini-api/docs/pricing#gemini-3.8-flash ; fetchedOn: 2026-10-29; page last updated: 2026-10-28 UTC. **Measured source observations:** Standard paid USD per million tokens is 0.75 input / 3.75 output including thinking through 2026-12-31, then 1.50 / 7.50 from 2027-01-01. The displayed Standard table has no context-length price bands. First announcement date: **null**, not stated. Free data-use wording: “Content used to improve our products”; Standard table Free Yes / Paid No. Contributor paid separately says Yes; use ordinary Standard paid for real students under P4. Details are in the research log.

Use **estimated ₹100/USD**, matching INR_PER_USD in netlify/functions/lib/aiConfig.mjs. This reconciles with the app ledger; it is not a verified market rate. College billing FX, tax and card fees are **null**, not verified. Tables exclude these; accounts must add its actual billing uplift. No tax-law assumption is made.

## What was measured locally

| Call and source | Input tokens | Output including thinking | Separate thinking | Notes |
|---|---:|---:|---|---|
| Batch 1: handoffs/evidence/issue-43-run2-probe.json, calls[0], biomath-sure-1, MEDIUM | 3,801 measured | 2,700 measured | null | Sample: only three measured batch-1 calls (n=3); separate thinking was not retained |
| Batch 2: issue-43-run1-ledger-final.json and issue-43-run2-table.md audit | null | null | null | No measured continuation found: run 1 has generate/reason only; run 2 stopped before continue/reason |
| Reason: handoffs/evidence/issue-43-run1-ledger-final.json, reason, adaptive/biomath-sure-1 | 3,549 measured | 158 measured | null | Earlier LOW run; not a current MEDIUM note measurement |

Other measured MEDIUM batch-1 observations (probe calls[1] and [2]) are 3,679/2,204 and 3,332/2,436. The sample is only these three measured batch-1 calls (n=3), all MEDIUM 30-second probe variants. The lower typical proxy uses the largest observed cost among them. The older reason proxy may substantially understate current thinking. Current typical journey usage, batch-2 usage and Dream usage are **null**: no matching local evidence was found.

Measured configuration in netlify/functions/lib/aiConfig.mjs: model gemini-3.8-flash, MEDIUM generate/reason thinking, output ceilings 12,000 / 8,000, reservations ₹6 / ₹4. Settings are not observed consumption. Current runtime allows ten personalised questions; the requested fifteen-question/Dream scenario is future planning. netlify/functions/lib/gemini.mjs combines candidatesTokenCount and thoughtsTokenCount into tokensOut: never add thinking again.

## Student and school budgets

Every amount is **estimated INR**, rounded only for display. Attendance, question counts and call counts are **estimated scenarios**, not measured use. Question batches are ordinary interactive calls; no API Batch or caching discount is assumed.

| Estimated case | Student 2026 | Student 2027 | 100 students 2026 | 200 students 2026 | 400 students 2026 | 100 students 2027 | 200 students 2027 | 400 students 2027 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Lean: Section 1, note only | ₹0.33 | ₹0.65 | ₹32.54 | ₹65.09 | ₹130.17 | ₹65.09 | ₹130.17 | ₹260.34 |
| Typical planning range: two batches, about eight AI questions, note | about ₹3–₹13.50 | about ₹6–₹27 | about ₹300–₹1,350 | about ₹600–₹2,700 | about ₹1,200–₹5,400 | about ₹600–₹2,700 | about ₹1,200–₹5,400 | about ₹2,400–₹10,800 |
| Worst reserve ceiling — planned, not current code: three batches, fifteen AI questions, note, Dream follow-ups | ₹23.40 | ₹46.80 | ₹2,340 | ₹4,680 | ₹9,360 | ₹4,680 | ₹9,360 | ₹18,720 |

The worst row is a **reserve ceiling built from output limits**, not the expected cost of a heavy student. Its 12,000-token generate output allowance is about 4.4 times the largest measured batch-1 output (2,700). It is planned, not current code: today’s code caps personalised questions at 10. The assumed inputs and unverified Dream call count make this a conditional ceiling.

Arithmetic and assumptions (all derived money is **estimated**):

- Cost = (input × 0.75 + output including thinking × 3.75) / 1,000,000 × 100 in 2026; double in 2027. usageCost rounds each call upward to four decimals; this note computes unrounded then displays two decimals. The difference is less than one paisa per student here.
- Lean reuses the older reason proxy: (3,549 × 0.75 + 158 × 3.75) / 1,000,000 × 100 = ₹0.325425. Section 1 adds no generate call. This is not a measured note with only Section 1 context.
- The lower typical proxy assumes batch 2 equals measured batch 1, then adds the older LOW-thinking reason proxy: 2 × ₹1.297575 + ₹0.325425 = ₹2.920575. Batch 2 includes earlier answers, and MEDIUM note thinking can raise usage substantially, so ₹2.92 likely understates it. The table rounds this lower proxy to about ₹3; its ₹13.50 upper planning allowance is 2 × ₹4.95 + ₹3.60, using the input assumptions and output limits below. Both ends double in 2027; school ranges multiply the rounded student range.
- Worst envelope assumes each generate has **estimated 6,000 input** and the configured 12,000 output ceiling: ₹4.95. Reason assumes **estimated 8,000 input** and configured 8,000 output ceiling: ₹3.60. Budget three batches plus **one additional estimated Dream follow-up generation call**, then one note: 4 × ₹4.95 + ₹3.60 = ₹23.40. Dream may fit inside the three batches; we provision it separately until its protocol is fixed.
- This envelope is conditional, not a guaranteed maximum. Input assumptions are not enforced bounds established by this research; Dream call count is unverified. Retries and unknown sent outcomes can cost more. No failed call with unknown usage is treated as zero.

## Caps, reservations and future paid checks

**Measured repository records:** pilot cap ₹3,000 (CLAUDE.md P4, read only); DEV cap ₹118.15 (handoffs/MORNING-2026-10-14.md, cap paragraph). Actual remaining credit and current deployed limits are **null**: no account or live database was inspected. A cap is not a balance.

The lower typical proxy for 400 students fits the pilot cap in either year before billing uplift; the upper typical planning allowance exceeds it in both years. The worst envelope exceeds it even for 200 students. Retain the **estimated policy recommendation ₹3,000 cap** until credit is confirmed, with deterministic fallback when exhausted. To plan full AI coverage, reserve **estimated ₹30/student in 2026 or ₹60 in 2027**, about a quarter above the conditional envelope. Estimated budgets for 100/200/400 students at that reservation are ₹3,000/₹6,000/₹12,000 in 2026; double in 2027. These recommendations do not authorise a cap increase or implement a student limit.

Measured per-call settings sum to **estimated planning holds ₹16** for two batches plus note, or **₹28** for three batches plus a separate Dream call and note. Holds settle/release per call; these sums are not measured charges or enforced student allowances. At assumed full allowances, estimated two-batch-plus-note cost is ₹13.50/₹27.00. Next-year estimated per-call ceiling costs ₹9.90 generate / ₹7.20 reason exceed today's ₹6/₹4 holds; coordinator must review reservations before that tariff starts. No runtime setting changed.

| Future paid test, lower typical proxy only, one journey per persona | Estimated 2026 INR | Estimated 2027 INR |
|---|---:|---:|
| Five-persona check | ₹14.60 | ₹29.21 |
| Full fifteen-persona live gate | ₹43.81 | ₹87.62 |

Arithmetic: 5 or 15 × ₹2.920575, then double for 2027. These exclude retries, probes, judge calls and mode comparisons; multiple arms multiply journeys. Safer full-allowance typical budgets are **estimated ₹67.50/₹202.50 in 2026**, **₹135/₹405 in 2027**, respectively. Recorded DEV cap ₹118.15 covers the small check at the 2026 envelope, but not the full gate envelope. Remaining headroom is unknown. No paid test was run or authorised here.

## Recommendation

A small credit balance can support a short synthetic check, but local evidence cannot promise a school visit at the typical proxy. Keep the pilot cap, confirm usable credit before any separately authorised paid test, and use the larger envelope until fresh measurements are approved. If credit is tight, cut the separate Dream call first, reduce question batches next, and retain note-only or deterministic reports. This lane spent nothing and changed no runtime settings.
