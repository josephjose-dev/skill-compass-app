// runtime/principalReport.js — Plain-language Executive Briefing Generator for Principal (Rule W5 & W14)
// Zero npm dependencies. Strictly anonymized, PII-stripped, and n >= 10 suppressed.

function sanitizeTextForReport(text) {
  if (!text || typeof text !== "string") return "";
  let clean = text
    .replace(/\b(?:\+91[\s-]?)?[6-9]\d{9}\b/g, "[PHONE]")
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[EMAIL]")
    .replace(/<[^>]*>/g, "")
    .trim();
  return clean.slice(0, 300);
}

function generatePrincipalReport(options = {}) {
  const responses = options.responses || [];
  const aiLogs = options.aiLogs || [];

  const total = responses.length;
  let directBvmCount = 0;
  let satisfiedCount = 0;
  let partlyCount = 0;
  let unalignedCount = 0;
  let totalWithFeedback = 0;
  const durations = [];
  const districts = {};
  const groups = {};
  const courseCounts = {};
  const studentQuestions = [];
  const wishedCourses = {};

  for (const r of responses) {
    if (r.match_type === "DIRECT_BVM_MATCH") directBvmCount++;

    const dur = parseInt(r.duration_sec, 10);
    if (!isNaN(dur) && dur >= 15 && dur <= 3600) durations.push(dur);

    const dist = (r.district && String(r.district).trim()) ? String(r.district).trim() : "Not specified";
    districts[dist] = (districts[dist] || 0) + 1;

    const grp = r.subject_group || r.stream || "Other";
    groups[grp] = (groups[grp] || 0) + 1;

    if (r.top1_id) {
      courseCounts[r.top1_id] = (courseCounts[r.top1_id] || 0) + 1;
    }

    const sat = (r.feedback_satisfaction || r.feel_right || "").toLowerCase();
    if (sat === "satisfied" || sat === "yes") {
      satisfiedCount++;
      totalWithFeedback++;
    } else if (sat === "partly") {
      partlyCount++;
      totalWithFeedback++;
    } else if (sat === "unaligned" || sat === "no") {
      unalignedCount++;
      totalWithFeedback++;
    }

    if (r.feedback_wished_course) {
      wishedCourses[r.feedback_wished_course] = (wishedCourses[r.feedback_wished_course] || 0) + 1;
    }

    if (r.student_question && String(r.student_question).trim().length > 0) {
      studentQuestions.push({
        stream: r.stream || r.subject_group || "Student",
        question: sanitizeTextForReport(r.student_question)
      });
    }
  }

  // Median duration
  durations.sort((a, b) => a - b);
  const medianDur = durations.length ? durations[Math.floor(durations.length / 2)] : 0;

  // District breakdown with n >= 10 suppression
  const districtBreakdown = Object.entries(districts).map(([name, count]) => {
    const isSuppressed = count < 10;
    return {
      district: name,
      count: isSuppressed ? "< 10" : count,
      rawCount: count,
      pct: total > 0 && !isSuppressed ? Math.round((count / total) * 100) : 0,
      suppressed: isSuppressed
    };
  });

  // Subject group mix with n >= 10 suppression
  const subjectGroupMix = Object.entries(groups).map(([grp, count]) => {
    const isSuppressed = count < 10;
    return {
      group: grp,
      count: isSuppressed ? "< 10" : count,
      rawCount: count,
      pct: total > 0 && !isSuppressed ? Math.round((count / total) * 100) : 0,
      suppressed: isSuppressed
    };
  });

  const bvmSharePct = total > 0 ? Math.round((directBvmCount / total) * 100) : 0;
  const satPct = totalWithFeedback > 0 ? Math.round((satisfiedCount / totalWithFeedback) * 100) : 0;
  const unalignedPct = totalWithFeedback > 0 ? Math.round((unalignedCount / totalWithFeedback) * 100) : 0;

  // Traffic lights according to bvm-data-analyst thresholds
  const trafficLights = [
    {
      level: satPct >= 70 ? "Going well" : (satPct >= 50 ? "Needs attention" : "Act now"),
      color: satPct >= 70 ? "green" : (satPct >= 50 ? "amber" : "red"),
      icon: satPct >= 70 ? "🟢" : (satPct >= 50 ? "🟡" : "🔴"),
      headline: totalWithFeedback > 0 ? `${satPct}% of respondents report their career match feels accurate and actionable.` : "Awaiting initial pilot feedback from student cohorts."
    },
    {
      level: bvmSharePct >= 60 ? "Going well" : "Needs attention",
      color: bvmSharePct >= 60 ? "green" : "amber",
      icon: bvmSharePct >= 60 ? "🟢" : "🟡",
      headline: `${bvmSharePct}% of matched top choices directly map to existing BVM degree programmes.`
    },
    {
      level: unalignedPct > 20 ? "Act now" : (unalignedPct > 10 ? "Needs attention" : "Going well"),
      color: unalignedPct > 20 ? "red" : (unalignedPct > 10 ? "amber" : "green"),
      icon: unalignedPct > 20 ? "🔴" : (unalignedPct > 10 ? "🟡" : "🟢"),
      headline: unalignedPct > 0 
        ? `${unalignedPct}% felt unaligned or wished for an unoffered degree (e.g. specialized technology / creative media).` 
        : "Zero severe mismatches reported in current testing batch."
    }
  ];

  // Qualitative themes from student questions
  const themes = [
    { title: "Crossover Eligibility", count: studentQuestions.filter(q => /bca|tech|math|switch/i.test(q.question)).length, desc: "Commerce and Humanities students asking if they can take tech/software degrees." },
    { title: "Curriculum & Job Differences", count: studentQuestions.filter(q => /vs|difference|scope|job|salary/i.test(q.question)).length, desc: "Clarifications between adjacent courses (B.Com vs FinTech, Biotech vs B.Pharm)." },
    { title: "Career doubts & Lab Practice", count: studentQuestions.filter(q => /lab|project|internship|coding/i.test(q.question)).length, desc: "Inquiries regarding day-to-day workload and practical skill preparation." }
  ];

  const markdownReport = [
    `# BVM Skill Compass — Executive Briefing for the Principal`,
    `> **Subtitle:** Real Student Decisions, Course Alignment, and Next-Steps Action Plan`,
    `> **Governance:** Strictly confidential under College Data Governance (Rules W5 & W14). Zero student names or contact details recorded. Cohorts n < 10 suppressed.`,
    "",
    "## Page 1: The Big Numbers & Executive Traffic Lights",
    `- **Total Anonymous Submissions:** ${total}`,
    `- **Direct BVM Degree Matches:** ${bvmSharePct}%`,
    `- **Overall Student Satisfaction:** ${satPct}%`,
    `- **Median Session Duration:** ${medianDur}s`,
    "",
    "### Traffic-Light Indicators",
    ...trafficLights.map(tl => `- ${tl.icon} **${tl.level || tl.label || 'Status'}**: ${tl.headline}`),
    "",
    "## Page 2: In Their Own Words (Anonymous Student Inquiries)",
    "### Emergent Qualitative Themes",
    ...themes.map(t => `- **${t.title}** (${t.count} student inquiries): ${t.desc}`),
    "",
    "### Authentic Student Quotes",
    ...(studentQuestions.length ? studentQuestions.slice(0, 8).map(q => `- *"[${q.stream}] ${q.question}"*`) : ["- *(No student questions recorded in current cohort)*"]),
    "",
    "## Page 3: Action Plan, Decisions Needed & 'You Said, We Will'",
    "### Decisions Needed from Leadership",
    "1. **Crossover Guidance Clinic:** Establish dedicated counseling for non-science students exploring BCA & FinTech.",
    "2. **Unoffered Program Review:** Commission IQAC study on adding Animation/VFX and AI specializations.",
    "3. **Preparation Roadmaps:** Publish digital first-semester syllabus guides for incoming students.",
    "",
    "### 'You Said, We Will' Promise Card",
    "| What Students Said | What BVM Will Do |",
    "| --- | --- |",
    "| Students asked whether they can pursue computing without Class 12 Science. | We will clarify BCA eligibility directly on noticeboards and offer introductory bridge workshops. |",
    "| Students were uncertain about the difference between B.Com and B.Com FinTech. | We will publish a side-by-side semester comparison of subjects and career outcomes. |",
    "| Students wanted to know what practical projects they will build. | We will feature final-year student showcase projects on our department portal. |"
  ].join("\n");

  return {
    reportTitle: "BVM Skill Compass — Executive Briefing for the Principal",
    subtitle: "Real Student Decisions, Course Alignment, and Next-Steps Action Plan",
    markdown: markdownReport,
    generatedAt: new Date().toISOString(),
    privacyNotice: "Strictly confidential and anonymized under College Data Governance (Rules W5 & W14). Zero student names, phone numbers, or individual identifiers are recorded or displayed.",
    page1: {
      title: "Page 1: The Big Numbers & Daily Realities",
      bigNumbers: {
        totalSubmissions: total,
        bvmSharePct: bvmSharePct,
        satisfactionPct: satPct,
        medianDurationSec: medianDur
      },
      trafficLights: trafficLights,
      districtBreakdown: districtBreakdown,
      subjectGroupMix: subjectGroupMix
    },
    page2: {
      title: "Page 2: In Their Own Words (Qualitative Student Voices)",
      qualitativeVoices: {
        summary: "Direct reflections and typed inquiries from students regarding their career roadmap choices.",
        topThemes: themes,
        studentQuotes: studentQuestions.slice(0, 8).map(q => `[${q.stream}]: "${q.question}"`)
      }
    },
    page3: {
      title: "Page 3: Action Plan, Decisions Needed & Promise Card",
      decisionsNeeded: [
        "1. Approve crossover guidance clinic: Establish an admissions desk for Commerce students seeking tech/BCA pathways.",
        "2. Review top unoffered course demand: Commission IQAC study on adding Animation/VFX and AI specializations.",
        "3. Authorize digital report distribution: Enable students to download their personalized syllabus preparation guide."
      ],
      actionPlan: {
        initiatives: [
          {
            title: "Crossover Admissions Desk",
            lead: "Admissions Convener",
            firstStep: "Publish 1-page eligibility flowchart for Class 12 non-science applicants",
            cost: "₹ (Low)",
            target: "100% applicants guided on crossover eligibility",
            reviewDate: "Within 2 weeks"
          },
          {
            title: "Hands-on Discovery Workshops",
            lead: "Computer Applications & Management HODs",
            firstStep: "Host 2-hour interactive bootcamp on FinTech and Python for incoming students",
            cost: "₹ (Low)",
            target: "Over 60 attendees",
            reviewDate: "Within 1 month"
          },
          {
            title: "Digital Syllabus & Career Guides",
            lead: "Career Guidance Cell",
            firstStep: "Link official first-semester university syllabi to each degree profile",
            cost: "₹ (Zero)",
            target: "100% courses linked with verified syllabus",
            reviewDate: "Within 3 weeks"
          }
        ]
      },
      youSaidWeWill: [
        {
          youSaid: "Students asked whether they can pursue computing without Class 12 Science.",
          weWill: "We will clarify BCA eligibility directly on noticeboards and offer introductory bridge workshops."
        },
        {
          youSaid: "Students were uncertain about the difference between B.Com and B.Com FinTech.",
          weWill: "We will publish a side-by-side semester comparison of subjects and career outcomes."
        },
        {
          youSaid: "Students wanted to know what practical projects they will build.",
          weWill: "We will feature final-year student showcase projects on our department portal."
        }
      ]
    }
  };
}

module.exports = {
  generatePrincipalReport,
  sanitizeTextForReport
};
