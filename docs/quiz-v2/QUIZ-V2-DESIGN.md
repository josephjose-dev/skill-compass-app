# Skill Compass quiz v2: question set and scoring (for owner review)

_Status: **APPROVED** by the owner 2026-09-26 (wording OK; eligibility to be verified from official sources in HANDOFF-11). Author: architect, 2026-09-26. Decision record: [ADR-0002](../adr/0002-quiz-v2-shortlist-then-tiebreak.md)._

## Why change
An audit of v1 ([audit-v1.js](audit-v1.js), run 2026-09-26) found five problems:

1. **Ineligible recommendations.** 44% of Commerce and Humanities students get a Science-only course, such as MBBS, in their top 3.
2. **Clusters it can't separate.** The doctor, physiotherapy, nutrition and nursing profiles are 87–95% alike. So are BBA, Sports, Aviation and Hotel Management.
3. **An AI trigger that fires for everyone.** Scores bunch so tightly that 25 of 28 clear-cut students fall within the 15-point "ambiguous" band.
4. **Accidental bias.** Biotechnology appears in no scenario, so its score is never diluted and it wins far more than its share.
5. **Questions that don't discriminate.** Logic, detail and curiosity count toward 13–14 courses each. Two scenarios repeat each other, and one option bundles unrelated careers together.

v1 asks 28 questions. v2 asks **13–15 (average 13.9)**.

## Flow (3 steps)

| Step | What | Taps |
|---|---|---|
| 0 | Plus Two subjects: removes courses the student can't join | 1 |
| 1 | "What would you enjoy doing?": 10 activity ratings; finds the student's field | 10 |
| 2 | Two tie-breaker questions for the student's top field (a second field's two are added when it scores within 10 points) | 2–4 |

The district and "how did you hear about us" questions stay as they are (optional, analytics only). The honesty pause screen stays before step 1.

## Step 0: eligibility
**"Which subjects did you take in Plus Two?"** (one choice)
- Biology **and** Maths
- Biology, without Maths
- Maths or Computer Science, without Biology
- Commerce
- Humanities

A course that needs subjects the student didn't take is **removed**, not penalised. The provisional rules are below; **each rule must be confirmed against an official source before launch** (HANDOFF task):

| Needs | Courses |
|---|---|
| Biology | MBBS/BDS, Nursing, Physiotherapy, Clinical Nutrition, Biotechnology |
| Maths | B.Tech core, AI & Data Science, B.Arch, Physics/Maths, Nautical/Marine |
| Any Science stream | B.Pharm, Cyber Forensics |
| Maths or Commerce | BCA, Statistics, FinTech |
| Open to all | the other 15 |

## Step 1: activity ratings
**"How much would you enjoy doing this?"** Scale: *Not for me · Maybe · Like it · Love it*. Each item names **one** activity, in everyday words.

| # | Item | ID |
|---|---|---|
| 1 | Writing code or building an app or website | `code` |
| 2 | Solving maths problems or finding patterns in numbers and data | `data` |
| 3 | Learning how the human body and living things work | `body` |
| 4 | Taking care of people who are sick or injured | `care` |
| 5 | Listening to someone's problems and helping them feel better | `listen` |
| 6 | Drawing, designing, or editing photos and videos | `visual` |
| 7 | Leading a team or organising an event | `lead` |
| 8 | Planning how a business can make money | `money` |
| 9 | Reading, debating, or writing about society, law or politics | `debate` |
| 10 | Building, fixing, or taking apart machines and gadgets | `build` |
| 11 | Keeping accounts, checking bills or managing a budget | `acct` |
| 12 | Welcoming guests, or planning events and travel | `host` |
| 13 | Playing, coaching or organising sports | `sport` |
| 14 | Doing experiments in a lab with samples and microscopes | `lab` |

Self-rated **skills are dropped**. In v1 nearly every student rates themselves high on logic, detail and curiosity, so those items don't separate anyone. What a student enjoys is a steadier signal at this age (see ADR-0002).

## Step 2: tie-breakers (one choice each)
Only the student's top field is shown (plus a second field if it is close). Every option points at a **specific** course.

**Health**
- **H1. Which would you want to do every day?**
  - Work out what's wrong with a patient and treat it → MBBS/BDS
  - Look after patients on a hospital ward, day and night → Nursing
  - Help people move again after an injury or stroke → Physiotherapy
  - Plan diets that prevent and manage illness → Clinical Nutrition
  - Find out how medicines are made and how they work → B.Pharm
  - Research cells, genes and microbes in a lab → Biotechnology
- **H2. How do you feel about blood, injuries and long hospital shifts?**
  - That's where I want to be → MBBS, Nursing (+Physio)
  - Fine sometimes, but I'd prefer a clinic or lab → Nutrition (+Pharm, Biotech, Physio)
  - I'd rather avoid it → B.Pharm, Biotechnology (+Nutrition)

**Tech & science**
- **T1. Which project would you pick?**
  - Build an app that people use every day → BCA
  - Teach a computer to recognise faces or predict results → AI & Data Science
  - Trace a hacker and recover deleted evidence → Cyber Forensics
  - Design a robot, an engine or an electric vehicle → B.Tech core
  - Find out what the numbers really say in a survey or in cricket stats → Statistics
  - Work out how the universe works through physics or pure maths → Physics/Maths
  - Navigate and run a ship at sea → Nautical/Marine
- **T2. Where would you rather work?**
  - At a desk, building software → BCA (+AI, Cyber)
  - In a workshop with real machines → B.Tech core (+Marine)
  - On data and research problems → AI, Statistics, Physics/Maths
  - On the move: travelling, at sea or on site → Marine (+B.Tech core)

**Creative & design**
- **C1. What would you rather make?**
  - Animated characters and visual effects → Animation & VFX
  - A short film, ad or photo story → Visual Communication
  - An app screen that's easy to use → UI/UX Design
  - A building or a room layout → B.Arch
  - A clothing collection → Fashion Design
- **C2. What matters most to you in your work?**
  - Telling a story people feel → VisCom (+VFX)
  - Making something useful and easy to use → UI/UX (+B.Arch)
  - Making something beautiful to wear or live in → Fashion, B.Arch
  - The technical craft: 3D, lighting, software → VFX (+UI/UX)

**Business & commerce**
- **B1. In a business, which job is yours?**
  - Run it and grow it → BBA
  - Manage the accounts and taxes → B.Com
  - Handle the money tech: payments, investing, banking apps → FinTech
  - Look after guests, food and events → Hotel Management
  - Make sure goods and flights move on time → Aviation & Logistics
  - Run a sports team or a tournament → Sports Management
- **B2. Which sounds like a good day?**
  - Meetings, plans and decisions → BBA (+Sports, Aviation)
  - Spreadsheets, with every number exactly right → B.Com, FinTech
  - On my feet with customers and guests → Hotel Management (+Aviation, Sports)
  - At a stadium, an event or an airport → Sports, Aviation

**People & society**
- **S1. Which problem would you want to work on?**
  - Why people think and feel the way they do → Psychology
  - Supporting families and communities through hard times → BSW
  - Defending someone's rights in court → Law
  - Making government policies that work for everyone → Public Administration / Civil Services track
- **S2. How would you rather help?**
  - One person at a time, in private conversations → Psychology (+BSW)
  - Out in the community → BSW (+Civil Services)
  - By arguing and writing a strong case → Law (+Civil Services)
  - By studying data and writing reports that change decisions → Civil Services (+Psychology)

Options appear in a **random order** for each student, so earlier options aren't favoured.

**Field-picker (added 2026-09-26 after the HANDOFF-11 review).** If three or more fields are within 10 points of the top, the student is asked one extra question first: "Which of these areas interests you most?". It lists only those fields: Technology, science and engineering / Health and medicine / Art, design and media / Business, money and management / People, society and law. Only the chosen field's two tie-breakers follow.

## Scoring
- `base(course)` is the step-1 match. Each course has its own weights over the 10 items, normalised so **every course has the same maximum** (this fixes v1's dilution bias). Weights are in [prototype-v2.js](prototype-v2.js).
- `tie(course)` is the step-2 points divided by that course's maximum possible. For fields that weren't asked, `tie = base`, so they aren't penalised for questions they never saw.
- **Score = 60% base + 40% tie**, shown as a percentage. The results show the top 3 eligible courses.
- **AI note trigger:** start at a top-1 minus top-2 spread of **≤ 5 points**. In the prototype, clear-cut students have spreads of 20–45. Tune the threshold from pilot data, as rule P4 requires.

## Prototype results (2026-09-26, [prototype-v2.js](prototype-v2.js))

| Check | v1 | v2 | Target |
|---|---|---|---|
| Clear-cut student → right course 1st | 22/28 | **28/28** | ≥ 26/28 |
| Right course in top 3 | 27/28 | **28/28** | 28/28 |
| Top 3 with noisy answers, mean / worst course | 96% / 36% | **97% / 89%** | ≥ 90% / ≥ 85% |
| Ineligible course in top 3 | 44% | **0%** | 0% |
| Fairness: most- vs least-favoured course (random answers) | 9.8× (raw) | **2.5×** | ≤ 3× |
| Questions per student | 28 | **13–15** | fewer |

**Limits of this evidence:** the 28 test students were written by the architect. That shows the quiz is internally consistent, not that it is valid for real students. Real validation needs:
1. A **pilot** with real students (anonymous).
2. One closing question: "Did your top result feel right?" (Yes / Partly / No).
3. Ideally, a school counsellor independently rating 20–30 pilot profiles and comparing the ratings with the quiz.

## What changes for the rest of the system
- **Data model:** a new response shape (subjects, 10 ratings, tie answers). v1 rows are kept but marked `quiz_version = 1` and analysed separately.
- **AI note (HANDOFF-08):** the payload changes to the step-1 and step-2 answers. The prompt structure stays the same.
- **Catalog:** new fields for eligibility (with sources), field, step-1 weights and tie-break options. The old interest, skill and scenario weights are removed.

## v2.1: Stream-Specific Questions & Early Eligibility (HANDOFF-13, 2026-09-27)
- **Early Eligibility:** As soon as a student picks their Plus Two subject group on Screen 0, only eligible degrees are considered. The UI displays `"N degrees are open to you with these subjects. We'll only ask about those."` (`aria-live="polite"`).
- **Stream-Specific 10 Activities:** Every stream answers exactly 10 relevant activities:
  - `Commerce`: drops `body` & `build`; adds `acct` ("Keeping accounts, checking bills or managing a budget") & `host` ("Welcoming guests, or planning events and travel").
  - `Humanities`: drops `body` & `build`; adds `sport` ("Playing, coaching or organising sports") & `host`.
  - `Biology without Maths`: drops `build`; adds `lab` ("Doing experiments in a lab with samples and microscopes").
  - `Bio-Maths` and `Maths`: retain the baseline 10 activities (`code`, `data`, `body`, `care`, `listen`, `visual`, `lead`, `money`, `debate`, `build`).
- **Filtered Tie-Breakers:** Tie options display only if they carry weight for an eligible course; questions with $< 2$ options are omitted; fields with $< 2$ eligible courses are never asked.
- **Fairness & Lever 3(a):** Single-course fields join closest tie-breaks (`bpharm` in `math` joins `tech`; `cyber` in `bio` joins `health`). Combined with tuned weights for `acct`, `host`, and `lab`, achieves a fairness max/min ratio of **$2.790\times$** ($\le 3.0\times$ gate) while maintaining $28/28$ clean accuracy and $97.8\%$ noisy retention.

## v2.2: Per-Stream Question Sets & Clean Architecture (HANDOFF-14, 2026-09-28)
- **Dedicated 10 Activities per Stream:** Instead of swaps on a general list, Humanities, Commerce, Biology (without Maths), Maths/CS, and Biology & Maths each have dedicated 10 activities (40 new activity IDs + original 10 for bio_math) designed around open courses.
- **Equal Evidence Rule:** Every eligible course is measured by exactly one primary activity (weight 3) and one supporting activity (weight 2) in every stream. This guarantees fairness without synthetic or allied links.
- **Cleaned v2.1 Shortcuts:** Removed temporary activities (`acct`, `host`, `sport`, `lab`) and the psychology shortcut (`psych.activityW.host = 1`).
- **Data-Driven Field Joins:** Single-course joins (`bpharm` in `math` joining `tech`; `cyber` in `bio` joining `health`) moved to catalog data (`FIELD_JOINS` and `JOIN_OPTIONS`).
- **Dynamic tieMax Bug Fix:** `tieMax` is computed per subject group based on visible options, eliminating the unreachable denominator for Cyber in Bio (fixed from 4 to 3).
- **Storage:** Single `activities_json` column stores ratings across all 50 activities without expanding table columns.
- **Results:** 100/100 top-1 & top-3 clean accuracy across all 100 stream-and-course combinations, 98.4% noisy top-3 mean, 2.11x fairness ratio, 0 ineligible courses in top 3.

