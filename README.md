# Skill Compass

An AI course finder for Class 11–12 students in Kerala. Students answer questions about their subjects, interests and what matters to them, and get matched to undergraduate courses, with AI follow-up questions and a personalised note.

**Live:** [skill-compass.netlify.app](https://skill-compass.netlify.app) (open it and start; no sign-up, no name or phone number asked)

Built with a Kerala college's admissions team.

## Results from the pilot
- Piloted in **2 school computer-lab sessions** plus demos: **73 completed quizzes** by real students.
- **58%** of students who rated their result said it fit them; average would-recommend score **7.4/10**.
- Handled up to **30 students at once** on one school Wi-Fi.

## What it does
- Matches students to **28 undergraduate courses** using their subject group, interest ratings and written answers.
- Asks AI-written follow-up questions, then writes a short personalised note for each student.
- Shows official course links and a Report ID, so a counsellor can follow up without any personal details.

## How it works
```
Browser (plain JavaScript, no framework)
  -> Netlify Functions (Node.js)
       - scoring: rule-based ranking decides the matches; the AI only explains them
       - AI: Gemini for follow-up questions and the personal note
       - limits: hard spending cap + per-school daily limits (about Rs 2 per student)
       - privacy: personal details are redacted before anything is sent to the AI
       - fallback: if the AI is unavailable, students still get a full result
  -> Supabase (Postgres): anonymous answers, keyed by school and Report ID
```

## Problems found in real school sessions, and the fixes
- **Up to 30 students at once on one Wi-Fi:** retries and storage handling so a slow network doesn't lose answers.
- **Time limits:** removed the timer; students take the time they need, and AI work is never cut off mid-way.
- **Link mix-ups:** students opened the wrong link, so there is now one open link that works for everyone.

## Testing
1,270+ automated tests (Node's built-in test runner) plus browser test runs with Playwright. All of them use a fake AI, so running them costs nothing.

```
npm ci
npm test
```

## Run it locally
```
npm ci
npm start          # quiz on http://localhost:8787, admin dashboard on /admin
```
Without your own API keys it runs on the fake AI.

## What I'd fix next
- Grow the pilot beyond 73 students, so the fit and recommend numbers mean more.
- Show students why each course matched, so they don't have to rely only on the AI note.
- Make the admin dashboard easier for counsellors to use on a phone.

## Note on this repository
This is a clean public copy. Student data, internal planning notes and deployment IDs are not included, and project-specific IDs in scripts are replaced with placeholders.

Built by Joseph S Jose, [github.com/josephjose-dev](https://github.com/josephjose-dev)
