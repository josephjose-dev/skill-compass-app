# ADR-0003: Spotlight for every top-3 Course that BVM offers

- Status: Accepted (owner, 2026-10-09)
- Date: 2026-10-09

## Context
P1 allowed a BVM Spotlight only for the #1 Course. A student whose #1 is not offered by BVM but whose #2 or #3 is saw no BVM card, although BVM genuinely teaches a Course they matched strongly. The browser payload also collected featured Offerings from the top 3 while the page and the server used #1 only, so the three disagreed.

## Decision
- Show one Spotlight per top-3 Course that has an Offering, ordered by rank and labelled with its rank. No Spotlight for a Course outside the top 3, and none if no top-3 Course has an Offering.
- Top-3 Courses without an Offering get the same treatment: a card with their own colleges and verified official links (data work tracked separately; colleges stay as names until verified, P2).
- `match_type` stays about the #1 Course only (`DIRECT_BVM_MATCH` / `NATIONAL_MATCH`). `bvm_featured_ids` lists the Offerings of the top 3, computed identically in the browser and on the server.
- The ranking is never re-weighted to favour BVM (P2).

## Why
- Honest: a BVM Course the student really matched well is not hidden just because another Course ranks above it.
- Fair: non-BVM Courses get a matching card, so BVM is not the only Course with a destination.
- One definition of "featured" removes the browser/server disagreement.

## Alternatives rejected
- **Keep #1 only.** Simple, but hides genuine matches and leaves the payload inconsistent.
- **Spotlight any BVM Course the student is eligible for.** That is forced promotion and breaks P1/P2.
- **Make `match_type` cover the top 3.** Admissions reads it as "BVM was the best fit"; widening it would inflate DIRECT_BVM_MATCH.

## Consequences
- Admissions reports can compare `match_type` (best fit) with `bvm_featured_ids` (any top-3 BVM Course).
- Server and client must stay in step: see HANDOFF-16.
- Official college links need sourcing and `verifiedOn` dates before they ship: see HANDOFF-17.
