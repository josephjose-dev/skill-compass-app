# ADR-0006: AI-generated personalised section, written answers weighted highest, evidence-checked override

- Status: Accepted (owner, 2026-10-10). Amends P4 (see CLAUDE.md and AGENTS.md).
- Date: 2026-10-10

## Context
The deterministic quiz ties close courses (BCA, B.Sc CS and B.Tech; B.Com, BBA and CA). The owner wants every student to get questions tailored to them, and wants their own written words to count more than our fixed options: "MCQs are defined by us; when a student types what they love, we can't ignore it."

## Decision
**Flow**
- Sections 1 to N-2 are fixed, as today.
- When the student enters section N-1, the browser sends an anonymised payload to a Netlify Function. The payload contains grade, stream, the answers so far and the deterministic top candidates.
- `gemini-3.8-flash` generates section N while the student works on section N-1.

**Section N content**
- Multiple-choice questions plus 2–3 written questions.
- Every opinion or approach question in the whole quiz, especially in section N, has an **"Other"** option with a text box. This extends HANDOFF-15.

**Structured output**
- Gemini returns JSON that matches a schema.
- Each option carries bounded score deltas for course IDs from our catalog only.

**Weighting**
- Written answers and "Other" text outweigh MCQ answers, unless they are classified as non-genuine (see the honesty screen below).

**Override**
- In the final reasoning call, Gemini may promote any catalog course into the top 3, including one the deterministic score did not rank there. It must give evidence:
  - quoted spans of the student's own text;
  - the answer IDs it relied on.
- The server checks that every quote and every ID exists in this submission. If any check fails, the override is rejected and the deterministic ranking stands.
- The student sees the AI pick next to the deterministic top 3, worded "Based on what you wrote: '…'" (amended 2026-10-10, see Amendments).

**Honesty screen**
- A deterministic filter flags answers that are too short, gibberish, a repeated character, profane, or contain injection phrases.
- Gemini then classifies each written answer as `genuine`, `vague`, `troll`, `contradicts_mcq` or `injection`.
- Only `genuine` answers can drive an override or get the extra weight. The others are logged with the reason.

**Prompt-injection controls**
- Student text is passed as delimited data and never as instructions.
- Length cap: 300 characters per answer.
- Output must match the schema, and the server validates course IDs, deltas and quotes.
- All student text is HTML-escaped before display.
- The prompt is neutral: no mention of BVM, no promotional framing (P4).

**Fallback**
- If generation fails, the spend cap trips, or the student has waited 20 s after finishing section N-1, the student gets a hand-written Fallback bank set chosen for their candidates. Results never break. (Amended 2026-10-10: was 8 s, see Amendments.)

**Model and cost**
- `gemini-3.8-flash` for question generation and for the final reasoning. Owner's choice, 2026-10-10.
- Pricing fetched 2026-10-10: $0.75 in / $3.75 out per 1M tokens through 2026-12-31, then $1.50 / $7.50. Thinking tokens are billed as output.
- Estimate: about ₹3–4 per student in 2026. Total cap ₹3,000. Billing alert at ₹2,500.

**Keys**
- Testing uses the owner's free-tier key, with made-up data only.
- The college's paid key (a college Cloud project) must be in place before the first real student. This is a go-live blocker.

**Measurement**
- Every override is logged.
- Batch analysis compares satisfaction between overridden and non-overridden students.
- If more than 40% of a batch is overridden, the fixed questions need rework.

## Why
- Personalisation without collecting personal data is the product's edge.
- Evidence checks and schema validation stop the model from inventing reasons or being steered by injected text.

## Alternatives rejected
- **AI questions that are prose only and not scored:** they would feel personal without being more accurate.
- **AI confined to reordering the deterministic top candidates:** the owner wants written intent to be able to override the hard-coded rules.
- **`gemini-3.1-pro-preview`:** it is a preview model, it costs more, and the owner prefers 3.8 Flash.

## Consequences
- **P4 amended:** students' written answers may go to Gemini on the paid tier for real students, under the controls above. Feedback text never goes to Gemini.
- The static tie-breaker bank must exist and be good. It is the safety net.
- The ranking can now differ from the deterministic score. That is disclosed to the student and audited.

## Amendments (2026-10-10, owner grill for HANDOFF-20)
- **Time limit:** no student waits more than **20 s** after finishing section N-1. Questions appear the moment they are ready; 20 s is a ceiling, not a delay. While waiting the student sees a loading screen with a short encouraging line. At the ceiling the Fallback bank appears with no visible difference.
- **Disclosure:** AI use is stated **once, at the start of the session** (legal exposure), not on each result. Students never see whether their own report used the AI or the Fallback bank; that status is visible only on the admin page.
- **AI pick:** at most one; only a Course open to the student's Subject group; needs at least one quote from a genuine Written answer; shown beside the top 3 as "Based on what you wrote"; no BVM card for it in the BVM demo version. How a sold (multi-college) version treats it is a separate, later decision.
- **Counsellor note:** every student gets one (80–120 words, neutral, no college names, no salaries or statistics). It ends by pointing to the official course links, which come from our verified course data, never from the AI. If the AI fails, a template note built from the student's own results is used.
- **Weighting numbers:** a genuine Written answer may add weight to at most 2 Courses, at most double the largest weight of a fixed option (3), so at most 6. Other labels add nothing, silently.
- **Section size:** 3 to 6 multiple-choice questions plus 2 to 3 written, growing with the number of still-close Courses.
- **Language:** English only, in and out. Weak English and spelling are fine.
- **Context:** each call carries only answer codes, scores, redacted Written answers and one-line descriptions of the Courses open to the student.
- **Future, not in the pilot:** a paid 1-on-1 counselling chat. It needs its own ADR and legal answers (minors, DPDP). The pilot feedback asks only about interest.

## Amendments (2026-10-10, second grill: Written answers)
Supersedes the "AI pick", "Weighting numbers", "Section size" and "Context" lines above, and "generates section N while the student works on section N-1" in the Decision.
- **When generation starts:** after the student submits section N-1, so the call can read every Written answer typed so far. The 12 s abort and the 20 s ceiling are unchanged.
- **Section size:** always 4 multiple-choice + 2 written. The model writes 3 + 1; the server adds the open question "Which of these sounds most like you?" (the student's own top Courses in plain words, at least 2 from outside the question group, plus "None of these" and "I'm not sure yet") and "Has anyone suggested a course to you?". Every multiple-choice question has an "Other" box.
- **Weighting:** a genuine Written answer adds **4 to 6** to at most 2 Courses (6 real experience, 5 a specific reason, 4 a named Course with a thin reason), so it always outweighs a fixed option (at most 3). **There is no total cap: Written answers may overtake the multiple-choice answers.** That is the point of the personalised section. Guards that replace a cap:
  - every weight change must carry a quote that appears word for word in that student's answer, checked by the server, or it is dropped;
  - for each Course, only the strongest Written answer counts in full; other genuine answers for the same Course add half;
  - a Course named only because someone else wants it ("my parents want me to be a doctor") gets 0; the note may still mention it;
  - non-genuine labels add 0. A `contradicts_mcq` answer from the fixed quiz adds 0 itself, but the generation call writes one question that tests it, and the student's answer to that question carries the weight.
- **Fallback mode:** Written answers carry no weight (no honesty check is possible). They are kept for the admin page.
- **Honesty labels:** the first call that sees a Written answer labels it (generation for the fixed quiz, reasoning for the personalised section). Weights are applied once, in the reasoning call.
- **Courses outside the top 8:** generation may name up to 2 extra Courses that genuine Written answers point to, if they are open to the student's Subject group; the server checks them, adds them to the open question, and one generated question may test them.
- **AI pick:** no longer a separate mechanism. It is the label "Based on what you wrote", with a quote, shown beside at most one Course that entered the top 3 because of Written answers. The note quotes the student when their words moved a Course up.
- **Why no cap:** the owner wants a counsellor beside the student, not a deterministic answering machine. A student who takes the time to type what no option offered must be able to change the result. Quote checks and the repeat rule stop gaming; the honesty screen stops trolling and injection.


## Amendment (2026-10-31, owner, spec #61 / ticket #72)
- **Fallback:** when generation fails, times out, hits the spend cap or the 20-minute quiz limit, the student goes straight to the deterministic (Section 1) result. The hand-written Fallback bank is no longer shown. Why: with the branching Section 1 trees (#69/#70) the student has already been asked the deep-dive questions the bank used to ask, and the paid key makes failures rare. None of this ships before the release gate (#76), which needs the trees.
- **Limits:** at most 15 AI questions (batch 1: 4, batch 2: up to 6, batch 3: up to 5 only when the model is not confident and the student is under 14 minutes), and a hard 20-minute quiz limit.
