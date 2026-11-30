# Owner summary

These trees are draft conversations: a student's choice opens the next question.
Explore is for students who want to look beyond their school subjects.
Deep-dive is for students who enjoy all or some of their subjects and want to look closer.
Each route asks six questions about what they would choose, enjoy or feel comfortable trying.
There are no right answers, and students need no previous experience of these activities.
They can also write their own answer or choose Unsure.

For a first read, try **Biology–Maths Explore**, then **Commerce with Maths Deep-dive**.
The first shows a wide range of choices; the second shows choices closer to school subjects.
Across routes, the questions ask about tasks, results that matter, comfortable roles,
something new worth trying with help, and everyday activities. The wording varies along a path.

**One student's Biology–Maths Explore path**

1. Question: Your class is planning a display about life, tools and everyday choices. Which topic would you choose?
   Picked: “Care and living things”
   Leads to the next question below.

2. Question: For a class activity about care and living things, what would you choose to do?
   Picked: “Explore how daily care supports someone recovering”
   Leads to the next question below.

3. Question: What would you most like to see come from a project about care and living things?
   Picked: “Someone moving more comfortably”
   Leads to the next question below.

4. Question: Where would you feel most at ease helping with care and living things?
   Picked: “Listening carefully to a description of feeling unwell”
   Leads to the next question below.

5. Question: New to care and living things? Which task would you still like to try with help?
   Picked: “Trying a patient-care role, even if routines take practice”
   Leads to the next question below.

6. Question: At home or in class, thinking about care and living things, which everyday task would you like to try?
   Picked: “Plan a comforting daily routine for an imaginary recovering person”
   Ends these six questions; these choices help suggest Courses to consider.

**Coverage in plain words**

Every Course in the current list that a Biology–Maths student can take is reachable through Explore.
The same is true for Biology without Maths, Computer Science with Maths, and Computer Science without Maths or Biology.
It is also true for Commerce with Maths, with Computer Applications or with neither,
and for Humanities with or without Maths.
Every Deep-dive includes all Courses currently listed as closely or partly connected to that subject combination.
This checks the draft against our existing Course list; admission requirements still need separate confirmation.
The choices are suggestions to review with a counsellor, not a test of ability or a promise of admission.

---

# Draft question trees for owner review

Ticket #62 / HANDOFF-29, fix round 2, 2026-10-29. Local draft only; no runtime wiring.

Every path has six questions. Every question permits a written answer; the walker will supply that box. Unsure follows the listed unscored continuation. Questions describe possible activities, not required prior experiences.

Course links and weights are author hypotheses based on the existing catalog study descriptions, not validated measures of ability. Weight 1 is a weak topic/value/comfort/willingness signal; weight 2 is an activity preference. No college preference is encoded.

Deep-dive covers both Yes and Partly; this shared draft does not implement their later candidate filtering. Extra commerce visual/community options and humanities accounting choices answer the review's explicit requests without changing the #63 fit lists.

## Course key

| ID | Course |
| --- | --- |
| aiml | B.Sc / B.Tech AI & Data Science |
| cyber | B.Sc Cyber Forensics & Ethical Hacking |
| bca | BCA — Software Engineering & Cloud Dev |
| vfx | B.A / B.Sc 3D Animation, VFX & Game Art |
| vc | B.A Visual Communication & Filmmaking |
| bba | BBA — Management, Startups & Operations |
| bcom | B.Com — Corporate Finance & Taxation |
| bsw | BSW — Social Work, Mental Health & CSR |
| nutr | B.Sc Clinical Nutrition & Dietetics |
| bpharm | B.Pharm — Pharmacy & Pharmaceutical Sciences |
| barch | B.Arch — Architecture & Spatial Planning |
| nursing | B.Sc Nursing — Healthcare & Global Migration |
| bpt | BPT — Bachelor of Physiotherapy & Sports Rehab |
| bhm | BHM — Hotel Management & Culinary Arts |
| coreeng | B.Tech — Core Engineering (Robotics / Mech / EV) |
| med | MBBS / BDS — Clinical Medicine & Surgery |
| law | BA LLB / BBA LLB (Corporate & Cyber Law) |
| uiux | B.Des — UI/UX Design & Product Innovation |
| psych | B.A / B.Sc Psychology & Behavioral Health |
| biotech | B.Sc Biotechnology & Genetic Science |
| puresci | B.Sc Physics / Mathematics / Space Tech |
| stats | B.Sc Statistics & Actuarial Science |
| marine | B.Sc Nautical Science / Marine Engineering |
| aviation | BBA in Aviation & Supply Chain Management |
| fashion | B.Des — Fashion Design & Apparel Technology |
| fintech | B.Com FinTech & International Finance (ACCA) |
| civilservices | B.A Economics & Public Administration |
| sports | BBA Sports Management & Entertainment |

## Coverage

Pinned #63 source: commit 6928128a591e8da3c6c7290d1edcc6fbb13161b4, data/research/stream-lists.draft.json. Exact source SHA256: f14a6ad712f735597ae3295808bf8a02f569c03c481cb3066a72a369ed2929ec.

| Combination | Explore eligible/reached | Deep-dive Yes + Partly required/reached |
| --- | --- | --- |
| bio_math | 28/28 | 16/16 |
| cs_math | 23/23 | 12/12 |
| pc_cs | 18/18 | 3/3 |
| bio | 20/20 | 7/7 |
| commerce_maths | 16/16 | 10/10 |
| commerce_ca | 16/16 | 8/8 |
| commerce_plain | 16/16 | 7/7 |
| humanities | 13/13 | 7/7 |
| humanities_maths | 13/13 | 8/8 |

Root choices open a topic, not a permanent gate. Root evidence names at most two examples of the topic. Topic follow-ups contrast concrete tasks, valued outcomes, comfort, willingness despite uncertainty and everyday activities. Unsure at a multi-topic root opens a cross-topic sampler.

## bio_math / deep_dive

Start: bio_math_d_root.

Yes: med, nursing, bpt, nutr, bpharm, biotech, coreeng, puresci, aiml, stats, bca, cyber.
Partly: med, nursing, bpt, nutr, bpharm, biotech, coreeng, puresci, aiml, stats, marine, psych, bca, cyber, barch, fintech.

### bio_math_d_root (interest)

Your class is planning a display about life, tools and everyday choices. Which topic would you choose?

- Care and recovery — Course evidence: med: 1, nursing: 1; next: bio_math_d_branch0_work_style.
- Living things, food and medicines — Course evidence: biotech: 1, bpharm: 1; next: bio_math_d_branch1_work_style.
- Machines, science and spaces — Course evidence: coreeng: 1, puresci: 1; next: bio_math_d_branch2_work_style.
- Programs, patterns and payments — Course evidence: bca: 1, aiml: 1; next: bio_math_d_branch3_work_style.

Unsure → bio_math_d_sampler_work_style. Written answer allowed. Board: both.

### bio_math_d_branch0_work_style (work_style)

For a class activity about care and recovery, what would you choose to do?

- Explore how a doctor uses symptoms to understand an illness — Course evidence: med: 2; next: bio_math_d_branch0_values.
- Explore how daily care supports someone recovering — Course evidence: nursing: 2; next: bio_math_d_branch0_values.
- Explore how movement exercises support recovery — Course evidence: bpt: 2; next: bio_math_d_branch0_values.
- Explore why people respond differently to a situation — Course evidence: psych: 2; next: bio_math_d_branch0_values.

Unsure → bio_math_d_branch0_values. Written answer allowed. Board: both.

### bio_math_d_branch0_values (values)

What would you most like to see come from a project about care and recovery?

- Someone moving more comfortably — Course evidence: bpt: 1; next: bio_math_d_branch0_strength.
- A better understanding of people's thoughts and feelings — Course evidence: psych: 1; next: bio_math_d_branch0_strength.
- People understanding what is happening in their bodies — Course evidence: med: 1; next: bio_math_d_branch0_strength.
- Someone feeling supported through daily care — Course evidence: nursing: 1; next: bio_math_d_branch0_strength.

Unsure → bio_math_d_branch0_strength. Written answer allowed. Board: both.

### bio_math_d_branch0_strength (strength)

Where would you feel most at ease helping with care and recovery?

- Listening carefully to a description of feeling unwell — Course evidence: med: 1; next: bio_math_d_branch0_doubt.
- Noticing what would make a recovering person comfortable — Course evidence: nursing: 1; next: bio_math_d_branch0_doubt.
- Patiently guiding someone through gentle movements — Course evidence: bpt: 1; next: bio_math_d_branch0_doubt.
- Noticing different reactions without judging them — Course evidence: psych: 1; next: bio_math_d_branch0_doubt.

Unsure → bio_math_d_branch0_doubt. Written answer allowed. Board: both.

### bio_math_d_branch0_doubt (doubt)

New to care and recovery? Which task would you still like to try with help?

- Exploring recovery exercises, even if progress is gradual — Course evidence: bpt: 1; next: bio_math_d_branch0_lived_experience.
- Exploring behaviour, even if there is no simple explanation — Course evidence: psych: 1; next: bio_math_d_branch0_lived_experience.
- Learning about illness, even when the details feel unfamiliar — Course evidence: med: 1; next: bio_math_d_branch0_lived_experience.
- Trying a patient-care role, even if routines take practice — Course evidence: nursing: 1; next: bio_math_d_branch0_lived_experience.

Unsure → bio_math_d_branch0_lived_experience. Written answer allowed. Board: both.

### bio_math_d_branch0_lived_experience (lived_experience)

At home or in class, thinking about care and recovery, which everyday task would you like to try?

- Plan a comforting daily routine for an imaginary recovering person — Course evidence: nursing: 2; next: stop.
- Compare drawings of how joints move during everyday activities — Course evidence: bpt: 2; next: stop.
- Compare fictional characters' reactions to the same everyday event — Course evidence: psych: 2; next: stop.
- Read a simple story about how a doctor finds out why someone feels unwell — Course evidence: med: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### bio_math_d_branch1_work_style (work_style)

For a class activity about living things, food and medicines, what would you choose to do?

- Explore how living cells can be studied — Course evidence: biotech: 2; next: bio_math_d_branch1_values.
- Explore how medicines are prepared and checked — Course evidence: bpharm: 2; next: bio_math_d_branch1_values.
- Explore how meals can meet different people's food needs — Course evidence: nutr: 2; next: bio_math_d_branch1_values.

Unsure → bio_math_d_branch1_values. Written answer allowed. Board: both.

### bio_math_d_branch1_values (values)

What would you most like to see come from a project about living things, food and medicines?

- A meal plan that gives someone the food their body needs — Course evidence: nutr: 1; next: bio_math_d_branch1_strength.
- A clearer understanding of living things — Course evidence: biotech: 1; next: bio_math_d_branch1_strength.
- Medicines being prepared with careful checks — Course evidence: bpharm: 1; next: bio_math_d_branch1_strength.

Unsure → bio_math_d_branch1_strength. Written answer allowed. Board: both.

### bio_math_d_branch1_strength (strength)

Where would you feel most at ease helping with living things, food and medicines?

- Following steps carefully when comparing example labels — Course evidence: bpharm: 1; next: bio_math_d_branch1_doubt.
- Organising a sample menu around different food needs — Course evidence: nutr: 1; next: bio_math_d_branch1_doubt.
- Recording changes in a simple plant observation — Course evidence: biotech: 1; next: bio_math_d_branch1_doubt.

Unsure → bio_math_d_branch1_doubt. Written answer allowed. Board: both.

### bio_math_d_branch1_doubt (doubt)

New to living things, food and medicines? Which task would you still like to try with help?

- Exploring living cells, even if observations need repeating — Course evidence: biotech: 1; next: bio_math_d_branch1_lived_experience.
- Exploring how medicines are prepared, even if careful steps take practice — Course evidence: bpharm: 1; next: bio_math_d_branch1_lived_experience.
- Exploring healthy meals, even if planning them is new to me — Course evidence: nutr: 1; next: bio_math_d_branch1_lived_experience.

Unsure → bio_math_d_branch1_lived_experience. Written answer allowed. Board: both.

### bio_math_d_branch1_lived_experience (lived_experience)

At home or in class, thinking about living things, food and medicines, which everyday task would you like to try?

- Organise fictional medicine labels by storage instructions — Course evidence: bpharm: 2; next: stop.
- Compare sample menus for different everyday food needs — Course evidence: nutr: 2; next: stop.
- Keep an observation diary about a plant or seed — Course evidence: biotech: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### bio_math_d_branch2_work_style (work_style)

For a class activity about machines, science and spaces, what would you choose to do?

- Explore how a useful device could work — Course evidence: coreeng: 2; next: bio_math_d_branch2_values.
- Explore why a physical pattern happens — Course evidence: puresci: 2; next: bio_math_d_branch2_values.
- Explore how ships plan routes and handle cargo — Course evidence: marine: 2; next: bio_math_d_branch2_values.
- Explore how a shared space could be arranged — Course evidence: barch: 2; next: bio_math_d_branch2_values.

Unsure → bio_math_d_branch2_values. Written answer allowed. Board: both.

### bio_math_d_branch2_values (values)

What would you most like to see come from a project about machines, science and spaces?

- Cargo and people travelling safely by sea — Course evidence: marine: 1; next: bio_math_d_branch2_strength.
- A space that fits the people using it — Course evidence: barch: 1; next: bio_math_d_branch2_strength.
- A device working reliably for its users — Course evidence: coreeng: 1; next: bio_math_d_branch2_strength.
- An explanation that fits what we noticed after several tries — Course evidence: puresci: 1; next: bio_math_d_branch2_strength.

Unsure → bio_math_d_branch2_strength. Written answer allowed. Board: both.

### bio_math_d_branch2_strength (strength)

Where would you feel most at ease helping with machines, science and spaces?

- Sketching how parts of a simple device fit together — Course evidence: coreeng: 1; next: bio_math_d_branch2_doubt.
- Recording observations carefully before drawing conclusions — Course evidence: puresci: 1; next: bio_math_d_branch2_doubt.
- Organising a checklist for loading a ship and planning its journey — Course evidence: marine: 1; next: bio_math_d_branch2_doubt.
- Sketching a room layout around people's needs — Course evidence: barch: 1; next: bio_math_d_branch2_doubt.

Unsure → bio_math_d_branch2_doubt. Written answer allowed. Board: both.

### bio_math_d_branch2_doubt (doubt)

New to machines, science and spaces? Which task would you still like to try with help?

- Exploring sea travel, even if planning routes is new to me — Course evidence: marine: 1; next: bio_math_d_branch2_lived_experience.
- Exploring room layouts, even if drawings need changing — Course evidence: barch: 1; next: bio_math_d_branch2_lived_experience.
- Exploring device design, even if early attempts need changes — Course evidence: coreeng: 1; next: bio_math_d_branch2_lived_experience.
- Exploring physical patterns, even if answers take repeated trials — Course evidence: puresci: 1; next: bio_math_d_branch2_lived_experience.

Unsure → bio_math_d_branch2_lived_experience. Written answer allowed. Board: both.

### bio_math_d_branch2_lived_experience (lived_experience)

At home or in class, thinking about machines, science and spaces, which everyday task would you like to try?

- Compare shadows or reflections and record what changes — Course evidence: puresci: 2; next: stop.
- Trace a sea route on a map and imagine its planning needs — Course evidence: marine: 2; next: stop.
- Draw a different layout for a classroom or room — Course evidence: barch: 2; next: stop.
- Sketch an improvement to an everyday tool — Course evidence: coreeng: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### bio_math_d_branch3_work_style (work_style)

For a class activity about programs, patterns and payments, what would you choose to do?

- Explore how an app could help with a daily task — Course evidence: bca: 2; next: bio_math_d_branch3_values.
- Explore how a program learns patterns from examples — Course evidence: aiml: 2; next: bio_math_d_branch3_values.
- Explore how digital systems can be kept secure — Course evidence: cyber: 2; next: bio_math_d_branch3_values.
- Explore what a table of results might tell us, even without a clear answer — Course evidence: stats: 2; next: bio_math_d_branch3_values.

Unsure → bio_math_d_branch3_values. Written answer allowed. Board: both.

### bio_math_d_branch3_values (values)

What would you most like to see come from a project about programs, patterns and payments?

- People's digital information staying protected — Course evidence: cyber: 1; next: bio_math_d_branch3_strength.
- An explanation that says what the results can and cannot tell us — Course evidence: stats: 1; next: bio_math_d_branch3_strength.
- Online payments that are easy to check — Course evidence: fintech: 1; next: bio_math_d_branch3_strength.
- An app that reliably handles a useful task — Course evidence: bca: 1; next: bio_math_d_branch3_strength.

Unsure → bio_math_d_branch3_strength. Written answer allowed. Board: both.

### bio_math_d_branch3_strength (strength)

Where would you feel most at ease helping with programs, patterns and payments?

- Tracing fictional payments through a record — Course evidence: fintech: 1; next: bio_math_d_branch3_doubt.
- Breaking an app idea into small steps — Course evidence: bca: 1; next: bio_math_d_branch3_doubt.
- Grouping example results to help a program learn what goes together — Course evidence: aiml: 1; next: bio_math_d_branch3_doubt.
- Checking a fictional account's safety settings — Course evidence: cyber: 1; next: bio_math_d_branch3_doubt.

Unsure → bio_math_d_branch3_doubt. Written answer allowed. Board: both.

### bio_math_d_branch3_doubt (doubt)

New to programs, patterns and payments? Which task would you still like to try with help?

- Exploring learning programs, even if patterns need many examples — Course evidence: aiml: 1; next: bio_math_d_branch3_lived_experience.
- Exploring digital security, even if threats keep changing — Course evidence: cyber: 1; next: bio_math_d_branch3_lived_experience.
- Looking for patterns in results, even if there is no clear answer — Course evidence: stats: 1; next: bio_math_d_branch3_lived_experience.
- Exploring payment systems, even if records need careful checking — Course evidence: fintech: 1; next: bio_math_d_branch3_lived_experience.

Unsure → bio_math_d_branch3_lived_experience. Written answer allowed. Board: both.

### bio_math_d_branch3_lived_experience (lived_experience)

At home or in class, thinking about programs, patterns and payments, which everyday task would you like to try?

- Sort sample messages and imagine how a program could learn the groups — Course evidence: aiml: 2; next: stop.
- Compare fictional account settings for privacy and safety — Course evidence: cyber: 2; next: stop.
- Make a small tally of everyday observations and look for patterns — Course evidence: stats: 2; next: stop.
- Trace a fictional digital purchase from payment to receipt — Course evidence: fintech: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### bio_math_d_sampler_work_style (work_style)

If you could try a new kind of class activity, what would you choose?

- Explore how a doctor uses symptoms to understand an illness — Course evidence: med: 2; next: bio_math_d_sampler_values.
- Explore how living cells can be studied — Course evidence: biotech: 2; next: bio_math_d_sampler_values.
- Explore how a useful device could work — Course evidence: coreeng: 2; next: bio_math_d_sampler_values.
- Explore how an app could help with a daily task — Course evidence: bca: 2; next: bio_math_d_sampler_values.

Unsure → bio_math_d_sampler_values. Written answer allowed. Board: both.

### bio_math_d_sampler_values (values)

Which result from trying something new would matter most to you?

- A device working reliably for its users — Course evidence: coreeng: 1; next: bio_math_d_sampler_strength.
- An app that reliably handles a useful task — Course evidence: bca: 1; next: bio_math_d_sampler_strength.
- People understanding what is happening in their bodies — Course evidence: med: 1; next: bio_math_d_sampler_strength.
- A clearer understanding of living things — Course evidence: biotech: 1; next: bio_math_d_sampler_strength.

Unsure → bio_math_d_sampler_strength. Written answer allowed. Board: both.

### bio_math_d_sampler_strength (strength)

Which part of a new class activity would you feel most at ease helping with?

- Listening carefully to a description of feeling unwell — Course evidence: med: 1; next: bio_math_d_sampler_doubt.
- Recording changes in a simple plant observation — Course evidence: biotech: 1; next: bio_math_d_sampler_doubt.
- Sketching how parts of a simple device fit together — Course evidence: coreeng: 1; next: bio_math_d_sampler_doubt.
- Breaking an app idea into small steps — Course evidence: bca: 1; next: bio_math_d_sampler_doubt.

Unsure → bio_math_d_sampler_doubt. Written answer allowed. Board: both.

### bio_math_d_sampler_doubt (doubt)

Even if these tasks are new to you, which would you like to try with help?

- Exploring device design, even if early attempts need changes — Course evidence: coreeng: 1; next: bio_math_d_sampler_lived_experience.
- Exploring app building, even if finding mistakes takes patience — Course evidence: bca: 1; next: bio_math_d_sampler_lived_experience.
- Learning about illness, even when the details feel unfamiliar — Course evidence: med: 1; next: bio_math_d_sampler_lived_experience.
- Exploring living cells, even if observations need repeating — Course evidence: biotech: 1; next: bio_math_d_sampler_lived_experience.

Unsure → bio_math_d_sampler_lived_experience. Written answer allowed. Board: both.

### bio_math_d_sampler_lived_experience (lived_experience)

At home or in class, which of these activities would you like to try?

- Keep an observation diary about a plant or seed — Course evidence: biotech: 2; next: stop.
- Sketch an improvement to an everyday tool — Course evidence: coreeng: 2; next: stop.
- Write the steps for an app that tracks borrowed books — Course evidence: bca: 2; next: stop.
- Read a simple story about how a doctor finds out why someone feels unwell — Course evidence: med: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

## bio_math / explore

Start: bio_math_e_root.

### bio_math_e_root (interest)

Your class is planning a display about life, tools and everyday choices. Which topic would you choose?

- Care and living things — Course evidence: med: 1, nursing: 1; next: bio_math_e_branch0_work_style.
- Building, numbers and systems — Course evidence: coreeng: 1, puresci: 1; next: bio_math_e_branch1_work_style.
- Stories, design and public life — Course evidence: vfx: 1, vc: 1; next: bio_math_e_branch2_work_style.
- Records, teams and services — Course evidence: bba: 1, bcom: 1; next: bio_math_e_branch3_work_style.

Unsure → bio_math_e_sampler_work_style. Written answer allowed. Board: both.

### bio_math_e_branch0_work_style (work_style)

For a class activity about care and living things, what would you choose to do?

- Explore how a doctor uses symptoms to understand an illness — Course evidence: med: 2; next: bio_math_e_branch0_values.
- Explore how daily care supports someone recovering — Course evidence: nursing: 2; next: bio_math_e_branch0_values.
- Explore how movement exercises support recovery — Course evidence: bpt: 2; next: bio_math_e_branch0_values.
- Explore how meals can meet different people's food needs — Course evidence: nutr: 2; next: bio_math_e_branch0_values.

Unsure → bio_math_e_branch0_values. Written answer allowed. Board: both.

### bio_math_e_branch0_values (values)

What would you most like to see come from a project about care and living things?

- Someone moving more comfortably — Course evidence: bpt: 1; next: bio_math_e_branch0_strength.
- A meal plan that gives someone the food their body needs — Course evidence: nutr: 1; next: bio_math_e_branch0_strength.
- Medicines being prepared with careful checks — Course evidence: bpharm: 1; next: bio_math_e_branch0_strength.
- A clearer understanding of living things — Course evidence: biotech: 1; next: bio_math_e_branch0_strength.

Unsure → bio_math_e_branch0_strength. Written answer allowed. Board: both.

### bio_math_e_branch0_strength (strength)

Where would you feel most at ease helping with care and living things?

- Following steps carefully when comparing example labels — Course evidence: bpharm: 1; next: bio_math_e_branch0_doubt.
- Recording changes in a simple plant observation — Course evidence: biotech: 1; next: bio_math_e_branch0_doubt.
- Noticing different reactions without judging them — Course evidence: psych: 1; next: bio_math_e_branch0_doubt.
- Listening carefully to a description of feeling unwell — Course evidence: med: 1; next: bio_math_e_branch0_doubt.

Unsure → bio_math_e_branch0_doubt. Written answer allowed. Board: both.

### bio_math_e_branch0_doubt (doubt)

New to care and living things? Which task would you still like to try with help?

- Exploring behaviour, even if there is no simple explanation — Course evidence: psych: 1; next: bio_math_e_branch0_lived_experience.
- Learning about illness, even when the details feel unfamiliar — Course evidence: med: 1; next: bio_math_e_branch0_lived_experience.
- Trying a patient-care role, even if routines take practice — Course evidence: nursing: 1; next: bio_math_e_branch0_lived_experience.
- Exploring recovery exercises, even if progress is gradual — Course evidence: bpt: 1; next: bio_math_e_branch0_lived_experience.

Unsure → bio_math_e_branch0_lived_experience. Written answer allowed. Board: both.

### bio_math_e_branch0_lived_experience (lived_experience)

At home or in class, thinking about care and living things, which everyday task would you like to try?

- Plan a comforting daily routine for an imaginary recovering person — Course evidence: nursing: 2; next: stop.
- Compare drawings of how joints move during everyday activities — Course evidence: bpt: 2; next: stop.
- Compare sample menus for different everyday food needs — Course evidence: nutr: 2; next: stop.
- Organise fictional medicine labels by storage instructions — Course evidence: bpharm: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### bio_math_e_branch1_work_style (work_style)

For a class activity about building, numbers and systems, what would you choose to do?

- Explore how a useful device could work — Course evidence: coreeng: 2; next: bio_math_e_branch1_values.
- Explore why a physical pattern happens — Course evidence: puresci: 2; next: bio_math_e_branch1_values.
- Explore how a shared space could be arranged — Course evidence: barch: 2; next: bio_math_e_branch1_values.
- Explore how ships plan routes and handle cargo — Course evidence: marine: 2; next: bio_math_e_branch1_values.

Unsure → bio_math_e_branch1_values. Written answer allowed. Board: both.

### bio_math_e_branch1_values (values)

What would you most like to see come from a project about building, numbers and systems?

- A space that fits the people using it — Course evidence: barch: 1; next: bio_math_e_branch1_strength.
- Cargo and people travelling safely by sea — Course evidence: marine: 1; next: bio_math_e_branch1_strength.
- A program that learns from examples and can sort new ones — Course evidence: aiml: 1; next: bio_math_e_branch1_strength.
- People's digital information staying protected — Course evidence: cyber: 1; next: bio_math_e_branch1_strength.

Unsure → bio_math_e_branch1_strength. Written answer allowed. Board: both.

### bio_math_e_branch1_strength (strength)

Where would you feel most at ease helping with building, numbers and systems?

- Grouping example results to help a program learn what goes together — Course evidence: aiml: 1; next: bio_math_e_branch1_doubt.
- Checking a fictional account's safety settings — Course evidence: cyber: 1; next: bio_math_e_branch1_doubt.
- Breaking an app idea into small steps — Course evidence: bca: 1; next: bio_math_e_branch1_doubt.
- Organising observations into a clear table — Course evidence: stats: 1; next: bio_math_e_branch1_doubt.

Unsure → bio_math_e_branch1_doubt. Written answer allowed. Board: both.

### bio_math_e_branch1_doubt (doubt)

New to building, numbers and systems? Which task would you still like to try with help?

- Exploring app building, even if finding mistakes takes patience — Course evidence: bca: 1; next: bio_math_e_branch1_lived_experience.
- Looking for patterns in results, even if there is no clear answer — Course evidence: stats: 1; next: bio_math_e_branch1_lived_experience.
- Exploring device design, even if early attempts need changes — Course evidence: coreeng: 1; next: bio_math_e_branch1_lived_experience.
- Exploring physical patterns, even if answers take repeated trials — Course evidence: puresci: 1; next: bio_math_e_branch1_lived_experience.

Unsure → bio_math_e_branch1_lived_experience. Written answer allowed. Board: both.

### bio_math_e_branch1_lived_experience (lived_experience)

At home or in class, thinking about building, numbers and systems, which everyday task would you like to try?

- Compare shadows or reflections and record what changes — Course evidence: puresci: 2; next: stop.
- Draw a different layout for a classroom or room — Course evidence: barch: 2; next: stop.
- Trace a sea route on a map and imagine its planning needs — Course evidence: marine: 2; next: stop.
- Sort sample messages and imagine how a program could learn the groups — Course evidence: aiml: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### bio_math_e_branch2_work_style (work_style)

For a class activity about stories, design and public life, what would you choose to do?

- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: bio_math_e_branch2_values.
- Explore how a real-life story could be told visually — Course evidence: vc: 2; next: bio_math_e_branch2_values.
- Explore how instructions on an app could be easier to follow — Course evidence: uiux: 2; next: bio_math_e_branch2_values.
- Explore how fabric and clothing shapes work together — Course evidence: fashion: 2; next: bio_math_e_branch2_values.

Unsure → bio_math_e_branch2_values. Written answer allowed. Board: both.

### bio_math_e_branch2_values (values)

What would you most like to see come from a project about stories, design and public life?

- People finding a digital task easier to complete — Course evidence: uiux: 1; next: bio_math_e_branch2_strength.
- Clothes that are comfortable and show someone's style — Course evidence: fashion: 1; next: bio_math_e_branch2_strength.
- People having a voice in support that affects them — Course evidence: bsw: 1; next: bio_math_e_branch2_strength.
- A disagreement being considered fairly through clear rules — Course evidence: law: 1; next: bio_math_e_branch2_strength.

Unsure → bio_math_e_branch2_strength. Written answer allowed. Board: both.

### bio_math_e_branch2_strength (strength)

Where would you feel most at ease helping with stories, design and public life?

- Listening to different needs before planning community support — Course evidence: bsw: 1; next: bio_math_e_branch2_doubt.
- Comparing both sides of a fictional rule dispute — Course evidence: law: 1; next: bio_math_e_branch2_doubt.
- Comparing how a shared decision affects different groups — Course evidence: civilservices: 1; next: bio_math_e_branch2_doubt.
- Sketching stages of a character's movement — Course evidence: vfx: 1; next: bio_math_e_branch2_doubt.

Unsure → bio_math_e_branch2_doubt. Written answer allowed. Board: both.

### bio_math_e_branch2_doubt (doubt)

New to stories, design and public life? Which task would you still like to try with help?

- Exploring public decisions, even if people want different things — Course evidence: civilservices: 1; next: bio_math_e_branch2_lived_experience.
- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: bio_math_e_branch2_lived_experience.
- Exploring visual storytelling, even if the first version feels unclear — Course evidence: vc: 1; next: bio_math_e_branch2_lived_experience.
- Exploring app screen designs, even if people need different things — Course evidence: uiux: 1; next: bio_math_e_branch2_lived_experience.

Unsure → bio_math_e_branch2_lived_experience. Written answer allowed. Board: both.

### bio_math_e_branch2_lived_experience (lived_experience)

At home or in class, thinking about stories, design and public life, which everyday task would you like to try?

- Arrange sketches or photos to tell an everyday story — Course evidence: vc: 2; next: stop.
- Draw a clearer screen for an imaginary school notice app — Course evidence: uiux: 2; next: stop.
- Sketch a clothing detail and imagine how to put it together — Course evidence: fashion: 2; next: stop.
- Imagine a local support activity and ask whose needs it should include — Course evidence: bsw: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### bio_math_e_branch3_work_style (work_style)

For a class activity about records, teams and services, what would you choose to do?

- Explore how a team plans and manages a shared task — Course evidence: bba: 2; next: bio_math_e_branch3_values.
- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: bio_math_e_branch3_values.
- Explore how guests can be welcomed and served — Course evidence: bhm: 2; next: bio_math_e_branch3_values.
- Explore how airport staff organise passengers and bags — Course evidence: aviation: 2; next: bio_math_e_branch3_values.

Unsure → bio_math_e_branch3_values. Written answer allowed. Board: both.

### bio_math_e_branch3_values (values)

What would you most like to see come from a project about records, teams and services?

- Guests feeling welcome and well looked after — Course evidence: bhm: 1; next: bio_math_e_branch3_strength.
- Passengers and bags reaching the right place — Course evidence: aviation: 1; next: bio_math_e_branch3_strength.
- Online payments that are easy to check — Course evidence: fintech: 1; next: bio_math_e_branch3_strength.
- A team carrying out a clear, workable plan — Course evidence: bba: 1; next: bio_math_e_branch3_strength.

Unsure → bio_math_e_branch3_strength. Written answer allowed. Board: both.

### bio_math_e_branch3_strength (strength)

Where would you feel most at ease helping with records, teams and services?

- Tracing fictional payments through a record — Course evidence: fintech: 1; next: bio_math_e_branch3_doubt.
- Planning equipment and timing for a sports activity — Course evidence: sports: 1; next: bio_math_e_branch3_doubt.
- Coordinating who does what for a shared task — Course evidence: bba: 1; next: bio_math_e_branch3_doubt.
- Matching fictional receipts to an expense record — Course evidence: bcom: 1; next: bio_math_e_branch3_doubt.

Unsure → bio_math_e_branch3_doubt. Written answer allowed. Board: both.

### bio_math_e_branch3_doubt (doubt)

New to records, teams and services? Which task would you still like to try with help?

- Exploring how to organise a team, even if we need to talk through different plans — Course evidence: bba: 1; next: bio_math_e_branch3_lived_experience.
- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: bio_math_e_branch3_lived_experience.
- Exploring guest service, even if several needs arise together — Course evidence: bhm: 1; next: bio_math_e_branch3_lived_experience.
- Exploring how an airport runs, even if timings change — Course evidence: aviation: 1; next: bio_math_e_branch3_lived_experience.

Unsure → bio_math_e_branch3_lived_experience. Written answer allowed. Board: both.

### bio_math_e_branch3_lived_experience (lived_experience)

At home or in class, thinking about records, teams and services, which everyday task would you like to try?

- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.
- Plan how to welcome visitors to an imaginary class gathering — Course evidence: bhm: 2; next: stop.
- Map the passenger and baggage steps in an imagined airport visit — Course evidence: aviation: 2; next: stop.
- Trace a fictional digital purchase from payment to receipt — Course evidence: fintech: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### bio_math_e_sampler_work_style (work_style)

If you could try a new kind of class activity, what would you choose?

- Explore how a doctor uses symptoms to understand an illness — Course evidence: med: 2; next: bio_math_e_sampler_values.
- Explore how a useful device could work — Course evidence: coreeng: 2; next: bio_math_e_sampler_values.
- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: bio_math_e_sampler_values.
- Explore how a team plans and manages a shared task — Course evidence: bba: 2; next: bio_math_e_sampler_values.

Unsure → bio_math_e_sampler_values. Written answer allowed. Board: both.

### bio_math_e_sampler_values (values)

Which result from trying something new would matter most to you?

- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: bio_math_e_sampler_strength.
- A team carrying out a clear, workable plan — Course evidence: bba: 1; next: bio_math_e_sampler_strength.
- People understanding what is happening in their bodies — Course evidence: med: 1; next: bio_math_e_sampler_strength.
- A device working reliably for its users — Course evidence: coreeng: 1; next: bio_math_e_sampler_strength.

Unsure → bio_math_e_sampler_strength. Written answer allowed. Board: both.

### bio_math_e_sampler_strength (strength)

Which part of a new class activity would you feel most at ease helping with?

- Listening carefully to a description of feeling unwell — Course evidence: med: 1; next: bio_math_e_sampler_doubt.
- Sketching how parts of a simple device fit together — Course evidence: coreeng: 1; next: bio_math_e_sampler_doubt.
- Sketching stages of a character's movement — Course evidence: vfx: 1; next: bio_math_e_sampler_doubt.
- Coordinating who does what for a shared task — Course evidence: bba: 1; next: bio_math_e_sampler_doubt.

Unsure → bio_math_e_sampler_doubt. Written answer allowed. Board: both.

### bio_math_e_sampler_doubt (doubt)

Even if these tasks are new to you, which would you like to try with help?

- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: bio_math_e_sampler_lived_experience.
- Exploring how to organise a team, even if we need to talk through different plans — Course evidence: bba: 1; next: bio_math_e_sampler_lived_experience.
- Learning about illness, even when the details feel unfamiliar — Course evidence: med: 1; next: bio_math_e_sampler_lived_experience.
- Exploring device design, even if early attempts need changes — Course evidence: coreeng: 1; next: bio_math_e_sampler_lived_experience.

Unsure → bio_math_e_sampler_lived_experience. Written answer allowed. Board: both.

### bio_math_e_sampler_lived_experience (lived_experience)

At home or in class, which of these activities would you like to try?

- Sketch an improvement to an everyday tool — Course evidence: coreeng: 2; next: stop.
- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.
- Plan roles and supplies for an imaginary class activity — Course evidence: bba: 2; next: stop.
- Read a simple story about how a doctor finds out why someone feels unwell — Course evidence: med: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

## cs_math / deep_dive

Start: cs_math_d_root.

Yes: aiml, cyber, bca, coreeng, puresci, stats.
Partly: aiml, cyber, bca, coreeng, puresci, stats, marine, vfx, uiux, barch, fintech, bpharm.

### cs_math_d_root (interest)

For a class activity comparing tools, patterns and people's needs, which direction would you choose?

- Programs and digital safety — Course evidence: bca: 1, aiml: 1; next: cs_math_d_branch0_work_style.
- Machines and science experiments — Course evidence: coreeng: 1, puresci: 1; next: cs_math_d_branch1_work_style.
- Pictures, screens and room layouts — Course evidence: vfx: 1, uiux: 1; next: cs_math_d_branch2_work_style.
- Patterns and money tools — Course evidence: stats: 1, fintech: 1; next: cs_math_d_branch3_work_style.

Unsure → cs_math_d_sampler_work_style. Written answer allowed. Board: both.

### cs_math_d_branch0_work_style (work_style)

For a class activity about programs and digital safety, what would you choose to do?

- Explore how an app could help with a daily task — Course evidence: bca: 2; next: cs_math_d_branch0_values.
- Explore how a program learns patterns from examples — Course evidence: aiml: 2; next: cs_math_d_branch0_values.
- Explore how digital systems can be kept secure — Course evidence: cyber: 2; next: cs_math_d_branch0_values.

Unsure → cs_math_d_branch0_values. Written answer allowed. Board: both.

### cs_math_d_branch0_values (values)

What would you most like to see come from a project about programs and digital safety?

- People's digital information staying protected — Course evidence: cyber: 1; next: cs_math_d_branch0_strength.
- An app that reliably handles a useful task — Course evidence: bca: 1; next: cs_math_d_branch0_strength.
- A program that learns from examples and can sort new ones — Course evidence: aiml: 1; next: cs_math_d_branch0_strength.

Unsure → cs_math_d_branch0_strength. Written answer allowed. Board: both.

### cs_math_d_branch0_strength (strength)

Where would you feel most at ease helping with programs and digital safety?

- Grouping example results to help a program learn what goes together — Course evidence: aiml: 1; next: cs_math_d_branch0_doubt.
- Checking a fictional account's safety settings — Course evidence: cyber: 1; next: cs_math_d_branch0_doubt.
- Breaking an app idea into small steps — Course evidence: bca: 1; next: cs_math_d_branch0_doubt.

Unsure → cs_math_d_branch0_doubt. Written answer allowed. Board: both.

### cs_math_d_branch0_doubt (doubt)

New to programs and digital safety? Which task would you still like to try with help?

- Exploring app building, even if finding mistakes takes patience — Course evidence: bca: 1; next: cs_math_d_branch0_lived_experience.
- Exploring learning programs, even if patterns need many examples — Course evidence: aiml: 1; next: cs_math_d_branch0_lived_experience.
- Exploring digital security, even if threats keep changing — Course evidence: cyber: 1; next: cs_math_d_branch0_lived_experience.

Unsure → cs_math_d_branch0_lived_experience. Written answer allowed. Board: both.

### cs_math_d_branch0_lived_experience (lived_experience)

At home or in class, thinking about programs and digital safety, which everyday task would you like to try?

- Sort sample messages and imagine how a program could learn the groups — Course evidence: aiml: 2; next: stop.
- Compare fictional account settings for privacy and safety — Course evidence: cyber: 2; next: stop.
- Write the steps for an app that tracks borrowed books — Course evidence: bca: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### cs_math_d_branch1_work_style (work_style)

For a class activity about machines and science experiments, what would you choose to do?

- Explore how a useful device could work — Course evidence: coreeng: 2; next: cs_math_d_branch1_values.
- Explore why a physical pattern happens — Course evidence: puresci: 2; next: cs_math_d_branch1_values.
- Explore how ships plan routes and handle cargo — Course evidence: marine: 2; next: cs_math_d_branch1_values.
- Explore how medicines are prepared and checked — Course evidence: bpharm: 2; next: cs_math_d_branch1_values.

Unsure → cs_math_d_branch1_values. Written answer allowed. Board: both.

### cs_math_d_branch1_values (values)

What would you most like to see come from a project about machines and science experiments?

- Cargo and people travelling safely by sea — Course evidence: marine: 1; next: cs_math_d_branch1_strength.
- Medicines being prepared with careful checks — Course evidence: bpharm: 1; next: cs_math_d_branch1_strength.
- A device working reliably for its users — Course evidence: coreeng: 1; next: cs_math_d_branch1_strength.
- An explanation that fits what we noticed after several tries — Course evidence: puresci: 1; next: cs_math_d_branch1_strength.

Unsure → cs_math_d_branch1_strength. Written answer allowed. Board: both.

### cs_math_d_branch1_strength (strength)

Where would you feel most at ease helping with machines and science experiments?

- Sketching how parts of a simple device fit together — Course evidence: coreeng: 1; next: cs_math_d_branch1_doubt.
- Recording observations carefully before drawing conclusions — Course evidence: puresci: 1; next: cs_math_d_branch1_doubt.
- Organising a checklist for loading a ship and planning its journey — Course evidence: marine: 1; next: cs_math_d_branch1_doubt.
- Following steps carefully when comparing example labels — Course evidence: bpharm: 1; next: cs_math_d_branch1_doubt.

Unsure → cs_math_d_branch1_doubt. Written answer allowed. Board: both.

### cs_math_d_branch1_doubt (doubt)

New to machines and science experiments? Which task would you still like to try with help?

- Exploring sea travel, even if planning routes is new to me — Course evidence: marine: 1; next: cs_math_d_branch1_lived_experience.
- Exploring how medicines are prepared, even if careful steps take practice — Course evidence: bpharm: 1; next: cs_math_d_branch1_lived_experience.
- Exploring device design, even if early attempts need changes — Course evidence: coreeng: 1; next: cs_math_d_branch1_lived_experience.
- Exploring physical patterns, even if answers take repeated trials — Course evidence: puresci: 1; next: cs_math_d_branch1_lived_experience.

Unsure → cs_math_d_branch1_lived_experience. Written answer allowed. Board: both.

### cs_math_d_branch1_lived_experience (lived_experience)

At home or in class, thinking about machines and science experiments, which everyday task would you like to try?

- Compare shadows or reflections and record what changes — Course evidence: puresci: 2; next: stop.
- Trace a sea route on a map and imagine its planning needs — Course evidence: marine: 2; next: stop.
- Organise fictional medicine labels by storage instructions — Course evidence: bpharm: 2; next: stop.
- Sketch an improvement to an everyday tool — Course evidence: coreeng: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### cs_math_d_branch2_work_style (work_style)

For a class activity about pictures, screens and room layouts, what would you choose to do?

- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: cs_math_d_branch2_values.
- Explore how instructions on an app could be easier to follow — Course evidence: uiux: 2; next: cs_math_d_branch2_values.
- Explore how a shared space could be arranged — Course evidence: barch: 2; next: cs_math_d_branch2_values.

Unsure → cs_math_d_branch2_values. Written answer allowed. Board: both.

### cs_math_d_branch2_values (values)

What would you most like to see come from a project about pictures, screens and room layouts?

- A space that fits the people using it — Course evidence: barch: 1; next: cs_math_d_branch2_strength.
- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: cs_math_d_branch2_strength.
- People finding a digital task easier to complete — Course evidence: uiux: 1; next: cs_math_d_branch2_strength.

Unsure → cs_math_d_branch2_strength. Written answer allowed. Board: both.

### cs_math_d_branch2_strength (strength)

Where would you feel most at ease helping with pictures, screens and room layouts?

- Sketching clearer buttons and instructions for a screen — Course evidence: uiux: 1; next: cs_math_d_branch2_doubt.
- Sketching a room layout around people's needs — Course evidence: barch: 1; next: cs_math_d_branch2_doubt.
- Sketching stages of a character's movement — Course evidence: vfx: 1; next: cs_math_d_branch2_doubt.

Unsure → cs_math_d_branch2_doubt. Written answer allowed. Board: both.

### cs_math_d_branch2_doubt (doubt)

New to pictures, screens and room layouts? Which task would you still like to try with help?

- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: cs_math_d_branch2_lived_experience.
- Exploring app screen designs, even if people need different things — Course evidence: uiux: 1; next: cs_math_d_branch2_lived_experience.
- Exploring room layouts, even if drawings need changing — Course evidence: barch: 1; next: cs_math_d_branch2_lived_experience.

Unsure → cs_math_d_branch2_lived_experience. Written answer allowed. Board: both.

### cs_math_d_branch2_lived_experience (lived_experience)

At home or in class, thinking about pictures, screens and room layouts, which everyday task would you like to try?

- Draw a clearer screen for an imaginary school notice app — Course evidence: uiux: 2; next: stop.
- Draw a different layout for a classroom or room — Course evidence: barch: 2; next: stop.
- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### cs_math_d_branch3_work_style (work_style)

For a class activity about patterns and money tools, what would you choose to do?

- Explore what a table of results might tell us, even without a clear answer — Course evidence: stats: 2; next: cs_math_d_branch3_values.
- Explore how online payments are recorded and checked — Course evidence: fintech: 2; next: cs_math_d_branch3_values.
- Explore how an app could help with a daily task — Course evidence: bca: 2; next: cs_math_d_branch3_values.

Unsure → cs_math_d_branch3_values. Written answer allowed. Board: both.

### cs_math_d_branch3_values (values)

What would you most like to see come from a project about patterns and money tools?

- An app that reliably handles a useful task — Course evidence: bca: 1; next: cs_math_d_branch3_strength.
- An explanation that says what the results can and cannot tell us — Course evidence: stats: 1; next: cs_math_d_branch3_strength.
- Online payments that are easy to check — Course evidence: fintech: 1; next: cs_math_d_branch3_strength.

Unsure → cs_math_d_branch3_strength. Written answer allowed. Board: both.

### cs_math_d_branch3_strength (strength)

Where would you feel most at ease helping with patterns and money tools?

- Tracing fictional payments through a record — Course evidence: fintech: 1; next: cs_math_d_branch3_doubt.
- Breaking an app idea into small steps — Course evidence: bca: 1; next: cs_math_d_branch3_doubt.
- Organising observations into a clear table — Course evidence: stats: 1; next: cs_math_d_branch3_doubt.

Unsure → cs_math_d_branch3_doubt. Written answer allowed. Board: both.

### cs_math_d_branch3_doubt (doubt)

New to patterns and money tools? Which task would you still like to try with help?

- Looking for patterns in results, even if there is no clear answer — Course evidence: stats: 1; next: cs_math_d_branch3_lived_experience.
- Exploring payment systems, even if records need careful checking — Course evidence: fintech: 1; next: cs_math_d_branch3_lived_experience.
- Exploring app building, even if finding mistakes takes patience — Course evidence: bca: 1; next: cs_math_d_branch3_lived_experience.

Unsure → cs_math_d_branch3_lived_experience. Written answer allowed. Board: both.

### cs_math_d_branch3_lived_experience (lived_experience)

At home or in class, thinking about patterns and money tools, which everyday task would you like to try?

- Trace a fictional digital purchase from payment to receipt — Course evidence: fintech: 2; next: stop.
- Write the steps for an app that tracks borrowed books — Course evidence: bca: 2; next: stop.
- Make a small tally of everyday observations and look for patterns — Course evidence: stats: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### cs_math_d_sampler_work_style (work_style)

If you could try a new kind of class activity, what would you choose?

- Explore how an app could help with a daily task — Course evidence: bca: 2; next: cs_math_d_sampler_values.
- Explore how a useful device could work — Course evidence: coreeng: 2; next: cs_math_d_sampler_values.
- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: cs_math_d_sampler_values.
- Explore what a table of results might tell us, even without a clear answer — Course evidence: stats: 2; next: cs_math_d_sampler_values.

Unsure → cs_math_d_sampler_values. Written answer allowed. Board: both.

### cs_math_d_sampler_values (values)

Which result from trying something new would matter most to you?

- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: cs_math_d_sampler_strength.
- An explanation that says what the results can and cannot tell us — Course evidence: stats: 1; next: cs_math_d_sampler_strength.
- An app that reliably handles a useful task — Course evidence: bca: 1; next: cs_math_d_sampler_strength.
- A device working reliably for its users — Course evidence: coreeng: 1; next: cs_math_d_sampler_strength.

Unsure → cs_math_d_sampler_strength. Written answer allowed. Board: both.

### cs_math_d_sampler_strength (strength)

Which part of a new class activity would you feel most at ease helping with?

- Breaking an app idea into small steps — Course evidence: bca: 1; next: cs_math_d_sampler_doubt.
- Sketching how parts of a simple device fit together — Course evidence: coreeng: 1; next: cs_math_d_sampler_doubt.
- Sketching stages of a character's movement — Course evidence: vfx: 1; next: cs_math_d_sampler_doubt.
- Organising observations into a clear table — Course evidence: stats: 1; next: cs_math_d_sampler_doubt.

Unsure → cs_math_d_sampler_doubt. Written answer allowed. Board: both.

### cs_math_d_sampler_doubt (doubt)

Even if these tasks are new to you, which would you like to try with help?

- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: cs_math_d_sampler_lived_experience.
- Looking for patterns in results, even if there is no clear answer — Course evidence: stats: 1; next: cs_math_d_sampler_lived_experience.
- Exploring app building, even if finding mistakes takes patience — Course evidence: bca: 1; next: cs_math_d_sampler_lived_experience.
- Exploring device design, even if early attempts need changes — Course evidence: coreeng: 1; next: cs_math_d_sampler_lived_experience.

Unsure → cs_math_d_sampler_lived_experience. Written answer allowed. Board: both.

### cs_math_d_sampler_lived_experience (lived_experience)

At home or in class, which of these activities would you like to try?

- Sketch an improvement to an everyday tool — Course evidence: coreeng: 2; next: stop.
- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.
- Make a small tally of everyday observations and look for patterns — Course evidence: stats: 2; next: stop.
- Write the steps for an app that tracks borrowed books — Course evidence: bca: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

## cs_math / explore

Start: cs_math_e_root.

### cs_math_e_root (interest)

For a class activity comparing tools, patterns and people's needs, which direction would you choose?

- Digital tools, patterns and payments — Course evidence: bca: 1, aiml: 1; next: cs_math_e_branch0_work_style.
- Machines and science experiments — Course evidence: coreeng: 1, puresci: 1; next: cs_math_e_branch1_work_style.
- Visual ideas and shared rules — Course evidence: vfx: 1, vc: 1; next: cs_math_e_branch2_work_style.
- People, records and shared tasks — Course evidence: bba: 1, bcom: 1; next: cs_math_e_branch3_work_style.

Unsure → cs_math_e_sampler_work_style. Written answer allowed. Board: both.

### cs_math_e_branch0_work_style (work_style)

For a class activity about digital tools, patterns and payments, what would you choose to do?

- Explore how an app could help with a daily task — Course evidence: bca: 2; next: cs_math_e_branch0_values.
- Explore how a program learns patterns from examples — Course evidence: aiml: 2; next: cs_math_e_branch0_values.
- Explore how digital systems can be kept secure — Course evidence: cyber: 2; next: cs_math_e_branch0_values.
- Explore what a table of results might tell us, even without a clear answer — Course evidence: stats: 2; next: cs_math_e_branch0_values.

Unsure → cs_math_e_branch0_values. Written answer allowed. Board: both.

### cs_math_e_branch0_values (values)

What would you most like to see come from a project about digital tools, patterns and payments?

- People's digital information staying protected — Course evidence: cyber: 1; next: cs_math_e_branch0_strength.
- An explanation that says what the results can and cannot tell us — Course evidence: stats: 1; next: cs_math_e_branch0_strength.
- Online payments that are easy to check — Course evidence: fintech: 1; next: cs_math_e_branch0_strength.
- An app that reliably handles a useful task — Course evidence: bca: 1; next: cs_math_e_branch0_strength.

Unsure → cs_math_e_branch0_strength. Written answer allowed. Board: both.

### cs_math_e_branch0_strength (strength)

Where would you feel most at ease helping with digital tools, patterns and payments?

- Tracing fictional payments through a record — Course evidence: fintech: 1; next: cs_math_e_branch0_doubt.
- Breaking an app idea into small steps — Course evidence: bca: 1; next: cs_math_e_branch0_doubt.
- Grouping example results to help a program learn what goes together — Course evidence: aiml: 1; next: cs_math_e_branch0_doubt.
- Checking a fictional account's safety settings — Course evidence: cyber: 1; next: cs_math_e_branch0_doubt.

Unsure → cs_math_e_branch0_doubt. Written answer allowed. Board: both.

### cs_math_e_branch0_doubt (doubt)

New to digital tools, patterns and payments? Which task would you still like to try with help?

- Exploring learning programs, even if patterns need many examples — Course evidence: aiml: 1; next: cs_math_e_branch0_lived_experience.
- Exploring digital security, even if threats keep changing — Course evidence: cyber: 1; next: cs_math_e_branch0_lived_experience.
- Looking for patterns in results, even if there is no clear answer — Course evidence: stats: 1; next: cs_math_e_branch0_lived_experience.
- Exploring payment systems, even if records need careful checking — Course evidence: fintech: 1; next: cs_math_e_branch0_lived_experience.

Unsure → cs_math_e_branch0_lived_experience. Written answer allowed. Board: both.

### cs_math_e_branch0_lived_experience (lived_experience)

At home or in class, thinking about digital tools, patterns and payments, which everyday task would you like to try?

- Sort sample messages and imagine how a program could learn the groups — Course evidence: aiml: 2; next: stop.
- Compare fictional account settings for privacy and safety — Course evidence: cyber: 2; next: stop.
- Make a small tally of everyday observations and look for patterns — Course evidence: stats: 2; next: stop.
- Trace a fictional digital purchase from payment to receipt — Course evidence: fintech: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### cs_math_e_branch1_work_style (work_style)

For a class activity about machines and science experiments, what would you choose to do?

- Explore how a useful device could work — Course evidence: coreeng: 2; next: cs_math_e_branch1_values.
- Explore why a physical pattern happens — Course evidence: puresci: 2; next: cs_math_e_branch1_values.
- Explore how a shared space could be arranged — Course evidence: barch: 2; next: cs_math_e_branch1_values.
- Explore how ships plan routes and handle cargo — Course evidence: marine: 2; next: cs_math_e_branch1_values.

Unsure → cs_math_e_branch1_values. Written answer allowed. Board: both.

### cs_math_e_branch1_values (values)

What would you most like to see come from a project about machines and science experiments?

- A space that fits the people using it — Course evidence: barch: 1; next: cs_math_e_branch1_strength.
- Cargo and people travelling safely by sea — Course evidence: marine: 1; next: cs_math_e_branch1_strength.
- Medicines being prepared with careful checks — Course evidence: bpharm: 1; next: cs_math_e_branch1_strength.
- A device working reliably for its users — Course evidence: coreeng: 1; next: cs_math_e_branch1_strength.

Unsure → cs_math_e_branch1_strength. Written answer allowed. Board: both.

### cs_math_e_branch1_strength (strength)

Where would you feel most at ease helping with machines and science experiments?

- Following steps carefully when comparing example labels — Course evidence: bpharm: 1; next: cs_math_e_branch1_doubt.
- Sketching how parts of a simple device fit together — Course evidence: coreeng: 1; next: cs_math_e_branch1_doubt.
- Recording observations carefully before drawing conclusions — Course evidence: puresci: 1; next: cs_math_e_branch1_doubt.
- Sketching a room layout around people's needs — Course evidence: barch: 1; next: cs_math_e_branch1_doubt.

Unsure → cs_math_e_branch1_doubt. Written answer allowed. Board: both.

### cs_math_e_branch1_doubt (doubt)

New to machines and science experiments? Which task would you still like to try with help?

- Exploring physical patterns, even if answers take repeated trials — Course evidence: puresci: 1; next: cs_math_e_branch1_lived_experience.
- Exploring room layouts, even if drawings need changing — Course evidence: barch: 1; next: cs_math_e_branch1_lived_experience.
- Exploring sea travel, even if planning routes is new to me — Course evidence: marine: 1; next: cs_math_e_branch1_lived_experience.
- Exploring how medicines are prepared, even if careful steps take practice — Course evidence: bpharm: 1; next: cs_math_e_branch1_lived_experience.

Unsure → cs_math_e_branch1_lived_experience. Written answer allowed. Board: both.

### cs_math_e_branch1_lived_experience (lived_experience)

At home or in class, thinking about machines and science experiments, which everyday task would you like to try?

- Compare shadows or reflections and record what changes — Course evidence: puresci: 2; next: stop.
- Draw a different layout for a classroom or room — Course evidence: barch: 2; next: stop.
- Trace a sea route on a map and imagine its planning needs — Course evidence: marine: 2; next: stop.
- Organise fictional medicine labels by storage instructions — Course evidence: bpharm: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### cs_math_e_branch2_work_style (work_style)

For a class activity about visual ideas and shared rules, what would you choose to do?

- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: cs_math_e_branch2_values.
- Explore how a real-life story could be told visually — Course evidence: vc: 2; next: cs_math_e_branch2_values.
- Explore how instructions on an app could be easier to follow — Course evidence: uiux: 2; next: cs_math_e_branch2_values.
- Explore how fabric and clothing shapes work together — Course evidence: fashion: 2; next: cs_math_e_branch2_values.

Unsure → cs_math_e_branch2_values. Written answer allowed. Board: both.

### cs_math_e_branch2_values (values)

What would you most like to see come from a project about visual ideas and shared rules?

- People finding a digital task easier to complete — Course evidence: uiux: 1; next: cs_math_e_branch2_strength.
- Clothes that are comfortable and show someone's style — Course evidence: fashion: 1; next: cs_math_e_branch2_strength.
- A disagreement being considered fairly through clear rules — Course evidence: law: 1; next: cs_math_e_branch2_strength.
- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: cs_math_e_branch2_strength.

Unsure → cs_math_e_branch2_strength. Written answer allowed. Board: both.

### cs_math_e_branch2_strength (strength)

Where would you feel most at ease helping with visual ideas and shared rules?

- Comparing both sides of a fictional rule dispute — Course evidence: law: 1; next: cs_math_e_branch2_doubt.
- Sketching stages of a character's movement — Course evidence: vfx: 1; next: cs_math_e_branch2_doubt.
- Arranging pictures to tell a clear story — Course evidence: vc: 1; next: cs_math_e_branch2_doubt.
- Sketching clearer buttons and instructions for a screen — Course evidence: uiux: 1; next: cs_math_e_branch2_doubt.

Unsure → cs_math_e_branch2_doubt. Written answer allowed. Board: both.

### cs_math_e_branch2_doubt (doubt)

New to visual ideas and shared rules? Which task would you still like to try with help?

- Exploring visual storytelling, even if the first version feels unclear — Course evidence: vc: 1; next: cs_math_e_branch2_lived_experience.
- Exploring app screen designs, even if people need different things — Course evidence: uiux: 1; next: cs_math_e_branch2_lived_experience.
- Exploring garment design, even if patterns need several adjustments — Course evidence: fashion: 1; next: cs_math_e_branch2_lived_experience.
- Exploring a rule dispute, even if both sides make a good point — Course evidence: law: 1; next: cs_math_e_branch2_lived_experience.

Unsure → cs_math_e_branch2_lived_experience. Written answer allowed. Board: both.

### cs_math_e_branch2_lived_experience (lived_experience)

At home or in class, thinking about visual ideas and shared rules, which everyday task would you like to try?

- Arrange sketches or photos to tell an everyday story — Course evidence: vc: 2; next: stop.
- Draw a clearer screen for an imaginary school notice app — Course evidence: uiux: 2; next: stop.
- Sketch a clothing detail and imagine how to put it together — Course evidence: fashion: 2; next: stop.
- Read a fictional disagreement and note each side's reasons — Course evidence: law: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### cs_math_e_branch3_work_style (work_style)

For a class activity about people, records and shared tasks, what would you choose to do?

- Explore how a team plans and manages a shared task — Course evidence: bba: 2; next: cs_math_e_branch3_values.
- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: cs_math_e_branch3_values.
- Explore how guests can be welcomed and served — Course evidence: bhm: 2; next: cs_math_e_branch3_values.
- Explore how airport staff organise passengers and bags — Course evidence: aviation: 2; next: cs_math_e_branch3_values.

Unsure → cs_math_e_branch3_values. Written answer allowed. Board: both.

### cs_math_e_branch3_values (values)

What would you most like to see come from a project about people, records and shared tasks?

- Guests feeling welcome and well looked after — Course evidence: bhm: 1; next: cs_math_e_branch3_strength.
- Passengers and bags reaching the right place — Course evidence: aviation: 1; next: cs_math_e_branch3_strength.
- A sports activity running smoothly for participants — Course evidence: sports: 1; next: cs_math_e_branch3_strength.
- People having a voice in support that affects them — Course evidence: bsw: 1; next: cs_math_e_branch3_strength.

Unsure → cs_math_e_branch3_strength. Written answer allowed. Board: both.

### cs_math_e_branch3_strength (strength)

Where would you feel most at ease helping with people, records and shared tasks?

- Planning equipment and timing for a sports activity — Course evidence: sports: 1; next: cs_math_e_branch3_doubt.
- Listening to different needs before planning community support — Course evidence: bsw: 1; next: cs_math_e_branch3_doubt.
- Noticing different reactions without judging them — Course evidence: psych: 1; next: cs_math_e_branch3_doubt.
- Comparing how a shared decision affects different groups — Course evidence: civilservices: 1; next: cs_math_e_branch3_doubt.

Unsure → cs_math_e_branch3_doubt. Written answer allowed. Board: both.

### cs_math_e_branch3_doubt (doubt)

New to people, records and shared tasks? Which task would you still like to try with help?

- Exploring behaviour, even if there is no simple explanation — Course evidence: psych: 1; next: cs_math_e_branch3_lived_experience.
- Exploring public decisions, even if people want different things — Course evidence: civilservices: 1; next: cs_math_e_branch3_lived_experience.
- Exploring how to organise a team, even if we need to talk through different plans — Course evidence: bba: 1; next: cs_math_e_branch3_lived_experience.
- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: cs_math_e_branch3_lived_experience.

Unsure → cs_math_e_branch3_lived_experience. Written answer allowed. Board: both.

### cs_math_e_branch3_lived_experience (lived_experience)

At home or in class, thinking about people, records and shared tasks, which everyday task would you like to try?

- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.
- Plan how to welcome visitors to an imaginary class gathering — Course evidence: bhm: 2; next: stop.
- Map the passenger and baggage steps in an imagined airport visit — Course evidence: aviation: 2; next: stop.
- Plan a timetable and equipment list for an imaginary sports activity — Course evidence: sports: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### cs_math_e_sampler_work_style (work_style)

If you could try a new kind of class activity, what would you choose?

- Explore how an app could help with a daily task — Course evidence: bca: 2; next: cs_math_e_sampler_values.
- Explore how a useful device could work — Course evidence: coreeng: 2; next: cs_math_e_sampler_values.
- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: cs_math_e_sampler_values.
- Explore how a team plans and manages a shared task — Course evidence: bba: 2; next: cs_math_e_sampler_values.

Unsure → cs_math_e_sampler_values. Written answer allowed. Board: both.

### cs_math_e_sampler_values (values)

Which result from trying something new would matter most to you?

- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: cs_math_e_sampler_strength.
- A team carrying out a clear, workable plan — Course evidence: bba: 1; next: cs_math_e_sampler_strength.
- An app that reliably handles a useful task — Course evidence: bca: 1; next: cs_math_e_sampler_strength.
- A device working reliably for its users — Course evidence: coreeng: 1; next: cs_math_e_sampler_strength.

Unsure → cs_math_e_sampler_strength. Written answer allowed. Board: both.

### cs_math_e_sampler_strength (strength)

Which part of a new class activity would you feel most at ease helping with?

- Breaking an app idea into small steps — Course evidence: bca: 1; next: cs_math_e_sampler_doubt.
- Sketching how parts of a simple device fit together — Course evidence: coreeng: 1; next: cs_math_e_sampler_doubt.
- Sketching stages of a character's movement — Course evidence: vfx: 1; next: cs_math_e_sampler_doubt.
- Coordinating who does what for a shared task — Course evidence: bba: 1; next: cs_math_e_sampler_doubt.

Unsure → cs_math_e_sampler_doubt. Written answer allowed. Board: both.

### cs_math_e_sampler_doubt (doubt)

Even if these tasks are new to you, which would you like to try with help?

- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: cs_math_e_sampler_lived_experience.
- Exploring how to organise a team, even if we need to talk through different plans — Course evidence: bba: 1; next: cs_math_e_sampler_lived_experience.
- Exploring app building, even if finding mistakes takes patience — Course evidence: bca: 1; next: cs_math_e_sampler_lived_experience.
- Exploring device design, even if early attempts need changes — Course evidence: coreeng: 1; next: cs_math_e_sampler_lived_experience.

Unsure → cs_math_e_sampler_lived_experience. Written answer allowed. Board: both.

### cs_math_e_sampler_lived_experience (lived_experience)

At home or in class, which of these activities would you like to try?

- Sketch an improvement to an everyday tool — Course evidence: coreeng: 2; next: stop.
- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.
- Plan roles and supplies for an imaginary class activity — Course evidence: bba: 2; next: stop.
- Write the steps for an app that tracks borrowed books — Course evidence: bca: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

## commerce_maths / deep_dive

Start: commerce_maths_d_root.

Yes: bcom, bba, fintech, stats.
Partly: bcom, bba, fintech, civilservices, stats, bca, bhm, aviation, sports, law.

### commerce_maths_d_root (interest)

For a class activity involving records, choices and shared plans, which direction would you choose?

- Records, numbers and digital tools — Course evidence: bcom: 1, fintech: 1; next: commerce_maths_d_branch0_work_style.
- Managing teams and services — Course evidence: bba: 1, bhm: 1; next: commerce_maths_d_branch1_work_style.
- Fair rules and having a say — Course evidence: law: 1, civilservices: 1; next: commerce_maths_d_branch2_work_style.
- Visual stories and design — Course evidence: vfx: 1, fashion: 1; next: commerce_maths_d_branch3_work_style.

Unsure → commerce_maths_d_sampler_work_style. Written answer allowed. Board: both.

### commerce_maths_d_branch0_work_style (work_style)

For a class activity about records, numbers and digital tools, what would you choose to do?

- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: commerce_maths_d_branch0_values.
- Explore how online payments are recorded and checked — Course evidence: fintech: 2; next: commerce_maths_d_branch0_values.
- Explore what a table of results might tell us, even without a clear answer — Course evidence: stats: 2; next: commerce_maths_d_branch0_values.
- Explore how an app could help with a daily task — Course evidence: bca: 2; next: commerce_maths_d_branch0_values.

Unsure → commerce_maths_d_branch0_values. Written answer allowed. Board: both.

### commerce_maths_d_branch0_values (values)

What would you most like to see come from a project about records, numbers and digital tools?

- An explanation that says what the results can and cannot tell us — Course evidence: stats: 1; next: commerce_maths_d_branch0_strength.
- An app that reliably handles a useful task — Course evidence: bca: 1; next: commerce_maths_d_branch0_strength.
- Money records that others can trust — Course evidence: bcom: 1; next: commerce_maths_d_branch0_strength.
- Online payments that are easy to check — Course evidence: fintech: 1; next: commerce_maths_d_branch0_strength.

Unsure → commerce_maths_d_branch0_strength. Written answer allowed. Board: both.

### commerce_maths_d_branch0_strength (strength)

Where would you feel most at ease helping with records, numbers and digital tools?

- Matching fictional receipts to an expense record — Course evidence: bcom: 1; next: commerce_maths_d_branch0_doubt.
- Tracing fictional payments through a record — Course evidence: fintech: 1; next: commerce_maths_d_branch0_doubt.
- Organising observations into a clear table — Course evidence: stats: 1; next: commerce_maths_d_branch0_doubt.
- Breaking an app idea into small steps — Course evidence: bca: 1; next: commerce_maths_d_branch0_doubt.

Unsure → commerce_maths_d_branch0_doubt. Written answer allowed. Board: both.

### commerce_maths_d_branch0_doubt (doubt)

New to records, numbers and digital tools? Which task would you still like to try with help?

- Looking for patterns in results, even if there is no clear answer — Course evidence: stats: 1; next: commerce_maths_d_branch0_lived_experience.
- Exploring app building, even if finding mistakes takes patience — Course evidence: bca: 1; next: commerce_maths_d_branch0_lived_experience.
- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: commerce_maths_d_branch0_lived_experience.
- Exploring payment systems, even if records need careful checking — Course evidence: fintech: 1; next: commerce_maths_d_branch0_lived_experience.

Unsure → commerce_maths_d_branch0_lived_experience. Written answer allowed. Board: both.

### commerce_maths_d_branch0_lived_experience (lived_experience)

At home or in class, thinking about records, numbers and digital tools, which everyday task would you like to try?

- Trace a fictional digital purchase from payment to receipt — Course evidence: fintech: 2; next: stop.
- Make a small tally of everyday observations and look for patterns — Course evidence: stats: 2; next: stop.
- Write the steps for an app that tracks borrowed books — Course evidence: bca: 2; next: stop.
- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_maths_d_branch1_work_style (work_style)

For a class activity about managing teams and services, what would you choose to do?

- Explore how a team plans and manages a shared task — Course evidence: bba: 2; next: commerce_maths_d_branch1_values.
- Explore how guests can be welcomed and served — Course evidence: bhm: 2; next: commerce_maths_d_branch1_values.
- Explore how airport staff organise passengers and bags — Course evidence: aviation: 2; next: commerce_maths_d_branch1_values.
- Explore how a sports event could be organised — Course evidence: sports: 2; next: commerce_maths_d_branch1_values.

Unsure → commerce_maths_d_branch1_values. Written answer allowed. Board: both.

### commerce_maths_d_branch1_values (values)

What would you most like to see come from a project about managing teams and services?

- Passengers and bags reaching the right place — Course evidence: aviation: 1; next: commerce_maths_d_branch1_strength.
- A sports activity running smoothly for participants — Course evidence: sports: 1; next: commerce_maths_d_branch1_strength.
- A team carrying out a clear, workable plan — Course evidence: bba: 1; next: commerce_maths_d_branch1_strength.
- Guests feeling welcome and well looked after — Course evidence: bhm: 1; next: commerce_maths_d_branch1_strength.

Unsure → commerce_maths_d_branch1_strength. Written answer allowed. Board: both.

### commerce_maths_d_branch1_strength (strength)

Where would you feel most at ease helping with managing teams and services?

- Coordinating who does what for a shared task — Course evidence: bba: 1; next: commerce_maths_d_branch1_doubt.
- Planning a welcome, room setup and refreshments — Course evidence: bhm: 1; next: commerce_maths_d_branch1_doubt.
- Organising a checklist for helping passengers on an imaginary trip — Course evidence: aviation: 1; next: commerce_maths_d_branch1_doubt.
- Planning equipment and timing for a sports activity — Course evidence: sports: 1; next: commerce_maths_d_branch1_doubt.

Unsure → commerce_maths_d_branch1_doubt. Written answer allowed. Board: both.

### commerce_maths_d_branch1_doubt (doubt)

New to managing teams and services? Which task would you still like to try with help?

- Exploring how an airport runs, even if timings change — Course evidence: aviation: 1; next: commerce_maths_d_branch1_lived_experience.
- Exploring how to run a sports event, even if plans need quick changes — Course evidence: sports: 1; next: commerce_maths_d_branch1_lived_experience.
- Exploring how to organise a team, even if we need to talk through different plans — Course evidence: bba: 1; next: commerce_maths_d_branch1_lived_experience.
- Exploring guest service, even if several needs arise together — Course evidence: bhm: 1; next: commerce_maths_d_branch1_lived_experience.

Unsure → commerce_maths_d_branch1_lived_experience. Written answer allowed. Board: both.

### commerce_maths_d_branch1_lived_experience (lived_experience)

At home or in class, thinking about managing teams and services, which everyday task would you like to try?

- Plan how to welcome visitors to an imaginary class gathering — Course evidence: bhm: 2; next: stop.
- Map the passenger and baggage steps in an imagined airport visit — Course evidence: aviation: 2; next: stop.
- Plan a timetable and equipment list for an imaginary sports activity — Course evidence: sports: 2; next: stop.
- Plan roles and supplies for an imaginary class activity — Course evidence: bba: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_maths_d_branch2_work_style (work_style)

For a class activity about fair rules and having a say, what would you choose to do?

- Explore how rules and evidence can resolve a disagreement — Course evidence: law: 2; next: commerce_maths_d_branch2_values.
- Explore how a public decision affects different people — Course evidence: civilservices: 2; next: commerce_maths_d_branch2_values.
- Explore how a community could respond to a shared need — Course evidence: bsw: 2; next: commerce_maths_d_branch2_values.

Unsure → commerce_maths_d_branch2_values. Written answer allowed. Board: both.

### commerce_maths_d_branch2_values (values)

What would you most like to see come from a project about fair rules and having a say?

- People having a voice in support that affects them — Course evidence: bsw: 1; next: commerce_maths_d_branch2_strength.
- A disagreement being considered fairly through clear rules — Course evidence: law: 1; next: commerce_maths_d_branch2_strength.
- Public choices reflecting different people's needs — Course evidence: civilservices: 1; next: commerce_maths_d_branch2_strength.

Unsure → commerce_maths_d_branch2_strength. Written answer allowed. Board: both.

### commerce_maths_d_branch2_strength (strength)

Where would you feel most at ease helping with fair rules and having a say?

- Comparing how a shared decision affects different groups — Course evidence: civilservices: 1; next: commerce_maths_d_branch2_doubt.
- Listening to different needs before planning community support — Course evidence: bsw: 1; next: commerce_maths_d_branch2_doubt.
- Comparing both sides of a fictional rule dispute — Course evidence: law: 1; next: commerce_maths_d_branch2_doubt.

Unsure → commerce_maths_d_branch2_doubt. Written answer allowed. Board: both.

### commerce_maths_d_branch2_doubt (doubt)

New to fair rules and having a say? Which task would you still like to try with help?

- Exploring a rule dispute, even if both sides make a good point — Course evidence: law: 1; next: commerce_maths_d_branch2_lived_experience.
- Exploring public decisions, even if people want different things — Course evidence: civilservices: 1; next: commerce_maths_d_branch2_lived_experience.
- Exploring community work, even if people's needs differ — Course evidence: bsw: 1; next: commerce_maths_d_branch2_lived_experience.

Unsure → commerce_maths_d_branch2_lived_experience. Written answer allowed. Board: both.

### commerce_maths_d_branch2_lived_experience (lived_experience)

At home or in class, thinking about fair rules and having a say, which everyday task would you like to try?

- Discuss a fictional public-space decision from several viewpoints — Course evidence: civilservices: 2; next: stop.
- Imagine a local support activity and ask whose needs it should include — Course evidence: bsw: 2; next: stop.
- Read a fictional disagreement and note each side's reasons — Course evidence: law: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_maths_d_branch3_work_style (work_style)

For a class activity about visual stories and design, what would you choose to do?

- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: commerce_maths_d_branch3_values.
- Explore how fabric and clothing shapes work together — Course evidence: fashion: 2; next: commerce_maths_d_branch3_values.
- Explore how instructions on an app could be easier to follow — Course evidence: uiux: 2; next: commerce_maths_d_branch3_values.

Unsure → commerce_maths_d_branch3_values. Written answer allowed. Board: both.

### commerce_maths_d_branch3_values (values)

What would you most like to see come from a project about visual stories and design?

- People finding a digital task easier to complete — Course evidence: uiux: 1; next: commerce_maths_d_branch3_strength.
- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: commerce_maths_d_branch3_strength.
- Clothes that are comfortable and show someone's style — Course evidence: fashion: 1; next: commerce_maths_d_branch3_strength.

Unsure → commerce_maths_d_branch3_strength. Written answer allowed. Board: both.

### commerce_maths_d_branch3_strength (strength)

Where would you feel most at ease helping with visual stories and design?

- Sketching clothes that let people move comfortably — Course evidence: fashion: 1; next: commerce_maths_d_branch3_doubt.
- Sketching clearer buttons and instructions for a screen — Course evidence: uiux: 1; next: commerce_maths_d_branch3_doubt.
- Sketching stages of a character's movement — Course evidence: vfx: 1; next: commerce_maths_d_branch3_doubt.

Unsure → commerce_maths_d_branch3_doubt. Written answer allowed. Board: both.

### commerce_maths_d_branch3_doubt (doubt)

New to visual stories and design? Which task would you still like to try with help?

- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: commerce_maths_d_branch3_lived_experience.
- Exploring garment design, even if patterns need several adjustments — Course evidence: fashion: 1; next: commerce_maths_d_branch3_lived_experience.
- Exploring app screen designs, even if people need different things — Course evidence: uiux: 1; next: commerce_maths_d_branch3_lived_experience.

Unsure → commerce_maths_d_branch3_lived_experience. Written answer allowed. Board: both.

### commerce_maths_d_branch3_lived_experience (lived_experience)

At home or in class, thinking about visual stories and design, which everyday task would you like to try?

- Sketch a clothing detail and imagine how to put it together — Course evidence: fashion: 2; next: stop.
- Draw a clearer screen for an imaginary school notice app — Course evidence: uiux: 2; next: stop.
- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_maths_d_sampler_work_style (work_style)

If you could try a new kind of class activity, what would you choose?

- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: commerce_maths_d_sampler_values.
- Explore how a team plans and manages a shared task — Course evidence: bba: 2; next: commerce_maths_d_sampler_values.
- Explore how rules and evidence can resolve a disagreement — Course evidence: law: 2; next: commerce_maths_d_sampler_values.
- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: commerce_maths_d_sampler_values.

Unsure → commerce_maths_d_sampler_values. Written answer allowed. Board: both.

### commerce_maths_d_sampler_values (values)

Which result from trying something new would matter most to you?

- A disagreement being considered fairly through clear rules — Course evidence: law: 1; next: commerce_maths_d_sampler_strength.
- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: commerce_maths_d_sampler_strength.
- Money records that others can trust — Course evidence: bcom: 1; next: commerce_maths_d_sampler_strength.
- A team carrying out a clear, workable plan — Course evidence: bba: 1; next: commerce_maths_d_sampler_strength.

Unsure → commerce_maths_d_sampler_strength. Written answer allowed. Board: both.

### commerce_maths_d_sampler_strength (strength)

Which part of a new class activity would you feel most at ease helping with?

- Matching fictional receipts to an expense record — Course evidence: bcom: 1; next: commerce_maths_d_sampler_doubt.
- Coordinating who does what for a shared task — Course evidence: bba: 1; next: commerce_maths_d_sampler_doubt.
- Comparing both sides of a fictional rule dispute — Course evidence: law: 1; next: commerce_maths_d_sampler_doubt.
- Sketching stages of a character's movement — Course evidence: vfx: 1; next: commerce_maths_d_sampler_doubt.

Unsure → commerce_maths_d_sampler_doubt. Written answer allowed. Board: both.

### commerce_maths_d_sampler_doubt (doubt)

Even if these tasks are new to you, which would you like to try with help?

- Exploring a rule dispute, even if both sides make a good point — Course evidence: law: 1; next: commerce_maths_d_sampler_lived_experience.
- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: commerce_maths_d_sampler_lived_experience.
- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: commerce_maths_d_sampler_lived_experience.
- Exploring how to organise a team, even if we need to talk through different plans — Course evidence: bba: 1; next: commerce_maths_d_sampler_lived_experience.

Unsure → commerce_maths_d_sampler_lived_experience. Written answer allowed. Board: both.

### commerce_maths_d_sampler_lived_experience (lived_experience)

At home or in class, which of these activities would you like to try?

- Plan roles and supplies for an imaginary class activity — Course evidence: bba: 2; next: stop.
- Read a fictional disagreement and note each side's reasons — Course evidence: law: 2; next: stop.
- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.
- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

## commerce_maths / explore

Start: commerce_maths_e_root.

### commerce_maths_e_root (interest)

For a class activity involving records, choices and shared plans, which direction would you choose?

- Records, numbers and digital tools — Course evidence: bcom: 1, fintech: 1; next: commerce_maths_e_branch0_work_style.
- Organising teams and welcoming visitors — Course evidence: bba: 1, bhm: 1; next: commerce_maths_e_branch1_work_style.
- Visual stories and design — Course evidence: vfx: 1, vc: 1; next: commerce_maths_e_branch2_work_style.
- People, rules and public choices — Course evidence: law: 1, bsw: 1; next: commerce_maths_e_branch3_work_style.

Unsure → commerce_maths_e_sampler_work_style. Written answer allowed. Board: both.

### commerce_maths_e_branch0_work_style (work_style)

For a class activity about records, numbers and digital tools, what would you choose to do?

- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: commerce_maths_e_branch0_values.
- Explore how online payments are recorded and checked — Course evidence: fintech: 2; next: commerce_maths_e_branch0_values.
- Explore what a table of results might tell us, even without a clear answer — Course evidence: stats: 2; next: commerce_maths_e_branch0_values.
- Explore how an app could help with a daily task — Course evidence: bca: 2; next: commerce_maths_e_branch0_values.

Unsure → commerce_maths_e_branch0_values. Written answer allowed. Board: both.

### commerce_maths_e_branch0_values (values)

What would you most like to see come from a project about records, numbers and digital tools?

- An explanation that says what the results can and cannot tell us — Course evidence: stats: 1; next: commerce_maths_e_branch0_strength.
- An app that reliably handles a useful task — Course evidence: bca: 1; next: commerce_maths_e_branch0_strength.
- Money records that others can trust — Course evidence: bcom: 1; next: commerce_maths_e_branch0_strength.
- Online payments that are easy to check — Course evidence: fintech: 1; next: commerce_maths_e_branch0_strength.

Unsure → commerce_maths_e_branch0_strength. Written answer allowed. Board: both.

### commerce_maths_e_branch0_strength (strength)

Where would you feel most at ease helping with records, numbers and digital tools?

- Matching fictional receipts to an expense record — Course evidence: bcom: 1; next: commerce_maths_e_branch0_doubt.
- Tracing fictional payments through a record — Course evidence: fintech: 1; next: commerce_maths_e_branch0_doubt.
- Organising observations into a clear table — Course evidence: stats: 1; next: commerce_maths_e_branch0_doubt.
- Breaking an app idea into small steps — Course evidence: bca: 1; next: commerce_maths_e_branch0_doubt.

Unsure → commerce_maths_e_branch0_doubt. Written answer allowed. Board: both.

### commerce_maths_e_branch0_doubt (doubt)

New to records, numbers and digital tools? Which task would you still like to try with help?

- Looking for patterns in results, even if there is no clear answer — Course evidence: stats: 1; next: commerce_maths_e_branch0_lived_experience.
- Exploring app building, even if finding mistakes takes patience — Course evidence: bca: 1; next: commerce_maths_e_branch0_lived_experience.
- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: commerce_maths_e_branch0_lived_experience.
- Exploring payment systems, even if records need careful checking — Course evidence: fintech: 1; next: commerce_maths_e_branch0_lived_experience.

Unsure → commerce_maths_e_branch0_lived_experience. Written answer allowed. Board: both.

### commerce_maths_e_branch0_lived_experience (lived_experience)

At home or in class, thinking about records, numbers and digital tools, which everyday task would you like to try?

- Trace a fictional digital purchase from payment to receipt — Course evidence: fintech: 2; next: stop.
- Make a small tally of everyday observations and look for patterns — Course evidence: stats: 2; next: stop.
- Write the steps for an app that tracks borrowed books — Course evidence: bca: 2; next: stop.
- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_maths_e_branch1_work_style (work_style)

For a class activity about organising teams and welcoming visitors, what would you choose to do?

- Explore how a team plans and manages a shared task — Course evidence: bba: 2; next: commerce_maths_e_branch1_values.
- Explore how guests can be welcomed and served — Course evidence: bhm: 2; next: commerce_maths_e_branch1_values.
- Explore how airport staff organise passengers and bags — Course evidence: aviation: 2; next: commerce_maths_e_branch1_values.
- Explore how a sports event could be organised — Course evidence: sports: 2; next: commerce_maths_e_branch1_values.

Unsure → commerce_maths_e_branch1_values. Written answer allowed. Board: both.

### commerce_maths_e_branch1_values (values)

What would you most like to see come from a project about organising teams and welcoming visitors?

- Passengers and bags reaching the right place — Course evidence: aviation: 1; next: commerce_maths_e_branch1_strength.
- A sports activity running smoothly for participants — Course evidence: sports: 1; next: commerce_maths_e_branch1_strength.
- A team carrying out a clear, workable plan — Course evidence: bba: 1; next: commerce_maths_e_branch1_strength.
- Guests feeling welcome and well looked after — Course evidence: bhm: 1; next: commerce_maths_e_branch1_strength.

Unsure → commerce_maths_e_branch1_strength. Written answer allowed. Board: both.

### commerce_maths_e_branch1_strength (strength)

Where would you feel most at ease helping with organising teams and welcoming visitors?

- Coordinating who does what for a shared task — Course evidence: bba: 1; next: commerce_maths_e_branch1_doubt.
- Planning a welcome, room setup and refreshments — Course evidence: bhm: 1; next: commerce_maths_e_branch1_doubt.
- Organising a checklist for helping passengers on an imaginary trip — Course evidence: aviation: 1; next: commerce_maths_e_branch1_doubt.
- Planning equipment and timing for a sports activity — Course evidence: sports: 1; next: commerce_maths_e_branch1_doubt.

Unsure → commerce_maths_e_branch1_doubt. Written answer allowed. Board: both.

### commerce_maths_e_branch1_doubt (doubt)

New to organising teams and welcoming visitors? Which task would you still like to try with help?

- Exploring how an airport runs, even if timings change — Course evidence: aviation: 1; next: commerce_maths_e_branch1_lived_experience.
- Exploring how to run a sports event, even if plans need quick changes — Course evidence: sports: 1; next: commerce_maths_e_branch1_lived_experience.
- Exploring how to organise a team, even if we need to talk through different plans — Course evidence: bba: 1; next: commerce_maths_e_branch1_lived_experience.
- Exploring guest service, even if several needs arise together — Course evidence: bhm: 1; next: commerce_maths_e_branch1_lived_experience.

Unsure → commerce_maths_e_branch1_lived_experience. Written answer allowed. Board: both.

### commerce_maths_e_branch1_lived_experience (lived_experience)

At home or in class, thinking about organising teams and welcoming visitors, which everyday task would you like to try?

- Plan how to welcome visitors to an imaginary class gathering — Course evidence: bhm: 2; next: stop.
- Map the passenger and baggage steps in an imagined airport visit — Course evidence: aviation: 2; next: stop.
- Plan a timetable and equipment list for an imaginary sports activity — Course evidence: sports: 2; next: stop.
- Plan roles and supplies for an imaginary class activity — Course evidence: bba: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_maths_e_branch2_work_style (work_style)

For a class activity about visual stories and design, what would you choose to do?

- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: commerce_maths_e_branch2_values.
- Explore how a real-life story could be told visually — Course evidence: vc: 2; next: commerce_maths_e_branch2_values.
- Explore how instructions on an app could be easier to follow — Course evidence: uiux: 2; next: commerce_maths_e_branch2_values.
- Explore how fabric and clothing shapes work together — Course evidence: fashion: 2; next: commerce_maths_e_branch2_values.

Unsure → commerce_maths_e_branch2_values. Written answer allowed. Board: both.

### commerce_maths_e_branch2_values (values)

What would you most like to see come from a project about visual stories and design?

- People finding a digital task easier to complete — Course evidence: uiux: 1; next: commerce_maths_e_branch2_strength.
- Clothes that are comfortable and show someone's style — Course evidence: fashion: 1; next: commerce_maths_e_branch2_strength.
- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: commerce_maths_e_branch2_strength.
- A visual story communicating someone's experience — Course evidence: vc: 1; next: commerce_maths_e_branch2_strength.

Unsure → commerce_maths_e_branch2_strength. Written answer allowed. Board: both.

### commerce_maths_e_branch2_strength (strength)

Where would you feel most at ease helping with visual stories and design?

- Sketching stages of a character's movement — Course evidence: vfx: 1; next: commerce_maths_e_branch2_doubt.
- Arranging pictures to tell a clear story — Course evidence: vc: 1; next: commerce_maths_e_branch2_doubt.
- Sketching clearer buttons and instructions for a screen — Course evidence: uiux: 1; next: commerce_maths_e_branch2_doubt.
- Sketching clothes that let people move comfortably — Course evidence: fashion: 1; next: commerce_maths_e_branch2_doubt.

Unsure → commerce_maths_e_branch2_doubt. Written answer allowed. Board: both.

### commerce_maths_e_branch2_doubt (doubt)

New to visual stories and design? Which task would you still like to try with help?

- Exploring app screen designs, even if people need different things — Course evidence: uiux: 1; next: commerce_maths_e_branch2_lived_experience.
- Exploring garment design, even if patterns need several adjustments — Course evidence: fashion: 1; next: commerce_maths_e_branch2_lived_experience.
- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: commerce_maths_e_branch2_lived_experience.
- Exploring visual storytelling, even if the first version feels unclear — Course evidence: vc: 1; next: commerce_maths_e_branch2_lived_experience.

Unsure → commerce_maths_e_branch2_lived_experience. Written answer allowed. Board: both.

### commerce_maths_e_branch2_lived_experience (lived_experience)

At home or in class, thinking about visual stories and design, which everyday task would you like to try?

- Arrange sketches or photos to tell an everyday story — Course evidence: vc: 2; next: stop.
- Draw a clearer screen for an imaginary school notice app — Course evidence: uiux: 2; next: stop.
- Sketch a clothing detail and imagine how to put it together — Course evidence: fashion: 2; next: stop.
- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_maths_e_branch3_work_style (work_style)

For a class activity about people, rules and public choices, what would you choose to do?

- Explore how rules and evidence can resolve a disagreement — Course evidence: law: 2; next: commerce_maths_e_branch3_values.
- Explore how a community could respond to a shared need — Course evidence: bsw: 2; next: commerce_maths_e_branch3_values.
- Explore why people respond differently to a situation — Course evidence: psych: 2; next: commerce_maths_e_branch3_values.
- Explore how a public decision affects different people — Course evidence: civilservices: 2; next: commerce_maths_e_branch3_values.

Unsure → commerce_maths_e_branch3_values. Written answer allowed. Board: both.

### commerce_maths_e_branch3_values (values)

What would you most like to see come from a project about people, rules and public choices?

- A better understanding of people's thoughts and feelings — Course evidence: psych: 1; next: commerce_maths_e_branch3_strength.
- Public choices reflecting different people's needs — Course evidence: civilservices: 1; next: commerce_maths_e_branch3_strength.
- A disagreement being considered fairly through clear rules — Course evidence: law: 1; next: commerce_maths_e_branch3_strength.
- People having a voice in support that affects them — Course evidence: bsw: 1; next: commerce_maths_e_branch3_strength.

Unsure → commerce_maths_e_branch3_strength. Written answer allowed. Board: both.

### commerce_maths_e_branch3_strength (strength)

Where would you feel most at ease helping with people, rules and public choices?

- Comparing both sides of a fictional rule dispute — Course evidence: law: 1; next: commerce_maths_e_branch3_doubt.
- Listening to different needs before planning community support — Course evidence: bsw: 1; next: commerce_maths_e_branch3_doubt.
- Noticing different reactions without judging them — Course evidence: psych: 1; next: commerce_maths_e_branch3_doubt.
- Comparing how a shared decision affects different groups — Course evidence: civilservices: 1; next: commerce_maths_e_branch3_doubt.

Unsure → commerce_maths_e_branch3_doubt. Written answer allowed. Board: both.

### commerce_maths_e_branch3_doubt (doubt)

New to people, rules and public choices? Which task would you still like to try with help?

- Exploring behaviour, even if there is no simple explanation — Course evidence: psych: 1; next: commerce_maths_e_branch3_lived_experience.
- Exploring public decisions, even if people want different things — Course evidence: civilservices: 1; next: commerce_maths_e_branch3_lived_experience.
- Exploring a rule dispute, even if both sides make a good point — Course evidence: law: 1; next: commerce_maths_e_branch3_lived_experience.
- Exploring community work, even if people's needs differ — Course evidence: bsw: 1; next: commerce_maths_e_branch3_lived_experience.

Unsure → commerce_maths_e_branch3_lived_experience. Written answer allowed. Board: both.

### commerce_maths_e_branch3_lived_experience (lived_experience)

At home or in class, thinking about people, rules and public choices, which everyday task would you like to try?

- Imagine a local support activity and ask whose needs it should include — Course evidence: bsw: 2; next: stop.
- Compare fictional characters' reactions to the same everyday event — Course evidence: psych: 2; next: stop.
- Discuss a fictional public-space decision from several viewpoints — Course evidence: civilservices: 2; next: stop.
- Read a fictional disagreement and note each side's reasons — Course evidence: law: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_maths_e_sampler_work_style (work_style)

If you could try a new kind of class activity, what would you choose?

- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: commerce_maths_e_sampler_values.
- Explore how a team plans and manages a shared task — Course evidence: bba: 2; next: commerce_maths_e_sampler_values.
- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: commerce_maths_e_sampler_values.
- Explore how rules and evidence can resolve a disagreement — Course evidence: law: 2; next: commerce_maths_e_sampler_values.

Unsure → commerce_maths_e_sampler_values. Written answer allowed. Board: both.

### commerce_maths_e_sampler_values (values)

Which result from trying something new would matter most to you?

- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: commerce_maths_e_sampler_strength.
- A disagreement being considered fairly through clear rules — Course evidence: law: 1; next: commerce_maths_e_sampler_strength.
- Money records that others can trust — Course evidence: bcom: 1; next: commerce_maths_e_sampler_strength.
- A team carrying out a clear, workable plan — Course evidence: bba: 1; next: commerce_maths_e_sampler_strength.

Unsure → commerce_maths_e_sampler_strength. Written answer allowed. Board: both.

### commerce_maths_e_sampler_strength (strength)

Which part of a new class activity would you feel most at ease helping with?

- Matching fictional receipts to an expense record — Course evidence: bcom: 1; next: commerce_maths_e_sampler_doubt.
- Coordinating who does what for a shared task — Course evidence: bba: 1; next: commerce_maths_e_sampler_doubt.
- Sketching stages of a character's movement — Course evidence: vfx: 1; next: commerce_maths_e_sampler_doubt.
- Comparing both sides of a fictional rule dispute — Course evidence: law: 1; next: commerce_maths_e_sampler_doubt.

Unsure → commerce_maths_e_sampler_doubt. Written answer allowed. Board: both.

### commerce_maths_e_sampler_doubt (doubt)

Even if these tasks are new to you, which would you like to try with help?

- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: commerce_maths_e_sampler_lived_experience.
- Exploring a rule dispute, even if both sides make a good point — Course evidence: law: 1; next: commerce_maths_e_sampler_lived_experience.
- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: commerce_maths_e_sampler_lived_experience.
- Exploring how to organise a team, even if we need to talk through different plans — Course evidence: bba: 1; next: commerce_maths_e_sampler_lived_experience.

Unsure → commerce_maths_e_sampler_lived_experience. Written answer allowed. Board: both.

### commerce_maths_e_sampler_lived_experience (lived_experience)

At home or in class, which of these activities would you like to try?

- Plan roles and supplies for an imaginary class activity — Course evidence: bba: 2; next: stop.
- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.
- Read a fictional disagreement and note each side's reasons — Course evidence: law: 2; next: stop.
- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

## commerce_ca / deep_dive

Start: commerce_ca_d_root.

Yes: bcom, bba.
Partly: bcom, bba, civilservices, bhm, aviation, sports, law, vfx.

### commerce_ca_d_root (interest)

For a class activity about useful apps and people's needs, which direction would you choose?

- Records and team decisions — Course evidence: bcom: 1, bba: 1; next: commerce_ca_d_branch0_work_style.
- Planning services and fair rules — Course evidence: bhm: 1, aviation: 1; next: commerce_ca_d_branch1_work_style.
- Pictures, stories and community activities — Course evidence: vfx: 1, fashion: 1; next: commerce_ca_d_branch2_work_style.

Unsure → commerce_ca_d_sampler_work_style. Written answer allowed. Board: both.

### commerce_ca_d_branch0_work_style (work_style)

For a class activity about records and team decisions, what would you choose to do?

- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: commerce_ca_d_branch0_values.
- Explore how a team plans and manages a shared task — Course evidence: bba: 2; next: commerce_ca_d_branch0_values.
- Explore how a public decision affects different people — Course evidence: civilservices: 2; next: commerce_ca_d_branch0_values.

Unsure → commerce_ca_d_branch0_values. Written answer allowed. Board: both.

### commerce_ca_d_branch0_values (values)

What would you most like to see come from a project about records and team decisions?

- Public choices reflecting different people's needs — Course evidence: civilservices: 1; next: commerce_ca_d_branch0_strength.
- Money records that others can trust — Course evidence: bcom: 1; next: commerce_ca_d_branch0_strength.
- A team carrying out a clear, workable plan — Course evidence: bba: 1; next: commerce_ca_d_branch0_strength.

Unsure → commerce_ca_d_branch0_strength. Written answer allowed. Board: both.

### commerce_ca_d_branch0_strength (strength)

Where would you feel most at ease helping with records and team decisions?

- Coordinating who does what for a shared task — Course evidence: bba: 1; next: commerce_ca_d_branch0_doubt.
- Comparing how a shared decision affects different groups — Course evidence: civilservices: 1; next: commerce_ca_d_branch0_doubt.
- Matching fictional receipts to an expense record — Course evidence: bcom: 1; next: commerce_ca_d_branch0_doubt.

Unsure → commerce_ca_d_branch0_doubt. Written answer allowed. Board: both.

### commerce_ca_d_branch0_doubt (doubt)

New to records and team decisions? Which task would you still like to try with help?

- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: commerce_ca_d_branch0_lived_experience.
- Exploring how to organise a team, even if we need to talk through different plans — Course evidence: bba: 1; next: commerce_ca_d_branch0_lived_experience.
- Exploring public decisions, even if people want different things — Course evidence: civilservices: 1; next: commerce_ca_d_branch0_lived_experience.

Unsure → commerce_ca_d_branch0_lived_experience. Written answer allowed. Board: both.

### commerce_ca_d_branch0_lived_experience (lived_experience)

At home or in class, thinking about records and team decisions, which everyday task would you like to try?

- Plan roles and supplies for an imaginary class activity — Course evidence: bba: 2; next: stop.
- Discuss a fictional public-space decision from several viewpoints — Course evidence: civilservices: 2; next: stop.
- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_ca_d_branch1_work_style (work_style)

For a class activity about planning services and fair rules, what would you choose to do?

- Explore how guests can be welcomed and served — Course evidence: bhm: 2; next: commerce_ca_d_branch1_values.
- Explore how airport staff organise passengers and bags — Course evidence: aviation: 2; next: commerce_ca_d_branch1_values.
- Explore how a sports event could be organised — Course evidence: sports: 2; next: commerce_ca_d_branch1_values.
- Explore how rules and evidence can resolve a disagreement — Course evidence: law: 2; next: commerce_ca_d_branch1_values.

Unsure → commerce_ca_d_branch1_values. Written answer allowed. Board: both.

### commerce_ca_d_branch1_values (values)

What would you most like to see come from a project about planning services and fair rules?

- A sports activity running smoothly for participants — Course evidence: sports: 1; next: commerce_ca_d_branch1_strength.
- A disagreement being considered fairly through clear rules — Course evidence: law: 1; next: commerce_ca_d_branch1_strength.
- Guests feeling welcome and well looked after — Course evidence: bhm: 1; next: commerce_ca_d_branch1_strength.
- Passengers and bags reaching the right place — Course evidence: aviation: 1; next: commerce_ca_d_branch1_strength.

Unsure → commerce_ca_d_branch1_strength. Written answer allowed. Board: both.

### commerce_ca_d_branch1_strength (strength)

Where would you feel most at ease helping with planning services and fair rules?

- Planning a welcome, room setup and refreshments — Course evidence: bhm: 1; next: commerce_ca_d_branch1_doubt.
- Organising a checklist for helping passengers on an imaginary trip — Course evidence: aviation: 1; next: commerce_ca_d_branch1_doubt.
- Planning equipment and timing for a sports activity — Course evidence: sports: 1; next: commerce_ca_d_branch1_doubt.
- Comparing both sides of a fictional rule dispute — Course evidence: law: 1; next: commerce_ca_d_branch1_doubt.

Unsure → commerce_ca_d_branch1_doubt. Written answer allowed. Board: both.

### commerce_ca_d_branch1_doubt (doubt)

New to planning services and fair rules? Which task would you still like to try with help?

- Exploring how to run a sports event, even if plans need quick changes — Course evidence: sports: 1; next: commerce_ca_d_branch1_lived_experience.
- Exploring a rule dispute, even if both sides make a good point — Course evidence: law: 1; next: commerce_ca_d_branch1_lived_experience.
- Exploring guest service, even if several needs arise together — Course evidence: bhm: 1; next: commerce_ca_d_branch1_lived_experience.
- Exploring how an airport runs, even if timings change — Course evidence: aviation: 1; next: commerce_ca_d_branch1_lived_experience.

Unsure → commerce_ca_d_branch1_lived_experience. Written answer allowed. Board: both.

### commerce_ca_d_branch1_lived_experience (lived_experience)

At home or in class, thinking about planning services and fair rules, which everyday task would you like to try?

- Map the passenger and baggage steps in an imagined airport visit — Course evidence: aviation: 2; next: stop.
- Plan a timetable and equipment list for an imaginary sports activity — Course evidence: sports: 2; next: stop.
- Read a fictional disagreement and note each side's reasons — Course evidence: law: 2; next: stop.
- Plan how to welcome visitors to an imaginary class gathering — Course evidence: bhm: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_ca_d_branch2_work_style (work_style)

For a class activity about pictures, stories and community activities, what would you choose to do?

- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: commerce_ca_d_branch2_values.
- Explore how fabric and clothing shapes work together — Course evidence: fashion: 2; next: commerce_ca_d_branch2_values.
- Explore how a community could respond to a shared need — Course evidence: bsw: 2; next: commerce_ca_d_branch2_values.

Unsure → commerce_ca_d_branch2_values. Written answer allowed. Board: both.

### commerce_ca_d_branch2_values (values)

What would you most like to see come from a project about pictures, stories and community activities?

- People having a voice in support that affects them — Course evidence: bsw: 1; next: commerce_ca_d_branch2_strength.
- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: commerce_ca_d_branch2_strength.
- Clothes that are comfortable and show someone's style — Course evidence: fashion: 1; next: commerce_ca_d_branch2_strength.

Unsure → commerce_ca_d_branch2_strength. Written answer allowed. Board: both.

### commerce_ca_d_branch2_strength (strength)

Where would you feel most at ease helping with pictures, stories and community activities?

- Sketching clothes that let people move comfortably — Course evidence: fashion: 1; next: commerce_ca_d_branch2_doubt.
- Listening to different needs before planning community support — Course evidence: bsw: 1; next: commerce_ca_d_branch2_doubt.
- Sketching stages of a character's movement — Course evidence: vfx: 1; next: commerce_ca_d_branch2_doubt.

Unsure → commerce_ca_d_branch2_doubt. Written answer allowed. Board: both.

### commerce_ca_d_branch2_doubt (doubt)

New to pictures, stories and community activities? Which task would you still like to try with help?

- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: commerce_ca_d_branch2_lived_experience.
- Exploring garment design, even if patterns need several adjustments — Course evidence: fashion: 1; next: commerce_ca_d_branch2_lived_experience.
- Exploring community work, even if people's needs differ — Course evidence: bsw: 1; next: commerce_ca_d_branch2_lived_experience.

Unsure → commerce_ca_d_branch2_lived_experience. Written answer allowed. Board: both.

### commerce_ca_d_branch2_lived_experience (lived_experience)

At home or in class, thinking about pictures, stories and community activities, which everyday task would you like to try?

- Sketch a clothing detail and imagine how to put it together — Course evidence: fashion: 2; next: stop.
- Imagine a local support activity and ask whose needs it should include — Course evidence: bsw: 2; next: stop.
- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_ca_d_sampler_work_style (work_style)

If you could try a new kind of class activity, what would you choose?

- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: commerce_ca_d_sampler_values.
- Explore how guests can be welcomed and served — Course evidence: bhm: 2; next: commerce_ca_d_sampler_values.
- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: commerce_ca_d_sampler_values.

Unsure → commerce_ca_d_sampler_values. Written answer allowed. Board: both.

### commerce_ca_d_sampler_values (values)

Which result from trying something new would matter most to you?

- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: commerce_ca_d_sampler_strength.
- Money records that others can trust — Course evidence: bcom: 1; next: commerce_ca_d_sampler_strength.
- Guests feeling welcome and well looked after — Course evidence: bhm: 1; next: commerce_ca_d_sampler_strength.

Unsure → commerce_ca_d_sampler_strength. Written answer allowed. Board: both.

### commerce_ca_d_sampler_strength (strength)

Which part of a new class activity would you feel most at ease helping with?

- Planning a welcome, room setup and refreshments — Course evidence: bhm: 1; next: commerce_ca_d_sampler_doubt.
- Sketching stages of a character's movement — Course evidence: vfx: 1; next: commerce_ca_d_sampler_doubt.
- Matching fictional receipts to an expense record — Course evidence: bcom: 1; next: commerce_ca_d_sampler_doubt.

Unsure → commerce_ca_d_sampler_doubt. Written answer allowed. Board: both.

### commerce_ca_d_sampler_doubt (doubt)

Even if these tasks are new to you, which would you like to try with help?

- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: commerce_ca_d_sampler_lived_experience.
- Exploring guest service, even if several needs arise together — Course evidence: bhm: 1; next: commerce_ca_d_sampler_lived_experience.
- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: commerce_ca_d_sampler_lived_experience.

Unsure → commerce_ca_d_sampler_lived_experience. Written answer allowed. Board: both.

### commerce_ca_d_sampler_lived_experience (lived_experience)

At home or in class, which of these activities would you like to try?

- Plan how to welcome visitors to an imaginary class gathering — Course evidence: bhm: 2; next: stop.
- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.
- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

## commerce_ca / explore

Start: commerce_ca_e_root.

### commerce_ca_e_root (interest)

For a class activity about useful apps and people's needs, which direction would you choose?

- Making everyday tasks easier with apps — Course evidence: bca: 1, fintech: 1; next: commerce_ca_e_branch0_work_style.
- Records and helping people get things done — Course evidence: bcom: 1, bba: 1; next: commerce_ca_e_branch1_work_style.
- Stories, characters and clothing — Course evidence: vfx: 1, vc: 1; next: commerce_ca_e_branch2_work_style.
- People and shared decisions — Course evidence: bsw: 1, psych: 1; next: commerce_ca_e_branch3_work_style.

Unsure → commerce_ca_e_sampler_work_style. Written answer allowed. Board: both.

### commerce_ca_e_branch0_work_style (work_style)

For a class activity about making everyday tasks easier with apps, what would you choose to do?

- Explore how an app could help with a daily task — Course evidence: bca: 2; next: commerce_ca_e_branch0_values.
- Explore how online payments are recorded and checked — Course evidence: fintech: 2; next: commerce_ca_e_branch0_values.
- Explore how instructions on an app could be easier to follow — Course evidence: uiux: 2; next: commerce_ca_e_branch0_values.
- Explore what a table of results might tell us, even without a clear answer — Course evidence: stats: 2; next: commerce_ca_e_branch0_values.

Unsure → commerce_ca_e_branch0_values. Written answer allowed. Board: both.

### commerce_ca_e_branch0_values (values)

What would you most like to see come from a project about making everyday tasks easier with apps?

- People finding a digital task easier to complete — Course evidence: uiux: 1; next: commerce_ca_e_branch0_strength.
- An explanation that says what the results can and cannot tell us — Course evidence: stats: 1; next: commerce_ca_e_branch0_strength.
- An app that reliably handles a useful task — Course evidence: bca: 1; next: commerce_ca_e_branch0_strength.
- Online payments that are easy to check — Course evidence: fintech: 1; next: commerce_ca_e_branch0_strength.

Unsure → commerce_ca_e_branch0_strength. Written answer allowed. Board: both.

### commerce_ca_e_branch0_strength (strength)

Where would you feel most at ease helping with making everyday tasks easier with apps?

- Breaking an app idea into small steps — Course evidence: bca: 1; next: commerce_ca_e_branch0_doubt.
- Tracing fictional payments through a record — Course evidence: fintech: 1; next: commerce_ca_e_branch0_doubt.
- Sketching clearer buttons and instructions for a screen — Course evidence: uiux: 1; next: commerce_ca_e_branch0_doubt.
- Organising observations into a clear table — Course evidence: stats: 1; next: commerce_ca_e_branch0_doubt.

Unsure → commerce_ca_e_branch0_doubt. Written answer allowed. Board: both.

### commerce_ca_e_branch0_doubt (doubt)

New to making everyday tasks easier with apps? Which task would you still like to try with help?

- Exploring app screen designs, even if people need different things — Course evidence: uiux: 1; next: commerce_ca_e_branch0_lived_experience.
- Looking for patterns in results, even if there is no clear answer — Course evidence: stats: 1; next: commerce_ca_e_branch0_lived_experience.
- Exploring app building, even if finding mistakes takes patience — Course evidence: bca: 1; next: commerce_ca_e_branch0_lived_experience.
- Exploring payment systems, even if records need careful checking — Course evidence: fintech: 1; next: commerce_ca_e_branch0_lived_experience.

Unsure → commerce_ca_e_branch0_lived_experience. Written answer allowed. Board: both.

### commerce_ca_e_branch0_lived_experience (lived_experience)

At home or in class, thinking about making everyday tasks easier with apps, which everyday task would you like to try?

- Trace a fictional digital purchase from payment to receipt — Course evidence: fintech: 2; next: stop.
- Draw a clearer screen for an imaginary school notice app — Course evidence: uiux: 2; next: stop.
- Make a small tally of everyday observations and look for patterns — Course evidence: stats: 2; next: stop.
- Write the steps for an app that tracks borrowed books — Course evidence: bca: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_ca_e_branch1_work_style (work_style)

For a class activity about records and helping people get things done, what would you choose to do?

- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: commerce_ca_e_branch1_values.
- Explore how a team plans and manages a shared task — Course evidence: bba: 2; next: commerce_ca_e_branch1_values.
- Explore how guests can be welcomed and served — Course evidence: bhm: 2; next: commerce_ca_e_branch1_values.
- Explore how airport staff organise passengers and bags — Course evidence: aviation: 2; next: commerce_ca_e_branch1_values.

Unsure → commerce_ca_e_branch1_values. Written answer allowed. Board: both.

### commerce_ca_e_branch1_values (values)

What would you most like to see come from a project about records and helping people get things done?

- Guests feeling welcome and well looked after — Course evidence: bhm: 1; next: commerce_ca_e_branch1_strength.
- Passengers and bags reaching the right place — Course evidence: aviation: 1; next: commerce_ca_e_branch1_strength.
- A sports activity running smoothly for participants — Course evidence: sports: 1; next: commerce_ca_e_branch1_strength.
- Money records that others can trust — Course evidence: bcom: 1; next: commerce_ca_e_branch1_strength.

Unsure → commerce_ca_e_branch1_strength. Written answer allowed. Board: both.

### commerce_ca_e_branch1_strength (strength)

Where would you feel most at ease helping with records and helping people get things done?

- Planning equipment and timing for a sports activity — Course evidence: sports: 1; next: commerce_ca_e_branch1_doubt.
- Matching fictional receipts to an expense record — Course evidence: bcom: 1; next: commerce_ca_e_branch1_doubt.
- Coordinating who does what for a shared task — Course evidence: bba: 1; next: commerce_ca_e_branch1_doubt.
- Planning a welcome, room setup and refreshments — Course evidence: bhm: 1; next: commerce_ca_e_branch1_doubt.

Unsure → commerce_ca_e_branch1_doubt. Written answer allowed. Board: both.

### commerce_ca_e_branch1_doubt (doubt)

New to records and helping people get things done? Which task would you still like to try with help?

- Exploring how to organise a team, even if we need to talk through different plans — Course evidence: bba: 1; next: commerce_ca_e_branch1_lived_experience.
- Exploring guest service, even if several needs arise together — Course evidence: bhm: 1; next: commerce_ca_e_branch1_lived_experience.
- Exploring how an airport runs, even if timings change — Course evidence: aviation: 1; next: commerce_ca_e_branch1_lived_experience.
- Exploring how to run a sports event, even if plans need quick changes — Course evidence: sports: 1; next: commerce_ca_e_branch1_lived_experience.

Unsure → commerce_ca_e_branch1_lived_experience. Written answer allowed. Board: both.

### commerce_ca_e_branch1_lived_experience (lived_experience)

At home or in class, thinking about records and helping people get things done, which everyday task would you like to try?

- Plan roles and supplies for an imaginary class activity — Course evidence: bba: 2; next: stop.
- Plan how to welcome visitors to an imaginary class gathering — Course evidence: bhm: 2; next: stop.
- Map the passenger and baggage steps in an imagined airport visit — Course evidence: aviation: 2; next: stop.
- Plan a timetable and equipment list for an imaginary sports activity — Course evidence: sports: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_ca_e_branch2_work_style (work_style)

For a class activity about stories, characters and clothing, what would you choose to do?

- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: commerce_ca_e_branch2_values.
- Explore how a real-life story could be told visually — Course evidence: vc: 2; next: commerce_ca_e_branch2_values.
- Explore how fabric and clothing shapes work together — Course evidence: fashion: 2; next: commerce_ca_e_branch2_values.

Unsure → commerce_ca_e_branch2_values. Written answer allowed. Board: both.

### commerce_ca_e_branch2_values (values)

What would you most like to see come from a project about stories, characters and clothing?

- Clothes that are comfortable and show someone's style — Course evidence: fashion: 1; next: commerce_ca_e_branch2_strength.
- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: commerce_ca_e_branch2_strength.
- A visual story communicating someone's experience — Course evidence: vc: 1; next: commerce_ca_e_branch2_strength.

Unsure → commerce_ca_e_branch2_strength. Written answer allowed. Board: both.

### commerce_ca_e_branch2_strength (strength)

Where would you feel most at ease helping with stories, characters and clothing?

- Arranging pictures to tell a clear story — Course evidence: vc: 1; next: commerce_ca_e_branch2_doubt.
- Sketching clothes that let people move comfortably — Course evidence: fashion: 1; next: commerce_ca_e_branch2_doubt.
- Sketching stages of a character's movement — Course evidence: vfx: 1; next: commerce_ca_e_branch2_doubt.

Unsure → commerce_ca_e_branch2_doubt. Written answer allowed. Board: both.

### commerce_ca_e_branch2_doubt (doubt)

New to stories, characters and clothing? Which task would you still like to try with help?

- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: commerce_ca_e_branch2_lived_experience.
- Exploring visual storytelling, even if the first version feels unclear — Course evidence: vc: 1; next: commerce_ca_e_branch2_lived_experience.
- Exploring garment design, even if patterns need several adjustments — Course evidence: fashion: 1; next: commerce_ca_e_branch2_lived_experience.

Unsure → commerce_ca_e_branch2_lived_experience. Written answer allowed. Board: both.

### commerce_ca_e_branch2_lived_experience (lived_experience)

At home or in class, thinking about stories, characters and clothing, which everyday task would you like to try?

- Arrange sketches or photos to tell an everyday story — Course evidence: vc: 2; next: stop.
- Sketch a clothing detail and imagine how to put it together — Course evidence: fashion: 2; next: stop.
- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_ca_e_branch3_work_style (work_style)

For a class activity about people and shared decisions, what would you choose to do?

- Explore how a community could respond to a shared need — Course evidence: bsw: 2; next: commerce_ca_e_branch3_values.
- Explore why people respond differently to a situation — Course evidence: psych: 2; next: commerce_ca_e_branch3_values.
- Explore how rules and evidence can resolve a disagreement — Course evidence: law: 2; next: commerce_ca_e_branch3_values.
- Explore how a public decision affects different people — Course evidence: civilservices: 2; next: commerce_ca_e_branch3_values.

Unsure → commerce_ca_e_branch3_values. Written answer allowed. Board: both.

### commerce_ca_e_branch3_values (values)

What would you most like to see come from a project about people and shared decisions?

- A disagreement being considered fairly through clear rules — Course evidence: law: 1; next: commerce_ca_e_branch3_strength.
- Public choices reflecting different people's needs — Course evidence: civilservices: 1; next: commerce_ca_e_branch3_strength.
- People having a voice in support that affects them — Course evidence: bsw: 1; next: commerce_ca_e_branch3_strength.
- A better understanding of people's thoughts and feelings — Course evidence: psych: 1; next: commerce_ca_e_branch3_strength.

Unsure → commerce_ca_e_branch3_strength. Written answer allowed. Board: both.

### commerce_ca_e_branch3_strength (strength)

Where would you feel most at ease helping with people and shared decisions?

- Listening to different needs before planning community support — Course evidence: bsw: 1; next: commerce_ca_e_branch3_doubt.
- Noticing different reactions without judging them — Course evidence: psych: 1; next: commerce_ca_e_branch3_doubt.
- Comparing both sides of a fictional rule dispute — Course evidence: law: 1; next: commerce_ca_e_branch3_doubt.
- Comparing how a shared decision affects different groups — Course evidence: civilservices: 1; next: commerce_ca_e_branch3_doubt.

Unsure → commerce_ca_e_branch3_doubt. Written answer allowed. Board: both.

### commerce_ca_e_branch3_doubt (doubt)

New to people and shared decisions? Which task would you still like to try with help?

- Exploring a rule dispute, even if both sides make a good point — Course evidence: law: 1; next: commerce_ca_e_branch3_lived_experience.
- Exploring public decisions, even if people want different things — Course evidence: civilservices: 1; next: commerce_ca_e_branch3_lived_experience.
- Exploring community work, even if people's needs differ — Course evidence: bsw: 1; next: commerce_ca_e_branch3_lived_experience.
- Exploring behaviour, even if there is no simple explanation — Course evidence: psych: 1; next: commerce_ca_e_branch3_lived_experience.

Unsure → commerce_ca_e_branch3_lived_experience. Written answer allowed. Board: both.

### commerce_ca_e_branch3_lived_experience (lived_experience)

At home or in class, thinking about people and shared decisions, which everyday task would you like to try?

- Compare fictional characters' reactions to the same everyday event — Course evidence: psych: 2; next: stop.
- Read a fictional disagreement and note each side's reasons — Course evidence: law: 2; next: stop.
- Discuss a fictional public-space decision from several viewpoints — Course evidence: civilservices: 2; next: stop.
- Imagine a local support activity and ask whose needs it should include — Course evidence: bsw: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_ca_e_sampler_work_style (work_style)

If you could try a new kind of class activity, what would you choose?

- Explore how an app could help with a daily task — Course evidence: bca: 2; next: commerce_ca_e_sampler_values.
- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: commerce_ca_e_sampler_values.
- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: commerce_ca_e_sampler_values.
- Explore how a community could respond to a shared need — Course evidence: bsw: 2; next: commerce_ca_e_sampler_values.

Unsure → commerce_ca_e_sampler_values. Written answer allowed. Board: both.

### commerce_ca_e_sampler_values (values)

Which result from trying something new would matter most to you?

- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: commerce_ca_e_sampler_strength.
- People having a voice in support that affects them — Course evidence: bsw: 1; next: commerce_ca_e_sampler_strength.
- An app that reliably handles a useful task — Course evidence: bca: 1; next: commerce_ca_e_sampler_strength.
- Money records that others can trust — Course evidence: bcom: 1; next: commerce_ca_e_sampler_strength.

Unsure → commerce_ca_e_sampler_strength. Written answer allowed. Board: both.

### commerce_ca_e_sampler_strength (strength)

Which part of a new class activity would you feel most at ease helping with?

- Breaking an app idea into small steps — Course evidence: bca: 1; next: commerce_ca_e_sampler_doubt.
- Matching fictional receipts to an expense record — Course evidence: bcom: 1; next: commerce_ca_e_sampler_doubt.
- Sketching stages of a character's movement — Course evidence: vfx: 1; next: commerce_ca_e_sampler_doubt.
- Listening to different needs before planning community support — Course evidence: bsw: 1; next: commerce_ca_e_sampler_doubt.

Unsure → commerce_ca_e_sampler_doubt. Written answer allowed. Board: both.

### commerce_ca_e_sampler_doubt (doubt)

Even if these tasks are new to you, which would you like to try with help?

- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: commerce_ca_e_sampler_lived_experience.
- Exploring community work, even if people's needs differ — Course evidence: bsw: 1; next: commerce_ca_e_sampler_lived_experience.
- Exploring app building, even if finding mistakes takes patience — Course evidence: bca: 1; next: commerce_ca_e_sampler_lived_experience.
- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: commerce_ca_e_sampler_lived_experience.

Unsure → commerce_ca_e_sampler_lived_experience. Written answer allowed. Board: both.

### commerce_ca_e_sampler_lived_experience (lived_experience)

At home or in class, which of these activities would you like to try?

- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.
- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.
- Imagine a local support activity and ask whose needs it should include — Course evidence: bsw: 2; next: stop.
- Write the steps for an app that tracks borrowed books — Course evidence: bca: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

## bio / deep_dive

Start: bio_d_root.

Yes: med, nursing, bpt, nutr, bpharm, biotech.
Partly: med, nursing, bpt, nutr, bpharm, biotech, psych.

### bio_d_root (interest)

For a class display about people, living things and everyday choices, which direction would you choose?

- Care and recovery — Course evidence: med: 1, nursing: 1; next: bio_d_branch0_work_style.
- Living things, food and medicines — Course evidence: biotech: 1, bpharm: 1; next: bio_d_branch1_work_style.
- People and feeling well day to day — Course evidence: psych: 1, nursing: 1; next: bio_d_branch2_work_style.

Unsure → bio_d_sampler_work_style. Written answer allowed. Board: both.

### bio_d_branch0_work_style (work_style)

For a class activity about care and recovery, what would you choose to do?

- Explore how a doctor uses symptoms to understand an illness — Course evidence: med: 2; next: bio_d_branch0_values.
- Explore how daily care supports someone recovering — Course evidence: nursing: 2; next: bio_d_branch0_values.
- Explore how movement exercises support recovery — Course evidence: bpt: 2; next: bio_d_branch0_values.

Unsure → bio_d_branch0_values. Written answer allowed. Board: both.

### bio_d_branch0_values (values)

What would you most like to see come from a project about care and recovery?

- Someone moving more comfortably — Course evidence: bpt: 1; next: bio_d_branch0_strength.
- People understanding what is happening in their bodies — Course evidence: med: 1; next: bio_d_branch0_strength.
- Someone feeling supported through daily care — Course evidence: nursing: 1; next: bio_d_branch0_strength.

Unsure → bio_d_branch0_strength. Written answer allowed. Board: both.

### bio_d_branch0_strength (strength)

Where would you feel most at ease helping with care and recovery?

- Noticing what would make a recovering person comfortable — Course evidence: nursing: 1; next: bio_d_branch0_doubt.
- Patiently guiding someone through gentle movements — Course evidence: bpt: 1; next: bio_d_branch0_doubt.
- Listening carefully to a description of feeling unwell — Course evidence: med: 1; next: bio_d_branch0_doubt.

Unsure → bio_d_branch0_doubt. Written answer allowed. Board: both.

### bio_d_branch0_doubt (doubt)

New to care and recovery? Which task would you still like to try with help?

- Learning about illness, even when the details feel unfamiliar — Course evidence: med: 1; next: bio_d_branch0_lived_experience.
- Trying a patient-care role, even if routines take practice — Course evidence: nursing: 1; next: bio_d_branch0_lived_experience.
- Exploring recovery exercises, even if progress is gradual — Course evidence: bpt: 1; next: bio_d_branch0_lived_experience.

Unsure → bio_d_branch0_lived_experience. Written answer allowed. Board: both.

### bio_d_branch0_lived_experience (lived_experience)

At home or in class, thinking about care and recovery, which everyday task would you like to try?

- Plan a comforting daily routine for an imaginary recovering person — Course evidence: nursing: 2; next: stop.
- Compare drawings of how joints move during everyday activities — Course evidence: bpt: 2; next: stop.
- Read a simple story about how a doctor finds out why someone feels unwell — Course evidence: med: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### bio_d_branch1_work_style (work_style)

For a class activity about living things, food and medicines, what would you choose to do?

- Explore how living cells can be studied — Course evidence: biotech: 2; next: bio_d_branch1_values.
- Explore how medicines are prepared and checked — Course evidence: bpharm: 2; next: bio_d_branch1_values.
- Explore how meals can meet different people's food needs — Course evidence: nutr: 2; next: bio_d_branch1_values.

Unsure → bio_d_branch1_values. Written answer allowed. Board: both.

### bio_d_branch1_values (values)

What would you most like to see come from a project about living things, food and medicines?

- A meal plan that gives someone the food their body needs — Course evidence: nutr: 1; next: bio_d_branch1_strength.
- A clearer understanding of living things — Course evidence: biotech: 1; next: bio_d_branch1_strength.
- Medicines being prepared with careful checks — Course evidence: bpharm: 1; next: bio_d_branch1_strength.

Unsure → bio_d_branch1_strength. Written answer allowed. Board: both.

### bio_d_branch1_strength (strength)

Where would you feel most at ease helping with living things, food and medicines?

- Following steps carefully when comparing example labels — Course evidence: bpharm: 1; next: bio_d_branch1_doubt.
- Organising a sample menu around different food needs — Course evidence: nutr: 1; next: bio_d_branch1_doubt.
- Recording changes in a simple plant observation — Course evidence: biotech: 1; next: bio_d_branch1_doubt.

Unsure → bio_d_branch1_doubt. Written answer allowed. Board: both.

### bio_d_branch1_doubt (doubt)

New to living things, food and medicines? Which task would you still like to try with help?

- Exploring living cells, even if observations need repeating — Course evidence: biotech: 1; next: bio_d_branch1_lived_experience.
- Exploring how medicines are prepared, even if careful steps take practice — Course evidence: bpharm: 1; next: bio_d_branch1_lived_experience.
- Exploring healthy meals, even if planning them is new to me — Course evidence: nutr: 1; next: bio_d_branch1_lived_experience.

Unsure → bio_d_branch1_lived_experience. Written answer allowed. Board: both.

### bio_d_branch1_lived_experience (lived_experience)

At home or in class, thinking about living things, food and medicines, which everyday task would you like to try?

- Organise fictional medicine labels by storage instructions — Course evidence: bpharm: 2; next: stop.
- Compare sample menus for different everyday food needs — Course evidence: nutr: 2; next: stop.
- Keep an observation diary about a plant or seed — Course evidence: biotech: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### bio_d_branch2_work_style (work_style)

For a class activity about people and feeling well day to day, what would you choose to do?

- Explore why people respond differently to a situation — Course evidence: psych: 2; next: bio_d_branch2_values.
- Explore how daily care supports someone recovering — Course evidence: nursing: 2; next: bio_d_branch2_values.
- Explore how meals can meet different people's food needs — Course evidence: nutr: 2; next: bio_d_branch2_values.

Unsure → bio_d_branch2_values. Written answer allowed. Board: both.

### bio_d_branch2_values (values)

What would you most like to see come from a project about people and feeling well day to day?

- A meal plan that gives someone the food their body needs — Course evidence: nutr: 1; next: bio_d_branch2_strength.
- A better understanding of people's thoughts and feelings — Course evidence: psych: 1; next: bio_d_branch2_strength.
- Someone feeling supported through daily care — Course evidence: nursing: 1; next: bio_d_branch2_strength.

Unsure → bio_d_branch2_strength. Written answer allowed. Board: both.

### bio_d_branch2_strength (strength)

Where would you feel most at ease helping with people and feeling well day to day?

- Noticing what would make a recovering person comfortable — Course evidence: nursing: 1; next: bio_d_branch2_doubt.
- Organising a sample menu around different food needs — Course evidence: nutr: 1; next: bio_d_branch2_doubt.
- Noticing different reactions without judging them — Course evidence: psych: 1; next: bio_d_branch2_doubt.

Unsure → bio_d_branch2_doubt. Written answer allowed. Board: both.

### bio_d_branch2_doubt (doubt)

New to people and feeling well day to day? Which task would you still like to try with help?

- Exploring behaviour, even if there is no simple explanation — Course evidence: psych: 1; next: bio_d_branch2_lived_experience.
- Trying a patient-care role, even if routines take practice — Course evidence: nursing: 1; next: bio_d_branch2_lived_experience.
- Exploring healthy meals, even if planning them is new to me — Course evidence: nutr: 1; next: bio_d_branch2_lived_experience.

Unsure → bio_d_branch2_lived_experience. Written answer allowed. Board: both.

### bio_d_branch2_lived_experience (lived_experience)

At home or in class, thinking about people and feeling well day to day, which everyday task would you like to try?

- Plan a comforting daily routine for an imaginary recovering person — Course evidence: nursing: 2; next: stop.
- Compare sample menus for different everyday food needs — Course evidence: nutr: 2; next: stop.
- Compare fictional characters' reactions to the same everyday event — Course evidence: psych: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### bio_d_sampler_work_style (work_style)

If you could try a new kind of class activity, what would you choose?

- Explore how a doctor uses symptoms to understand an illness — Course evidence: med: 2; next: bio_d_sampler_values.
- Explore how living cells can be studied — Course evidence: biotech: 2; next: bio_d_sampler_values.
- Explore why people respond differently to a situation — Course evidence: psych: 2; next: bio_d_sampler_values.

Unsure → bio_d_sampler_values. Written answer allowed. Board: both.

### bio_d_sampler_values (values)

Which result from trying something new would matter most to you?

- A better understanding of people's thoughts and feelings — Course evidence: psych: 1; next: bio_d_sampler_strength.
- People understanding what is happening in their bodies — Course evidence: med: 1; next: bio_d_sampler_strength.
- A clearer understanding of living things — Course evidence: biotech: 1; next: bio_d_sampler_strength.

Unsure → bio_d_sampler_strength. Written answer allowed. Board: both.

### bio_d_sampler_strength (strength)

Which part of a new class activity would you feel most at ease helping with?

- Recording changes in a simple plant observation — Course evidence: biotech: 1; next: bio_d_sampler_doubt.
- Noticing different reactions without judging them — Course evidence: psych: 1; next: bio_d_sampler_doubt.
- Listening carefully to a description of feeling unwell — Course evidence: med: 1; next: bio_d_sampler_doubt.

Unsure → bio_d_sampler_doubt. Written answer allowed. Board: both.

### bio_d_sampler_doubt (doubt)

Even if these tasks are new to you, which would you like to try with help?

- Learning about illness, even when the details feel unfamiliar — Course evidence: med: 1; next: bio_d_sampler_lived_experience.
- Exploring living cells, even if observations need repeating — Course evidence: biotech: 1; next: bio_d_sampler_lived_experience.
- Exploring behaviour, even if there is no simple explanation — Course evidence: psych: 1; next: bio_d_sampler_lived_experience.

Unsure → bio_d_sampler_lived_experience. Written answer allowed. Board: both.

### bio_d_sampler_lived_experience (lived_experience)

At home or in class, which of these activities would you like to try?

- Keep an observation diary about a plant or seed — Course evidence: biotech: 2; next: stop.
- Compare fictional characters' reactions to the same everyday event — Course evidence: psych: 2; next: stop.
- Read a simple story about how a doctor finds out why someone feels unwell — Course evidence: med: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

## bio / explore

Start: bio_e_root.

### bio_e_root (interest)

For a class display about people, living things and everyday choices, which direction would you choose?

- Personal care and recovery — Course evidence: med: 1, nursing: 1; next: bio_e_branch0_work_style.
- Living things, behaviour and digital safety — Course evidence: biotech: 1, psych: 1; next: bio_e_branch1_work_style.
- Making visual ideas — Course evidence: vfx: 1, vc: 1; next: bio_e_branch2_work_style.
- Community activities and shared tasks — Course evidence: bba: 1, bcom: 1; next: bio_e_branch3_work_style.

Unsure → bio_e_sampler_work_style. Written answer allowed. Board: both.

### bio_e_branch0_work_style (work_style)

For a class activity about personal care and recovery, what would you choose to do?

- Explore how a doctor uses symptoms to understand an illness — Course evidence: med: 2; next: bio_e_branch0_values.
- Explore how daily care supports someone recovering — Course evidence: nursing: 2; next: bio_e_branch0_values.
- Explore how movement exercises support recovery — Course evidence: bpt: 2; next: bio_e_branch0_values.
- Explore how meals can meet different people's food needs — Course evidence: nutr: 2; next: bio_e_branch0_values.

Unsure → bio_e_branch0_values. Written answer allowed. Board: both.

### bio_e_branch0_values (values)

What would you most like to see come from a project about personal care and recovery?

- Someone moving more comfortably — Course evidence: bpt: 1; next: bio_e_branch0_strength.
- A meal plan that gives someone the food their body needs — Course evidence: nutr: 1; next: bio_e_branch0_strength.
- Medicines being prepared with careful checks — Course evidence: bpharm: 1; next: bio_e_branch0_strength.
- People understanding what is happening in their bodies — Course evidence: med: 1; next: bio_e_branch0_strength.

Unsure → bio_e_branch0_strength. Written answer allowed. Board: both.

### bio_e_branch0_strength (strength)

Where would you feel most at ease helping with personal care and recovery?

- Following steps carefully when comparing example labels — Course evidence: bpharm: 1; next: bio_e_branch0_doubt.
- Listening carefully to a description of feeling unwell — Course evidence: med: 1; next: bio_e_branch0_doubt.
- Noticing what would make a recovering person comfortable — Course evidence: nursing: 1; next: bio_e_branch0_doubt.
- Patiently guiding someone through gentle movements — Course evidence: bpt: 1; next: bio_e_branch0_doubt.

Unsure → bio_e_branch0_doubt. Written answer allowed. Board: both.

### bio_e_branch0_doubt (doubt)

New to personal care and recovery? Which task would you still like to try with help?

- Trying a patient-care role, even if routines take practice — Course evidence: nursing: 1; next: bio_e_branch0_lived_experience.
- Exploring recovery exercises, even if progress is gradual — Course evidence: bpt: 1; next: bio_e_branch0_lived_experience.
- Exploring healthy meals, even if planning them is new to me — Course evidence: nutr: 1; next: bio_e_branch0_lived_experience.
- Exploring how medicines are prepared, even if careful steps take practice — Course evidence: bpharm: 1; next: bio_e_branch0_lived_experience.

Unsure → bio_e_branch0_lived_experience. Written answer allowed. Board: both.

### bio_e_branch0_lived_experience (lived_experience)

At home or in class, thinking about personal care and recovery, which everyday task would you like to try?

- Plan a comforting daily routine for an imaginary recovering person — Course evidence: nursing: 2; next: stop.
- Compare drawings of how joints move during everyday activities — Course evidence: bpt: 2; next: stop.
- Compare sample menus for different everyday food needs — Course evidence: nutr: 2; next: stop.
- Organise fictional medicine labels by storage instructions — Course evidence: bpharm: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### bio_e_branch1_work_style (work_style)

For a class activity about living things, behaviour and digital safety, what would you choose to do?

- Explore how living cells can be studied — Course evidence: biotech: 2; next: bio_e_branch1_values.
- Explore why people respond differently to a situation — Course evidence: psych: 2; next: bio_e_branch1_values.
- Explore how digital systems can be kept secure — Course evidence: cyber: 2; next: bio_e_branch1_values.

Unsure → bio_e_branch1_values. Written answer allowed. Board: both.

### bio_e_branch1_values (values)

What would you most like to see come from a project about living things, behaviour and digital safety?

- People's digital information staying protected — Course evidence: cyber: 1; next: bio_e_branch1_strength.
- A clearer understanding of living things — Course evidence: biotech: 1; next: bio_e_branch1_strength.
- A better understanding of people's thoughts and feelings — Course evidence: psych: 1; next: bio_e_branch1_strength.

Unsure → bio_e_branch1_strength. Written answer allowed. Board: both.

### bio_e_branch1_strength (strength)

Where would you feel most at ease helping with living things, behaviour and digital safety?

- Noticing different reactions without judging them — Course evidence: psych: 1; next: bio_e_branch1_doubt.
- Checking a fictional account's safety settings — Course evidence: cyber: 1; next: bio_e_branch1_doubt.
- Recording changes in a simple plant observation — Course evidence: biotech: 1; next: bio_e_branch1_doubt.

Unsure → bio_e_branch1_doubt. Written answer allowed. Board: both.

### bio_e_branch1_doubt (doubt)

New to living things, behaviour and digital safety? Which task would you still like to try with help?

- Exploring living cells, even if observations need repeating — Course evidence: biotech: 1; next: bio_e_branch1_lived_experience.
- Exploring behaviour, even if there is no simple explanation — Course evidence: psych: 1; next: bio_e_branch1_lived_experience.
- Exploring digital security, even if threats keep changing — Course evidence: cyber: 1; next: bio_e_branch1_lived_experience.

Unsure → bio_e_branch1_lived_experience. Written answer allowed. Board: both.

### bio_e_branch1_lived_experience (lived_experience)

At home or in class, thinking about living things, behaviour and digital safety, which everyday task would you like to try?

- Compare fictional characters' reactions to the same everyday event — Course evidence: psych: 2; next: stop.
- Compare fictional account settings for privacy and safety — Course evidence: cyber: 2; next: stop.
- Keep an observation diary about a plant or seed — Course evidence: biotech: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### bio_e_branch2_work_style (work_style)

For a class activity about making visual ideas, what would you choose to do?

- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: bio_e_branch2_values.
- Explore how a real-life story could be told visually — Course evidence: vc: 2; next: bio_e_branch2_values.
- Explore how instructions on an app could be easier to follow — Course evidence: uiux: 2; next: bio_e_branch2_values.
- Explore how fabric and clothing shapes work together — Course evidence: fashion: 2; next: bio_e_branch2_values.

Unsure → bio_e_branch2_values. Written answer allowed. Board: both.

### bio_e_branch2_values (values)

What would you most like to see come from a project about making visual ideas?

- People finding a digital task easier to complete — Course evidence: uiux: 1; next: bio_e_branch2_strength.
- Clothes that are comfortable and show someone's style — Course evidence: fashion: 1; next: bio_e_branch2_strength.
- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: bio_e_branch2_strength.
- A visual story communicating someone's experience — Course evidence: vc: 1; next: bio_e_branch2_strength.

Unsure → bio_e_branch2_strength. Written answer allowed. Board: both.

### bio_e_branch2_strength (strength)

Where would you feel most at ease helping with making visual ideas?

- Sketching stages of a character's movement — Course evidence: vfx: 1; next: bio_e_branch2_doubt.
- Arranging pictures to tell a clear story — Course evidence: vc: 1; next: bio_e_branch2_doubt.
- Sketching clearer buttons and instructions for a screen — Course evidence: uiux: 1; next: bio_e_branch2_doubt.
- Sketching clothes that let people move comfortably — Course evidence: fashion: 1; next: bio_e_branch2_doubt.

Unsure → bio_e_branch2_doubt. Written answer allowed. Board: both.

### bio_e_branch2_doubt (doubt)

New to making visual ideas? Which task would you still like to try with help?

- Exploring app screen designs, even if people need different things — Course evidence: uiux: 1; next: bio_e_branch2_lived_experience.
- Exploring garment design, even if patterns need several adjustments — Course evidence: fashion: 1; next: bio_e_branch2_lived_experience.
- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: bio_e_branch2_lived_experience.
- Exploring visual storytelling, even if the first version feels unclear — Course evidence: vc: 1; next: bio_e_branch2_lived_experience.

Unsure → bio_e_branch2_lived_experience. Written answer allowed. Board: both.

### bio_e_branch2_lived_experience (lived_experience)

At home or in class, thinking about making visual ideas, which everyday task would you like to try?

- Arrange sketches or photos to tell an everyday story — Course evidence: vc: 2; next: stop.
- Draw a clearer screen for an imaginary school notice app — Course evidence: uiux: 2; next: stop.
- Sketch a clothing detail and imagine how to put it together — Course evidence: fashion: 2; next: stop.
- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### bio_e_branch3_work_style (work_style)

For a class activity about community activities and shared tasks, what would you choose to do?

- Explore how a team plans and manages a shared task — Course evidence: bba: 2; next: bio_e_branch3_values.
- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: bio_e_branch3_values.
- Explore how a community could respond to a shared need — Course evidence: bsw: 2; next: bio_e_branch3_values.
- Explore how rules and evidence can resolve a disagreement — Course evidence: law: 2; next: bio_e_branch3_values.

Unsure → bio_e_branch3_values. Written answer allowed. Board: both.

### bio_e_branch3_values (values)

What would you most like to see come from a project about community activities and shared tasks?

- People having a voice in support that affects them — Course evidence: bsw: 1; next: bio_e_branch3_strength.
- A disagreement being considered fairly through clear rules — Course evidence: law: 1; next: bio_e_branch3_strength.
- Guests feeling welcome and well looked after — Course evidence: bhm: 1; next: bio_e_branch3_strength.
- Passengers and bags reaching the right place — Course evidence: aviation: 1; next: bio_e_branch3_strength.

Unsure → bio_e_branch3_strength. Written answer allowed. Board: both.

### bio_e_branch3_strength (strength)

Where would you feel most at ease helping with community activities and shared tasks?

- Planning a welcome, room setup and refreshments — Course evidence: bhm: 1; next: bio_e_branch3_doubt.
- Organising a checklist for helping passengers on an imaginary trip — Course evidence: aviation: 1; next: bio_e_branch3_doubt.
- Comparing how a shared decision affects different groups — Course evidence: civilservices: 1; next: bio_e_branch3_doubt.
- Planning equipment and timing for a sports activity — Course evidence: sports: 1; next: bio_e_branch3_doubt.

Unsure → bio_e_branch3_doubt. Written answer allowed. Board: both.

### bio_e_branch3_doubt (doubt)

New to community activities and shared tasks? Which task would you still like to try with help?

- Exploring public decisions, even if people want different things — Course evidence: civilservices: 1; next: bio_e_branch3_lived_experience.
- Exploring how to run a sports event, even if plans need quick changes — Course evidence: sports: 1; next: bio_e_branch3_lived_experience.
- Exploring how to organise a team, even if we need to talk through different plans — Course evidence: bba: 1; next: bio_e_branch3_lived_experience.
- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: bio_e_branch3_lived_experience.

Unsure → bio_e_branch3_lived_experience. Written answer allowed. Board: both.

### bio_e_branch3_lived_experience (lived_experience)

At home or in class, thinking about community activities and shared tasks, which everyday task would you like to try?

- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.
- Imagine a local support activity and ask whose needs it should include — Course evidence: bsw: 2; next: stop.
- Read a fictional disagreement and note each side's reasons — Course evidence: law: 2; next: stop.
- Plan how to welcome visitors to an imaginary class gathering — Course evidence: bhm: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### bio_e_sampler_work_style (work_style)

If you could try a new kind of class activity, what would you choose?

- Explore how a doctor uses symptoms to understand an illness — Course evidence: med: 2; next: bio_e_sampler_values.
- Explore how living cells can be studied — Course evidence: biotech: 2; next: bio_e_sampler_values.
- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: bio_e_sampler_values.
- Explore how a team plans and manages a shared task — Course evidence: bba: 2; next: bio_e_sampler_values.

Unsure → bio_e_sampler_values. Written answer allowed. Board: both.

### bio_e_sampler_values (values)

Which result from trying something new would matter most to you?

- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: bio_e_sampler_strength.
- A team carrying out a clear, workable plan — Course evidence: bba: 1; next: bio_e_sampler_strength.
- People understanding what is happening in their bodies — Course evidence: med: 1; next: bio_e_sampler_strength.
- A clearer understanding of living things — Course evidence: biotech: 1; next: bio_e_sampler_strength.

Unsure → bio_e_sampler_strength. Written answer allowed. Board: both.

### bio_e_sampler_strength (strength)

Which part of a new class activity would you feel most at ease helping with?

- Listening carefully to a description of feeling unwell — Course evidence: med: 1; next: bio_e_sampler_doubt.
- Recording changes in a simple plant observation — Course evidence: biotech: 1; next: bio_e_sampler_doubt.
- Sketching stages of a character's movement — Course evidence: vfx: 1; next: bio_e_sampler_doubt.
- Coordinating who does what for a shared task — Course evidence: bba: 1; next: bio_e_sampler_doubt.

Unsure → bio_e_sampler_doubt. Written answer allowed. Board: both.

### bio_e_sampler_doubt (doubt)

Even if these tasks are new to you, which would you like to try with help?

- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: bio_e_sampler_lived_experience.
- Exploring how to organise a team, even if we need to talk through different plans — Course evidence: bba: 1; next: bio_e_sampler_lived_experience.
- Learning about illness, even when the details feel unfamiliar — Course evidence: med: 1; next: bio_e_sampler_lived_experience.
- Exploring living cells, even if observations need repeating — Course evidence: biotech: 1; next: bio_e_sampler_lived_experience.

Unsure → bio_e_sampler_lived_experience. Written answer allowed. Board: both.

### bio_e_sampler_lived_experience (lived_experience)

At home or in class, which of these activities would you like to try?

- Keep an observation diary about a plant or seed — Course evidence: biotech: 2; next: stop.
- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.
- Plan roles and supplies for an imaginary class activity — Course evidence: bba: 2; next: stop.
- Read a simple story about how a doctor finds out why someone feels unwell — Course evidence: med: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

## humanities / deep_dive

Start: humanities_d_root.

Yes: bsw, psych, law, civilservices.
Partly: bsw, psych, law, civilservices, vc, uiux, bba.

### humanities_d_root (interest)

For a class discussion turned into a shared activity, which direction would you choose?

- Listening and fair decisions — Course evidence: bsw: 1, psych: 1; next: humanities_d_branch0_work_style.
- Sharing ideas and designing for screens — Course evidence: vc: 1, uiux: 1; next: humanities_d_branch1_work_style.
- Records and public choices — Course evidence: bcom: 1, civilservices: 1; next: humanities_d_branch2_work_style.

Unsure → humanities_d_sampler_work_style. Written answer allowed. Board: both.

### humanities_d_branch0_work_style (work_style)

For a class activity about listening and fair decisions, what would you choose to do?

- Explore how a community could respond to a shared need — Course evidence: bsw: 2; next: humanities_d_branch0_values.
- Explore why people respond differently to a situation — Course evidence: psych: 2; next: humanities_d_branch0_values.
- Explore how rules and evidence can resolve a disagreement — Course evidence: law: 2; next: humanities_d_branch0_values.
- Explore how a public decision affects different people — Course evidence: civilservices: 2; next: humanities_d_branch0_values.

Unsure → humanities_d_branch0_values. Written answer allowed. Board: both.

### humanities_d_branch0_values (values)

What would you most like to see come from a project about listening and fair decisions?

- A disagreement being considered fairly through clear rules — Course evidence: law: 1; next: humanities_d_branch0_strength.
- Public choices reflecting different people's needs — Course evidence: civilservices: 1; next: humanities_d_branch0_strength.
- People having a voice in support that affects them — Course evidence: bsw: 1; next: humanities_d_branch0_strength.
- A better understanding of people's thoughts and feelings — Course evidence: psych: 1; next: humanities_d_branch0_strength.

Unsure → humanities_d_branch0_strength. Written answer allowed. Board: both.

### humanities_d_branch0_strength (strength)

Where would you feel most at ease helping with listening and fair decisions?

- Listening to different needs before planning community support — Course evidence: bsw: 1; next: humanities_d_branch0_doubt.
- Noticing different reactions without judging them — Course evidence: psych: 1; next: humanities_d_branch0_doubt.
- Comparing both sides of a fictional rule dispute — Course evidence: law: 1; next: humanities_d_branch0_doubt.
- Comparing how a shared decision affects different groups — Course evidence: civilservices: 1; next: humanities_d_branch0_doubt.

Unsure → humanities_d_branch0_doubt. Written answer allowed. Board: both.

### humanities_d_branch0_doubt (doubt)

New to listening and fair decisions? Which task would you still like to try with help?

- Exploring a rule dispute, even if both sides make a good point — Course evidence: law: 1; next: humanities_d_branch0_lived_experience.
- Exploring public decisions, even if people want different things — Course evidence: civilservices: 1; next: humanities_d_branch0_lived_experience.
- Exploring community work, even if people's needs differ — Course evidence: bsw: 1; next: humanities_d_branch0_lived_experience.
- Exploring behaviour, even if there is no simple explanation — Course evidence: psych: 1; next: humanities_d_branch0_lived_experience.

Unsure → humanities_d_branch0_lived_experience. Written answer allowed. Board: both.

### humanities_d_branch0_lived_experience (lived_experience)

At home or in class, thinking about listening and fair decisions, which everyday task would you like to try?

- Compare fictional characters' reactions to the same everyday event — Course evidence: psych: 2; next: stop.
- Read a fictional disagreement and note each side's reasons — Course evidence: law: 2; next: stop.
- Discuss a fictional public-space decision from several viewpoints — Course evidence: civilservices: 2; next: stop.
- Imagine a local support activity and ask whose needs it should include — Course evidence: bsw: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### humanities_d_branch1_work_style (work_style)

For a class activity about sharing ideas and designing for screens, what would you choose to do?

- Explore how a real-life story could be told visually — Course evidence: vc: 2; next: humanities_d_branch1_values.
- Explore how instructions on an app could be easier to follow — Course evidence: uiux: 2; next: humanities_d_branch1_values.
- Explore how a team plans and manages a shared task — Course evidence: bba: 2; next: humanities_d_branch1_values.

Unsure → humanities_d_branch1_values. Written answer allowed. Board: both.

### humanities_d_branch1_values (values)

What would you most like to see come from a project about sharing ideas and designing for screens?

- A team carrying out a clear, workable plan — Course evidence: bba: 1; next: humanities_d_branch1_strength.
- A visual story communicating someone's experience — Course evidence: vc: 1; next: humanities_d_branch1_strength.
- People finding a digital task easier to complete — Course evidence: uiux: 1; next: humanities_d_branch1_strength.

Unsure → humanities_d_branch1_strength. Written answer allowed. Board: both.

### humanities_d_branch1_strength (strength)

Where would you feel most at ease helping with sharing ideas and designing for screens?

- Sketching clearer buttons and instructions for a screen — Course evidence: uiux: 1; next: humanities_d_branch1_doubt.
- Coordinating who does what for a shared task — Course evidence: bba: 1; next: humanities_d_branch1_doubt.
- Arranging pictures to tell a clear story — Course evidence: vc: 1; next: humanities_d_branch1_doubt.

Unsure → humanities_d_branch1_doubt. Written answer allowed. Board: both.

### humanities_d_branch1_doubt (doubt)

New to sharing ideas and designing for screens? Which task would you still like to try with help?

- Exploring visual storytelling, even if the first version feels unclear — Course evidence: vc: 1; next: humanities_d_branch1_lived_experience.
- Exploring app screen designs, even if people need different things — Course evidence: uiux: 1; next: humanities_d_branch1_lived_experience.
- Exploring how to organise a team, even if we need to talk through different plans — Course evidence: bba: 1; next: humanities_d_branch1_lived_experience.

Unsure → humanities_d_branch1_lived_experience. Written answer allowed. Board: both.

### humanities_d_branch1_lived_experience (lived_experience)

At home or in class, thinking about sharing ideas and designing for screens, which everyday task would you like to try?

- Draw a clearer screen for an imaginary school notice app — Course evidence: uiux: 2; next: stop.
- Plan roles and supplies for an imaginary class activity — Course evidence: bba: 2; next: stop.
- Arrange sketches or photos to tell an everyday story — Course evidence: vc: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### humanities_d_branch2_work_style (work_style)

For a class activity about records and public choices, what would you choose to do?

- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: humanities_d_branch2_values.
- Explore how a public decision affects different people — Course evidence: civilservices: 2; next: humanities_d_branch2_values.
- Explore how rules and evidence can resolve a disagreement — Course evidence: law: 2; next: humanities_d_branch2_values.

Unsure → humanities_d_branch2_values. Written answer allowed. Board: both.

### humanities_d_branch2_values (values)

What would you most like to see come from a project about records and public choices?

- A disagreement being considered fairly through clear rules — Course evidence: law: 1; next: humanities_d_branch2_strength.
- Money records that others can trust — Course evidence: bcom: 1; next: humanities_d_branch2_strength.
- Public choices reflecting different people's needs — Course evidence: civilservices: 1; next: humanities_d_branch2_strength.

Unsure → humanities_d_branch2_strength. Written answer allowed. Board: both.

### humanities_d_branch2_strength (strength)

Where would you feel most at ease helping with records and public choices?

- Comparing how a shared decision affects different groups — Course evidence: civilservices: 1; next: humanities_d_branch2_doubt.
- Comparing both sides of a fictional rule dispute — Course evidence: law: 1; next: humanities_d_branch2_doubt.
- Matching fictional receipts to an expense record — Course evidence: bcom: 1; next: humanities_d_branch2_doubt.

Unsure → humanities_d_branch2_doubt. Written answer allowed. Board: both.

### humanities_d_branch2_doubt (doubt)

New to records and public choices? Which task would you still like to try with help?

- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: humanities_d_branch2_lived_experience.
- Exploring public decisions, even if people want different things — Course evidence: civilservices: 1; next: humanities_d_branch2_lived_experience.
- Exploring a rule dispute, even if both sides make a good point — Course evidence: law: 1; next: humanities_d_branch2_lived_experience.

Unsure → humanities_d_branch2_lived_experience. Written answer allowed. Board: both.

### humanities_d_branch2_lived_experience (lived_experience)

At home or in class, thinking about records and public choices, which everyday task would you like to try?

- Discuss a fictional public-space decision from several viewpoints — Course evidence: civilservices: 2; next: stop.
- Read a fictional disagreement and note each side's reasons — Course evidence: law: 2; next: stop.
- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### humanities_d_sampler_work_style (work_style)

If you could try a new kind of class activity, what would you choose?

- Explore how a community could respond to a shared need — Course evidence: bsw: 2; next: humanities_d_sampler_values.
- Explore how a real-life story could be told visually — Course evidence: vc: 2; next: humanities_d_sampler_values.
- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: humanities_d_sampler_values.

Unsure → humanities_d_sampler_values. Written answer allowed. Board: both.

### humanities_d_sampler_values (values)

Which result from trying something new would matter most to you?

- Money records that others can trust — Course evidence: bcom: 1; next: humanities_d_sampler_strength.
- People having a voice in support that affects them — Course evidence: bsw: 1; next: humanities_d_sampler_strength.
- A visual story communicating someone's experience — Course evidence: vc: 1; next: humanities_d_sampler_strength.

Unsure → humanities_d_sampler_strength. Written answer allowed. Board: both.

### humanities_d_sampler_strength (strength)

Which part of a new class activity would you feel most at ease helping with?

- Arranging pictures to tell a clear story — Course evidence: vc: 1; next: humanities_d_sampler_doubt.
- Matching fictional receipts to an expense record — Course evidence: bcom: 1; next: humanities_d_sampler_doubt.
- Listening to different needs before planning community support — Course evidence: bsw: 1; next: humanities_d_sampler_doubt.

Unsure → humanities_d_sampler_doubt. Written answer allowed. Board: both.

### humanities_d_sampler_doubt (doubt)

Even if these tasks are new to you, which would you like to try with help?

- Exploring community work, even if people's needs differ — Course evidence: bsw: 1; next: humanities_d_sampler_lived_experience.
- Exploring visual storytelling, even if the first version feels unclear — Course evidence: vc: 1; next: humanities_d_sampler_lived_experience.
- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: humanities_d_sampler_lived_experience.

Unsure → humanities_d_sampler_lived_experience. Written answer allowed. Board: both.

### humanities_d_sampler_lived_experience (lived_experience)

At home or in class, which of these activities would you like to try?

- Arrange sketches or photos to tell an everyday story — Course evidence: vc: 2; next: stop.
- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.
- Imagine a local support activity and ask whose needs it should include — Course evidence: bsw: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

## humanities / explore

Start: humanities_e_root.

### humanities_e_root (interest)

For a class discussion turned into a shared activity, which direction would you choose?

- Listening and public choices — Course evidence: bsw: 1, psych: 1; next: humanities_e_branch0_work_style.
- Stories and visual design — Course evidence: vc: 1, vfx: 1; next: humanities_e_branch1_work_style.
- Teams, records and services — Course evidence: bba: 1, bcom: 1; next: humanities_e_branch2_work_style.
- Journeys, events and visitors — Course evidence: aviation: 1, sports: 1; next: humanities_e_branch3_work_style.

Unsure → humanities_e_sampler_work_style. Written answer allowed. Board: both.

### humanities_e_branch0_work_style (work_style)

For a class activity about listening and public choices, what would you choose to do?

- Explore how a community could respond to a shared need — Course evidence: bsw: 2; next: humanities_e_branch0_values.
- Explore why people respond differently to a situation — Course evidence: psych: 2; next: humanities_e_branch0_values.
- Explore how rules and evidence can resolve a disagreement — Course evidence: law: 2; next: humanities_e_branch0_values.
- Explore how a public decision affects different people — Course evidence: civilservices: 2; next: humanities_e_branch0_values.

Unsure → humanities_e_branch0_values. Written answer allowed. Board: both.

### humanities_e_branch0_values (values)

What would you most like to see come from a project about listening and public choices?

- A disagreement being considered fairly through clear rules — Course evidence: law: 1; next: humanities_e_branch0_strength.
- Public choices reflecting different people's needs — Course evidence: civilservices: 1; next: humanities_e_branch0_strength.
- People having a voice in support that affects them — Course evidence: bsw: 1; next: humanities_e_branch0_strength.
- A better understanding of people's thoughts and feelings — Course evidence: psych: 1; next: humanities_e_branch0_strength.

Unsure → humanities_e_branch0_strength. Written answer allowed. Board: both.

### humanities_e_branch0_strength (strength)

Where would you feel most at ease helping with listening and public choices?

- Listening to different needs before planning community support — Course evidence: bsw: 1; next: humanities_e_branch0_doubt.
- Noticing different reactions without judging them — Course evidence: psych: 1; next: humanities_e_branch0_doubt.
- Comparing both sides of a fictional rule dispute — Course evidence: law: 1; next: humanities_e_branch0_doubt.
- Comparing how a shared decision affects different groups — Course evidence: civilservices: 1; next: humanities_e_branch0_doubt.

Unsure → humanities_e_branch0_doubt. Written answer allowed. Board: both.

### humanities_e_branch0_doubt (doubt)

New to listening and public choices? Which task would you still like to try with help?

- Exploring a rule dispute, even if both sides make a good point — Course evidence: law: 1; next: humanities_e_branch0_lived_experience.
- Exploring public decisions, even if people want different things — Course evidence: civilservices: 1; next: humanities_e_branch0_lived_experience.
- Exploring community work, even if people's needs differ — Course evidence: bsw: 1; next: humanities_e_branch0_lived_experience.
- Exploring behaviour, even if there is no simple explanation — Course evidence: psych: 1; next: humanities_e_branch0_lived_experience.

Unsure → humanities_e_branch0_lived_experience. Written answer allowed. Board: both.

### humanities_e_branch0_lived_experience (lived_experience)

At home or in class, thinking about listening and public choices, which everyday task would you like to try?

- Compare fictional characters' reactions to the same everyday event — Course evidence: psych: 2; next: stop.
- Read a fictional disagreement and note each side's reasons — Course evidence: law: 2; next: stop.
- Discuss a fictional public-space decision from several viewpoints — Course evidence: civilservices: 2; next: stop.
- Imagine a local support activity and ask whose needs it should include — Course evidence: bsw: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### humanities_e_branch1_work_style (work_style)

For a class activity about stories and visual design, what would you choose to do?

- Explore how a real-life story could be told visually — Course evidence: vc: 2; next: humanities_e_branch1_values.
- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: humanities_e_branch1_values.
- Explore how instructions on an app could be easier to follow — Course evidence: uiux: 2; next: humanities_e_branch1_values.
- Explore how fabric and clothing shapes work together — Course evidence: fashion: 2; next: humanities_e_branch1_values.

Unsure → humanities_e_branch1_values. Written answer allowed. Board: both.

### humanities_e_branch1_values (values)

What would you most like to see come from a project about stories and visual design?

- People finding a digital task easier to complete — Course evidence: uiux: 1; next: humanities_e_branch1_strength.
- Clothes that are comfortable and show someone's style — Course evidence: fashion: 1; next: humanities_e_branch1_strength.
- A visual story communicating someone's experience — Course evidence: vc: 1; next: humanities_e_branch1_strength.
- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: humanities_e_branch1_strength.

Unsure → humanities_e_branch1_strength. Written answer allowed. Board: both.

### humanities_e_branch1_strength (strength)

Where would you feel most at ease helping with stories and visual design?

- Arranging pictures to tell a clear story — Course evidence: vc: 1; next: humanities_e_branch1_doubt.
- Sketching stages of a character's movement — Course evidence: vfx: 1; next: humanities_e_branch1_doubt.
- Sketching clearer buttons and instructions for a screen — Course evidence: uiux: 1; next: humanities_e_branch1_doubt.
- Sketching clothes that let people move comfortably — Course evidence: fashion: 1; next: humanities_e_branch1_doubt.

Unsure → humanities_e_branch1_doubt. Written answer allowed. Board: both.

### humanities_e_branch1_doubt (doubt)

New to stories and visual design? Which task would you still like to try with help?

- Exploring app screen designs, even if people need different things — Course evidence: uiux: 1; next: humanities_e_branch1_lived_experience.
- Exploring garment design, even if patterns need several adjustments — Course evidence: fashion: 1; next: humanities_e_branch1_lived_experience.
- Exploring visual storytelling, even if the first version feels unclear — Course evidence: vc: 1; next: humanities_e_branch1_lived_experience.
- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: humanities_e_branch1_lived_experience.

Unsure → humanities_e_branch1_lived_experience. Written answer allowed. Board: both.

### humanities_e_branch1_lived_experience (lived_experience)

At home or in class, thinking about stories and visual design, which everyday task would you like to try?

- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.
- Draw a clearer screen for an imaginary school notice app — Course evidence: uiux: 2; next: stop.
- Sketch a clothing detail and imagine how to put it together — Course evidence: fashion: 2; next: stop.
- Arrange sketches or photos to tell an everyday story — Course evidence: vc: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### humanities_e_branch2_work_style (work_style)

For a class activity about teams, records and services, what would you choose to do?

- Explore how a team plans and manages a shared task — Course evidence: bba: 2; next: humanities_e_branch2_values.
- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: humanities_e_branch2_values.
- Explore how guests can be welcomed and served — Course evidence: bhm: 2; next: humanities_e_branch2_values.

Unsure → humanities_e_branch2_values. Written answer allowed. Board: both.

### humanities_e_branch2_values (values)

What would you most like to see come from a project about teams, records and services?

- Guests feeling welcome and well looked after — Course evidence: bhm: 1; next: humanities_e_branch2_strength.
- A team carrying out a clear, workable plan — Course evidence: bba: 1; next: humanities_e_branch2_strength.
- Money records that others can trust — Course evidence: bcom: 1; next: humanities_e_branch2_strength.

Unsure → humanities_e_branch2_strength. Written answer allowed. Board: both.

### humanities_e_branch2_strength (strength)

Where would you feel most at ease helping with teams, records and services?

- Matching fictional receipts to an expense record — Course evidence: bcom: 1; next: humanities_e_branch2_doubt.
- Planning a welcome, room setup and refreshments — Course evidence: bhm: 1; next: humanities_e_branch2_doubt.
- Coordinating who does what for a shared task — Course evidence: bba: 1; next: humanities_e_branch2_doubt.

Unsure → humanities_e_branch2_doubt. Written answer allowed. Board: both.

### humanities_e_branch2_doubt (doubt)

New to teams, records and services? Which task would you still like to try with help?

- Exploring how to organise a team, even if we need to talk through different plans — Course evidence: bba: 1; next: humanities_e_branch2_lived_experience.
- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: humanities_e_branch2_lived_experience.
- Exploring guest service, even if several needs arise together — Course evidence: bhm: 1; next: humanities_e_branch2_lived_experience.

Unsure → humanities_e_branch2_lived_experience. Written answer allowed. Board: both.

### humanities_e_branch2_lived_experience (lived_experience)

At home or in class, thinking about teams, records and services, which everyday task would you like to try?

- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.
- Plan how to welcome visitors to an imaginary class gathering — Course evidence: bhm: 2; next: stop.
- Plan roles and supplies for an imaginary class activity — Course evidence: bba: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### humanities_e_branch3_work_style (work_style)

For a class activity about journeys, events and visitors, what would you choose to do?

- Explore how airport staff organise passengers and bags — Course evidence: aviation: 2; next: humanities_e_branch3_values.
- Explore how a sports event could be organised — Course evidence: sports: 2; next: humanities_e_branch3_values.
- Explore how guests can be welcomed and served — Course evidence: bhm: 2; next: humanities_e_branch3_values.

Unsure → humanities_e_branch3_values. Written answer allowed. Board: both.

### humanities_e_branch3_values (values)

What would you most like to see come from a project about journeys, events and visitors?

- Guests feeling welcome and well looked after — Course evidence: bhm: 1; next: humanities_e_branch3_strength.
- Passengers and bags reaching the right place — Course evidence: aviation: 1; next: humanities_e_branch3_strength.
- A sports activity running smoothly for participants — Course evidence: sports: 1; next: humanities_e_branch3_strength.

Unsure → humanities_e_branch3_strength. Written answer allowed. Board: both.

### humanities_e_branch3_strength (strength)

Where would you feel most at ease helping with journeys, events and visitors?

- Planning equipment and timing for a sports activity — Course evidence: sports: 1; next: humanities_e_branch3_doubt.
- Planning a welcome, room setup and refreshments — Course evidence: bhm: 1; next: humanities_e_branch3_doubt.
- Organising a checklist for helping passengers on an imaginary trip — Course evidence: aviation: 1; next: humanities_e_branch3_doubt.

Unsure → humanities_e_branch3_doubt. Written answer allowed. Board: both.

### humanities_e_branch3_doubt (doubt)

New to journeys, events and visitors? Which task would you still like to try with help?

- Exploring how an airport runs, even if timings change — Course evidence: aviation: 1; next: humanities_e_branch3_lived_experience.
- Exploring how to run a sports event, even if plans need quick changes — Course evidence: sports: 1; next: humanities_e_branch3_lived_experience.
- Exploring guest service, even if several needs arise together — Course evidence: bhm: 1; next: humanities_e_branch3_lived_experience.

Unsure → humanities_e_branch3_lived_experience. Written answer allowed. Board: both.

### humanities_e_branch3_lived_experience (lived_experience)

At home or in class, thinking about journeys, events and visitors, which everyday task would you like to try?

- Plan a timetable and equipment list for an imaginary sports activity — Course evidence: sports: 2; next: stop.
- Plan how to welcome visitors to an imaginary class gathering — Course evidence: bhm: 2; next: stop.
- Map the passenger and baggage steps in an imagined airport visit — Course evidence: aviation: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### humanities_e_sampler_work_style (work_style)

If you could try a new kind of class activity, what would you choose?

- Explore how a community could respond to a shared need — Course evidence: bsw: 2; next: humanities_e_sampler_values.
- Explore how a real-life story could be told visually — Course evidence: vc: 2; next: humanities_e_sampler_values.
- Explore how a team plans and manages a shared task — Course evidence: bba: 2; next: humanities_e_sampler_values.
- Explore how airport staff organise passengers and bags — Course evidence: aviation: 2; next: humanities_e_sampler_values.

Unsure → humanities_e_sampler_values. Written answer allowed. Board: both.

### humanities_e_sampler_values (values)

Which result from trying something new would matter most to you?

- A team carrying out a clear, workable plan — Course evidence: bba: 1; next: humanities_e_sampler_strength.
- Passengers and bags reaching the right place — Course evidence: aviation: 1; next: humanities_e_sampler_strength.
- People having a voice in support that affects them — Course evidence: bsw: 1; next: humanities_e_sampler_strength.
- A visual story communicating someone's experience — Course evidence: vc: 1; next: humanities_e_sampler_strength.

Unsure → humanities_e_sampler_strength. Written answer allowed. Board: both.

### humanities_e_sampler_strength (strength)

Which part of a new class activity would you feel most at ease helping with?

- Listening to different needs before planning community support — Course evidence: bsw: 1; next: humanities_e_sampler_doubt.
- Arranging pictures to tell a clear story — Course evidence: vc: 1; next: humanities_e_sampler_doubt.
- Coordinating who does what for a shared task — Course evidence: bba: 1; next: humanities_e_sampler_doubt.
- Organising a checklist for helping passengers on an imaginary trip — Course evidence: aviation: 1; next: humanities_e_sampler_doubt.

Unsure → humanities_e_sampler_doubt. Written answer allowed. Board: both.

### humanities_e_sampler_doubt (doubt)

Even if these tasks are new to you, which would you like to try with help?

- Exploring how to organise a team, even if we need to talk through different plans — Course evidence: bba: 1; next: humanities_e_sampler_lived_experience.
- Exploring how an airport runs, even if timings change — Course evidence: aviation: 1; next: humanities_e_sampler_lived_experience.
- Exploring community work, even if people's needs differ — Course evidence: bsw: 1; next: humanities_e_sampler_lived_experience.
- Exploring visual storytelling, even if the first version feels unclear — Course evidence: vc: 1; next: humanities_e_sampler_lived_experience.

Unsure → humanities_e_sampler_lived_experience. Written answer allowed. Board: both.

### humanities_e_sampler_lived_experience (lived_experience)

At home or in class, which of these activities would you like to try?

- Arrange sketches or photos to tell an everyday story — Course evidence: vc: 2; next: stop.
- Plan roles and supplies for an imaginary class activity — Course evidence: bba: 2; next: stop.
- Map the passenger and baggage steps in an imagined airport visit — Course evidence: aviation: 2; next: stop.
- Imagine a local support activity and ask whose needs it should include — Course evidence: bsw: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

## pc_cs / deep_dive

Start: pc_cs_d_root.

Yes: vfx.
Partly: vfx, uiux, vc.

### pc_cs_d_root (interest)

For a class activity using paper sketches or digital ideas, which direction would you choose?

- Explore how an imaginary character could move on screen — Course evidence: vfx: 1; next: pc_cs_d_branch0_work_style.
- Explore how instructions on an app could be easier to follow — Course evidence: uiux: 1; next: pc_cs_d_branch0_work_style.
- Explore how a real-life story could be told visually — Course evidence: vc: 1; next: pc_cs_d_branch0_work_style.

Unsure → pc_cs_d_branch0_work_style. Written answer allowed. Board: both.

### pc_cs_d_branch0_work_style (work_style)

For a class activity about screen stories and easy-to-use designs, what would you choose to do?

- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: pc_cs_d_branch0_values.
- Explore how instructions on an app could be easier to follow — Course evidence: uiux: 2; next: pc_cs_d_branch0_values.
- Explore how a real-life story could be told visually — Course evidence: vc: 2; next: pc_cs_d_branch0_values.

Unsure → pc_cs_d_branch0_values. Written answer allowed. Board: both.

### pc_cs_d_branch0_values (values)

What would you most like to see come from a project about screen stories and easy-to-use designs?

- A visual story communicating someone's experience — Course evidence: vc: 1; next: pc_cs_d_branch0_strength.
- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: pc_cs_d_branch0_strength.
- People finding a digital task easier to complete — Course evidence: uiux: 1; next: pc_cs_d_branch0_strength.

Unsure → pc_cs_d_branch0_strength. Written answer allowed. Board: both.

### pc_cs_d_branch0_strength (strength)

Where would you feel most at ease helping with screen stories and easy-to-use designs?

- Sketching clearer buttons and instructions for a screen — Course evidence: uiux: 1; next: pc_cs_d_branch0_doubt.
- Arranging pictures to tell a clear story — Course evidence: vc: 1; next: pc_cs_d_branch0_doubt.
- Sketching stages of a character's movement — Course evidence: vfx: 1; next: pc_cs_d_branch0_doubt.

Unsure → pc_cs_d_branch0_doubt. Written answer allowed. Board: both.

### pc_cs_d_branch0_doubt (doubt)

New to screen stories and easy-to-use designs? Which task would you still like to try with help?

- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: pc_cs_d_branch0_lived_experience.
- Exploring app screen designs, even if people need different things — Course evidence: uiux: 1; next: pc_cs_d_branch0_lived_experience.
- Exploring visual storytelling, even if the first version feels unclear — Course evidence: vc: 1; next: pc_cs_d_branch0_lived_experience.

Unsure → pc_cs_d_branch0_lived_experience. Written answer allowed. Board: both.

### pc_cs_d_branch0_lived_experience (lived_experience)

At home or in class, thinking about screen stories and easy-to-use designs, which everyday task would you like to try?

- Draw a clearer screen for an imaginary school notice app — Course evidence: uiux: 2; next: stop.
- Arrange sketches or photos to tell an everyday story — Course evidence: vc: 2; next: stop.
- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

## pc_cs / explore

Start: pc_cs_e_root.

### pc_cs_e_root (interest)

For a class activity using paper sketches or digital ideas, which direction would you choose?

- Digital information and safety — Course evidence: bca: 1, cyber: 1; next: pc_cs_e_branch0_work_style.
- Screen stories and design — Course evidence: vfx: 1, vc: 1; next: pc_cs_e_branch1_work_style.
- People, communities and shared decisions — Course evidence: bsw: 1, law: 1; next: pc_cs_e_branch2_work_style.
- Records, services and careful preparation — Course evidence: bba: 1, bcom: 1; next: pc_cs_e_branch3_work_style.

Unsure → pc_cs_e_sampler_work_style. Written answer allowed. Board: both.

### pc_cs_e_branch0_work_style (work_style)

For a class activity about digital information and safety, what would you choose to do?

- Explore how an app could help with a daily task — Course evidence: bca: 2; next: pc_cs_e_branch0_values.
- Explore how digital systems can be kept secure — Course evidence: cyber: 2; next: pc_cs_e_branch0_values.
- Explore what a table of results might tell us, even without a clear answer — Course evidence: stats: 2; next: pc_cs_e_branch0_values.
- Explore how online payments are recorded and checked — Course evidence: fintech: 2; next: pc_cs_e_branch0_values.

Unsure → pc_cs_e_branch0_values. Written answer allowed. Board: both.

### pc_cs_e_branch0_values (values)

What would you most like to see come from a project about digital information and safety?

- An explanation that says what the results can and cannot tell us — Course evidence: stats: 1; next: pc_cs_e_branch0_strength.
- Online payments that are easy to check — Course evidence: fintech: 1; next: pc_cs_e_branch0_strength.
- An app that reliably handles a useful task — Course evidence: bca: 1; next: pc_cs_e_branch0_strength.
- People's digital information staying protected — Course evidence: cyber: 1; next: pc_cs_e_branch0_strength.

Unsure → pc_cs_e_branch0_strength. Written answer allowed. Board: both.

### pc_cs_e_branch0_strength (strength)

Where would you feel most at ease helping with digital information and safety?

- Breaking an app idea into small steps — Course evidence: bca: 1; next: pc_cs_e_branch0_doubt.
- Checking a fictional account's safety settings — Course evidence: cyber: 1; next: pc_cs_e_branch0_doubt.
- Organising observations into a clear table — Course evidence: stats: 1; next: pc_cs_e_branch0_doubt.
- Tracing fictional payments through a record — Course evidence: fintech: 1; next: pc_cs_e_branch0_doubt.

Unsure → pc_cs_e_branch0_doubt. Written answer allowed. Board: both.

### pc_cs_e_branch0_doubt (doubt)

New to digital information and safety? Which task would you still like to try with help?

- Looking for patterns in results, even if there is no clear answer — Course evidence: stats: 1; next: pc_cs_e_branch0_lived_experience.
- Exploring payment systems, even if records need careful checking — Course evidence: fintech: 1; next: pc_cs_e_branch0_lived_experience.
- Exploring app building, even if finding mistakes takes patience — Course evidence: bca: 1; next: pc_cs_e_branch0_lived_experience.
- Exploring digital security, even if threats keep changing — Course evidence: cyber: 1; next: pc_cs_e_branch0_lived_experience.

Unsure → pc_cs_e_branch0_lived_experience. Written answer allowed. Board: both.

### pc_cs_e_branch0_lived_experience (lived_experience)

At home or in class, thinking about digital information and safety, which everyday task would you like to try?

- Compare fictional account settings for privacy and safety — Course evidence: cyber: 2; next: stop.
- Make a small tally of everyday observations and look for patterns — Course evidence: stats: 2; next: stop.
- Trace a fictional digital purchase from payment to receipt — Course evidence: fintech: 2; next: stop.
- Write the steps for an app that tracks borrowed books — Course evidence: bca: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### pc_cs_e_branch1_work_style (work_style)

For a class activity about screen stories and design, what would you choose to do?

- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: pc_cs_e_branch1_values.
- Explore how a real-life story could be told visually — Course evidence: vc: 2; next: pc_cs_e_branch1_values.
- Explore how instructions on an app could be easier to follow — Course evidence: uiux: 2; next: pc_cs_e_branch1_values.
- Explore how fabric and clothing shapes work together — Course evidence: fashion: 2; next: pc_cs_e_branch1_values.

Unsure → pc_cs_e_branch1_values. Written answer allowed. Board: both.

### pc_cs_e_branch1_values (values)

What would you most like to see come from a project about screen stories and design?

- People finding a digital task easier to complete — Course evidence: uiux: 1; next: pc_cs_e_branch1_strength.
- Clothes that are comfortable and show someone's style — Course evidence: fashion: 1; next: pc_cs_e_branch1_strength.
- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: pc_cs_e_branch1_strength.
- A visual story communicating someone's experience — Course evidence: vc: 1; next: pc_cs_e_branch1_strength.

Unsure → pc_cs_e_branch1_strength. Written answer allowed. Board: both.

### pc_cs_e_branch1_strength (strength)

Where would you feel most at ease helping with screen stories and design?

- Sketching stages of a character's movement — Course evidence: vfx: 1; next: pc_cs_e_branch1_doubt.
- Arranging pictures to tell a clear story — Course evidence: vc: 1; next: pc_cs_e_branch1_doubt.
- Sketching clearer buttons and instructions for a screen — Course evidence: uiux: 1; next: pc_cs_e_branch1_doubt.
- Sketching clothes that let people move comfortably — Course evidence: fashion: 1; next: pc_cs_e_branch1_doubt.

Unsure → pc_cs_e_branch1_doubt. Written answer allowed. Board: both.

### pc_cs_e_branch1_doubt (doubt)

New to screen stories and design? Which task would you still like to try with help?

- Exploring app screen designs, even if people need different things — Course evidence: uiux: 1; next: pc_cs_e_branch1_lived_experience.
- Exploring garment design, even if patterns need several adjustments — Course evidence: fashion: 1; next: pc_cs_e_branch1_lived_experience.
- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: pc_cs_e_branch1_lived_experience.
- Exploring visual storytelling, even if the first version feels unclear — Course evidence: vc: 1; next: pc_cs_e_branch1_lived_experience.

Unsure → pc_cs_e_branch1_lived_experience. Written answer allowed. Board: both.

### pc_cs_e_branch1_lived_experience (lived_experience)

At home or in class, thinking about screen stories and design, which everyday task would you like to try?

- Arrange sketches or photos to tell an everyday story — Course evidence: vc: 2; next: stop.
- Draw a clearer screen for an imaginary school notice app — Course evidence: uiux: 2; next: stop.
- Sketch a clothing detail and imagine how to put it together — Course evidence: fashion: 2; next: stop.
- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### pc_cs_e_branch2_work_style (work_style)

For a class activity about people, communities and shared decisions, what would you choose to do?

- Explore how a community could respond to a shared need — Course evidence: bsw: 2; next: pc_cs_e_branch2_values.
- Explore how rules and evidence can resolve a disagreement — Course evidence: law: 2; next: pc_cs_e_branch2_values.
- Explore why people respond differently to a situation — Course evidence: psych: 2; next: pc_cs_e_branch2_values.
- Explore how a public decision affects different people — Course evidence: civilservices: 2; next: pc_cs_e_branch2_values.

Unsure → pc_cs_e_branch2_values. Written answer allowed. Board: both.

### pc_cs_e_branch2_values (values)

What would you most like to see come from a project about people, communities and shared decisions?

- A better understanding of people's thoughts and feelings — Course evidence: psych: 1; next: pc_cs_e_branch2_strength.
- Public choices reflecting different people's needs — Course evidence: civilservices: 1; next: pc_cs_e_branch2_strength.
- People having a voice in support that affects them — Course evidence: bsw: 1; next: pc_cs_e_branch2_strength.
- A disagreement being considered fairly through clear rules — Course evidence: law: 1; next: pc_cs_e_branch2_strength.

Unsure → pc_cs_e_branch2_strength. Written answer allowed. Board: both.

### pc_cs_e_branch2_strength (strength)

Where would you feel most at ease helping with people, communities and shared decisions?

- Listening to different needs before planning community support — Course evidence: bsw: 1; next: pc_cs_e_branch2_doubt.
- Comparing both sides of a fictional rule dispute — Course evidence: law: 1; next: pc_cs_e_branch2_doubt.
- Noticing different reactions without judging them — Course evidence: psych: 1; next: pc_cs_e_branch2_doubt.
- Comparing how a shared decision affects different groups — Course evidence: civilservices: 1; next: pc_cs_e_branch2_doubt.

Unsure → pc_cs_e_branch2_doubt. Written answer allowed. Board: both.

### pc_cs_e_branch2_doubt (doubt)

New to people, communities and shared decisions? Which task would you still like to try with help?

- Exploring behaviour, even if there is no simple explanation — Course evidence: psych: 1; next: pc_cs_e_branch2_lived_experience.
- Exploring public decisions, even if people want different things — Course evidence: civilservices: 1; next: pc_cs_e_branch2_lived_experience.
- Exploring community work, even if people's needs differ — Course evidence: bsw: 1; next: pc_cs_e_branch2_lived_experience.
- Exploring a rule dispute, even if both sides make a good point — Course evidence: law: 1; next: pc_cs_e_branch2_lived_experience.

Unsure → pc_cs_e_branch2_lived_experience. Written answer allowed. Board: both.

### pc_cs_e_branch2_lived_experience (lived_experience)

At home or in class, thinking about people, communities and shared decisions, which everyday task would you like to try?

- Read a fictional disagreement and note each side's reasons — Course evidence: law: 2; next: stop.
- Compare fictional characters' reactions to the same everyday event — Course evidence: psych: 2; next: stop.
- Discuss a fictional public-space decision from several viewpoints — Course evidence: civilservices: 2; next: stop.
- Imagine a local support activity and ask whose needs it should include — Course evidence: bsw: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### pc_cs_e_branch3_work_style (work_style)

For a class activity about records, services and careful preparation, what would you choose to do?

- Explore how a team plans and manages a shared task — Course evidence: bba: 2; next: pc_cs_e_branch3_values.
- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: pc_cs_e_branch3_values.
- Explore how guests can be welcomed and served — Course evidence: bhm: 2; next: pc_cs_e_branch3_values.
- Explore how airport staff organise passengers and bags — Course evidence: aviation: 2; next: pc_cs_e_branch3_values.

Unsure → pc_cs_e_branch3_values. Written answer allowed. Board: both.

### pc_cs_e_branch3_values (values)

What would you most like to see come from a project about records, services and careful preparation?

- Guests feeling welcome and well looked after — Course evidence: bhm: 1; next: pc_cs_e_branch3_strength.
- Passengers and bags reaching the right place — Course evidence: aviation: 1; next: pc_cs_e_branch3_strength.
- A sports activity running smoothly for participants — Course evidence: sports: 1; next: pc_cs_e_branch3_strength.
- Medicines being prepared with careful checks — Course evidence: bpharm: 1; next: pc_cs_e_branch3_strength.

Unsure → pc_cs_e_branch3_strength. Written answer allowed. Board: both.

### pc_cs_e_branch3_strength (strength)

Where would you feel most at ease helping with records, services and careful preparation?

- Planning equipment and timing for a sports activity — Course evidence: sports: 1; next: pc_cs_e_branch3_doubt.
- Following steps carefully when comparing example labels — Course evidence: bpharm: 1; next: pc_cs_e_branch3_doubt.
- Coordinating who does what for a shared task — Course evidence: bba: 1; next: pc_cs_e_branch3_doubt.
- Matching fictional receipts to an expense record — Course evidence: bcom: 1; next: pc_cs_e_branch3_doubt.

Unsure → pc_cs_e_branch3_doubt. Written answer allowed. Board: both.

### pc_cs_e_branch3_doubt (doubt)

New to records, services and careful preparation? Which task would you still like to try with help?

- Exploring how to organise a team, even if we need to talk through different plans — Course evidence: bba: 1; next: pc_cs_e_branch3_lived_experience.
- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: pc_cs_e_branch3_lived_experience.
- Exploring guest service, even if several needs arise together — Course evidence: bhm: 1; next: pc_cs_e_branch3_lived_experience.
- Exploring how an airport runs, even if timings change — Course evidence: aviation: 1; next: pc_cs_e_branch3_lived_experience.

Unsure → pc_cs_e_branch3_lived_experience. Written answer allowed. Board: both.

### pc_cs_e_branch3_lived_experience (lived_experience)

At home or in class, thinking about records, services and careful preparation, which everyday task would you like to try?

- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.
- Plan how to welcome visitors to an imaginary class gathering — Course evidence: bhm: 2; next: stop.
- Map the passenger and baggage steps in an imagined airport visit — Course evidence: aviation: 2; next: stop.
- Plan a timetable and equipment list for an imaginary sports activity — Course evidence: sports: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### pc_cs_e_sampler_work_style (work_style)

If you could try a new kind of class activity, what would you choose?

- Explore how an app could help with a daily task — Course evidence: bca: 2; next: pc_cs_e_sampler_values.
- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: pc_cs_e_sampler_values.
- Explore how a community could respond to a shared need — Course evidence: bsw: 2; next: pc_cs_e_sampler_values.
- Explore how a team plans and manages a shared task — Course evidence: bba: 2; next: pc_cs_e_sampler_values.

Unsure → pc_cs_e_sampler_values. Written answer allowed. Board: both.

### pc_cs_e_sampler_values (values)

Which result from trying something new would matter most to you?

- People having a voice in support that affects them — Course evidence: bsw: 1; next: pc_cs_e_sampler_strength.
- A team carrying out a clear, workable plan — Course evidence: bba: 1; next: pc_cs_e_sampler_strength.
- An app that reliably handles a useful task — Course evidence: bca: 1; next: pc_cs_e_sampler_strength.
- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: pc_cs_e_sampler_strength.

Unsure → pc_cs_e_sampler_strength. Written answer allowed. Board: both.

### pc_cs_e_sampler_strength (strength)

Which part of a new class activity would you feel most at ease helping with?

- Breaking an app idea into small steps — Course evidence: bca: 1; next: pc_cs_e_sampler_doubt.
- Sketching stages of a character's movement — Course evidence: vfx: 1; next: pc_cs_e_sampler_doubt.
- Listening to different needs before planning community support — Course evidence: bsw: 1; next: pc_cs_e_sampler_doubt.
- Coordinating who does what for a shared task — Course evidence: bba: 1; next: pc_cs_e_sampler_doubt.

Unsure → pc_cs_e_sampler_doubt. Written answer allowed. Board: both.

### pc_cs_e_sampler_doubt (doubt)

Even if these tasks are new to you, which would you like to try with help?

- Exploring community work, even if people's needs differ — Course evidence: bsw: 1; next: pc_cs_e_sampler_lived_experience.
- Exploring how to organise a team, even if we need to talk through different plans — Course evidence: bba: 1; next: pc_cs_e_sampler_lived_experience.
- Exploring app building, even if finding mistakes takes patience — Course evidence: bca: 1; next: pc_cs_e_sampler_lived_experience.
- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: pc_cs_e_sampler_lived_experience.

Unsure → pc_cs_e_sampler_lived_experience. Written answer allowed. Board: both.

### pc_cs_e_sampler_lived_experience (lived_experience)

At home or in class, which of these activities would you like to try?

- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.
- Imagine a local support activity and ask whose needs it should include — Course evidence: bsw: 2; next: stop.
- Plan roles and supplies for an imaginary class activity — Course evidence: bba: 2; next: stop.
- Write the steps for an app that tracks borrowed books — Course evidence: bca: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

## commerce_plain / deep_dive

Start: commerce_plain_d_root.

Yes: bcom, bba.
Partly: bcom, bba, civilservices, bhm, aviation, sports, law.

### commerce_plain_d_root (interest)

For a class activity about everyday purchases and shared tasks, which direction would you choose?

- Records and team decisions — Course evidence: bcom: 1, bba: 1; next: commerce_plain_d_branch0_work_style.
- Planning services and fair rules — Course evidence: bhm: 1, aviation: 1; next: commerce_plain_d_branch1_work_style.
- Pictures, stories and community activities — Course evidence: vfx: 1, fashion: 1; next: commerce_plain_d_branch2_work_style.

Unsure → commerce_plain_d_sampler_work_style. Written answer allowed. Board: both.

### commerce_plain_d_branch0_work_style (work_style)

For a class activity about records and team decisions, what would you choose to do?

- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: commerce_plain_d_branch0_values.
- Explore how a team plans and manages a shared task — Course evidence: bba: 2; next: commerce_plain_d_branch0_values.
- Explore how a public decision affects different people — Course evidence: civilservices: 2; next: commerce_plain_d_branch0_values.

Unsure → commerce_plain_d_branch0_values. Written answer allowed. Board: both.

### commerce_plain_d_branch0_values (values)

What would you most like to see come from a project about records and team decisions?

- Public choices reflecting different people's needs — Course evidence: civilservices: 1; next: commerce_plain_d_branch0_strength.
- Money records that others can trust — Course evidence: bcom: 1; next: commerce_plain_d_branch0_strength.
- A team carrying out a clear, workable plan — Course evidence: bba: 1; next: commerce_plain_d_branch0_strength.

Unsure → commerce_plain_d_branch0_strength. Written answer allowed. Board: both.

### commerce_plain_d_branch0_strength (strength)

Where would you feel most at ease helping with records and team decisions?

- Coordinating who does what for a shared task — Course evidence: bba: 1; next: commerce_plain_d_branch0_doubt.
- Comparing how a shared decision affects different groups — Course evidence: civilservices: 1; next: commerce_plain_d_branch0_doubt.
- Matching fictional receipts to an expense record — Course evidence: bcom: 1; next: commerce_plain_d_branch0_doubt.

Unsure → commerce_plain_d_branch0_doubt. Written answer allowed. Board: both.

### commerce_plain_d_branch0_doubt (doubt)

New to records and team decisions? Which task would you still like to try with help?

- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: commerce_plain_d_branch0_lived_experience.
- Exploring how to organise a team, even if we need to talk through different plans — Course evidence: bba: 1; next: commerce_plain_d_branch0_lived_experience.
- Exploring public decisions, even if people want different things — Course evidence: civilservices: 1; next: commerce_plain_d_branch0_lived_experience.

Unsure → commerce_plain_d_branch0_lived_experience. Written answer allowed. Board: both.

### commerce_plain_d_branch0_lived_experience (lived_experience)

At home or in class, thinking about records and team decisions, which everyday task would you like to try?

- Plan roles and supplies for an imaginary class activity — Course evidence: bba: 2; next: stop.
- Discuss a fictional public-space decision from several viewpoints — Course evidence: civilservices: 2; next: stop.
- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_plain_d_branch1_work_style (work_style)

For a class activity about planning services and fair rules, what would you choose to do?

- Explore how guests can be welcomed and served — Course evidence: bhm: 2; next: commerce_plain_d_branch1_values.
- Explore how airport staff organise passengers and bags — Course evidence: aviation: 2; next: commerce_plain_d_branch1_values.
- Explore how a sports event could be organised — Course evidence: sports: 2; next: commerce_plain_d_branch1_values.
- Explore how rules and evidence can resolve a disagreement — Course evidence: law: 2; next: commerce_plain_d_branch1_values.

Unsure → commerce_plain_d_branch1_values. Written answer allowed. Board: both.

### commerce_plain_d_branch1_values (values)

What would you most like to see come from a project about planning services and fair rules?

- A sports activity running smoothly for participants — Course evidence: sports: 1; next: commerce_plain_d_branch1_strength.
- A disagreement being considered fairly through clear rules — Course evidence: law: 1; next: commerce_plain_d_branch1_strength.
- Guests feeling welcome and well looked after — Course evidence: bhm: 1; next: commerce_plain_d_branch1_strength.
- Passengers and bags reaching the right place — Course evidence: aviation: 1; next: commerce_plain_d_branch1_strength.

Unsure → commerce_plain_d_branch1_strength. Written answer allowed. Board: both.

### commerce_plain_d_branch1_strength (strength)

Where would you feel most at ease helping with planning services and fair rules?

- Planning a welcome, room setup and refreshments — Course evidence: bhm: 1; next: commerce_plain_d_branch1_doubt.
- Organising a checklist for helping passengers on an imaginary trip — Course evidence: aviation: 1; next: commerce_plain_d_branch1_doubt.
- Planning equipment and timing for a sports activity — Course evidence: sports: 1; next: commerce_plain_d_branch1_doubt.
- Comparing both sides of a fictional rule dispute — Course evidence: law: 1; next: commerce_plain_d_branch1_doubt.

Unsure → commerce_plain_d_branch1_doubt. Written answer allowed. Board: both.

### commerce_plain_d_branch1_doubt (doubt)

New to planning services and fair rules? Which task would you still like to try with help?

- Exploring how to run a sports event, even if plans need quick changes — Course evidence: sports: 1; next: commerce_plain_d_branch1_lived_experience.
- Exploring a rule dispute, even if both sides make a good point — Course evidence: law: 1; next: commerce_plain_d_branch1_lived_experience.
- Exploring guest service, even if several needs arise together — Course evidence: bhm: 1; next: commerce_plain_d_branch1_lived_experience.
- Exploring how an airport runs, even if timings change — Course evidence: aviation: 1; next: commerce_plain_d_branch1_lived_experience.

Unsure → commerce_plain_d_branch1_lived_experience. Written answer allowed. Board: both.

### commerce_plain_d_branch1_lived_experience (lived_experience)

At home or in class, thinking about planning services and fair rules, which everyday task would you like to try?

- Map the passenger and baggage steps in an imagined airport visit — Course evidence: aviation: 2; next: stop.
- Plan a timetable and equipment list for an imaginary sports activity — Course evidence: sports: 2; next: stop.
- Read a fictional disagreement and note each side's reasons — Course evidence: law: 2; next: stop.
- Plan how to welcome visitors to an imaginary class gathering — Course evidence: bhm: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_plain_d_branch2_work_style (work_style)

For a class activity about pictures, stories and community activities, what would you choose to do?

- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: commerce_plain_d_branch2_values.
- Explore how fabric and clothing shapes work together — Course evidence: fashion: 2; next: commerce_plain_d_branch2_values.
- Explore how a community could respond to a shared need — Course evidence: bsw: 2; next: commerce_plain_d_branch2_values.

Unsure → commerce_plain_d_branch2_values. Written answer allowed. Board: both.

### commerce_plain_d_branch2_values (values)

What would you most like to see come from a project about pictures, stories and community activities?

- People having a voice in support that affects them — Course evidence: bsw: 1; next: commerce_plain_d_branch2_strength.
- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: commerce_plain_d_branch2_strength.
- Clothes that are comfortable and show someone's style — Course evidence: fashion: 1; next: commerce_plain_d_branch2_strength.

Unsure → commerce_plain_d_branch2_strength. Written answer allowed. Board: both.

### commerce_plain_d_branch2_strength (strength)

Where would you feel most at ease helping with pictures, stories and community activities?

- Sketching clothes that let people move comfortably — Course evidence: fashion: 1; next: commerce_plain_d_branch2_doubt.
- Listening to different needs before planning community support — Course evidence: bsw: 1; next: commerce_plain_d_branch2_doubt.
- Sketching stages of a character's movement — Course evidence: vfx: 1; next: commerce_plain_d_branch2_doubt.

Unsure → commerce_plain_d_branch2_doubt. Written answer allowed. Board: both.

### commerce_plain_d_branch2_doubt (doubt)

New to pictures, stories and community activities? Which task would you still like to try with help?

- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: commerce_plain_d_branch2_lived_experience.
- Exploring garment design, even if patterns need several adjustments — Course evidence: fashion: 1; next: commerce_plain_d_branch2_lived_experience.
- Exploring community work, even if people's needs differ — Course evidence: bsw: 1; next: commerce_plain_d_branch2_lived_experience.

Unsure → commerce_plain_d_branch2_lived_experience. Written answer allowed. Board: both.

### commerce_plain_d_branch2_lived_experience (lived_experience)

At home or in class, thinking about pictures, stories and community activities, which everyday task would you like to try?

- Sketch a clothing detail and imagine how to put it together — Course evidence: fashion: 2; next: stop.
- Imagine a local support activity and ask whose needs it should include — Course evidence: bsw: 2; next: stop.
- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_plain_d_sampler_work_style (work_style)

If you could try a new kind of class activity, what would you choose?

- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: commerce_plain_d_sampler_values.
- Explore how guests can be welcomed and served — Course evidence: bhm: 2; next: commerce_plain_d_sampler_values.
- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: commerce_plain_d_sampler_values.

Unsure → commerce_plain_d_sampler_values. Written answer allowed. Board: both.

### commerce_plain_d_sampler_values (values)

Which result from trying something new would matter most to you?

- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: commerce_plain_d_sampler_strength.
- Money records that others can trust — Course evidence: bcom: 1; next: commerce_plain_d_sampler_strength.
- Guests feeling welcome and well looked after — Course evidence: bhm: 1; next: commerce_plain_d_sampler_strength.

Unsure → commerce_plain_d_sampler_strength. Written answer allowed. Board: both.

### commerce_plain_d_sampler_strength (strength)

Which part of a new class activity would you feel most at ease helping with?

- Planning a welcome, room setup and refreshments — Course evidence: bhm: 1; next: commerce_plain_d_sampler_doubt.
- Sketching stages of a character's movement — Course evidence: vfx: 1; next: commerce_plain_d_sampler_doubt.
- Matching fictional receipts to an expense record — Course evidence: bcom: 1; next: commerce_plain_d_sampler_doubt.

Unsure → commerce_plain_d_sampler_doubt. Written answer allowed. Board: both.

### commerce_plain_d_sampler_doubt (doubt)

Even if these tasks are new to you, which would you like to try with help?

- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: commerce_plain_d_sampler_lived_experience.
- Exploring guest service, even if several needs arise together — Course evidence: bhm: 1; next: commerce_plain_d_sampler_lived_experience.
- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: commerce_plain_d_sampler_lived_experience.

Unsure → commerce_plain_d_sampler_lived_experience. Written answer allowed. Board: both.

### commerce_plain_d_sampler_lived_experience (lived_experience)

At home or in class, which of these activities would you like to try?

- Plan how to welcome visitors to an imaginary class gathering — Course evidence: bhm: 2; next: stop.
- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.
- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

## commerce_plain / explore

Start: commerce_plain_e_root.

### commerce_plain_e_root (interest)

For a class activity about everyday purchases and shared tasks, which direction would you choose?

- Records and practical digital tasks — Course evidence: bcom: 1, fintech: 1; next: commerce_plain_e_branch0_work_style.
- Welcoming and organising people — Course evidence: bhm: 1, aviation: 1; next: commerce_plain_e_branch1_work_style.
- Pictures, clothing and design — Course evidence: fashion: 1, vfx: 1; next: commerce_plain_e_branch2_work_style.
- Understanding people and fair choices — Course evidence: psych: 1, bsw: 1; next: commerce_plain_e_branch3_work_style.

Unsure → commerce_plain_e_sampler_work_style. Written answer allowed. Board: both.

### commerce_plain_e_branch0_work_style (work_style)

For a class activity about records and practical digital tasks, what would you choose to do?

- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: commerce_plain_e_branch0_values.
- Explore how online payments are recorded and checked — Course evidence: fintech: 2; next: commerce_plain_e_branch0_values.
- Explore how an app could help with a daily task — Course evidence: bca: 2; next: commerce_plain_e_branch0_values.
- Explore what a table of results might tell us, even without a clear answer — Course evidence: stats: 2; next: commerce_plain_e_branch0_values.

Unsure → commerce_plain_e_branch0_values. Written answer allowed. Board: both.

### commerce_plain_e_branch0_values (values)

What would you most like to see come from a project about records and practical digital tasks?

- An app that reliably handles a useful task — Course evidence: bca: 1; next: commerce_plain_e_branch0_strength.
- An explanation that says what the results can and cannot tell us — Course evidence: stats: 1; next: commerce_plain_e_branch0_strength.
- Money records that others can trust — Course evidence: bcom: 1; next: commerce_plain_e_branch0_strength.
- Online payments that are easy to check — Course evidence: fintech: 1; next: commerce_plain_e_branch0_strength.

Unsure → commerce_plain_e_branch0_strength. Written answer allowed. Board: both.

### commerce_plain_e_branch0_strength (strength)

Where would you feel most at ease helping with records and practical digital tasks?

- Matching fictional receipts to an expense record — Course evidence: bcom: 1; next: commerce_plain_e_branch0_doubt.
- Tracing fictional payments through a record — Course evidence: fintech: 1; next: commerce_plain_e_branch0_doubt.
- Breaking an app idea into small steps — Course evidence: bca: 1; next: commerce_plain_e_branch0_doubt.
- Organising observations into a clear table — Course evidence: stats: 1; next: commerce_plain_e_branch0_doubt.

Unsure → commerce_plain_e_branch0_doubt. Written answer allowed. Board: both.

### commerce_plain_e_branch0_doubt (doubt)

New to records and practical digital tasks? Which task would you still like to try with help?

- Exploring app building, even if finding mistakes takes patience — Course evidence: bca: 1; next: commerce_plain_e_branch0_lived_experience.
- Looking for patterns in results, even if there is no clear answer — Course evidence: stats: 1; next: commerce_plain_e_branch0_lived_experience.
- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: commerce_plain_e_branch0_lived_experience.
- Exploring payment systems, even if records need careful checking — Course evidence: fintech: 1; next: commerce_plain_e_branch0_lived_experience.

Unsure → commerce_plain_e_branch0_lived_experience. Written answer allowed. Board: both.

### commerce_plain_e_branch0_lived_experience (lived_experience)

At home or in class, thinking about records and practical digital tasks, which everyday task would you like to try?

- Trace a fictional digital purchase from payment to receipt — Course evidence: fintech: 2; next: stop.
- Write the steps for an app that tracks borrowed books — Course evidence: bca: 2; next: stop.
- Make a small tally of everyday observations and look for patterns — Course evidence: stats: 2; next: stop.
- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_plain_e_branch1_work_style (work_style)

For a class activity about welcoming and organising people, what would you choose to do?

- Explore how guests can be welcomed and served — Course evidence: bhm: 2; next: commerce_plain_e_branch1_values.
- Explore how airport staff organise passengers and bags — Course evidence: aviation: 2; next: commerce_plain_e_branch1_values.
- Explore how a sports event could be organised — Course evidence: sports: 2; next: commerce_plain_e_branch1_values.
- Explore how a team plans and manages a shared task — Course evidence: bba: 2; next: commerce_plain_e_branch1_values.

Unsure → commerce_plain_e_branch1_values. Written answer allowed. Board: both.

### commerce_plain_e_branch1_values (values)

What would you most like to see come from a project about welcoming and organising people?

- A sports activity running smoothly for participants — Course evidence: sports: 1; next: commerce_plain_e_branch1_strength.
- A team carrying out a clear, workable plan — Course evidence: bba: 1; next: commerce_plain_e_branch1_strength.
- Guests feeling welcome and well looked after — Course evidence: bhm: 1; next: commerce_plain_e_branch1_strength.
- Passengers and bags reaching the right place — Course evidence: aviation: 1; next: commerce_plain_e_branch1_strength.

Unsure → commerce_plain_e_branch1_strength. Written answer allowed. Board: both.

### commerce_plain_e_branch1_strength (strength)

Where would you feel most at ease helping with welcoming and organising people?

- Planning a welcome, room setup and refreshments — Course evidence: bhm: 1; next: commerce_plain_e_branch1_doubt.
- Organising a checklist for helping passengers on an imaginary trip — Course evidence: aviation: 1; next: commerce_plain_e_branch1_doubt.
- Planning equipment and timing for a sports activity — Course evidence: sports: 1; next: commerce_plain_e_branch1_doubt.
- Coordinating who does what for a shared task — Course evidence: bba: 1; next: commerce_plain_e_branch1_doubt.

Unsure → commerce_plain_e_branch1_doubt. Written answer allowed. Board: both.

### commerce_plain_e_branch1_doubt (doubt)

New to welcoming and organising people? Which task would you still like to try with help?

- Exploring how to run a sports event, even if plans need quick changes — Course evidence: sports: 1; next: commerce_plain_e_branch1_lived_experience.
- Exploring how to organise a team, even if we need to talk through different plans — Course evidence: bba: 1; next: commerce_plain_e_branch1_lived_experience.
- Exploring guest service, even if several needs arise together — Course evidence: bhm: 1; next: commerce_plain_e_branch1_lived_experience.
- Exploring how an airport runs, even if timings change — Course evidence: aviation: 1; next: commerce_plain_e_branch1_lived_experience.

Unsure → commerce_plain_e_branch1_lived_experience. Written answer allowed. Board: both.

### commerce_plain_e_branch1_lived_experience (lived_experience)

At home or in class, thinking about welcoming and organising people, which everyday task would you like to try?

- Map the passenger and baggage steps in an imagined airport visit — Course evidence: aviation: 2; next: stop.
- Plan a timetable and equipment list for an imaginary sports activity — Course evidence: sports: 2; next: stop.
- Plan roles and supplies for an imaginary class activity — Course evidence: bba: 2; next: stop.
- Plan how to welcome visitors to an imaginary class gathering — Course evidence: bhm: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_plain_e_branch2_work_style (work_style)

For a class activity about pictures, clothing and design, what would you choose to do?

- Explore how fabric and clothing shapes work together — Course evidence: fashion: 2; next: commerce_plain_e_branch2_values.
- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: commerce_plain_e_branch2_values.
- Explore how a real-life story could be told visually — Course evidence: vc: 2; next: commerce_plain_e_branch2_values.
- Explore how instructions on an app could be easier to follow — Course evidence: uiux: 2; next: commerce_plain_e_branch2_values.

Unsure → commerce_plain_e_branch2_values. Written answer allowed. Board: both.

### commerce_plain_e_branch2_values (values)

What would you most like to see come from a project about pictures, clothing and design?

- A visual story communicating someone's experience — Course evidence: vc: 1; next: commerce_plain_e_branch2_strength.
- People finding a digital task easier to complete — Course evidence: uiux: 1; next: commerce_plain_e_branch2_strength.
- Clothes that are comfortable and show someone's style — Course evidence: fashion: 1; next: commerce_plain_e_branch2_strength.
- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: commerce_plain_e_branch2_strength.

Unsure → commerce_plain_e_branch2_strength. Written answer allowed. Board: both.

### commerce_plain_e_branch2_strength (strength)

Where would you feel most at ease helping with pictures, clothing and design?

- Sketching clothes that let people move comfortably — Course evidence: fashion: 1; next: commerce_plain_e_branch2_doubt.
- Sketching stages of a character's movement — Course evidence: vfx: 1; next: commerce_plain_e_branch2_doubt.
- Arranging pictures to tell a clear story — Course evidence: vc: 1; next: commerce_plain_e_branch2_doubt.
- Sketching clearer buttons and instructions for a screen — Course evidence: uiux: 1; next: commerce_plain_e_branch2_doubt.

Unsure → commerce_plain_e_branch2_doubt. Written answer allowed. Board: both.

### commerce_plain_e_branch2_doubt (doubt)

New to pictures, clothing and design? Which task would you still like to try with help?

- Exploring visual storytelling, even if the first version feels unclear — Course evidence: vc: 1; next: commerce_plain_e_branch2_lived_experience.
- Exploring app screen designs, even if people need different things — Course evidence: uiux: 1; next: commerce_plain_e_branch2_lived_experience.
- Exploring garment design, even if patterns need several adjustments — Course evidence: fashion: 1; next: commerce_plain_e_branch2_lived_experience.
- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: commerce_plain_e_branch2_lived_experience.

Unsure → commerce_plain_e_branch2_lived_experience. Written answer allowed. Board: both.

### commerce_plain_e_branch2_lived_experience (lived_experience)

At home or in class, thinking about pictures, clothing and design, which everyday task would you like to try?

- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.
- Arrange sketches or photos to tell an everyday story — Course evidence: vc: 2; next: stop.
- Draw a clearer screen for an imaginary school notice app — Course evidence: uiux: 2; next: stop.
- Sketch a clothing detail and imagine how to put it together — Course evidence: fashion: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_plain_e_branch3_work_style (work_style)

For a class activity about understanding people and fair choices, what would you choose to do?

- Explore why people respond differently to a situation — Course evidence: psych: 2; next: commerce_plain_e_branch3_values.
- Explore how a community could respond to a shared need — Course evidence: bsw: 2; next: commerce_plain_e_branch3_values.
- Explore how a public decision affects different people — Course evidence: civilservices: 2; next: commerce_plain_e_branch3_values.
- Explore how rules and evidence can resolve a disagreement — Course evidence: law: 2; next: commerce_plain_e_branch3_values.

Unsure → commerce_plain_e_branch3_values. Written answer allowed. Board: both.

### commerce_plain_e_branch3_values (values)

What would you most like to see come from a project about understanding people and fair choices?

- Public choices reflecting different people's needs — Course evidence: civilservices: 1; next: commerce_plain_e_branch3_strength.
- A disagreement being considered fairly through clear rules — Course evidence: law: 1; next: commerce_plain_e_branch3_strength.
- A better understanding of people's thoughts and feelings — Course evidence: psych: 1; next: commerce_plain_e_branch3_strength.
- People having a voice in support that affects them — Course evidence: bsw: 1; next: commerce_plain_e_branch3_strength.

Unsure → commerce_plain_e_branch3_strength. Written answer allowed. Board: both.

### commerce_plain_e_branch3_strength (strength)

Where would you feel most at ease helping with understanding people and fair choices?

- Noticing different reactions without judging them — Course evidence: psych: 1; next: commerce_plain_e_branch3_doubt.
- Listening to different needs before planning community support — Course evidence: bsw: 1; next: commerce_plain_e_branch3_doubt.
- Comparing how a shared decision affects different groups — Course evidence: civilservices: 1; next: commerce_plain_e_branch3_doubt.
- Comparing both sides of a fictional rule dispute — Course evidence: law: 1; next: commerce_plain_e_branch3_doubt.

Unsure → commerce_plain_e_branch3_doubt. Written answer allowed. Board: both.

### commerce_plain_e_branch3_doubt (doubt)

New to understanding people and fair choices? Which task would you still like to try with help?

- Exploring public decisions, even if people want different things — Course evidence: civilservices: 1; next: commerce_plain_e_branch3_lived_experience.
- Exploring a rule dispute, even if both sides make a good point — Course evidence: law: 1; next: commerce_plain_e_branch3_lived_experience.
- Exploring behaviour, even if there is no simple explanation — Course evidence: psych: 1; next: commerce_plain_e_branch3_lived_experience.
- Exploring community work, even if people's needs differ — Course evidence: bsw: 1; next: commerce_plain_e_branch3_lived_experience.

Unsure → commerce_plain_e_branch3_lived_experience. Written answer allowed. Board: both.

### commerce_plain_e_branch3_lived_experience (lived_experience)

At home or in class, thinking about understanding people and fair choices, which everyday task would you like to try?

- Imagine a local support activity and ask whose needs it should include — Course evidence: bsw: 2; next: stop.
- Discuss a fictional public-space decision from several viewpoints — Course evidence: civilservices: 2; next: stop.
- Read a fictional disagreement and note each side's reasons — Course evidence: law: 2; next: stop.
- Compare fictional characters' reactions to the same everyday event — Course evidence: psych: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### commerce_plain_e_sampler_work_style (work_style)

If you could try a new kind of class activity, what would you choose?

- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: commerce_plain_e_sampler_values.
- Explore how guests can be welcomed and served — Course evidence: bhm: 2; next: commerce_plain_e_sampler_values.
- Explore how fabric and clothing shapes work together — Course evidence: fashion: 2; next: commerce_plain_e_sampler_values.
- Explore why people respond differently to a situation — Course evidence: psych: 2; next: commerce_plain_e_sampler_values.

Unsure → commerce_plain_e_sampler_values. Written answer allowed. Board: both.

### commerce_plain_e_sampler_values (values)

Which result from trying something new would matter most to you?

- Clothes that are comfortable and show someone's style — Course evidence: fashion: 1; next: commerce_plain_e_sampler_strength.
- A better understanding of people's thoughts and feelings — Course evidence: psych: 1; next: commerce_plain_e_sampler_strength.
- Money records that others can trust — Course evidence: bcom: 1; next: commerce_plain_e_sampler_strength.
- Guests feeling welcome and well looked after — Course evidence: bhm: 1; next: commerce_plain_e_sampler_strength.

Unsure → commerce_plain_e_sampler_strength. Written answer allowed. Board: both.

### commerce_plain_e_sampler_strength (strength)

Which part of a new class activity would you feel most at ease helping with?

- Matching fictional receipts to an expense record — Course evidence: bcom: 1; next: commerce_plain_e_sampler_doubt.
- Planning a welcome, room setup and refreshments — Course evidence: bhm: 1; next: commerce_plain_e_sampler_doubt.
- Sketching clothes that let people move comfortably — Course evidence: fashion: 1; next: commerce_plain_e_sampler_doubt.
- Noticing different reactions without judging them — Course evidence: psych: 1; next: commerce_plain_e_sampler_doubt.

Unsure → commerce_plain_e_sampler_doubt. Written answer allowed. Board: both.

### commerce_plain_e_sampler_doubt (doubt)

Even if these tasks are new to you, which would you like to try with help?

- Exploring garment design, even if patterns need several adjustments — Course evidence: fashion: 1; next: commerce_plain_e_sampler_lived_experience.
- Exploring behaviour, even if there is no simple explanation — Course evidence: psych: 1; next: commerce_plain_e_sampler_lived_experience.
- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: commerce_plain_e_sampler_lived_experience.
- Exploring guest service, even if several needs arise together — Course evidence: bhm: 1; next: commerce_plain_e_sampler_lived_experience.

Unsure → commerce_plain_e_sampler_lived_experience. Written answer allowed. Board: both.

### commerce_plain_e_sampler_lived_experience (lived_experience)

At home or in class, which of these activities would you like to try?

- Plan how to welcome visitors to an imaginary class gathering — Course evidence: bhm: 2; next: stop.
- Sketch a clothing detail and imagine how to put it together — Course evidence: fashion: 2; next: stop.
- Compare fictional characters' reactions to the same everyday event — Course evidence: psych: 2; next: stop.
- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

## humanities_maths / deep_dive

Start: humanities_maths_d_root.

Yes: bsw, psych, law, civilservices.
Partly: bsw, psych, law, civilservices, vc, uiux, bba, bcom.

### humanities_maths_d_root (interest)

For a class activity comparing people's experiences and everyday records, which direction would you choose?

- Listening and fair decisions — Course evidence: bsw: 1, psych: 1; next: humanities_maths_d_branch0_work_style.
- Sharing ideas and designing for screens — Course evidence: vc: 1, uiux: 1; next: humanities_maths_d_branch1_work_style.
- Records and public choices — Course evidence: bcom: 1, civilservices: 1; next: humanities_maths_d_branch2_work_style.

Unsure → humanities_maths_d_sampler_work_style. Written answer allowed. Board: both.

### humanities_maths_d_branch0_work_style (work_style)

For a class activity about listening and fair decisions, what would you choose to do?

- Explore how a community could respond to a shared need — Course evidence: bsw: 2; next: humanities_maths_d_branch0_values.
- Explore why people respond differently to a situation — Course evidence: psych: 2; next: humanities_maths_d_branch0_values.
- Explore how rules and evidence can resolve a disagreement — Course evidence: law: 2; next: humanities_maths_d_branch0_values.
- Explore how a public decision affects different people — Course evidence: civilservices: 2; next: humanities_maths_d_branch0_values.

Unsure → humanities_maths_d_branch0_values. Written answer allowed. Board: both.

### humanities_maths_d_branch0_values (values)

What would you most like to see come from a project about listening and fair decisions?

- A disagreement being considered fairly through clear rules — Course evidence: law: 1; next: humanities_maths_d_branch0_strength.
- Public choices reflecting different people's needs — Course evidence: civilservices: 1; next: humanities_maths_d_branch0_strength.
- People having a voice in support that affects them — Course evidence: bsw: 1; next: humanities_maths_d_branch0_strength.
- A better understanding of people's thoughts and feelings — Course evidence: psych: 1; next: humanities_maths_d_branch0_strength.

Unsure → humanities_maths_d_branch0_strength. Written answer allowed. Board: both.

### humanities_maths_d_branch0_strength (strength)

Where would you feel most at ease helping with listening and fair decisions?

- Listening to different needs before planning community support — Course evidence: bsw: 1; next: humanities_maths_d_branch0_doubt.
- Noticing different reactions without judging them — Course evidence: psych: 1; next: humanities_maths_d_branch0_doubt.
- Comparing both sides of a fictional rule dispute — Course evidence: law: 1; next: humanities_maths_d_branch0_doubt.
- Comparing how a shared decision affects different groups — Course evidence: civilservices: 1; next: humanities_maths_d_branch0_doubt.

Unsure → humanities_maths_d_branch0_doubt. Written answer allowed. Board: both.

### humanities_maths_d_branch0_doubt (doubt)

New to listening and fair decisions? Which task would you still like to try with help?

- Exploring a rule dispute, even if both sides make a good point — Course evidence: law: 1; next: humanities_maths_d_branch0_lived_experience.
- Exploring public decisions, even if people want different things — Course evidence: civilservices: 1; next: humanities_maths_d_branch0_lived_experience.
- Exploring community work, even if people's needs differ — Course evidence: bsw: 1; next: humanities_maths_d_branch0_lived_experience.
- Exploring behaviour, even if there is no simple explanation — Course evidence: psych: 1; next: humanities_maths_d_branch0_lived_experience.

Unsure → humanities_maths_d_branch0_lived_experience. Written answer allowed. Board: both.

### humanities_maths_d_branch0_lived_experience (lived_experience)

At home or in class, thinking about listening and fair decisions, which everyday task would you like to try?

- Compare fictional characters' reactions to the same everyday event — Course evidence: psych: 2; next: stop.
- Read a fictional disagreement and note each side's reasons — Course evidence: law: 2; next: stop.
- Discuss a fictional public-space decision from several viewpoints — Course evidence: civilservices: 2; next: stop.
- Imagine a local support activity and ask whose needs it should include — Course evidence: bsw: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### humanities_maths_d_branch1_work_style (work_style)

For a class activity about sharing ideas and designing for screens, what would you choose to do?

- Explore how a real-life story could be told visually — Course evidence: vc: 2; next: humanities_maths_d_branch1_values.
- Explore how instructions on an app could be easier to follow — Course evidence: uiux: 2; next: humanities_maths_d_branch1_values.
- Explore how a team plans and manages a shared task — Course evidence: bba: 2; next: humanities_maths_d_branch1_values.

Unsure → humanities_maths_d_branch1_values. Written answer allowed. Board: both.

### humanities_maths_d_branch1_values (values)

What would you most like to see come from a project about sharing ideas and designing for screens?

- A team carrying out a clear, workable plan — Course evidence: bba: 1; next: humanities_maths_d_branch1_strength.
- A visual story communicating someone's experience — Course evidence: vc: 1; next: humanities_maths_d_branch1_strength.
- People finding a digital task easier to complete — Course evidence: uiux: 1; next: humanities_maths_d_branch1_strength.

Unsure → humanities_maths_d_branch1_strength. Written answer allowed. Board: both.

### humanities_maths_d_branch1_strength (strength)

Where would you feel most at ease helping with sharing ideas and designing for screens?

- Sketching clearer buttons and instructions for a screen — Course evidence: uiux: 1; next: humanities_maths_d_branch1_doubt.
- Coordinating who does what for a shared task — Course evidence: bba: 1; next: humanities_maths_d_branch1_doubt.
- Arranging pictures to tell a clear story — Course evidence: vc: 1; next: humanities_maths_d_branch1_doubt.

Unsure → humanities_maths_d_branch1_doubt. Written answer allowed. Board: both.

### humanities_maths_d_branch1_doubt (doubt)

New to sharing ideas and designing for screens? Which task would you still like to try with help?

- Exploring visual storytelling, even if the first version feels unclear — Course evidence: vc: 1; next: humanities_maths_d_branch1_lived_experience.
- Exploring app screen designs, even if people need different things — Course evidence: uiux: 1; next: humanities_maths_d_branch1_lived_experience.
- Exploring how to organise a team, even if we need to talk through different plans — Course evidence: bba: 1; next: humanities_maths_d_branch1_lived_experience.

Unsure → humanities_maths_d_branch1_lived_experience. Written answer allowed. Board: both.

### humanities_maths_d_branch1_lived_experience (lived_experience)

At home or in class, thinking about sharing ideas and designing for screens, which everyday task would you like to try?

- Draw a clearer screen for an imaginary school notice app — Course evidence: uiux: 2; next: stop.
- Plan roles and supplies for an imaginary class activity — Course evidence: bba: 2; next: stop.
- Arrange sketches or photos to tell an everyday story — Course evidence: vc: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### humanities_maths_d_branch2_work_style (work_style)

For a class activity about records and public choices, what would you choose to do?

- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: humanities_maths_d_branch2_values.
- Explore how a public decision affects different people — Course evidence: civilservices: 2; next: humanities_maths_d_branch2_values.
- Explore how rules and evidence can resolve a disagreement — Course evidence: law: 2; next: humanities_maths_d_branch2_values.

Unsure → humanities_maths_d_branch2_values. Written answer allowed. Board: both.

### humanities_maths_d_branch2_values (values)

What would you most like to see come from a project about records and public choices?

- A disagreement being considered fairly through clear rules — Course evidence: law: 1; next: humanities_maths_d_branch2_strength.
- Money records that others can trust — Course evidence: bcom: 1; next: humanities_maths_d_branch2_strength.
- Public choices reflecting different people's needs — Course evidence: civilservices: 1; next: humanities_maths_d_branch2_strength.

Unsure → humanities_maths_d_branch2_strength. Written answer allowed. Board: both.

### humanities_maths_d_branch2_strength (strength)

Where would you feel most at ease helping with records and public choices?

- Comparing how a shared decision affects different groups — Course evidence: civilservices: 1; next: humanities_maths_d_branch2_doubt.
- Comparing both sides of a fictional rule dispute — Course evidence: law: 1; next: humanities_maths_d_branch2_doubt.
- Matching fictional receipts to an expense record — Course evidence: bcom: 1; next: humanities_maths_d_branch2_doubt.

Unsure → humanities_maths_d_branch2_doubt. Written answer allowed. Board: both.

### humanities_maths_d_branch2_doubt (doubt)

New to records and public choices? Which task would you still like to try with help?

- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: humanities_maths_d_branch2_lived_experience.
- Exploring public decisions, even if people want different things — Course evidence: civilservices: 1; next: humanities_maths_d_branch2_lived_experience.
- Exploring a rule dispute, even if both sides make a good point — Course evidence: law: 1; next: humanities_maths_d_branch2_lived_experience.

Unsure → humanities_maths_d_branch2_lived_experience. Written answer allowed. Board: both.

### humanities_maths_d_branch2_lived_experience (lived_experience)

At home or in class, thinking about records and public choices, which everyday task would you like to try?

- Discuss a fictional public-space decision from several viewpoints — Course evidence: civilservices: 2; next: stop.
- Read a fictional disagreement and note each side's reasons — Course evidence: law: 2; next: stop.
- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### humanities_maths_d_sampler_work_style (work_style)

If you could try a new kind of class activity, what would you choose?

- Explore how a community could respond to a shared need — Course evidence: bsw: 2; next: humanities_maths_d_sampler_values.
- Explore how a real-life story could be told visually — Course evidence: vc: 2; next: humanities_maths_d_sampler_values.
- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: humanities_maths_d_sampler_values.

Unsure → humanities_maths_d_sampler_values. Written answer allowed. Board: both.

### humanities_maths_d_sampler_values (values)

Which result from trying something new would matter most to you?

- Money records that others can trust — Course evidence: bcom: 1; next: humanities_maths_d_sampler_strength.
- People having a voice in support that affects them — Course evidence: bsw: 1; next: humanities_maths_d_sampler_strength.
- A visual story communicating someone's experience — Course evidence: vc: 1; next: humanities_maths_d_sampler_strength.

Unsure → humanities_maths_d_sampler_strength. Written answer allowed. Board: both.

### humanities_maths_d_sampler_strength (strength)

Which part of a new class activity would you feel most at ease helping with?

- Arranging pictures to tell a clear story — Course evidence: vc: 1; next: humanities_maths_d_sampler_doubt.
- Matching fictional receipts to an expense record — Course evidence: bcom: 1; next: humanities_maths_d_sampler_doubt.
- Listening to different needs before planning community support — Course evidence: bsw: 1; next: humanities_maths_d_sampler_doubt.

Unsure → humanities_maths_d_sampler_doubt. Written answer allowed. Board: both.

### humanities_maths_d_sampler_doubt (doubt)

Even if these tasks are new to you, which would you like to try with help?

- Exploring community work, even if people's needs differ — Course evidence: bsw: 1; next: humanities_maths_d_sampler_lived_experience.
- Exploring visual storytelling, even if the first version feels unclear — Course evidence: vc: 1; next: humanities_maths_d_sampler_lived_experience.
- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: humanities_maths_d_sampler_lived_experience.

Unsure → humanities_maths_d_sampler_lived_experience. Written answer allowed. Board: both.

### humanities_maths_d_sampler_lived_experience (lived_experience)

At home or in class, which of these activities would you like to try?

- Arrange sketches or photos to tell an everyday story — Course evidence: vc: 2; next: stop.
- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.
- Imagine a local support activity and ask whose needs it should include — Course evidence: bsw: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

## humanities_maths / explore

Start: humanities_maths_e_root.

### humanities_maths_e_root (interest)

For a class activity comparing people's experiences and everyday records, which direction would you choose?

- Comparing records and public choices — Course evidence: bcom: 1, civilservices: 1; next: humanities_maths_e_branch0_work_style.
- People and teamwork — Course evidence: psych: 1, bsw: 1; next: humanities_maths_e_branch1_work_style.
- Visual stories and design — Course evidence: vfx: 1, vc: 1; next: humanities_maths_e_branch2_work_style.
- Journeys and shared events — Course evidence: bhm: 1, aviation: 1; next: humanities_maths_e_branch3_work_style.

Unsure → humanities_maths_e_sampler_work_style. Written answer allowed. Board: both.

### humanities_maths_e_branch0_work_style (work_style)

For a class activity about comparing records and public choices, what would you choose to do?

- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: humanities_maths_e_branch0_values.
- Explore how a public decision affects different people — Course evidence: civilservices: 2; next: humanities_maths_e_branch0_values.
- Explore how rules and evidence can resolve a disagreement — Course evidence: law: 2; next: humanities_maths_e_branch0_values.

Unsure → humanities_maths_e_branch0_values. Written answer allowed. Board: both.

### humanities_maths_e_branch0_values (values)

What would you most like to see come from a project about comparing records and public choices?

- A disagreement being considered fairly through clear rules — Course evidence: law: 1; next: humanities_maths_e_branch0_strength.
- Money records that others can trust — Course evidence: bcom: 1; next: humanities_maths_e_branch0_strength.
- Public choices reflecting different people's needs — Course evidence: civilservices: 1; next: humanities_maths_e_branch0_strength.

Unsure → humanities_maths_e_branch0_strength. Written answer allowed. Board: both.

### humanities_maths_e_branch0_strength (strength)

Where would you feel most at ease helping with comparing records and public choices?

- Comparing how a shared decision affects different groups — Course evidence: civilservices: 1; next: humanities_maths_e_branch0_doubt.
- Comparing both sides of a fictional rule dispute — Course evidence: law: 1; next: humanities_maths_e_branch0_doubt.
- Matching fictional receipts to an expense record — Course evidence: bcom: 1; next: humanities_maths_e_branch0_doubt.

Unsure → humanities_maths_e_branch0_doubt. Written answer allowed. Board: both.

### humanities_maths_e_branch0_doubt (doubt)

New to comparing records and public choices? Which task would you still like to try with help?

- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: humanities_maths_e_branch0_lived_experience.
- Exploring public decisions, even if people want different things — Course evidence: civilservices: 1; next: humanities_maths_e_branch0_lived_experience.
- Exploring a rule dispute, even if both sides make a good point — Course evidence: law: 1; next: humanities_maths_e_branch0_lived_experience.

Unsure → humanities_maths_e_branch0_lived_experience. Written answer allowed. Board: both.

### humanities_maths_e_branch0_lived_experience (lived_experience)

At home or in class, thinking about comparing records and public choices, which everyday task would you like to try?

- Discuss a fictional public-space decision from several viewpoints — Course evidence: civilservices: 2; next: stop.
- Read a fictional disagreement and note each side's reasons — Course evidence: law: 2; next: stop.
- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### humanities_maths_e_branch1_work_style (work_style)

For a class activity about people and teamwork, what would you choose to do?

- Explore why people respond differently to a situation — Course evidence: psych: 2; next: humanities_maths_e_branch1_values.
- Explore how a community could respond to a shared need — Course evidence: bsw: 2; next: humanities_maths_e_branch1_values.
- Explore how a team plans and manages a shared task — Course evidence: bba: 2; next: humanities_maths_e_branch1_values.

Unsure → humanities_maths_e_branch1_values. Written answer allowed. Board: both.

### humanities_maths_e_branch1_values (values)

What would you most like to see come from a project about people and teamwork?

- A team carrying out a clear, workable plan — Course evidence: bba: 1; next: humanities_maths_e_branch1_strength.
- A better understanding of people's thoughts and feelings — Course evidence: psych: 1; next: humanities_maths_e_branch1_strength.
- People having a voice in support that affects them — Course evidence: bsw: 1; next: humanities_maths_e_branch1_strength.

Unsure → humanities_maths_e_branch1_strength. Written answer allowed. Board: both.

### humanities_maths_e_branch1_strength (strength)

Where would you feel most at ease helping with people and teamwork?

- Listening to different needs before planning community support — Course evidence: bsw: 1; next: humanities_maths_e_branch1_doubt.
- Coordinating who does what for a shared task — Course evidence: bba: 1; next: humanities_maths_e_branch1_doubt.
- Noticing different reactions without judging them — Course evidence: psych: 1; next: humanities_maths_e_branch1_doubt.

Unsure → humanities_maths_e_branch1_doubt. Written answer allowed. Board: both.

### humanities_maths_e_branch1_doubt (doubt)

New to people and teamwork? Which task would you still like to try with help?

- Exploring behaviour, even if there is no simple explanation — Course evidence: psych: 1; next: humanities_maths_e_branch1_lived_experience.
- Exploring community work, even if people's needs differ — Course evidence: bsw: 1; next: humanities_maths_e_branch1_lived_experience.
- Exploring how to organise a team, even if we need to talk through different plans — Course evidence: bba: 1; next: humanities_maths_e_branch1_lived_experience.

Unsure → humanities_maths_e_branch1_lived_experience. Written answer allowed. Board: both.

### humanities_maths_e_branch1_lived_experience (lived_experience)

At home or in class, thinking about people and teamwork, which everyday task would you like to try?

- Imagine a local support activity and ask whose needs it should include — Course evidence: bsw: 2; next: stop.
- Plan roles and supplies for an imaginary class activity — Course evidence: bba: 2; next: stop.
- Compare fictional characters' reactions to the same everyday event — Course evidence: psych: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### humanities_maths_e_branch2_work_style (work_style)

For a class activity about visual stories and design, what would you choose to do?

- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: humanities_maths_e_branch2_values.
- Explore how a real-life story could be told visually — Course evidence: vc: 2; next: humanities_maths_e_branch2_values.
- Explore how instructions on an app could be easier to follow — Course evidence: uiux: 2; next: humanities_maths_e_branch2_values.
- Explore how fabric and clothing shapes work together — Course evidence: fashion: 2; next: humanities_maths_e_branch2_values.

Unsure → humanities_maths_e_branch2_values. Written answer allowed. Board: both.

### humanities_maths_e_branch2_values (values)

What would you most like to see come from a project about visual stories and design?

- People finding a digital task easier to complete — Course evidence: uiux: 1; next: humanities_maths_e_branch2_strength.
- Clothes that are comfortable and show someone's style — Course evidence: fashion: 1; next: humanities_maths_e_branch2_strength.
- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: humanities_maths_e_branch2_strength.
- A visual story communicating someone's experience — Course evidence: vc: 1; next: humanities_maths_e_branch2_strength.

Unsure → humanities_maths_e_branch2_strength. Written answer allowed. Board: both.

### humanities_maths_e_branch2_strength (strength)

Where would you feel most at ease helping with visual stories and design?

- Sketching stages of a character's movement — Course evidence: vfx: 1; next: humanities_maths_e_branch2_doubt.
- Arranging pictures to tell a clear story — Course evidence: vc: 1; next: humanities_maths_e_branch2_doubt.
- Sketching clearer buttons and instructions for a screen — Course evidence: uiux: 1; next: humanities_maths_e_branch2_doubt.
- Sketching clothes that let people move comfortably — Course evidence: fashion: 1; next: humanities_maths_e_branch2_doubt.

Unsure → humanities_maths_e_branch2_doubt. Written answer allowed. Board: both.

### humanities_maths_e_branch2_doubt (doubt)

New to visual stories and design? Which task would you still like to try with help?

- Exploring app screen designs, even if people need different things — Course evidence: uiux: 1; next: humanities_maths_e_branch2_lived_experience.
- Exploring garment design, even if patterns need several adjustments — Course evidence: fashion: 1; next: humanities_maths_e_branch2_lived_experience.
- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: humanities_maths_e_branch2_lived_experience.
- Exploring visual storytelling, even if the first version feels unclear — Course evidence: vc: 1; next: humanities_maths_e_branch2_lived_experience.

Unsure → humanities_maths_e_branch2_lived_experience. Written answer allowed. Board: both.

### humanities_maths_e_branch2_lived_experience (lived_experience)

At home or in class, thinking about visual stories and design, which everyday task would you like to try?

- Arrange sketches or photos to tell an everyday story — Course evidence: vc: 2; next: stop.
- Draw a clearer screen for an imaginary school notice app — Course evidence: uiux: 2; next: stop.
- Sketch a clothing detail and imagine how to put it together — Course evidence: fashion: 2; next: stop.
- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### humanities_maths_e_branch3_work_style (work_style)

For a class activity about journeys and shared events, what would you choose to do?

- Explore how guests can be welcomed and served — Course evidence: bhm: 2; next: humanities_maths_e_branch3_values.
- Explore how airport staff organise passengers and bags — Course evidence: aviation: 2; next: humanities_maths_e_branch3_values.
- Explore how a sports event could be organised — Course evidence: sports: 2; next: humanities_maths_e_branch3_values.

Unsure → humanities_maths_e_branch3_values. Written answer allowed. Board: both.

### humanities_maths_e_branch3_values (values)

What would you most like to see come from a project about journeys and shared events?

- A sports activity running smoothly for participants — Course evidence: sports: 1; next: humanities_maths_e_branch3_strength.
- Guests feeling welcome and well looked after — Course evidence: bhm: 1; next: humanities_maths_e_branch3_strength.
- Passengers and bags reaching the right place — Course evidence: aviation: 1; next: humanities_maths_e_branch3_strength.

Unsure → humanities_maths_e_branch3_strength. Written answer allowed. Board: both.

### humanities_maths_e_branch3_strength (strength)

Where would you feel most at ease helping with journeys and shared events?

- Organising a checklist for helping passengers on an imaginary trip — Course evidence: aviation: 1; next: humanities_maths_e_branch3_doubt.
- Planning equipment and timing for a sports activity — Course evidence: sports: 1; next: humanities_maths_e_branch3_doubt.
- Planning a welcome, room setup and refreshments — Course evidence: bhm: 1; next: humanities_maths_e_branch3_doubt.

Unsure → humanities_maths_e_branch3_doubt. Written answer allowed. Board: both.

### humanities_maths_e_branch3_doubt (doubt)

New to journeys and shared events? Which task would you still like to try with help?

- Exploring guest service, even if several needs arise together — Course evidence: bhm: 1; next: humanities_maths_e_branch3_lived_experience.
- Exploring how an airport runs, even if timings change — Course evidence: aviation: 1; next: humanities_maths_e_branch3_lived_experience.
- Exploring how to run a sports event, even if plans need quick changes — Course evidence: sports: 1; next: humanities_maths_e_branch3_lived_experience.

Unsure → humanities_maths_e_branch3_lived_experience. Written answer allowed. Board: both.

### humanities_maths_e_branch3_lived_experience (lived_experience)

At home or in class, thinking about journeys and shared events, which everyday task would you like to try?

- Map the passenger and baggage steps in an imagined airport visit — Course evidence: aviation: 2; next: stop.
- Plan a timetable and equipment list for an imaginary sports activity — Course evidence: sports: 2; next: stop.
- Plan how to welcome visitors to an imaginary class gathering — Course evidence: bhm: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.

### humanities_maths_e_sampler_work_style (work_style)

If you could try a new kind of class activity, what would you choose?

- Explore how purchases are recorded and checked — Course evidence: bcom: 2; next: humanities_maths_e_sampler_values.
- Explore why people respond differently to a situation — Course evidence: psych: 2; next: humanities_maths_e_sampler_values.
- Explore how an imaginary character could move on screen — Course evidence: vfx: 2; next: humanities_maths_e_sampler_values.
- Explore how guests can be welcomed and served — Course evidence: bhm: 2; next: humanities_maths_e_sampler_values.

Unsure → humanities_maths_e_sampler_values. Written answer allowed. Board: both.

### humanities_maths_e_sampler_values (values)

Which result from trying something new would matter most to you?

- An animated scene expressing an imagined idea — Course evidence: vfx: 1; next: humanities_maths_e_sampler_strength.
- Guests feeling welcome and well looked after — Course evidence: bhm: 1; next: humanities_maths_e_sampler_strength.
- Money records that others can trust — Course evidence: bcom: 1; next: humanities_maths_e_sampler_strength.
- A better understanding of people's thoughts and feelings — Course evidence: psych: 1; next: humanities_maths_e_sampler_strength.

Unsure → humanities_maths_e_sampler_strength. Written answer allowed. Board: both.

### humanities_maths_e_sampler_strength (strength)

Which part of a new class activity would you feel most at ease helping with?

- Matching fictional receipts to an expense record — Course evidence: bcom: 1; next: humanities_maths_e_sampler_doubt.
- Noticing different reactions without judging them — Course evidence: psych: 1; next: humanities_maths_e_sampler_doubt.
- Sketching stages of a character's movement — Course evidence: vfx: 1; next: humanities_maths_e_sampler_doubt.
- Planning a welcome, room setup and refreshments — Course evidence: bhm: 1; next: humanities_maths_e_sampler_doubt.

Unsure → humanities_maths_e_sampler_doubt. Written answer allowed. Board: both.

### humanities_maths_e_sampler_doubt (doubt)

Even if these tasks are new to you, which would you like to try with help?

- Exploring animation, even if a short scene needs many revisions — Course evidence: vfx: 1; next: humanities_maths_e_sampler_lived_experience.
- Exploring guest service, even if several needs arise together — Course evidence: bhm: 1; next: humanities_maths_e_sampler_lived_experience.
- Checking money records, even if small differences take time to find — Course evidence: bcom: 1; next: humanities_maths_e_sampler_lived_experience.
- Exploring behaviour, even if there is no simple explanation — Course evidence: psych: 1; next: humanities_maths_e_sampler_lived_experience.

Unsure → humanities_maths_e_sampler_lived_experience. Written answer allowed. Board: both.

### humanities_maths_e_sampler_lived_experience (lived_experience)

At home or in class, which of these activities would you like to try?

- Compare fictional characters' reactions to the same everyday event — Course evidence: psych: 2; next: stop.
- Sketch three frames showing an imaginary character moving — Course evidence: vfx: 2; next: stop.
- Plan how to welcome visitors to an imaginary class gathering — Course evidence: bhm: 2; next: stop.
- Organise imaginary purchase receipts into an expense record — Course evidence: bcom: 2; next: stop.

Unsure → stop. Written answer allowed. Board: both.
