# Counsellor-quality follow-up questions: research notes

Researched 2026-10-14 via agent-reach (Jina Reader + Exa). Input for prompt design of the AI personalised section. Not a decision.

## Sources (all accessed 2026-10-14)

- S1. Hartung, P. J. (2016), *Career Construction Counseling: A Precis*, NCDA Professional Development Institute (Savickas' six-question Career Construction Interview). https://www.marksavickas.com/files/Assessments/Career%20Construction%20Interview/1.%20CCI_Description.pdf
- S2. Miller & Rollnick, *Motivational Interviewing: The Basics, OARS* (UNH handout). https://iod.unh.edu/sites/default/files/media/2021-10/motivational-interviewing-the-basics-oars.pdf
- S3. Western Carolina Univ., *Appreciative Career Coaching* (4-D cycle: discover, dream, design, destiny). https://www.wcu.edu/WebFiles/Appreciative_Career_Coaching.pdf ; also NCDA, Schutt, *A Strengths-Based Approach to Career Development Using Appreciative Inquiry* (2018), https://www.ncda.org/aws/NCDA/pt/sd/news_article/186366/_PARENT/CC_layout_details/false (summary only).
- S4. NCERT, *Guidelines for Guidance and Counselling* (draft, RMSA). https://ncert.nic.in/depfe/pdf/Guidelines_for_Guidance_and_Counseling.pdf (secondary-stage aims include "Knowing their interests and develop interest, relate it with career options" and "Understanding work value").
- S5. NCDA, *Career Counseling Competencies*, https://www.ncda.org/aws/NCDA/asset_manager/get_file/3397/counselingcompetencies.pdf (listed only; not quoted).

Not fetched in full: Holland RIASEC follow-up practice, ICF, CDAA. Rules that rest on general practice rather than a quoted source are marked "(practice)".

## 1. Prompt-ready rules

1. **Ask for a story, not a verdict.** "Tell me about a time..." beats "Do you like X?". Why: career is "a story that people tell about the projects that occupy them"; the CCI elicits micro-stories (S1).
2. **Every question is open.** Start with what, how, tell me, help me understand; never yes/no. Why: open questions invite people to "tell their story" without leading them (S2).
3. **Open with one short reflection of the student's own idea, then ask one question.** Why: reflective listening builds trust; the roadblock is "assuming what a person needs" (S2).
4. **Follow the thread.** Each question names a concrete detail from an earlier written answer, or targets the biggest gap between top candidate courses. Why: the CCI counsellor "asks follow-up questions, and makes reflective statements to clarify meaning" (S1).
5. **One new piece of evidence per question.** Tag each with exactly one dimension (section 2); do not reuse a dimension until all are used; never re-ask a topic already answered. Why: avoids repeats and generic probing (practice; S4 treats interests, abilities, values as separate things to understand).
6. **Spot strengths in real moments.** Ask when they were at their best and what they were doing. Why: "When have you been at your all-time best? What were you doing? What did you like about it?" (S3).
7. **Elicit admired people and chosen media.** Role models, favourite channels, shows, games show the setting a student wants to be in. Why: CCI questions 2 and 3 (S1).
8. **Separate dislike from fear.** If a student rules something out, ask whether it is the work itself or a worry (marks, money, expectations). Why: explore ambivalence, do not argue it away (S2).
9. **Affirm only what is concrete.** Never flatter. Why: affirmations must be "genuine and congruent" (S2).
10. **Use the student's world.** School, practicals, fests, club or YouTube projects, group chats, phone, chores at home, hobbies; no adult-job scenarios. Why: age-appropriate relevance (project rule; S4).
11. **Stay neutral.** Never name or hint at any college, brand or course being sold; do not steer. Why: project rules P1/P2.
12. **Short and warm.** At most about 25 words, plain English, no jargon or personality labels. Why: a 16-year-old types little on a phone (practice).

## 2. Question dimensions

| Dimension | Good (specific, open) | Bad (generic) |
|---|---|---|
| Interest | "You mentioned editing videos for the school fest. Which part made you lose track of time?" | "What are your interests?" |
| Strength / ability evidence | "Think of a practical or project that went well. What did you do that others in your group did not?" | "Are you good at science?" |
| Values | "If two paths paid the same, what would make one feel worth getting up for on a Monday?" | "What do you value in a career?" |
| Work style / context | "In your last group project, did you enjoy planning it, doing your own part, or presenting it? Why?" | "Do you prefer working alone or in a team?" |
| Lived experience | "Who around you has a job you have watched closely? What did you notice about their day?" | "Do you know anyone in this field?" |
| Doubt: fear vs dislike | "You said you do not want medicine. Is it the subject, the years of study, or what others expect?" | "Why don't you like this career?" |
| Admired model / future self | "Who do you follow online or know in real life that you quietly admire? What do they do that you respect?" | "Where do you see yourself in 10 years?" |

## 3. Reflecting a student's words without identifying them

- Paraphrase the idea; do not quote the sentence: "building small apps for your class".
- Keep only activity, subject, feeling or role words (fest, practical, helping a friend). Drop names, schools, places, family names, phone numbers, handles, teacher names, exact marks.
- Redact first, then prompt (ADR-0006 controls: redaction, 300 characters, student text as delimited data). Tell the model never to repeat anything that looks like a name or number.
- Quote at most about 6 words as a stem ("You said X mattered..."). If the answer is one word or off-topic, ask a clarifying question instead of reflecting.
- Never infer sensitive traits (caste, religion, health, family finances); if volunteered, reflect only the feeling.
- Phrase reflections as hypotheses ("It sounds like...") so the student can correct them (S2).

## 4. Gemini pricing and thinking (fetched 2026-10-14; pages state "Last updated 2026-10-13 UTC")

Sources: https://ai.google.dev/gemini-api/docs/pricing and https://ai.google.dev/gemini-api/docs/thinking

Gemini 3.8 Flash ("Our most intelligent Flash model, engineered for long-horizon software engineering, autonomous agents, and complex enterprise workflows."), per 1M tokens in USD:

- "Input price | Free of charge | $0.75 through December 31, 2026. $1.50 starting January 1, 2027." (Paid tier column.)
- "Output price (including thinking tokens) | Free of charge | $3.75 through December 31, 2026. $7.50 starting January 1, 2027."
- "Context caching price | Free of charge | $0.075 through December 31, 2026. $0.15 starting January 1, 2027."
- "Used to improve our products": free tier "Yes", paid tier "No".
- Caveat: the fetched text does not label the table with the model ID; this block was identified by position (after Gemini 4 Argon, before 3.6 Flash) and the description line. It matches CLAUDE.md P4.

Thinking page:

- "Gemini models engage in dynamic thinking by default, automatically adjusting the amount of reasoning effort based on the complexity of the request. You can control this behavior using the `thinking_level` parameter."
- Table row: "gemini-3.8-flash | On (medium) | low, medium, high". Valid levels: `low`, `medium`, `high`. **Maximum: `high`.** Default: `medium`. `minimal` is not supported for 3.8 Flash.
- Naming: examples use snake_case `"thinking_level"` (Interactions API). The camelCase `thinkingLevel` is not shown on this page; verify against the API reference before coding.
- Billing: "When thinking is turned on, response pricing is the sum of output tokens and thinking tokens." Thinking tokens bill as output.
- Latency/budget: `max_output_tokens` "sets the maximum number of tokens a response can generate, including thought tokens." "If the model hits this limit while reasoning, it stops generating with status "incomplete" and returns truncated or empty output (while still billing for any thinking tokens generated). To reduce cost or latency without truncating responses, lower `thinking_level` (`low` or `medium`) instead of setting a small `max_output_tokens`."
- No numeric latency or thinking-budget figures are documented for 3.8 Flash on this page.
