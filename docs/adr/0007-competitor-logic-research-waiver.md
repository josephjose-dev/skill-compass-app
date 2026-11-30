# ADR-0007: One-off waiver of W11/W12 for competitor logic research with `rea`

- Status: Accepted (owner, 2026-10-10: "don't mind our rules, please do it")
- Date: 2026-10-10
- Scope: one research task, **after** the 2026-10-16 pilot. This does not set a precedent.

## Context
The owner wants to understand how competitors (Mindler, CollegeDekho, Engane.AI, CareerGuide) structure their logic and where it fails, so we can improve on it.
`morluto/rea` ("Reverse Engineer Anything") can do this. It is MIT-licensed, very active, runs code locally, and its setup rewrites the agent's config.
The architect advised against it on ToS and legal grounds, and because competitors' scoring is server-side. The owner chose to proceed.

## Decision
- **Allowed:** only what any browser downloads from the competitors' public pages (client-side bundles and network responses seen during normal free-tier use). Plus black-box testing: retake their tests with deliberately extreme or contradictory answers.
- **Not allowed:**
  - bypassing logins, paywalls or bot protection;
  - stealth fetchers or proxies;
  - fake identities;
  - entering personal data;
  - copying their code or question wording into the repo.
- **Polite:** one request at a time.
- **Output:** `docs/research/competitor-logic.md`, a table of "their logic → their fault → our improvement". Notes only.
- **Install:** pinned version, reviewed first and recorded in `.claude/skills/VENDORED.md`. The owner personally approves the setup step that rewrites agent config.

## Consequences
- W11 and W12 stay in force for everything else.
- If a competitor's terms or a block page say stop, we stop and record it in QUESTIONS.md.
