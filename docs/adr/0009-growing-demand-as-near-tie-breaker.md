# ADR-0009: Growing demand breaks near-ties only, and only with sourced evidence

- Status: Accepted (owner, 2026-10-13). Narrows P2 ("the ranking is never re-weighted").
- Date: 2026-10-13

The owner wants trending, high-scope Courses preferred when the fit is equal ("we want the best for the student"). A Course counts as having **Growing demand** only when it has a dated, quoted claim (2023 or later) from an allowed publisher: government, regulator or recognised industry body, the same standard as HANDOFF-23B. Unsourced trend claims are never used.

Growing demand may reorder two Courses **only when their Match scores are within about 5 percentage points**. It never lifts a weaker fit above a clearly stronger one. The student sees the label with its source and year. This applies the same way to every Course; it is not a BVM preference, and the BVM-flip neutrality check must still pass with it switched on.

## Considered options
- Weighting all Courses by demand: rejected. It would push students toward popular Courses regardless of fit, against P2.
- Showing the label without any ranking effect: possible, but the owner wants equal fits resolved toward better prospects. The near-tie rule is the narrowest form of that.
