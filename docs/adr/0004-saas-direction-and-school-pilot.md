# ADR-0004: Sell to schools, "honest by design", school pilot on 2026-10-16

- Status: Accepted (owner, 2026-10-10, after a grilling session)
- Date: 2026-10-10

## Context
The Director wants Skill Compass to become a paid product. Evidence so far is word of mouth from about 40 students; nothing is recorded in the repo. Market research (2026-10-10, Reddit/Quora/reviews/news via agent-reach, competitor pricing pages) found:
- The most frequent complaints about Indian career tests are sales pitches posing as counselling, generic results, and spam calls after giving a phone number (CUET candidate databases were sold for ₹1k–10k).
- Schools pay vendors ₹49–199 per student per year. CBSE now requires 1 career counsellor per 500 students in Classes 9–12 (circular, 19 Jan 2026).
- Kerala state schools already have free tools (KDAT, Career Prayanam). Engane.AI (Kerala, Malayalam, RIASEC, ₹100 report) is the closest competitor.

## Decision
- **Buyer:** schools. CBSE and unaided schools pay; Kerala government and aided schools get it free (credibility and pilot data). Position alongside the state tools, not against them.
- **Owner and payee:** the college. Schools pay the college under a one-page agreement per school.
- **Positioning, "honest by design":** no calls, no data sold, every fact sourced and dated. Never take money from colleges for leads or placement.
- **Indicative pricing, to validate with about 5 principals after the pilot:** ₹75 per Class 11–12 student per year, minimum ₹10,000 per school. Quiz and results stay free. Paid extras: removing the "Built by BVM" watermark, counsellor dashboard, parent report, counsellor session.
- **Audience:** Class 11 and Class 12. Students pick their grade first, and the wording and timelines differ by grade.
- **Pilot:** first school visit on **2026-10-16**, **2–4 students per school** as a supervised demo (amended 2026-10-10); if a school likes it, a larger run is prepared for that school. Code freeze 2026-10-14; dry run 2026-10-15.
- **No personal data.** Responses carry only a school code, a report ID, grade, stream and answers.
- **School mode** (a school code is present): no BVM Spotlight; a "Built by BVM" watermark that can be removed per school as a paid option.
- **Production cost:** quality comes first. The target is still under about ₹5 per student including AI.

## Why
- The money in India is mostly schools paying for their students, not individual students paying.
- What the research found missing is trust, so the trust promise is the product.
- Collecting no personal data removes most DPDP exposure for the pilot (Q-004 stays open for the paid version).

## Alternatives rejected
- **Students or parents pay directly, freemium with a paywalled report:** crowded (Mindler), and it would need ad spend.
- **Colleges pay for leads:** breaks P1 and P2 and the trust promise.

## Consequences
- The hosting interim (owner's personal Netlify account) is recorded in INVENTORY as `OWNER: PERSONAL — MIGRATE`.
- Pricing is a hypothesis until principals confirm it.
- The pilot's "felt right" scores become the sales evidence.
