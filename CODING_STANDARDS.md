# Coding standards (read during review)

Only judgement calls live here. Anything mechanical is a check: run `npm run check` (stale generated `.gs` copies, `typeof Scoring` guards, third-party assets on the student page, rule-file parity).

- **Match the surrounding style.** Naming, comment density and idiom follow the file you are editing.
- **Use the glossary.** Code comments, test names and UI copy use the terms in `GLOSSARY.md` (Subject group, Course, Programme, Offering, Spotlight, Match score, Report consent). A synonym from an `_Avoid_` list is a finding.
- **One source of truth.** Generated copies are never edited by hand (`npm run sync`); college facts come only from the pinned snapshot; a rule written in two places must say which one wins.
- **Deep modules.** Callers go through `Scoring.createSession` and `Submission.build`, not the stage functions. New behaviour goes behind an existing interface before a new one is added (`/codebase-design`).
- **Privacy at the seam.** Any new field that leaves the browser or reaches a third party is checked against W5 and P3 before it is accepted, and a test shows the field is anonymous or consented.
- **Honest data.** A new fact, link or statistic carries a source and a `verifiedOn` date (P2). An unverified item is marked, not hidden or invented.
- **Gates prove shape, not substance.** The "Skills run" and review-file checks show a section exists; a person reads whether the skill was really followed.
- **Rule files hold pointers.** Control lists, amendments and rationale live in an ADR or `docs/`; `CLAUDE.md` and `AGENTS.md` keep a one-line summary and a link.
- **Surgical diffs.** One handoff, one purpose. Unrelated problems are noted in `QUESTIONS.md`, not fixed in the same diff.
- **Settle after send.** A metered external call is charged from the moment it is sent; only a call that never left is refunded. A timeout or invalid output after sending still costs money.
- **Claim after write.** Never mark a one-shot token used before the write it guards has succeeded, unless the write is safe to retry. A failure between the two must not lose the student's data.
