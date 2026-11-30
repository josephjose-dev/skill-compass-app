# ADR-0013: The Subject group is a set of subjects, not one of 5 fixed groups

- Status: Accepted (owner, 2026-10-26 grill; written 2026-10-29).
- Date: 2026-10-29

Kerala Plus Two students come in mixtures the 5 fixed groups could not express (Physics, Chemistry and Computer Science without Maths; Humanities with Maths; Commerce with Computer Applications), and the owner found the mapping confusing. Eligibility depends on actual subjects (Q-027: BCA needs Computer Science or Maths, B.Pharm needs Biology or Maths, Engineering needs Physics and Maths). So the **Subject group** becomes the set of subjects the student studied. The student picks it in one tap from common combinations (Bio-Maths, Computer Science, Biology without Maths, Commerce with Maths, Commerce with Computer Applications, Humanities), and ticks subjects one by one only when theirs is not listed. Eligibility and the Stream fit lists (ADR-0011) are computed from the subjects.

The old stream value stays in the payload as a compatibility field only, so stored Responses and the admin keep working.

## Considered options
- Keep the 5 groups and add a Maths question: rejected, because it still mislabels mixtures and grew a pile of special cases.
- Ticking subjects only: rejected, because it is slower and the owner worried it would make the first screen hard; one tap covers most students.
