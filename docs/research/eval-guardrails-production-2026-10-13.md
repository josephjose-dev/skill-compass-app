# Production eval and guardrails for LLM features vs Skill Compass (2026-10-13)

Research note for the owner and both coding agents. Sources fetched 2026-10-13 unless marked "carried from 2026-10-12". No student data used. Code facts come from reading `scripts/eval-gate.js`, `scripts/ai-gate.mjs`, `netlify/functions/lib/gemini.mjs`, `docs/research/eval-guardrails-2026-10-12.md` and issue #34 comments.

## Summary for the owner (plain words)

Serious teams stop an AI feature getting worse in two ways. Before every release they run a fixed set of test students and check the answers (we do this: `npm run eval:gate`). After release they keep watching live numbers such as how often the AI fails, how slow it is, what it costs, and whether students say the result felt right, and they notice when the provider quietly changes the model. For a pilot of a few schools our "before release" side is already strong, and our safety rules are better than most small products. The weak spot is the "after release" side: we do not yet record which exact Google model version answered, we have no automatic alert when failures rise, and nobody reads a few real outputs each week. None of that is urgent for today's demo, because the AI is off for the trip and students get the fixed questions. The cheap fixes are small: store the model version on every response, add a weekly one-page health report, and have the owner read 10 outputs a week.

## What is overkill at our scale, and what is essential

Essential: the pre-deploy gate, pinned evidence hashes, output validation in code, the spend breaker and static fallback, recording model and prompt versions, a weekly look at a few real outputs.
Overkill now: a hosted observability platform, automatic LLM-judging of live traffic, statistical drift tests (no traffic to test), shadow traffic, red-team suites, demographic-parity dashboards on a few hundred students, fine-tuned guard models.

## Findings by question (with sources)

1. **Offline evals.** Anthropic and OpenAI both say: specific measurable criteria, code-graded checks first, model-graded second, grow the set from production, avoid "vibe" evals (S1, S3). Regression evals should pass at close to 100% and are kept apart from capability evals (S2). Prompt/model/schema versioning is standard practice; promptfoo's CI docs show pass-rate thresholds over saved JSON results and leave baseline comparison to your own script (S9). Small sets: Miller argues evals are experiments, so report uncertainty and plan sample size (S4). The paper's formulas are in the full text, not the abstract I read; the principle that 15 items cannot show small changes follows from it. Practical reading: 14/15 and 12/15 are not statistically distinguishable, so treat the 15-persona gate as a tripwire for big breaks, not a measure of fine quality. A binomial confidence interval on 15 items is very wide (my arithmetic, not a cited figure).
2. **Online monitoring.** MLflow separates offline regression evals from online scoring of sampled live traces (S5). LangSmith's online evaluators run on a sampled fraction of filtered traces, with filters such as "unsatisfactory user feedback" and a weekly cost cap per evaluator (S6). Google's response object carries `modelVersion` and `usageMetadata` (prompt, candidate and thinking token counts), which is what you log to detect a model change and compute cost per student (S7). Google says stable models "usually don't change", `latest` aliases get hot-swapped with a 2-week email notice, and preview models get at least 2 weeks' notice before deprecation (S8). So a pinned stable ID is the main defence against silent change; logging `modelVersion` is the check that the pin held. Canary/shadow runs before switching IDs map to: re-run the gate with the new ID, then switch.
3. **LLM-as-judge.** Judges agree with humans about as well as humans agree with each other, but show position, verbosity and self-enhancement bias (S10). Position bias is systematic and varies by judge and task (S11). Rubrics change as people see real outputs ("criteria drift"), so validate the judge against human grades and re-check later (S12). Anthropic: reason before score, calibrate with humans (S1, S2). Our design already uses binary criteria, reason-first, shuffled order, a different model family, and 5 owner grades as the anchor. Judge drift (the judge model updated) is covered only by re-grading; with 5 grades that check is coarse.
4. **Guardrails.** OWASP 2025 lists Prompt Injection (LLM01), Improper Output Handling (LLM05), Misinformation (LLM09) and Unbounded Consumption (LLM10) as the relevant risks (S13). OWASP's injection advice is to define the output format, validate it in deterministic code and separate untrusted content (S14); Google says schema mode gives valid syntax only, so values must be validated in the app (S15). For misinformation OWASP lists automatic validation, human oversight, labelling AI content and stating limits (S16). Gemini's own safety filters (harassment, hate, sexual, dangerous) default to off for Gemini 2.5/3 models when unset; child-safety protections are always on and not adjustable (S17). NIST AI RMF organises work as Govern, Map, Measure, Manage, and the Generative AI Profile (NIST-AI-600-1, 26 Jul 2024) adds GenAI-specific risks (S18). I could not read the profile's PDF text, so I make no claim about its specific sections. Fairness: our BVM-flip test is the right shape (change only the sensitive attribute, expect identical output). Demographic or stream parity needs far more traffic than a pilot gives.
5. **Human in the loop.** OpenAI lists ignoring human feedback as an anti-pattern and says to use it to calibrate automation (S3). LangSmith's feedback-triggered filters are the product form of "review the ones students marked wrong" (S6). Our felt-right and mismatch signals already exist in the admin export.

## Where Skill Compass stands

Solid: runtime validation (course IDs, deltas, evidence quotes, schema, escaping), redaction and cap, atomic spend breaker, static fallback, kill-switch-by-fallback, BVM-neutrality flip test, hash-bound evidence and judge/owner grades, honest "unproven, not failed" reporting in #34, prompt version stored per response (`prompt_version`, migration 0007), a pinned model ID.
Not found in code: no `modelVersion` capture, no explicit `safetySettings` (so Gemini 3 adjustable filters are off), no rejection-reason counts surfaced, no alert thresholds, no scheduled re-run, no uncertainty reported on gate results.

## Gap table

| What we have | What production systems add | Gap | Priority | Effort |
|---|---|---|---|---|
| 15-persona deterministic gate, fixed thresholds, expected top 3 written first | Larger golden set grown from production; report uncertainty | 15 items is a tripwire only; no interval reported | Later (grow set after pilot); now: print "N=15, coarse" in the evidence | Low |
| Hash-bound outputs, judge file, owner grades | Prompt, model, schema, catalog versions pinned to every eval result | Prompt version and hash yes; model version and catalog/schema hash not in the evidence | After-trip | Low |
| `PROMPT_VERSION` stored per response | Also store provider `modelVersion`, finish reason, token counts, retries, validator rejection check name | `modelVersion` and token counts not stored | After-trip (top addition) | Low |
| Pinned `gemini-3.8-flash` ID | Detect silent change; canary re-run before switching | No detection; relies on the pin | After-trip (comes free with the item above) | Low |
| Admin export: fallback rate, mismatch, felt-right | Alerts on thresholds, scheduled report | Numbers exist, nobody is told when they move | After-trip: weekly one-page report | Low-Med |
| Spend breaker, 300-char cap, 12 s timeout | Cost per user and token trend tracking | Cost per student measured in eval only, not live | After-trip | Low |
| Binary reason-first judge, shuffled, other family, 5 owner grades | More human grades, judge re-check on judge change | 5 grades is coarse; no judge-drift check | Later | Low |
| Redaction, delimiters, schema, server validation, escaping | Same (this is the standard) | None material | Done | - |
| Gemini safety filters unset | Explicit age-appropriateness check for minors | Adjustable filters off by default on Gemini 3; our output is constrained question text, but free-text echoes are possible | Before any student launch: set explicit `safetySettings` and test; not needed for the demo with AI off | Low |
| BVM flip test | Fairness/parity monitoring | Parity dashboards impossible at pilot size | Later | Med |
| Owner reads outputs ad hoc | Weekly sample review queue, with feedback-flagged items first | No routine | Now-before-launch (owner habit, 10 min) | Very low |
| Static fallback | Kill switch, staged rollout, canary percent | Fallback exists; no one-flag "AI off" proven live except by config | Check before demo that AI-off is a single switch | Low |

## Top 5 additions, in order

1. **Log `modelVersion`, token counts, retry count and validator-rejection check name on every AI response.** Enables silent-model-change detection and live cost per student. Cheap, needs only a column and a field read (S7, S8).
2. **Weekly health page from the admin export** with fixed alert lines (fallback rate, invalid rate, p95, cost/student, felt-right). Turns existing numbers into a tripwire (S5, S6).
3. **Owner reviews 10 real AI sections a week**, feedback-flagged ones first, and any bad one becomes a new made-up persona. Human feedback is the calibration anchor (S3, S6).
4. **Explicit `safetySettings` plus a minors-focused test case set** (self-harm talk, sexual content, abuse in "Other" text) before any real student sees AI output. Defaults are off for Gemini 3 (S17), and OWASP LLM05/LLM09 expect output controls (S13, S16).
5. **Re-run the gate on any model-ID, prompt, catalog or scoring change, and report N and uncertainty** so a 14/15 vs 13/15 swing is not over-read (S4). Grow beyond 15 personas after the pilot.

## Before today's demo

Nothing blocking: AI is off, the deterministic path and fallback are the product. Confirm AI-off is a single config switch and that the 14/15 result is described as "tripwire, N=15".

## Sources (accessed 2026-10-13 unless noted)

- S1 Anthropic, Define success criteria and build evaluations. https://platform.claude.com/docs/en/test-and-evaluate/develop-tests (carried from 2026-10-12, not re-fetched)
- S2 Anthropic Engineering, Demystifying evals for AI agents. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents (carried from 2026-10-12)
- S3 OpenAI, Evaluation best practices. https://developers.openai.com/api/docs/guides/evaluation-best-practices (carried from 2026-10-12)
- S4 Miller, Adding Error Bars to Evals (arXiv:2411.00640; abstract read only). https://arxiv.org/abs/2411.00640
- S5 MLflow, Automatic evaluations / production monitoring. https://mlflow.org/docs/latest/genai/eval-monitor/automatic-evaluations.md (carried from 2026-10-12)
- S6 LangSmith, Online evaluations. https://docs.langchain.com/langsmith/online-evaluations
- S7 Google, GenerateContent API reference. https://ai.google.dev/api/generate-content
- S8 Google, Gemini models (stable, preview, latest, deprecation). https://ai.google.dev/gemini-api/docs/models
- S9 promptfoo, CI/CD integration. https://www.promptfoo.dev/docs/integrations/ci-cd/
- S10 Zheng et al., Judging LLM-as-a-Judge (NeurIPS 2023). https://arxiv.org/abs/2306.05685 (carried)
- S11 Shi et al., Judging the Judges: position bias. https://arxiv.org/abs/2406.07791 (carried)
- S12 Shankar et al., Who Validates the Validators? https://arxiv.org/abs/2404.12272 (carried)
- S13 OWASP GenAI Top 10 for LLMs 2025. https://genai.owasp.org/llm-top-10/
- S14 OWASP LLM01 Prompt Injection. https://genai.owasp.org/llmrisk/llm01-prompt-injection/ (carried)
- S15 Google, Structured outputs. https://ai.google.dev/gemini-api/docs/structured-output (carried)
- S16 OWASP LLM09 Misinformation. https://genai.owasp.org/llmrisk/llm092025-misinformation/
- S17 Google, Gemini safety settings. https://ai.google.dev/gemini-api/docs/safety-settings
- S18 NIST AI RMF page and NIST AI 600-1 (Generative AI Profile). https://www.nist.gov/itl/ai-risk-management-framework ; https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf (PDF text unreadable via fetch; only existence and date used)
- Also looked at, used lightly: Inspect (UK AISI), https://inspect.aisi.org.uk/ (task = dataset + solver + scorer; model-graded scoring; log viewer).
