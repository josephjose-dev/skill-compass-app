# Skill Compass

A course finder for 12th-grade students in India. A student answers questions about daily activities and is matched to undergraduate courses; BVM Holy Cross College is shown only when it really offers the matched course.

## Language

### Students and their choices

**Subject group**:
The set of Plus Two subjects a student studied, picked in one tap from a common combination (for example Bio-Maths, Computer Science, Commerce with Maths) or ticked subject by subject when theirs is not listed. Its subjects decide which Courses are open to them.
_Avoid_: Stream (kept only as a compatibility field in the payload)

**Field**:
One of the five broad areas a student's activity ratings point to (tech, health, creative, business, society). Fields narrow the choice before the follow-up questions.
_Avoid_: Interest area, career area

**Activity**:
One of 10 plain-language everyday tasks a student rates from 0 to 3 (Not for me, Maybe, Like it, Love it). The ratings are what point a student to a Field.
_Avoid_: Skill, interest rating, question

**Tie-breaker**:
A forced-choice question, shown after the Activity ratings, where each option points to one Course.
_Avoid_: Scenario, dilemma

**Strongest subject**:
A school subject the student says they do best in, chosen by the student rather than taken from marks. It is the quiz's measure of "what you're good at", alongside the Activities that measure what they enjoy.
_Avoid_: Marks, aptitude score, grade

**Field pick**:
The Field a student chooses when three or more Fields score close together.
_Avoid_: Interest area

**Stream fit**:
The student's own answer, right after choosing their Subject group, to whether they enjoy those subjects and want a career that uses them: Yes, Partly or No. It decides the route and how far the results may stray from the Subject group. ("Stream" is kept here because it is the student's word.)
_Avoid_: Stream liking, satisfaction

**Deep-dive route**:
The questions and results for a student whose Stream fit is Yes (only Courses built on their Subject group) or Partly (those plus close neighbours). It finds which branch of their own subjects suits them.
_Avoid_: Stream mode, core path

**Explore route**:
The questions and results for a student whose Stream fit is No. Any Course their Subject group can enter may be matched, based on what they like doing.
_Avoid_: Open mode, switch path

**Dream**:
An optional Written answer naming the job or life the student hopes for. The Personalised section asks about it and, when it clashes with the Subject group, talks it through with the student before the result. Students without one skip it.
_Avoid_: Goal picker, dream career list

### Courses and BVM

**Course**:
One of the national undergraduate degree types in the catalog that a student is matched against. The catalog started with 28 and can grow. A Course exists whether or not BVM teaches it.
_Avoid_: Degree, track

**Programme**:
A degree that BVM Holy Cross College actually runs, as recorded in the BVM knowledge base.
_Avoid_: Course (for BVM's own degrees)

**Offering**:
A Programme linked to the Course it satisfies. A Spotlight appears only for a top-3 Course that has at least one Offering.
_Avoid_: Allied course, bridge, counselling track

**Spotlight**:
The card that presents a BVM Offering for a Course in the student's top 3. There is one per such Course, labelled with its rank; if no top-3 Course has an Offering there is none.
_Avoid_: Featured card, promotion, placement

**Match type**:
The label on a Response: `DIRECT_BVM_MATCH` when the #1 Course has an Offering, otherwise `NATIONAL_MATCH`. It describes the best fit only, not the rest of the top 3. There are no other values.
_Avoid_: Warm, allied, bridge

**Growing demand**:
A label on a Course backed by a dated, quoted claim (2023 or later) from an allowed publisher. Only such a claim counts. It can break a near-tie between two Courses that fit the student about equally, never more.
_Avoid_: Trending, hot course, high scope (without a source)

**Nearby college**:
Any college, BVM included, that offers one of the student's top-3 Courses, listed under that Course by distance. It never changes which Courses are in the top 3. BVM appears here only when it really is near and offers the Course, and it looks the same as every other college.
_Avoid_: Partner college, featured college, Spotlight (Spotlight is BVM-only)

**Pathway**:
A sourced, documented route into a Course from another one (for example B.Com to BCA after year 1 under MG University rules). It is information for the student, not a recommendation.
_Avoid_: Bridge, crossover (as a recommendation)

### Results

**Match score**:
The percentage shown to the student for a Course (0 to 100), relative to the best possible score for that Course.
_Avoid_: Pct, rating, raw score

**Spread**:
The gap in Match score between the top two Courses.

**Ambiguous result**:
A result whose Spread is 5 points or less.
_Avoid_: Tie, close call

**Counsellor note**:
A short, neutral, personalised explanation of a student's top Courses, given on every result. For each Course it quotes the student's own choices and Written answers (their Dream included) that led to it, and it ends with an overall reading of their answers. It never names a college. (Code identifiers keep the spelling `counselor`.)
_Avoid_: AI note, AI counselor note, reasoning pass

**AI pick**:
The one Course in a student's top 3 that got there because of their own Written answers. It is shown with the label "Based on what you wrote" and a quote of their words. A student has at most one.
_Avoid_: Override (in student-facing text), AI recommendation

### Personalised section

**Personalised section**:
The last section of the quiz, written for one student from their earlier answers. It has multiple-choice questions and 2–3 written questions.
_Avoid_: AI section, dynamic section

**Written answer**:
Anything a student types in their own words: the text behind an "Other" option, or the answer to a written question.
_Avoid_: Free text, open answer

**Honesty label**:
The judgement on one Written answer: genuine, vague, troll, contradicts_mcq or injection. Only a genuine Written answer can carry extra weight or support an AI pick.
_Avoid_: Quality score, flag

**Fallback bank**:
The ready-made questions a student gets in place of a Personalised section when it can't be written in time.
_Avoid_: Static questions, backup questions

### Stored records

**Historical Report ID (original #10 proof)**:
A server-generated Response label, `SC-<School code or WEB>-<4 Crockford-base32 characters>`.
Its suffix has only 20 bits; it is never a bearer secret or proof of ownership.
Retrieving answers or sharing a report requires separate authorization or an unguessable token.

**Historical School code (original #10 proof)**:
A configured uppercase identifier of 3–16 letters, digits or hyphens that joins a
journey to its School. `WEB` means the web journey; `TEST-` codes force stored Source `staff_test`.
It is metadata, not a password. School names stay out of analysis exports.

**Historical School mode (original #10 proof)**:
The anonymous quiz journey stored through server Functions in Supabase, with no
student contact fields accepted. A School code may select School configuration;
omitting it selects `WEB`. It uses separate Report and Contact consent if a future
approved contact flow is offered; School mode itself collects neither.

**Source**:
The provenance of a Response: `real`, `synthetic`, `staff_test` or `dry_run`.
Only exact `SUPABASE_ENV=DEV` permits all four input values; other environments
accept `real`/`dry_run`, then force accepted School numbers 900–999 to `staff_test`.
Historical #10 fixtures used `TEST-` codes before the HANDOFF-21 numeric contract.
Admin lists default to `real`; including test Sources marks the result as test data.

**Export bundle**:
The audited analysis ZIP containing `responses.jsonl`, `responses.csv`,
`question_sets.json`, `summary.html` and `manifest.json`. It removes contact fields
and School names and suppresses summary groups smaller than ten. It differs from
an operational backup, which copies every table privately for recovery.

**Response**:
The anonymous record created for every student who finishes the quiz. It holds results and answers and no contact details.
_Avoid_: Submission (for the stored record), lead

**School number**:
The three-digit number that identifies a pilot School, used in its link and at the end of every Report ID from it.
_Avoid_: School name in links, UDISE code

**Report ID**:
The all-digit reference given to a Response: our running Student number at that School, then the School number (for example `0007-101`). It never contains a roll or admission number.
_Avoid_: Student ID, roll number

**School mode**:
How the quiz runs when opened through a School's link: no Spotlight, no contact form. During the pilot it is the only mode.
_Avoid_: Pilot mode, offline mode

**Contact**:
A record of a student's name and phone, created only when they give Report consent.
_Avoid_: Lead

**Lead**:
A Contact whose owner also gave Contact consent. Only Leads may be followed up by admissions.
_Avoid_: Contact (when Contact consent is not given), prospect

**Report consent**:
The student's separate, unticked choice to have their report sent to their WhatsApp number. It is the only thing that allows a name and phone to be stored.
_Avoid_: Consent A

**Contact consent**:
The student's separate, unticked choice to let BVM admissions contact them about courses. Never bundled with Report consent.
_Avoid_: Consent B
