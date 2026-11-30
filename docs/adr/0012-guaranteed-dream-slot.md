# ADR-0012: An eligible, AI-validated Dream Course is guaranteed a top-3 slot, with no "Your dream" label

- Status: Accepted (owner, 2026-10-26 grill; written 2026-10-29).
- Date: 2026-10-29

After Section 1 the student may write their **Dream** in their own words (not a pick list). The owner wants it to count heavily, but a large score weight can still lose to other answers and leave the student wondering why their dream vanished. So when the AI maps the Dream to a Course, the server validates the Course ID and the quoted evidence (P4), and the Course is eligible for the student's subjects and allowed by their Stream fit (ADR-0011), that Course takes a guaranteed place in the top 3. The other places come from normal scoring.

The result never says "Your dream". Instead the Counsellor note quotes the student's own choices and words to justify each Course, so the reasoning is visible without a label that could feel like a promise.

## Consequences
- When the Dream clashes with the Subject group or is not eligible, the AI talks it through in at most 2 questions, then suggests the most similar eligible Courses. No guaranteed slot is given to an ineligible Course.
- No AI (failure, timeout, spend cap or AI-off) means no Dream slot: the tree result stands alone as the fallback.
- This is a re-ranking for the student's own stated wish, never for BVM. If the Dream Course has a BVM Offering, the Spotlight follows the usual top-3 rule and nothing more.

## Considered options
- A very high score weight (the owner's first idea): rejected, because it can still lose and is hard to explain.
- Labelling the slot "Your dream": rejected by the owner.
