# Demo trip, 2026-10-12: grilling decisions (owner-confirmed)

This is the input for `/to-spec` → `/to-tickets` → `/handoff` in the next session. The deadline is about 12 hours from 2026-10-12 morning (the next demo trip).

## Decisions

1. **One working demo, built from `main`.**
   - It is deployed to the existing address `https://bvm-skill-compass-demo-2-0.netlify.app` (owner's personal Netlify, marked PERSONAL — MIGRATE).
   - It saves to the **DEV** Supabase database.
   - The college **paid** Gemini key is held server-side only.
   - Demo 2.0's separate code (Netlify Blobs store, password admin, HANDOFF-25/26/27 on branches `ai-demo` and `demo2-public-admin`) is retired. HANDOFF-27 is dropped.
   - **The owner approved the deploy in writing (W2): "yes to everything else", round 3, Q10.** Codex deploys only after the final click-through passes.
2. **Landing page first, in the old Netlify demo's look.** Everyone, students and teachers alike, lands on the same page. It has:
   - the logo header;
   - the headline;
   - a short "what Skill Compass is";
   - **How it works in 3 steps**;
   - the privacy line;
   - a Start button.
   - There is no About BVM, Courses or For-parents navigation, and no BVM promotion (neutral school mode).
   - Reuse the `ui-restore` branch (`../compass-ui-restore`, f152bd6) for the styling.
3. **No School code for now.**
   - The plain link (and its QR) starts the quiz as School **100 "Open demo"**, counted as **real** data, so the admin Overview shows all trip responses and feedback by default. School 100 must be created on DEV.
   - Per-school codes and QR codes (#27) come later, once a school approves.
4. **Up to 2 answers per choice question.**
   - The question's weight is split between the picks, so picking two never counts more than picking one.
   - Interest ratings stay single-choice.
5. **The full question redesign ("too subjective") is parked until after the trip.**
6. **Persona test (also the first eval set).**
   - 15 Kerala student personas, 3 per subject group (Biology, Biology+Maths, Maths, Commerce, Humanities). They are a realistic mix: sure, torn, and unsure.
   - Each persona's expected top 3 is written down **before** the run.
   - The batch runs with the paid AI on and with it off. Claude Haiku 5.5 runs the batch.
   - **Pass:** the expected course is in the top 3 for at least 12 of the 15 personas, **and** no single course tops more than 3 of the 15.
7. **The BSW pull.**
   - The owner observed that "helping people" answers often land on BSW. **BSW is offered by BVM**, so any pull toward it is a P2 (unbiased) risk.
   - If the persona test proves it, rebalance the "helping people" answers fairly across BSW, Psychology, Nursing, Teaching, Medicine and similar.
   - Show the owner a before/after persona table and get approval before the trip. The ranking is never tilted toward BVM.
8. **AI on for the trip only if it passes:**
   - one practice run on the paid key (about ₹40);
   - at least 90% valid output;
   - p95 under 12 s over calls that reached the model;
   - the eval gate below.

   Otherwise the AI stays off and students get the fallback questions.
9. **Eval and guardrail system.**
   - **Claude researches it** (not Codex), in the next session, using Agent Reach with official and primary sources. Topics: golden sets, LLM-as-judge rubrics, deterministic checks, regression gates, drift monitoring.
   - It is **built for this trip**:
     - the 15 personas;
     - the existing strict output validators;
     - a judge rubric scoring (a) separation of close Courses and (b) Class 11-12 relatability;
     - **one command that must pass before any deploy.**
   - Trip responses feed it afterwards.
10. **Admin sign-in uses option B.**
    - Supabase only allows template edits with custom SMTP, so the default email sends a **sign-in link**, not a code.
    - Codex changes the admin page to accept that link (implicit-flow hash: clear the URL with `replaceState`, never log tokens), then require the TOTP authenticator as now.
    - Set the Supabase Site URL / redirect to the demo address `/admin`.
    - This needs a security review.
11. **QR code.** Claude Haiku 5.5 makes one digital QR image for `https://bvm-skill-compass-demo-2-0.netlify.app`, with the BVM logo in the centre and "Scan to find the course that fits you" underneath. The owner shows it on a phone.
12. **Tickets in scope:**
    - the 900-999 test-School helper in one place;
    - `INR_PER_USD` changed from 90 to 100.

    **After the trip:** #27, #26, #19, and the question redesign.
13. **Roles.** Codex Sol implements. Claude Sonnet 5.5 reviews. Claude Haiku 5.5 does high-volume, repetitive work. Claude Opus coordinates and researches. The owner does the final click-through.

## Still open (not blocking)

- The owner should confirm the paid key belongs to a **college-owned** Google Cloud project (W3), with a budget alert set.
- The key goes in `compass-merge/local/.env` (`GEMINI_API_KEY`), and on Netlify with `AI_MODE=ai` and `GEMINI_KEY_TIER=college_paid` (Functions scope only).
- Earlier, the hosted AI showed `invalid_output` on generation. Diagnose it with sanitised provider errors before trusting the AI.
