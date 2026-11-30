# ADR-0010: "What you're good at" comes from the student's own Strongest subjects, not marks or an aptitude test

- Status: Accepted (owner, 2026-10-13).
- Date: 2026-10-13

The government K-DAT measures aptitude with six timed tests (about 2 hours). The owner wants Skill Compass to combine "what you're good at" with "what you enjoy", while staying short. A quick home-made aptitude test would mislabel students, and asking for marks makes some students uncomfortable. So the student picks up to two **Strongest subjects** from their group's subjects (or types another), plus the subject they would genuinely enjoy studying more. The quiz states up front that answers are anonymous.

Strongest subjects feed the AI the same way Written answers do. With the AI off, they give a small, equal boost to Courses built on that subject, capped below the value of one multiple-choice pick, and they never block a Course the student loves ("fear is not dislike"). The persona gate is rerun before this goes live.

## Considered options
- A home-made timed aptitude test: rejected, because it is unvalidated and would mislabel students.
- Class 10 marks bands: rejected by the owner. Students may not want to share them, and self-knowledge is a good enough signal.
