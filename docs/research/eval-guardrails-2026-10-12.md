# Eval and guardrail system: research and design (2026-10-12)

Researched by Claude Opus (coordinator) for decision 9 in
`docs/specs/demo-trip-decisions-2026-10-12.md`. Sources were fetched on
2026-10-12 with Agent Reach (Exa search, Jina Reader). Raw pages are kept outside
the repo. No student data was used. **Audience:** the implementer (Codex Sol),
the reviewer (Claude Sonnet) and the owner. The owner summary comes first.

## Owner summary (plain words)

- **What it is:** one command, `npm run eval:gate`. It must pass before any
  deploy. It runs 15 made-up Kerala students through the quiz and checks three
  things: the results make sense, nothing pulls everyone toward one Course
  (BSW included), and the AI's questions are valid, fast enough, separate close
  Courses, and are things a Class 11–12 student would relate to.
- **What it costs:** the AI-off part is free and runs with `npm run check` on
  every change. The AI-on part costs about ₹40 per run on the paid key, so it
  runs only before a deploy.
- **The one thing you do:** grade 5 AI sections by hand (about 10 minutes).
  This shows us whether the automatic judge agrees with you. If it doesn't, the
  judge's score is only advisory for the trip, and your grades decide.
- **Finding from today's key test:** Google accepted the key in `local/.env`.
  But `gemini-3.8-flash` answered "high demand, try later" (HTTP 503) on both of
  2 calls today. That probably caused the "AI failed" results on the old demo
  too. Google's own advice is to retry briefly. The plan adds one quick retry
  within the 12-second limit. If the model is still busy on trip day, the AI
  stays off and students get the ready-made questions. Nothing breaks.

## What the primary sources say

| # | Source | Takeaway we use |
|---|---|---|
| S1 | Anthropic, *Define success criteria and build evaluations* — https://platform.claude.com/docs/en/test-and-evaluate/develop-tests | Criteria must be specific and measurable. Prefer code-graded checks, then LLM-graded checks with a detailed rubric. Ask the judge to reason before it scores. More cases with automated grading beats a few hand-graded ones. Cover edge cases. |
| S2 | Anthropic Engineering, *Demystifying evals for AI agents* (2026-01-09) — https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents | Use three grader types: code, model and human. Model graders "require calibration with human graders". Separate **capability** evals from **regression** evals, which "should have a nearly 100% pass rate". Run several trials, because outputs vary. Scores can be binary (all must pass), weighted, or a hybrid. |
| S3 | OpenAI, *Evaluation best practices* — https://developers.openai.com/api/docs/guides/evaluation-best-practices | Anti-patterns: vibe-based evals, datasets that don't match production, and ignoring human feedback. Use human feedback to calibrate automated scoring. LLMs judge best by comparing, classifying or scoring against specific criteria. Log everything and grow the set from production. Run evals on every change. |
| S4 | Zheng et al., *Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena* (NeurIPS 2023) — https://arxiv.org/abs/2306.05685 | Strong judges agree with humans over 80% of the time, the same rate at which humans agree with each other. Known biases: **position**, **verbosity**, **self-enhancement** (a model favours its own outputs), and weak reasoning. |
| S5 | Shi et al., *Judging the Judges: position bias* (IJCNLP 2025) — https://arxiv.org/abs/2406.07791 | Position bias is systematic, not random, and it varies by judge and task. Check it by swapping or shuffling the order. |
| S6 | Shankar et al., *Who Validates the Validators?* (UIST 2024) — https://arxiv.org/abs/2404.12272 | **Criteria drift:** people refine their criteria by grading real outputs. So the rubric must be checked against human grades on real outputs before it is trusted, and re-checked later. |
| S7 | Google, *Gemini API structured outputs* — https://ai.google.dev/gemini-api/docs/structured-output | Schema mode makes the JSON syntactically valid only: "always validate values in your application" and handle "schema-compliant but semantically incorrect outputs". |
| S8 | Google, *Gemini API troubleshooting* — https://ai.google.dev/gemini-api/docs/troubleshooting | 429 and 503 are transient. Use exponential backoff with jitter (about 1 s, then 2 s, …) and cap the number of retries. Never retry 400/402/403. |
| S9 | OWASP GenAI, *LLM01 Prompt Injection* — https://genai.owasp.org/llmrisk/llm01-prompt-injection/ | Define the output format and validate it with deterministic code. Keep untrusted content separate and clearly marked. Use least privilege. |
| S10 | Google Cloud, *Gen AI evaluation service: define metrics* — https://docs.cloud.google.com/vertex-ai/generative-ai/docs/models/determine-eval | Two families: computation-based metrics, which need a ground truth, and rubric-based metrics (including adaptive rubrics). Pointwise and pairwise modes. |
| S11 | MLflow, *Automatic evaluations / production monitoring* — https://mlflow.org/docs/latest/genai/eval-monitor/automatic-evaluations.md | Offline evals on curated sets are for regression and pre-deploy testing. Online evals score sampled live traces for monitoring. Keep the two separate. |
| S12 | promptfoo, *llm-rubric* — https://www.promptfoo.dev/docs/configuration/expected-outputs/model-graded/llm-rubric/ | A common judge output shape is `{reason, score 0–1, pass}`, with the reason written first and a threshold applied. This is prior art for our judge file. |

## What we already have (in `main`)

- Strict runtime guardrails required by P4 / ADR-0006: redaction, a 300-character
  cap, delimited data, a JSON schema, and server checks on Course IDs, score
  changes and quoted evidence. Output is HTML-escaped, and the Fallback bank is
  used on any failure. These are S7 and S9 already in place. **Do not loosen them.**
- `scripts/ai-eval.mjs` (HANDOFF-20 / #16) runs the real generate and reason
  handlers in-process against 25 made-up profiles. It uses in-memory storage
  and a call ledger, and checks **≥90% valid** and **p95 < 12 s** over the calls
  that reached the model. It is the base for the AI-on layer.
- The admin export already computes the AI fallback rate, the mismatch rate and
  the felt-right average. These are the drift signals for after the trip.

## Design: three layers behind one command

`npm run eval:gate` exits non-zero if any layer fails. Each layer writes one
evidence file. The rule is the same as for every check: failed stays failed,
and nobody tunes a threshold to pass.

### Layer 1: deterministic regression (AI off, free, part of `npm run check`)

The golden set is the **15 Kerala personas**: 3 per Subject group (Biology,
Biology+Maths, Maths, Commerce, Humanities), with a mix of sure, torn and
unsure students. Each persona's **expected top 3** is written in the fixture,
with the date and the author, **before** the first run (S1, S2). It is never
edited to make a run pass. A change needs owner approval, recorded in the
fixture history.

Checks, run through `Scoring.createSession` (the existing seam) with no AI:

1. **Hit rate:** the expected Course is in the actual top 3 for **≥12 of 15** personas.
2. **Concentration:** no Course is #1 for **more than 3 of 15** personas.
3. **BVM neutrality (P2):** rankings are identical when every `isBvm` flag is
   flipped. Scoring must not read it.
4. **Two-pick invariant (decision 4):** for every Tie-breaker and Personalised
   multiple-choice question, two picks never add more total weight than one pick.
5. **BSW pull report (decision 7):** a table of how often each "helping
   people" Course (BSW, Psychology, Nursing, Teaching, Medicine, …) lands in the
   top 1 and top 3 across the personas. This is a report, not a pass/fail.
   The owner judges it; any rebalance needs owner approval of a before/after
   table.

This is a **regression** eval (S2), so it is expected to pass at nearly 100%
once it is green. It runs on every commit because it costs nothing.

### Layer 2: live AI (paid key, about ₹40, pre-deploy only, explicit flag)

This extends `ai-eval.mjs`. It runs the same 15 personas with the real handlers
and the paid key. It needs an explicit `--live` flag, the existing call ledger,
and a hard INR budget. Checks:

1. **Valid output ≥90%**, as the existing evaluator defines valid (no Fallback
   replacement, no dropped evidence).
2. **p95 < 12 s** over the calls that reached the model, as defined today.
3. **The hit rate and concentration** from Layer 1 still hold with AI-adjusted results.
4. **Transient errors:** 503 and 429 get **one** retry with jitter, only if
   enough of the 12 s budget remains (S8). The run reports how many calls
   needed a retry. A run where all calls end in 503 is a **provider
   outage**, not a quality fail. It is logged as such, and the AI stays off.
5. The first `invalid_output` from a run is diagnosed with sanitised provider
   errors (decision "Still open" 3). Raw model text is never printed.

### Layer 3: judge rubric (LLM-as-judge, calibrated)

- **Judge:** Claude Haiku 5.5 (decision 13) scores the Gemini outputs. A
  different model family avoids self-enhancement bias (S4). For the trip it runs
  as a **Claude Code subagent over a judge packet**, not through a new API key.
  The packet holds the anonymised persona summary, the candidate Courses and
  the generated section. The packet is made-up data only.
- **Rubric:** two criteria, each **binary pass/fail with the reason written
  first** (S1, S12). Binary is more stable than a 1–10 scale.
  - (a) **Separation:** at least one question gives different answers for the
    close Courses being decided, so a student's pick actually moves the
    result between them.
  - (b) **Relatability:** every question is set in a Class 11–12 student's
    world (school, fests, friends, phone, home), not an adult job.
- **Bias controls:** Course order is shuffled per packet (S5). Each packet is
  judged separately, with no pairwise comparison, and there is no
  length-related criterion (verbosity, S4).
- **Calibration (S2, S3, S6):** the owner grades 5 sections. If the judge
  matches the owner on **≥4 of 5** for each criterion, the judge gates, with
  pass = both criteria on **≥12 of 15** sections. If it doesn't, the judge is
  advisory for the trip, and the owner's grades decide. The result is recorded
  either way.
- **Binding:** the judge writes `judgements.json`, keyed by a hash of the exact
  Layer 2 outputs. `eval:gate` fails if the file is missing, has a stale hash
  or is below the threshold. This keeps "one command must pass" true even
  though the judge runs as a subagent.

### Drift monitoring (after the trip, not built now)

Offline gates and online monitoring stay separate (S11).

- **Per Response,** stored already or cheap to add: AI status, fallback reason,
  latency, validator rejection reason, prompt version, model ID and retry count.
- **Watch:** fallback rate, invalid-output rate, p95 latency, felt-right
  average, mismatch rate, and Course concentration among real #1 results.
  Re-run the gate on any prompt, model, scoring or catalog change, and weekly
  while a campaign is live. 2027 pricing doubles (CLAUDE.md P4), so re-check
  the budget at that point.
- **Growing the golden set (S3):** dissatisfied trip Responses become
  candidate personas. They are rewritten as made-up personas and approved by
  the owner, and real text is never copied in. Whether real Responses may be
  reused even in anonymised form is a **legal question for QUESTIONS.md**
  (W5). It is not assumed here.

## Recommendation

Build Layer 1 now as the regression gate inside `npm run check`, then Layers
2–3 as the pre-deploy gate. Add the one-retry rule for 503/429. Keep every
existing guardrail unchanged. Decide whether the AI is on for the trip only
from the Layer 2 and Layer 3 results, never from a single good-looking call.
