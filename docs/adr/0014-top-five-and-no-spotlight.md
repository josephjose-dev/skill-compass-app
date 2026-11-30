# ADR-0014: Show the top 5 Courses with one top pick; remove the BVM spotlight

- Status: Accepted (owner, 2026-11-01, in chat)
- Date: 2026-11-01
- Supersedes: ADR-0003 (Spotlight for every top-3 Course that BVM offers)

## Context
Students saw three Courses. The owner wants them to choose between five, with one clear pick. The BVM Spotlight (one card per top-3 Course that BVM offers) would have to grow or change with the longer list, and the owner chose to remove it.

## Decision
- Results show the **top 5 Courses**. The first is labelled **Our top pick**. The ranking itself does not change; only the cut-off moves from 3 to 5.
- If a student's Stream fit list has fewer than 5 Courses, the remaining places are filled from the Partly list and then from other eligible Courses, in score order. Filled places keep today's labels ("Close to your subjects", "Another option you can study"). Courses with no tree evidence come after Courses with evidence (see #78).
- The **BVM Spotlight card is removed** from the results screen in every mode. BVM offerings data, `match_type` (about the #1 Course only) and lead tagging are untouched, so removal is reversible.
- **Nearby colleges (ADR-0008)** appear under all 5 Courses. After the student shares location, each Course shows a small "N colleges near you" badge. Location still never changes which Courses rank.
- The guaranteed Dream slot (ADR-0012) still guarantees one allowed Dream Course a place in the five.
- P1 and P2 are unchanged: no re-weighting toward BVM or any college.

## Consequences
- Quality gates that measure the top 3 stay as they are. New gates measure the top 5 (see HANDOFF-48).
- Places 4 and 5 are weaker where tree evidence is missing (Q-035) and on short lists; they are labelled honestly, not hidden.
- The Gemini note and prompts still discuss the top 3 only unless HANDOFF-48 widens them; the ticket decides and records it.
- CLAUDE.md P1 (amended 2026-10-09) and GLOSSARY.md (Spotlight) need the owner to update their wording; agents must not edit them.
