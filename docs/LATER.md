# Later: owner-requested features that are not in the 2026-10-16 pilot

One page so nothing the owner asked for gets lost. Each row names the spec that records it. Move a row to a ticket only when the owner says so.

| Feature | Why not now | What unlocks it | Recorded in |
|---|---|---|---|
| Teacher / school login to look up a school's reports | Privacy: a school-wide lookup of minors' reports needs its own design | Scaling beyond the pilot schools | #17 Out of Scope |
| AI guide chat, and a two-tier product. **Owner decision 2026-10-11: both tiers are sold to Schools only, never to students or parents.** Basic = verified result and take-home PDF per student (starting price ₹99 per student, minimum per batch). Premium = the upgrade a School can choose: class-level insight from the Overview, a debrief with the career teacher, and later the AI chat (starting price ₹2,000-5,000 per batch on top of Basic). All prices are untested; ask principals during the pilot. Market notes: `docs/research/positioning-2026-10-11.md` | No human counsellor exists; the pilot only measures interest | The yes/maybe/no counts per School from the feedback card; principals' answers on price; a new ADR | #17 Further Notes |
| Nearest-college sorting (colleges of the chosen Course, nearest district first) | Needs a sourced Kerala college list with districts; sorting is computed in code, never by Gemini, and never reorders Courses | A researched, verified college directory | #17 Out of Scope |
| Share link to a result | Anyone with the link could read a minor's answers | A privacy design (expiry, hidden written answers) | #17 Out of Scope |
| Course lengths in the note (shorter-route mention) | Needs official sourcing first | Ticket #19 merged and owner-approved wording | #17 (21-R) |
| The 10 Courses kept by HANDOFF-23B | Not in `catalog.js` yet | A catalog-growth handoff | HANDOFF-23B review |
| Per-School watermark removal | Cut-list item 1; the line is fixed for the pilot | A paying School asks | `docs/PLAN-PILOT-2026-10-16.md` §6 |
| Idempotent spend ledger (recovery after a storage timeout) | A pilot-sized limit, fails closed | A pre-scale storage ticket | `handoffs/QUESTIONS.md` Q-017 |
| Raise the 30-per-IP-per-minute limit, or key it per School | Classroom NAT shares one IP | Before any full-class rollout | `INVENTORY.md` |
| Reason-claim recovery (TTL or sweep for a stranded `reasoning:<uuid>` claim) | Owner accepted the residual risk for the pilot (Q-019) | Before scaling past the pilot | `handoffs/QUESTIONS.md` Q-019 |
| Full-class load proof: 50 concurrent spend reservations and a 200-request burst all succeed (both timed out on DEV; no overspend) | The pilot is 3-6 students per School; #10 re-scoped to about 10 concurrent (owner, Q-024) | Before any full-class rollout, together with the per-IP limit raise (Q-016) | `handoffs/QUESTIONS.md` Q-024 |
- **BSW 'helping people' recheck (#33, skipped 2026-10-12):** recheck BSW #1 rate with real pilot data; on the 15 personas it was #1 for 2/15 vs 1/15 expected.
- **Course scope and salary as a factor (owner, 2026-10-13):** the owner prefers higher-scope, higher-salary Courses when the fit is equal. Needs sourced outlook/salary data per Course (verifiedOn + source, P2), then an ADR on how, or whether, it enters the ranking or only the report. Not re-weighting toward BVM.
- **AI-off personalised section scores nothing (#36 click-through, 2026-10-13):** decide whether the fallback section's explicit course picks should count (needs an ADR and an eval:gate rerun; P2).
- **Tie-breaker T3/T4 options for Commerce (#36 click-through):** add a business-side option and student-world wording ('Where would you rather work?' is adult framing).
- **AI-off note template (#36 click-through):** do not claim the top-rated Activities 'matched' #1 unless they support it.
