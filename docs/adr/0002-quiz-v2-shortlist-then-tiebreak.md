# ADR-0002: Quiz v2 — filter by eligibility, shortlist by field, tie-break within the field

- Status: Accepted (owner, 2026-09-26). Implemented by HANDOFF-11 and HANDOFF-12
- Date: 2026-09-26

## Context
The v1 questionnaire (28 inputs, written by an earlier AI draft) was audited with 28 course-specific test students and 10,000 random students ([audit-v1.js](../quiz-v2/audit-v1.js)). It recommends courses students aren't eligible for (44% of non-Science students), can't separate close clusters (health, business), puts almost every result in the "ambiguous" AI band, and has scoring bias from uneven normalisation.

## Decision
Use a three-step flow modelled on how counsellors narrow a choice: Gati's PIC model (prescreen → in-depth exploration → choice; see ADR-0001).
1. **Prescreen by eligibility:** a Plus Two subjects question hard-filters courses.
2. **Shortlist by field:** 10 single-activity interest ratings (RIASEC-style activities in plain words) select the student's field.
3. **In-depth tie-breakers:** 2 forced-choice questions per shortlisted field, each option pointing to one course.

Scoring normalises every course to the same maximum, uses 60% activity match and 40% tie-break, randomises option order, and starts the AI trigger at a spread ≤ 5 (to be tuned from pilot data).

## Why
- **Eligibility first** removes the most harmful error, an impossible recommendation, at the cost of one tap.
- **Activity interests over self-rated skills.** Interest inventories built from activities are the long-standing basis of career assessment (Holland/RIASEC; O*NET Interest Profiler). v1's self-rated skills didn't discriminate: logic, detail and curiosity were weighted for 13–14 of 28 courses, and students tend to rate themselves high on them.
- **Forced-choice tie-breakers** directly separate courses that share an interest profile (doctor vs physio vs dietitian), which ratings can't do.
- **Fewer questions.** 13–15 taps versus 28 cuts drop-off. Exploration benefits depend on engagement, not length (Frontiers 2026 review, cited in ADR-0001).
- **Measured, not asserted:** the prototype meets every audit target (28/28 top-1 on test students, 0% ineligible, fairness ratio 2.5×). See the design doc.

## Alternatives rejected
- **Patch the v1 weights.** It can't fix missing eligibility or the cluster overlap; the items themselves don't carry the signal.
- **Adaptive questioning with many branches.** It's harder to audit and explain, for little gain over one shortlist step.
- **Licensed instruments (SDS, Strong).** They're commercial, not India-specific, and too long.
- **Let the AI pick the course.** This is rejected in ADR-0001.

## Consequences
- Responses are not comparable with v1, so they are stored with `quiz_version`.
- The eligibility rules become facts that need sources and `verifiedOn` dates (P2).
- Keep the audit scripts as regression tests; rerun them on any weight or question change.
- Real-world validity is **unproven** until a pilot with real students and a counsellor comparison. The ADR is updated with the pilot results.

### Addendum (2026-09-28, HANDOFF-14, Quiz v2.2)
Per owner direction, activities are now stream-specific: each subject group receives 10 distinct activities tailored to its open courses (40 new activity IDs + original 10 for bio_math). Every course is measured by equal evidence (weight 3 primary + weight 2 supporting). Fairness improves to 2.11× without shortcuts or allied links. Ratings persist via `activities_json`.
