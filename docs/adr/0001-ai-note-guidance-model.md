# ADR-0001: The AI note follows a structured career-guidance model, not free advice

- Status: Accepted (owner, 2026-09-26)
- Implemented by: HANDOFF-08

## Context
The AI note appears only when a student's top two courses are within 15 points. Prompt v1 asked for "which course best fits and why" in 120–150 words. The owner found the result generic. We want the note to behave like professional guidance while staying neutral (P1, P2), anonymous (P4, W5) and cheap.

## Decision
Prompt v2 (text in HANDOFF-08 D1) produces four fixed parts:
1. **Evidence from your answers**: cites the student's own selections.
2. **What actually differs** between the top two courses, drawn only from sourced catalog profiles (`studyCore`, `workDay`).
3. **Two concrete checks** to do within two weeks.
4. **A human next step**: a teacher or counsellor, someone working in the field, and family. The decision stays with the student.

It leans but never decides. It uses only facts from the input, sets explicit anti-stereotype rules, and states that it is a tool, not a counsellor.

## Why (evidence, fetched 2026-09-26)
- **Five "critical ingredients" of effective career-choice interventions**: written exercises, individualized interpretation, world-of-work information, modeling, and building support. Parts 1–3 give us three of them, and part 4 points to support. Source: Brown & Ryan Krane, *J. Vocational Behavior* 62 (2003) 411–428, https://www.sciencedirect.com/science/article/abs/pii/S0001879102000520 (abstract level).
- **Decision difficulties**: lack of readiness, lack of information, and inconsistent information. Our "close call" is mainly an information and inconsistency problem, so the note clarifies differences instead of restating scores. Gati & Asher's PIC model (prescreen → in-depth exploration → choice) puts the note at the exploration stage. Source: Gati et al., *J. Counseling & Development* (2001), https://onlinelibrary.wiley.com/doi/10.1002/j.1556-6676.2001.tb01978.x (the page returned 403; used via search excerpts).
- **Interest self-assessments**: they reliably increase exploration, but their effect on decision confidence is inconsistent. Brief human feedback improves outcomes, and the reported effect size is d ≈ 0.45 (Whiston et al. 2017). We therefore frame the result as an aid to exploration and route the student to a person. Source: Frontiers in Organizational Psychology (2026), https://www.frontiersin.org/journals/organizational-psychology/articles/10.3389/forgp.2026.1792707/full
- **AI use in career services**: disclose AI use, keep a human accountable, and don't let AI make final career decisions or replace counsellors. Source: NCDA Framework for Ethical and Effective AI Use in Career Services, https://www.ncda.org/aws/NCDA/asset_manager/get_file/920781?ver=2
- **LLM career suggestions skew by gender stereotype**, and biased prompts amplify the skew. Our input contains no identity data, and v2 adds an explicit rule plus an automated pronoun check. Source: *Humanities & Social Sciences Communications* (2024), https://www.nature.com/articles/s41599-024-03660-8
- **India context**: family expectations and narrow awareness of options are widely reported, but the sources we found were counselling-company blogs with unsourced statistics. We did not use their numbers (P2); the prompt handles the pressure qualitatively.

## Alternatives rejected
- **Let the AI re-rank or pick a course.** It would override a transparent, auditable scoring, and it contradicts NCDA's guidance on final decisions.
- **Give the AI salaries, demand or college data.** These are unverified, change quickly and invite bias toward prestige (P2). Excluded.
- **Longer, chatty counselling.** Cost and latency rise and adolescents read less. We capped it at 150–180 words.

## Consequences
- The catalog needs sourced, neutral `studyCore` and `workDay` for all 28 courses, which is a maintenance cost with `profileVerifiedOn` dates.
- Output grows by about 30 words per note, a negligible cost change. `prompt_version` is logged so notes can be compared across versions.
- Quality is checked by an automated eval (`npm run eval:note`) plus an architect read-through. Model wording can still drift, so re-run the eval whenever the model chain or prompt changes.
