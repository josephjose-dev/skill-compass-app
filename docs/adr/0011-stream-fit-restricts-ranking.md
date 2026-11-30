# ADR-0011: Stream fit restricts which Courses may rank

- Status: Accepted (owner, 2026-10-26 grill; written 2026-10-29).
- Date: 2026-10-29

Most students like their Subject group, but the quiz treated everyone as undecided: a Computer Science student who loves computing got BBA as their top Course. So right after choosing their Subject group, the student answers **Stream fit** (Yes, Partly or No), and it is a hard filter on which Courses may rank, not a score boost. Yes allows only the Courses built on that Subject group (its Yes list). Partly allows those plus close relatives (its Partly list). No allows any Course the Subject group can enter (Explore route). The lists live in data, one per subject combination (research #63, owner-approved 2026-10-29), and eligibility follows official sources (Q-027, re-decided 2026-10-29).

Within the allowed set, scoring is unchanged: no Course, BVM or otherwise, is re-weighted, and the Spotlight rules of P1 and ADR-0003 still apply only to the top 3 shown.

## Considered options
- A score boost for stream-related Courses: rejected, because a boost can still lose to strong answers elsewhere, which is exactly how the CS student got BBA.
- Asking nothing and inferring fit from the answers: rejected, because one honest question is shorter and more truthful than guessing.

## Consequences
- The Explore route keeps the old behaviour for the minority who dislike their subjects.
- A Yes list can be short (Physics, Chemistry and CS without Maths had only Animation/VFX until BCA was opened by Q-027). What the result shows when fewer than 3 Courses are allowed is not decided here; #68 must handle it and ask the owner.
