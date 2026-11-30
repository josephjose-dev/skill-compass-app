# Stream thinking questions: owner review

Drafted 2026-10-14 for issue #54 (version `2026-10-14.1`). Data file: `data/stream-thinking-questions.json`. Rules: ADR-0010 (no aptitude test, no marks), ADR-0006 (evidence for the AI reason call only), `docs/research/counsellor-questions-2026-10-14.md` (dimensions and wording rules).

**What these are.** After the 4 personalised questions, the student answers 4 fixed questions for their Subject group while the AI writes the follow-ups. Each is a real Class 11 or 12 situation from that stream, asks how the student would think or prioritise, and has 3 or 4 equally respectable options plus a 'Not sure' button added by the UI. There is no right answer and no score.

**The Courses listed under each option are evidence for the AI only.** They carry no fixed points in scoring. Weights run 0 to 3, at most 2 Courses per option. They are my judgement, not validated, so please change any you disagree with.

**How each question was checked.** At most 30 words; 3 or 4 options; no college or BVM named; no personal data asked; every Course id exists in `catalog.js` and is open to that Subject group (checked by script); 4 different dimensions inside each group.

## bio_math: Biology and Maths (Physics, Chemistry, Biology, Maths)

Courses open to this group: 28 (all 28 Courses).

### T_bio_math_1 (work_style)

> In the physics lab, your metre bridge readings don't match what the textbook predicts. You have 20 minutes left. What do you do first?

- **a.** Check every connection and the instruments  
  Points to: coreeng 3 (B.Tech — Core Engineering (Robotics / Mech / EV))
- **b.** Plot the readings and look for a pattern in the errors  
  Points to: stats 2 (B.Sc Statistics & Actuarial Science); aiml 1 (B.Sc / B.Tech AI & Data Science)
- **c.** Ask what real-world reason could make nature differ from the book  
  Points to: puresci 3 (B.Sc Physics / Mathematics / Space Tech)
- **d.** Redo it slowly from the start, writing down every step  
  Points to: bpharm 2 (B.Pharm — Pharmacy & Pharmaceutical Sciences); biotech 1 (B.Sc Biotechnology & Genetic Science)

**Why it is not generic.** Every Plus Two physics student has stood at a metre bridge with a result that is a little off. The four first moves are four real habits: fix the hardware, read the data, ask why nature disagrees, follow the procedure. None is wrong. Each leans toward a different kind of work.

**Grounding.**
- Kerala SCERT practical guidelines: Class XII Physics experiment list includes Metre Bridge I and II, Potentiometer, Ohm's law; exam gives two experiments scored on setting up, observations, calculation and viva. <https://scert.kerala.gov.in/wp-content/uploads/2022/01/00_Final.pdf>
- CBSE Physics 2026-27 Section A experiment 2: resistance of a wire using a metre bridge; practical record of at least 8 experiments. <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Physics_SecP2_2026-27.pdf>

### T_bio_math_2 (interest)

> You can choose one investigatory project this year. Which would you pick?

- **a.** Test foods from local shops for adulterants  
  Points to: nutr 2 (B.Sc Clinical Nutrition & Dietetics); bpharm 1 (B.Pharm — Pharmacy & Pharmaceutical Sciences)
- **b.** Build and test a small transformer or light-sensor circuit  
  Points to: coreeng 2 (B.Tech — Core Engineering (Robotics / Mech / EV)); puresci 1 (B.Sc Physics / Mathematics / Space Tech)
- **c.** Study how temperature and pH change the digestion of starch by saliva  
  Points to: biotech 2 (B.Sc Biotechnology & Genetic Science); med 1 (MBBS / BDS — Clinical Medicine & Surgery)
- **d.** Model real data in GeoGebra or a spreadsheet  
  Points to: stats 2 (B.Sc Statistics & Actuarial Science); aiml 1 (B.Sc / B.Tech AI & Data Science)

**Why it is not generic.** These are the real project topics on the CBSE list (Kerala schools use the same ideas for record work), not made-up careers. Choosing between them says whether the student is pulled to food and drug testing, building a device, living-body processes or working with data.

**Grounding.**
- CBSE Chemistry 2026-27 suggested projects: (h) common food adulterants in fat, oil, butter, sugar, turmeric; (e) digestion of starch by salivary amylase and the effect of pH and temperature. <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Chemistry_SecP2_2026-27.pdf>
- CBSE Physics 2026-27 suggested investigatory projects: (4) a self-designed transformer, (2) an LDR in a circuit. <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Physics_SecP2_2026-27.pdf>
- Kerala SCERT: the Maths lab is run in GeoGebra, with student applets saved and examined (IT Maths Lab, 40 marks PE in the second year). <https://scert.kerala.gov.in/wp-content/uploads/2022/01/00_Final.pdf>

### T_bio_math_3 (values)

> Your investigatory project report is finished. Which result would make you proudest?

- **a.** A working model or device that others can use  
  Points to: coreeng 2 (B.Tech — Core Engineering (Robotics / Mech / EV)); barch 1 (B.Arch — Architecture & Spatial Planning)
- **b.** A pattern in your data that surprises your teacher  
  Points to: puresci 2 (B.Sc Physics / Mathematics / Space Tech); biotech 1 (B.Sc Biotechnology & Genetic Science)
- **c.** A health chart that helps people understand their own check-up  
  Points to: nutr 2 (B.Sc Clinical Nutrition & Dietetics); nursing 1 (B.Sc Nursing — Healthcare & Global Migration)
- **d.** A program that others copy because it saves them time  
  Points to: aiml 2 (B.Sc / B.Tech AI & Data Science); bca 1 (BCA — Software Engineering & Cloud Dev)

**Why it is not generic.** All four outcomes are good. The student is choosing what a good result is: something that works, something new, something that helps a body, or something that scales. That is a values signal, not an ability test.

**Grounding.**
- CBSE Physics and Chemistry 2026-27: every student submits a project report and is questioned on it in the viva (Physics: 3 marks project plus 5 viva; Chemistry: Project Work 4 marks). <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Physics_SecP2_2026-27.pdf>
- Same project lists as the previous question (devices, data patterns, food and health testing). <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Chemistry_SecP2_2026-27.pdf>

### T_bio_math_4 (admired_model)

> Your Class 12 chapters are done. Whose work would you look up first, out of curiosity?

- **a.** A scientist who helped develop a vaccine  
  Points to: biotech 2 (B.Sc Biotechnology & Genetic Science); bpharm 2 (B.Pharm — Pharmacy & Pharmaceutical Sciences)
- **b.** A doctor known for solving hard diagnoses  
  Points to: med 3 (MBBS / BDS — Clinical Medicine & Surgery)
- **c.** An engineer who designs satellites or chips  
  Points to: coreeng 2 (B.Tech — Core Engineering (Robotics / Mech / EV)); puresci 1 (B.Sc Physics / Mathematics / Space Tech)
- **d.** A researcher who trains AI to read medical scans  
  Points to: aiml 2 (B.Sc / B.Tech AI & Data Science); med 1 (MBBS / BDS — Clinical Medicine & Surgery)

**Why it is not generic.** It starts from chapters the student has just finished and asks which real person's career they would chase next. Admired people show the setting a student wants to be in (research Section 1, rule 7).

**Grounding.**
- CBSE Biology 2026-27 Class XII: Chapter 7 Human Health and Diseases and Chapter 10 Biotechnology and its Applications (human insulin and vaccine production). <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Biology_SecP2_2026-27.pdf>
- CBSE Physics 2026-27 Class XII: Semiconductor devices (the diode practical, then chips). <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Physics_SecP2_2026-27.pdf>

## bio: Biology without Maths (Physics, Chemistry, Biology)

Courses open to this group: 20 (20 Courses (the Maths-requiring ones are closed)).

### T_bio_1 (work_style)

> Your Biology record book is due tomorrow. What would you spend most of the evening on?

- **a.** Neat, well-labelled diagrams of slides and specimens  
  Points to: vc 2 (B.A Visual Communication & Filmmaking); uiux 1 (B.Des — UI/UX Design & Product Innovation)
- **b.** Writing each observation and result exactly as seen  
  Points to: nursing 2 (B.Sc Nursing — Healthcare & Global Migration); bpharm 1 (B.Pharm — Pharmacy & Pharmaceutical Sciences)
- **c.** Working out why each result came out that way  
  Points to: biotech 2 (B.Sc Biotechnology & Genetic Science); med 1 (MBBS / BDS — Clinical Medicine & Surgery)
- **d.** Helping a classmate who is far behind finish theirs  
  Points to: bsw 2 (BSW — Social Work, Mental Health & CSR); psych 1 (B.A / B.Sc Psychology & Behavioral Health)

**Why it is not generic.** The practical record and diary is the one thing every Biology student has had to finish under pressure. How a student spends the last evening (draw it, record it exactly, understand it, or help someone) shows a working style.

**Grounding.**
- Kerala SCERT Botany and Zoology practical papers: labelled diagrams of T.S. of stems/roots, floral formulas, cockroach digestive system; practical diary scored 3; viva on the physiological experiments. <https://scert.kerala.gov.in/wp-content/uploads/2022/01/00_Final.pdf>
- CBSE Biology 2026-27: practical record plus viva (4 marks), slide preparation and spotting. <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Biology_SecP2_2026-27.pdf>

### T_bio_2 (interest)

> Your Biology teacher asks each pair to make one model or demo for the class. Which would you pick?

- **a.** A model of joints and muscles showing how a limb moves  
  Points to: bpt 3 (BPT — Bachelor of Physiotherapy & Sports Rehab)
- **b.** A display tracing food through digestion and what each nutrient does  
  Points to: nutr 3 (B.Sc Clinical Nutrition & Dietetics)
- **c.** A chart showing how a germ spreads and how the body fights it  
  Points to: med 2 (MBBS / BDS — Clinical Medicine & Surgery); nursing 1 (B.Sc Nursing — Healthcare & Global Migration)
- **d.** A demo of extracting DNA from papaya or peas  
  Points to: biotech 3 (B.Sc Biotechnology & Genetic Science)

**Why it is not generic.** The four demos are things Kerala and CBSE Biology students actually handle in the lab. Which one they would build, not which one they know best, is the signal.

**Grounding.**
- Kerala SCERT Zoology practical: identify the type of joint; draw the digestive system of cockroach; identify the pathogen, the disease and a symptom. <https://scert.kerala.gov.in/wp-content/uploads/2022/01/00_Final.pdf>
- CBSE Biology 2026-27 Class XII practical A5: isolate DNA from spinach, green pea, papaya or banana. Class XI: Chapter 17 Locomotion and Movement; Digestion and Absorption. <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Biology_SecP2_2026-27.pdf>

### T_bio_3 (values)

> In the Zoology lab you learn to test urine for sugar. Which use of this skill would feel most worth your time?

- **a.** Running free checks at a village health camp  
  Points to: nursing 2 (B.Sc Nursing — Healthcare & Global Migration); bsw 1 (BSW — Social Work, Mental Health & CSR)
- **b.** Inventing a cheaper, easier test strip  
  Points to: bpharm 2 (B.Pharm — Pharmacy & Pharmaceutical Sciences); biotech 2 (B.Sc Biotechnology & Genetic Science)
- **c.** Teaching families what the result means for their meals  
  Points to: nutr 3 (B.Sc Clinical Nutrition & Dietetics)
- **d.** Supporting someone who is scared of the diagnosis  
  Points to: psych 3 (B.A / B.Sc Psychology & Behavioral Health)

**Why it is not generic.** One real practical skill, four ways to give it meaning: serve many people directly, invent a better tool, prevent through food, or support the person emotionally. Same skill, different values, so no right answer.

**Grounding.**
- Kerala SCERT Zoology practical: 'Two urine samples A and B are given. Identify the urine of a diabetic patient' (2 marks, 15 minutes), plus tests for glucose, protein and starch. <https://scert.kerala.gov.in/wp-content/uploads/2022/01/00_Final.pdf>
- CBSE Biology 2026-27 Class XI experiments 10 to 13: tests for urea, sugar, albumin and bile salts in urine. <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Biology_SecP2_2026-27.pdf>

### T_bio_4 (doubt)

> People often expect Biology students to choose medicine. Which of these sounds closest to your own thinking?

- **a.** Medicine takes too many years of study for me  
  Points to: nursing 2 (B.Sc Nursing — Healthcare & Global Migration); bpt 1 (BPT — Bachelor of Physiotherapy & Sports Rehab)
- **b.** I want science work, but not emergency bedside work  
  Points to: bpharm 2 (B.Pharm — Pharmacy & Pharmaceutical Sciences); biotech 1 (B.Sc Biotechnology & Genetic Science)
- **c.** I want to work with people's minds and lives, not bodies  
  Points to: psych 2 (B.A / B.Sc Psychology & Behavioral Health); bsw 1 (BSW — Social Work, Mental Health & CSR)
- **d.** I do want medicine; the competition is what worries me  
  Points to: med 3 (MBBS / BDS — Clinical Medicine & Surgery)

**Why it is not generic.** The stream's own social pressure is 'MBBS or nothing'. Each option is a different reason someone might step away (time, kind of work, people over bodies) or stay (competition worry). It separates fear from dislike without arguing.

**Grounding.**
- Counsellor rule 8 in docs/research/counsellor-questions-2026-10-14.md (separate dislike from fear), after Miller and Rollnick (UNH OARS handout). <https://iod.unh.edu/sites/default/files/media/2021-10/motivational-interviewing-the-basics-oars.pdf>
- Stream context: PCB without Maths keeps medicine, nursing, pharmacy and allied health open (catalog eligibleGroups). (`catalog.js`)

## math: Maths or Computer Science, no Biology

Courses open to this group: 23 (23 Courses (the Biology-only ones are closed)).

### T_math_1 (work_style)

> Your group of three has six months for a computer science project. What do you do first?

- **a.** Visit local shops and ask what problems they face  
  Points to: bba 2 (BBA — Management, Startups & Operations); bca 1 (BCA — Software Engineering & Cloud Dev)
- **b.** Sketch the screens on paper and show them to friends  
  Points to: uiux 3 (B.Des — UI/UX Design & Product Innovation)
- **c.** Decide what data to store and how to protect it  
  Points to: cyber 2 (B.Sc Cyber Forensics & Ethical Hacking); bca 1 (BCA — Software Engineering & Cloud Dev)
- **d.** Work out the maths that will make it give good answers  
  Points to: aiml 2 (B.Sc / B.Tech AI & Data Science); stats 1 (B.Sc Statistics & Actuarial Science)

**Why it is not generic.** The syllabus itself tells students to start by talking to local businesses. The four first moves (talk to users, sketch, secure the data, work out the logic) are real, different ways to begin a software project.

**Grounding.**
- CBSE Computer Science 2026-27 class project: groups of two to three, start at least 6 months before the deadline, 'find a real world problem', 'visit local businesses and ask them about the problems that they are facing'. <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Computer_Science_SecP2_2026-27.pdf>

### T_math_2 (strength)

> In your maths lab viva, you must explain one applet or activity you made. Which part could you explain most confidently?

- **a.** Why the formula works underneath  
  Points to: puresci 2 (B.Sc Physics / Mathematics / Space Tech); stats 1 (B.Sc Statistics & Actuarial Science)
- **b.** What the result means in a real situation  
  Points to: stats 2 (B.Sc Statistics & Actuarial Science); fintech 1 (B.Com FinTech & International Finance (ACCA))
- **c.** How I built it, step by step  
  Points to: bca 2 (BCA — Software Engineering & Cloud Dev); coreeng 1 (B.Tech — Core Engineering (Robotics / Mech / EV))
- **d.** How it looks, so anyone can follow it  
  Points to: uiux 2 (B.Des — UI/UX Design & Product Innovation); barch 1 (B.Arch — Architecture & Spatial Planning)

**Why it is not generic.** It does not test whether the student is good at Maths. It asks which part of explaining their own work feels most natural (the reasoning, the meaning, the build, the clarity), which is self-reported evidence in line with ADR-0010.

**Grounding.**
- Kerala SCERT IT Maths Lab: students save the applets they build in GeoGebra and face a viva scored on content knowledge, clarity of concept, logical sequencing and communication. <https://scert.kerala.gov.in/wp-content/uploads/2022/01/00_Final.pdf>
- CBSE Maths 2026-27: any 10 activities from the NCERT Lab Manual, recorded, with a year-end test. <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Maths_SecP2_2026-27.pdf>

### T_math_3 (interest)

> Your computer lab asks for a 'Kerala Tourism' web page. Which part would you put the most effort into?

- **a.** Photos, colours and a layout that makes people want to visit  
  Points to: vc 2 (B.A Visual Communication & Filmmaking); uiux 1 (B.Des — UI/UX Design & Product Innovation)
- **b.** Clean code and links that work on any phone  
  Points to: bca 3 (BCA — Software Engineering & Cloud Dev)
- **c.** Tables that compare costs and distances so people can plan  
  Points to: stats 2 (B.Sc Statistics & Actuarial Science); fintech 1 (B.Com FinTech & International Finance (ACCA))
- **d.** Tour packages and bookings that a travel business could run  
  Points to: aviation 2 (BBA in Aviation & Supply Chain Management); bhm 1 (BHM — Hotel Management & Culinary Arts)

**Why it is not generic.** This is a real Kerala lab exercise. The four efforts (look, code, data, business use) lean to different Courses.

**Grounding.**
- Kerala SCERT Computer Science lab exercises 5 to 8: a 'Kerala Tourism' page with background, images and fonts; a school page linked to address.htm; a list of wildlife sanctuaries; a table of speed limits in Kerala. <https://scert.kerala.gov.in/wp-content/uploads/2022/01/00_Final.pdf>

### T_math_4 (doubt)

> People often expect Maths students to become engineers. Which sounds closest to your own thinking?

- **a.** Yes, I want to design and build things that work  
  Points to: coreeng 2 (B.Tech — Core Engineering (Robotics / Mech / EV)); bca 1 (BCA — Software Engineering & Cloud Dev)
- **b.** I like Maths itself more than what it's used for  
  Points to: puresci 2 (B.Sc Physics / Mathematics / Space Tech); stats 1 (B.Sc Statistics & Actuarial Science)
- **c.** I want to use Maths for money and business decisions  
  Points to: fintech 2 (B.Com FinTech & International Finance (ACCA)); bba 1 (BBA — Management, Startups & Operations)
- **d.** I want to use my problem-solving in law or public service  
  Points to: law 2 (BA LLB / BBA LLB (Corporate & Cyber Law)); civilservices 1 (B.A Economics & Public Administration)

**Why it is not generic.** The stream's social pressure is 'engineer'. Each option shows a different reason to follow it or to take Maths somewhere else, without calling any of them better.

**Grounding.**
- Counsellor rule 8 (separate dislike from fear; do not argue ambivalence away), after Miller and Rollnick (UNH OARS handout). <https://iod.unh.edu/sites/default/files/media/2021-10/motivational-interviewing-the-basics-oars.pdf>
- Stream context: this group's catalog Courses span engineering, pure science, finance and, via law and civil services, non-engineering routes. (`catalog.js`)

## pc_cs: Physics, Chemistry, Computer Science (no Maths, no Biology)

Courses open to this group: 17 (17 Courses (no Biology, no Maths-requiring Course; Statistics left out on purpose)).

### T_pc_cs_1 (work_style)

> Your program prints the wrong answer and the lab record is due today. What do you do first?

- **a.** Trace it one step at a time, printing values as I go  
  Points to: bca 3 (BCA — Software Engineering & Cloud Dev)
- **b.** Feed it odd inputs to see what breaks it  
  Points to: cyber 3 (B.Sc Cyber Forensics & Ethical Hacking)
- **c.** Ask a friend to try it and say what confused them  
  Points to: uiux 2 (B.Des — UI/UX Design & Product Innovation); psych 1 (B.A / B.Sc Psychology & Behavioral Health)
- **d.** Re-read the question to check I solved the right problem  
  Points to: bba 2 (BBA — Management, Startups & Operations)

**Why it is not generic.** Debugging a lab program the night before submission is what this stream does. The four first moves are different habits: trace like a developer, break it like a security tester, test with a user, or question the requirement.

**Grounding.**
- Kerala SCERT Computer Science lab: 4 C++ programs (largest of three numbers, day name with switch, sum of squares, palindrome) and 4 HTML pages; lab record and viva (5 + 5 of 40). <https://scert.kerala.gov.in/wp-content/uploads/2022/01/00_Final.pdf>
- CBSE Computer Science 2026-27: Python programs (60% logic, 20% documentation, 20% code quality) and a report file of at least 20 programs. <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Computer_Science_SecP2_2026-27.pdf>

### T_pc_cs_2 (interest)

> Chemistry gives you a project to choose. Which would you pick?

- **a.** Extract oil from cardamom or ajwain and compare yields  
  Points to: bpharm 2 (B.Pharm — Pharmacy & Pharmaceutical Sciences); bhm 1 (BHM — Hotel Management & Culinary Arts)
- **b.** Test how a preservative keeps food fresh at different temperatures  
  Points to: bhm 3 (BHM — Hotel Management & Culinary Arts)
- **c.** Make aniline-yellow dye and try it on cloth  
  Points to: fashion 3 (B.Des — Fashion Design & Apparel Technology)
- **d.** Pick a project where a program logs and graphs the results  
  Points to: bca 3 (BCA — Software Engineering & Cloud Dev)

**Why it is not generic.** Without Biology, the Chemistry the student actually does leads to drugs, food and textiles. The fourth option brings their Computer Science into the same project, so it shows whether Chemistry or code pulls harder.

**Grounding.**
- CBSE Chemistry 2026-27 suggested projects: (g) extraction of essential oils from saunf, ajwain, illaichi; (d) effect of potassium bisulphate as food preservative under temperature, concentration and time. <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Chemistry_SecP2_2026-27.pdf>
- CBSE Chemistry 2026-27 Class XII practical G: preparation of organic compounds including aniline yellow or 2-naphthol aniline dye. <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Chemistry_SecP2_2026-27.pdf>
- Kerala SCERT: Class XII Chemistry practical (salt analysis, titration) and a Computer Science lab in the same stream. <https://scert.kerala.gov.in/wp-content/uploads/2022/01/00_Final.pdf>

### T_pc_cs_3 (values)

> Your Computer Science project must solve a real problem. Whose problem would you most want to solve?

- **a.** A local shop that struggles with GST invoices  
  Points to: fintech 2 (B.Com FinTech & International Finance (ACCA)); bcom 1 (B.Com — Corporate Finance & Taxation)
- **b.** Classmates with disabilities who find school apps hard to use  
  Points to: uiux 2 (B.Des — UI/UX Design & Product Innovation); bsw 1 (BSW — Social Work, Mental Health & CSR)
- **c.** Students like me who reuse weak passwords and share files unsafely  
  Points to: cyber 3 (B.Sc Cyber Forensics & Ethical Hacking)
- **d.** A local sports club that tracks fixtures and scores on paper  
  Points to: sports 2 (BBA Sports Management & Entertainment); bba 1 (BBA — Management, Startups & Operations)

**Why it is not generic.** Two of the four are examples straight from the syllabus text. The student picks whose problem matters to them, which is a values choice.

**Grounding.**
- CBSE Computer Science 2026-27 project guidance: a business struggling with GST invoices; 'software for their school, software for their disabled fellow students'. <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Computer_Science_SecP2_2026-27.pdf>

### T_pc_cs_4 (doubt)

> Your Plus Two has no Maths. When someone says AI or engineering courses need Maths, what is your first thought?

- **a.** I'll look for tech courses that suit my Computer Science  
  Points to: bca 2 (BCA — Software Engineering & Cloud Dev); cyber 1 (B.Sc Cyber Forensics & Ethical Hacking)
- **b.** I'd use my Computer Science in a design or creative field  
  Points to: uiux 2 (B.Des — UI/UX Design & Product Innovation); vfx 1 (B.A / B.Sc 3D Animation, VFX & Game Art)
- **c.** My real interest is science work on drugs, food or materials  
  Points to: bpharm 2 (B.Pharm — Pharmacy & Pharmaceutical Sciences); bhm 1 (BHM — Hotel Management & Culinary Arts)
- **d.** Honestly, I'd rather work with people than machines  
  Points to: psych 2 (B.A / B.Sc Psychology & Behavioral Health); bsw 1 (BSW — Social Work, Mental Health & CSR)

**Why it is not generic.** This group knows some doors need Maths. The question asks how they respond: stay technical, go creative, follow Chemistry, or turn toward people. It does not say which is better.

**Grounding.**
- Stream fact: in scoring.js and school-quiz.js a student who chooses Physics + Chemistry + Computer Science is treated as the Maths-or-CS group with 'no Maths', so Maths-requiring Courses are closed. (`scoring.js`)
- Counsellor rule 8 (separate dislike from fear), after Miller and Rollnick (UNH OARS handout). <https://iod.unh.edu/sites/default/files/media/2021-10/motivational-interviewing-the-basics-oars.pdf>

## commerce: Commerce (Accountancy, Business Studies, Economics, with or without Maths)

Courses open to this group: 16 (16 Courses).

### T_commerce_1 (work_style)

> In the computerised accounting lab, your payroll sheet totals look wrong. What do you do first?

- **a.** Redo a few rows by hand and compare  
  Points to: bcom 3 (B.Com — Corporate Finance & Taxation)
- **b.** Check the spreadsheet formulas, like SUMIF and ROUND  
  Points to: fintech 2 (B.Com FinTech & International Finance (ACCA)); bca 1 (BCA — Software Engineering & Cloud Dev)
- **c.** Make a chart to spot which row looks odd  
  Points to: stats 3 (B.Sc Statistics & Actuarial Science)
- **d.** Check whether the overtime and deduction rules were read correctly  
  Points to: law 2 (BA LLB / BBA LLB (Corporate & Cyber Law)); bba 1 (BBA — Management, Startups & Operations)

**Why it is not generic.** Payroll in a spreadsheet is on the Kerala practical list. The four first moves are four real habits in accounting work: verify by hand, audit the logic, look at the data, check the rules.

**Grounding.**
- Kerala SCERT Accountancy with Computerised Accounting practical: spreadsheet statistical and mathematical functions (COUNTIF, SUMIF, ROUND, ROUNDUP), payroll accounting, bar chart, and a GNUKhata profit and loss account from transactions. <https://scert.kerala.gov.in/wp-content/uploads/2022/01/00_Final.pdf>
- CBSE Accountancy 2026-27 Part B Computerised Accounting, practical file 12 + viva 8. <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Accountancy_SecP2_2026-27.pdf>

### T_commerce_2 (interest)

> Business Studies lets you choose one kind of project for the year. Which would you pick?

- **a.** Visit a fast-food outlet and spot how management principles work there  
  Points to: bba 2 (BBA — Management, Startups & Operations); bhm 1 (BHM — Hotel Management & Culinary Arts)
- **b.** Invest pretend money in listed companies and track daily prices  
  Points to: fintech 2 (B.Com FinTech & International Finance (ACCA)); stats 1 (B.Sc Statistics & Actuarial Science)
- **c.** Pick a product, like jeans or a mobile, and study how it is marketed  
  Points to: vc 2 (B.A Visual Communication & Filmmaking); fashion 1 (B.Des — Fashion Design & Apparel Technology)
- **d.** Study a law, like child-labour or anti-plastic rules, and what it changed  
  Points to: law 2 (BA LLB / BBA LLB (Corporate & Cyber Law)); bsw 1 (BSW — Social Work, Mental Health & CSR)

**Why it is not generic.** The four options are the four real project units on the syllabus. Choosing one shows whether the student is drawn to running operations, markets, marketing or rules.

**Grounding.**
- CBSE Business Studies 2026-27 Class XII project: choose one of four units. Project Two: visit a departmental store, industrial unit or fast food outlet and observe Fayol's principles. Project Three: invest pretend money in 25 listed companies and graph prices. Project Four: marketing of a product (list includes Jeans, Mobile). Project One: laws such as child labour and the anti-plastic campaign. <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/BusinessStudies_SecP2_2026-27.pdf>

### T_commerce_3 (values)

> You've picked your Economics project topic. Which result would make the 3,500 words feel worthwhile?

- **a.** Showing how a scheme like self-help groups helps families  
  Points to: bsw 2 (BSW — Social Work, Mental Health & CSR); civilservices 1 (B.A Economics & Public Administration)
- **b.** Writing a recommendation a government could actually use  
  Points to: civilservices 3 (B.A Economics & Public Administration)
- **c.** Making taxes or prices clear for ordinary shop owners  
  Points to: bcom 2 (B.Com — Corporate Finance & Taxation); law 1 (BA LLB / BBA LLB (Corporate & Cyber Law))
- **d.** Finding a gap where a new small business could create jobs  
  Points to: bba 2 (BBA — Management, Startups & Operations); fintech 1 (B.Com FinTech & International Finance (ACCA))

**Why it is not generic.** The student has already chosen a topic; the question is what outcome they would be proud of. Helping families, advising government, explaining tax, or creating work are four different values.

**Grounding.**
- CBSE Economics 2026-27: one project of 3,500-4,000 words; Class XII suggestive topics include Self-help group, Goods and Services Tax Act, Government Budget, Micro and Small Scale Industries, Contemporary Employment situation in India. <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Economics_SecP2_2026-27.pdf>

### T_commerce_4 (doubt)

> People often expect Commerce students to do B.Com and then CA. Which sounds closest to your own thinking?

- **a.** Yes, I like accounts and numbers; that fits me  
  Points to: bcom 3 (B.Com — Corporate Finance & Taxation)
- **b.** I like business, but I want to run and grow things  
  Points to: bba 2 (BBA — Management, Startups & Operations); sports 1 (BBA Sports Management & Entertainment)
- **c.** I'd like to mix Commerce with computers or technology  
  Points to: bca 2 (BCA — Software Engineering & Cloud Dev); fintech 1 (B.Com FinTech & International Finance (ACCA))
- **d.** I'd rather use Commerce in law or public service  
  Points to: law 2 (BA LLB / BBA LLB (Corporate & Cyber Law)); civilservices 1 (B.A Economics & Public Administration)

**Why it is not generic.** The default path for this stream is B.Com. Each option is a respectable way to follow it or to branch from it.

**Grounding.**
- Counsellor rule 8 (separate dislike from fear), after Miller and Rollnick (UNH OARS handout). <https://iod.unh.edu/sites/default/files/media/2021-10/motivational-interviewing-the-basics-oars.pdf>
- Stream context: B.Com is the default next step for the Commerce subject group (catalog eligibleGroups). (`catalog.js`)

## humanities: Humanities (History, Political Science, Economics, Sociology, Geography, Psychology and others)

Courses open to this group: 13 (13 Courses).

### T_humanities_1 (work_style)

> Your Political Science project can end as a film, a debate, a field survey or a mock event. Which would you choose to lead?

- **a.** The film: shooting and editing the story  
  Points to: vc 3 (B.A Visual Communication & Filmmaking)
- **b.** The debate: arguing one side as strongly as I can  
  Points to: law 2 (BA LLB / BBA LLB (Corporate & Cyber Law)); civilservices 1 (B.A Economics & Public Administration)
- **c.** The field survey: going out and asking people  
  Points to: bsw 2 (BSW — Social Work, Mental Health & CSR); psych 1 (B.A / B.Sc Psychology & Behavioral Health)
- **d.** The mock event: handling time, venue and guests  
  Points to: sports 2 (BBA Sports Management & Entertainment); bba 1 (BBA — Management, Startups & Operations)

**Why it is not generic.** The syllabus names these exact formats. Leading a film, debate, survey or event are four real ways of working.

**Grounding.**
- CBSE Political Science 2026-27 project guidelines: project can end as 'films, albums, songs, storytelling, debate, Role Play, Skit, Presentation, Model, Field Survey, Mock Drills/Mock Event'; individual, pair or group of 4 to 5. <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/PoliticalScience_SecP2_2026-27.pdf>

### T_humanities_2 (interest)

> For a small school study, which question would you most want to investigate?

- **a.** Does social media change how teenagers feel about themselves?  
  Points to: psych 3 (B.A / B.Sc Psychology & Behavioral Health)
- **b.** What helps students who face cyberbullying?  
  Points to: bsw 2 (BSW — Social Work, Mental Health & CSR); psych 1 (B.A / B.Sc Psychology & Behavioral Health)
- **c.** How do adverts show gender roles, and are they changing?  
  Points to: vc 2 (B.A Visual Communication & Filmmaking); fashion 1 (B.Des — Fashion Design & Apparel Technology)
- **d.** Do teams do better with cooperation or competition?  
  Points to: sports 2 (BBA Sports Management & Entertainment); bba 1 (BBA — Management, Startups & Operations)

**Why it is not generic.** These are the real small-study topics for Psychology and Sociology students. Which question they would investigate is a plain interest signal.

**Grounding.**
- CBSE Psychology 2026-27 practical project topics: Bullying/Cyberbullying; Impact of social media on the youth today; Changing gender roles and stereotypes; Cooperation and Competition; method by observation, survey, interview or questionnaire. <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Psychology_SecP2_2026-27.pdf>
- Kerala SCERT Psychology practical: Part I memory span and distraction of attention; Part II adjustment inventory, personality test, anxiety scale. <https://scert.kerala.gov.in/wp-content/uploads/2022/01/00_Final.pdf>

### T_humanities_3 (values)

> In a History or Political Science project, which result would feel most worthwhile?

- **a.** Showing how an old law still shapes people's lives today  
  Points to: law 3 (BA LLB / BBA LLB (Corporate & Cyber Law))
- **b.** Giving a voice to people left out of the textbook, like rural women  
  Points to: bsw 2 (BSW — Social Work, Mental Health & CSR); psych 1 (B.A / B.Sc Psychology & Behavioral Health)
- **c.** Turning the story into a film or exhibition people remember  
  Points to: vc 2 (B.A Visual Communication & Filmmaking); vfx 1 (B.A / B.Sc 3D Animation, VFX & Game Art)
- **d.** Using a lesson from the past to suggest what a government should do now  
  Points to: civilservices 3 (B.A Economics & Public Administration)

**Why it is not generic.** Same project, four different ideas of a good result: legal, human, creative or policy. None is wrong.

**Grounding.**
- CBSE History 2026-27 Class XII project topics include 'An Insight into the Indian Constitution', 'Life of Women in Mughal Rural Society', 'Comparative Analysis of the Land Revenue Systems Introduced by the Britishers', 'Global Legacy of Gandhian Ideas'; project can end as a PowerPoint, exhibition, skit, album, debate. <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/History_SecP2_2026-27.pdf>

### T_humanities_4 (doubt)

> People sometimes say Humanities leaves fewer options than Science or Commerce. Which sounds closest to your own thinking?

- **a.** There are plenty: law and public service value what I've studied  
  Points to: law 2 (BA LLB / BBA LLB (Corporate & Cyber Law)); civilservices 1 (B.A Economics & Public Administration)
- **b.** In creative work, what I can make matters more than my stream  
  Points to: vc 2 (B.A Visual Communication & Filmmaking); uiux 1 (B.Des — UI/UX Design & Product Innovation)
- **c.** Business and hospitality need people who understand people  
  Points to: bba 2 (BBA — Management, Startups & Operations); bhm 1 (BHM — Hotel Management & Culinary Arts)
- **d.** I want to work directly with people's minds and lives  
  Points to: psych 2 (B.A / B.Sc Psychology & Behavioral Health); bsw 1 (BSW — Social Work, Mental Health & CSR)

**Why it is not generic.** The worry most Humanities students hear. Each option is a different, respectable way to answer it.

**Grounding.**
- Counsellor rule 8 (separate dislike from fear), after Miller and Rollnick (UNH OARS handout). <https://iod.unh.edu/sites/default/files/media/2021-10/motivational-interviewing-the-basics-oars.pdf>
- Stream context: 13 catalog Courses are open to Humanities (catalog eligibleGroups). (`catalog.js`)

## What I could not verify

- **Kerala 2026-27 DHSE syllabus text.** The only Kerala official source I could read in full is the SCERT 2021-22 practical guidelines (<https://scert.kerala.gov.in/wp-content/uploads/2022/01/00_Final.pdf>). It is a COVID-era 'restructured' set, so some lab lists may have changed. I did not get the Kerala Plus One and Plus Two textbook chapter lists. The Exa search tool hit its free rate limit partway through, so Kerala Political Science, History, Sociology, Economics and Business Studies project formats were not confirmed; for those I used the CBSE 2026-27 projects. Kerala runs Continuous Evaluation for every subject (DHSE notification, 2026), but I did not find the project topics.
- **CBSE vs Kerala differences.** Kerala Computer Science labs use C++ and HTML; CBSE uses Python and SQL. The CS questions are worded to work for both. Maths labs in Kerala use GeoGebra; CBSE uses NCERT lab-manual activities.
- **Social-expectation questions.** The 'People often expect...' questions (T_bio_4, T_math_4, T_commerce_4, T_humanities_4, T_pc_cs_4) rest on counsellor rule 8 and common stream stereotypes, not on a syllabus line. I could not find a source that quantifies these expectations in Kerala, so I used them only as prompts for fear versus dislike.
- **pc_cs is not in `catalog.js` SUBJECT_GROUPS.** The quiz maps it to the Maths-or-CS group with 'no Maths' (scoring.js, school-quiz.js). I linked its options only to Courses that do not require Maths, and left Statistics out. Its Physics side is not covered (no Course question needed it).
- **Course links are judgement.** Which Course an option points to (for example cardamom oil extraction to Pharmacy and Hotel Management) comes from the Course descriptions in `catalog.js`, not from a source saying that project leads to that degree.
- **Two strongest-signal caveats.** T_math_2 (viva explanation) is a self-report of confidence, not a skill test, in line with ADR-0010. Please check you are comfortable with it before it ships.

## Sources used

- Kerala SCERT, Guidelines for Higher Secondary Practical Evaluation 2022: <https://scert.kerala.gov.in/wp-content/uploads/2022/01/00_Final.pdf>
- CBSE 2026-27 syllabus, Physics: <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Physics_SecP2_2026-27.pdf>
- CBSE 2026-27 syllabus, Chemistry: <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Chemistry_SecP2_2026-27.pdf>
- CBSE 2026-27 syllabus, Biology: <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Biology_SecP2_2026-27.pdf>
- CBSE 2026-27 syllabus, Maths: <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Maths_SecP2_2026-27.pdf>
- CBSE 2026-27 syllabus, Computer Science: <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Computer_Science_SecP2_2026-27.pdf>
- CBSE 2026-27 syllabus, Accountancy: <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Accountancy_SecP2_2026-27.pdf>
- CBSE 2026-27 syllabus, BusinessStudies: <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/BusinessStudies_SecP2_2026-27.pdf>
- CBSE 2026-27 syllabus, Economics: <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Economics_SecP2_2026-27.pdf>
- CBSE 2026-27 syllabus, History: <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/History_SecP2_2026-27.pdf>
- CBSE 2026-27 syllabus, PoliticalScience: <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/PoliticalScience_SecP2_2026-27.pdf>
- CBSE 2026-27 syllabus, Psychology: <https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Psychology_SecP2_2026-27.pdf>
- Counselling practice: Miller and Rollnick, OARS handout (UNH): <https://iod.unh.edu/sites/default/files/media/2021-10/motivational-interviewing-the-basics-oars.pdf>
