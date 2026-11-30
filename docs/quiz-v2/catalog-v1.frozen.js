var CATALOG = {
  version: "2026-09-25.1",
  QUIZ_VERSION: 2,

  // v1 scales and items (retained so live page continues to work until HANDOFF-12)
  INTEREST_SCALE: [
    {v:0, label:"Not me"},
    {v:1, label:"A little"},
    {v:2, label:"Quite a bit"},
    {v:3, label:"Love it!"}
  ],
  SKILL_SCALE: [
    {v:0, label:"Struggle here"},
    {v:1, label:"Basic"},
    {v:2, label:"Pretty good"},
    {v:3, label:"Nailed it"}
  ],
  INTERESTS: [
    {id:"reading", label:"Reading books, articles, or writing stories"},
    {id:"numbers", label:"Working with math, numbers, puzzles, or data"},
    {id:"science", label:"Understanding how science, biology, and the physical world works"},
    {id:"tech", label:"Playing with computers, coding, software, or tech gadgets"},
    {id:"art", label:"Drawing, painting, 3D design, or visual creativity"},
    {id:"media", label:"Filmmaking, photography, YouTube, or audio production"},
    {id:"speak", label:"Public speaking, debating, or presenting ideas to people"},
    {id:"people", label:"Understanding why people behave the way they do"},
    {id:"biz", label:"How companies make money, startups, and business ideas"},
    {id:"nature", label:"Health, diet, fitness, food science, and nature"},
    {id:"service", label:"Helping people solve their personal or community problems"},
    {id:"research", label:"Digging deep into topics to investigate mysteries or facts"}
  ],
  SKILLS: [
    {id:"logic", label:"Logical thinking and structured problem-solving"},
    {id:"code", label:"Coding aptitude or ability to learn programming syntax"},
    {id:"creative", label:"Imagination, aesthetic eye, and visual storytelling"},
    {id:"comm", label:"Speaking and writing clearly and persuasively"},
    {id:"lead", label:"Taking charge of group projects and guiding teammates"},
    {id:"empathy", label:"Listening actively and understanding other people's emotions"},
    {id:"bizsense", label:"Spotting commercial opportunities and financial common sense"},
    {id:"detail", label:"Spotting tiny errors, accuracy, and rigorous focus"},
    {id:"curiosity", label:"Relentless curiosity to figure out how complex things tick"}
  ],

  // v2 configuration
  SUBJECT_GROUPS: [
    { id: "bio_math", label: "Biology and Maths" },
    { id: "bio", label: "Biology, without Maths" },
    { id: "math", label: "Maths or Computer Science, without Biology" },
    { id: "commerce", label: "Commerce" },
    { id: "humanities", label: "Humanities" }
  ],

  ACTIVITY_SCALE: [
    { v: 0, label: "Not for me" },
    { v: 1, label: "Maybe" },
    { v: 2, label: "Like it" },
    { v: 3, label: "Love it" }
  ],

  ACTIVITIES: [
    { id: "code", label: "Writing code or building an app or website" },
    { id: "data", label: "Solving maths problems or finding patterns in numbers and data" },
    { id: "body", label: "Learning how the human body and living things work" },
    { id: "care", label: "Taking care of people who are sick or injured" },
    { id: "listen", label: "Listening to someone's problems and helping them feel better" },
    { id: "visual", label: "Drawing, designing, or editing photos and videos" },
    { id: "lead", label: "Leading a team or organising an event" },
    { id: "money", label: "Planning how a business can make money" },
    { id: "debate", label: "Reading, debating, or writing about society, law or politics" },
    { id: "build", label: "Building, fixing, or taking apart machines and gadgets" }
  ],

  TIEBREAKERS: {
    health: [
      {
        id: "H1",
        question: "Which would you want to do every day?",
        options: [
          { id: "H1_med", text: "Work out what's wrong with a patient and treat it", w: { med: 3 } },
          { id: "H1_nursing", text: "Look after patients on a hospital ward, day and night", w: { nursing: 3 } },
          { id: "H1_bpt", text: "Help people move again after an injury or stroke", w: { bpt: 3 } },
          { id: "H1_nutr", text: "Plan diets that prevent and manage illness", w: { nutr: 3 } },
          { id: "H1_bpharm", text: "Find out how medicines are made and how they work", w: { bpharm: 3 } },
          { id: "H1_biotech", text: "Research cells, genes and microbes in a lab", w: { biotech: 3 } }
        ]
      },
      {
        id: "H2",
        question: "How do you feel about blood, injuries and long hospital shifts?",
        options: [
          { id: "H2_hospital", text: "That's where I want to be", w: { med: 2, nursing: 2, bpt: 1 } },
          { id: "H2_clinic", text: "Fine sometimes, but I'd prefer a clinic or lab", w: { nutr: 2, bpharm: 1, biotech: 1, bpt: 1 } },
          { id: "H2_avoid", text: "I'd rather avoid it", w: { bpharm: 2, biotech: 2, nutr: 1 } }
        ]
      }
    ],
    tech: [
      {
        id: "T1",
        question: "Which project would you pick?",
        options: [
          { id: "T1_bca", text: "Build an app that people use every day", w: { bca: 3 } },
          { id: "T1_aiml", text: "Teach a computer to recognise faces or predict results", w: { aiml: 3 } },
          { id: "T1_cyber", text: "Trace a hacker and recover deleted evidence", w: { cyber: 3 } },
          { id: "T1_coreeng", text: "Design a robot, an engine or an electric vehicle", w: { coreeng: 3 } },
          { id: "T1_stats", text: "Find out what the numbers really say in a survey or in cricket stats", w: { stats: 3 } },
          { id: "T1_puresci", text: "Work out how the universe works through physics or pure maths", w: { puresci: 3 } },
          { id: "T1_marine", text: "Navigate and run a ship at sea", w: { marine: 3 } }
        ]
      },
      {
        id: "T2",
        question: "Where would you rather work?",
        options: [
          { id: "T2_desk", text: "At a desk, building software", w: { bca: 2, aiml: 1, cyber: 1 } },
          { id: "T2_workshop", text: "In a workshop with real machines", w: { coreeng: 2, marine: 1 } },
          { id: "T2_data", text: "On data and research problems", w: { aiml: 2, stats: 2, puresci: 2 } },
          { id: "T2_move", text: "On the move: travelling, at sea or on site", w: { marine: 3, coreeng: 1 } }
        ]
      }
    ],
    creative: [
      {
        id: "C1",
        question: "What would you rather make?",
        options: [
          { id: "C1_vfx", text: "Animated characters and visual effects", w: { vfx: 3 } },
          { id: "C1_vc", text: "A short film, ad or photo story", w: { vc: 3 } },
          { id: "C1_uiux", text: "An app screen that's easy to use", w: { uiux: 3 } },
          { id: "C1_barch", text: "A building or a room layout", w: { barch: 3 } },
          { id: "C1_fashion", text: "A clothing collection", w: { fashion: 3 } }
        ]
      },
      {
        id: "C2",
        question: "What matters most to you in your work?",
        options: [
          { id: "C2_story", text: "Telling a story people feel", w: { vc: 2, vfx: 1 } },
          { id: "C2_useful", text: "Making something useful and easy to use", w: { uiux: 2, barch: 1 } },
          { id: "C2_beautiful", text: "Making something beautiful to wear or live in", w: { fashion: 2, barch: 2 } },
          { id: "C2_craft", text: "The technical craft: 3D, lighting, software", w: { vfx: 2, uiux: 1 } }
        ]
      }
    ],
    business: [
      {
        id: "B1",
        question: "In a business, which job is yours?",
        options: [
          { id: "B1_bba", text: "Run it and grow it", w: { bba: 3 } },
          { id: "B1_bcom", text: "Manage the accounts and taxes", w: { bcom: 3 } },
          { id: "B1_fintech", text: "Handle the money tech: payments, investing, banking apps", w: { fintech: 3 } },
          { id: "B1_bhm", text: "Look after guests, food and events", w: { bhm: 3 } },
          { id: "B1_aviation", text: "Make sure goods and flights move on time", w: { aviation: 3 } },
          { id: "B1_sports", text: "Run a sports team or a tournament", w: { sports: 3 } }
        ]
      },
      {
        id: "B2",
        question: "Which sounds like a good day?",
        options: [
          { id: "B2_meetings", text: "Meetings, plans and decisions", w: { bba: 2, sports: 1, aviation: 1 } },
          { id: "B2_spreadsheets", text: "Spreadsheets, with every number exactly right", w: { bcom: 2, fintech: 2 } },
          { id: "B2_hospitality", text: "On my feet with customers and guests", w: { bhm: 2, aviation: 1, sports: 1 } },
          { id: "B2_stadium", text: "At a stadium, an event or an airport", w: { sports: 2, aviation: 2 } }
        ]
      }
    ],
    society: [
      {
        id: "S1",
        question: "Which problem would you want to work on?",
        options: [
          { id: "S1_psych", text: "Why people think and feel the way they do", w: { psych: 3 } },
          { id: "S1_bsw", text: "Supporting families and communities through hard times", w: { bsw: 3 } },
          { id: "S1_law", text: "Defending someone's rights in court", w: { law: 3 } },
          { id: "S1_civilservices", text: "Making government policies that work for everyone", w: { civilservices: 3 } }
        ]
      },
      {
        id: "S2",
        question: "How would you rather help?",
        options: [
          { id: "S2_conversations", text: "One person at a time, in private conversations", w: { psych: 2, bsw: 1 } },
          { id: "S2_community", text: "Out in the community", w: { bsw: 2, civilservices: 1 } },
          { id: "S2_arguing", text: "By arguing and writing a strong case", w: { law: 2, civilservices: 1 } },
          { id: "S2_data", text: "By studying data and writing reports that change decisions", w: { civilservices: 2, psych: 1 } }
        ]
      }
    ]
  },

  FIELD_PICKER: {
    question: "Which of these areas interests you most?",
    options: [
      { id: "tech", text: "Technology, science and engineering" },
      { id: "health", text: "Health and medicine" },
      { id: "creative", text: "Art, design and media" },
      { id: "business", text: "Business, money and management" },
      { id: "society", text: "People, society and law" }
    ]
  },

  SCORING: {
    W1: 0.6,
    SECOND_FIELD_MARGIN: 0.10,
    AMBIGUITY_SPREAD: 5
  },

  COURSES: [
    {id:"aiml", abbr:"AI & Data Science", name:"B.Sc / B.Tech AI & Data Science",
      field:"tech",
      eligibleGroups:["bio_math", "math"],
      eligibilitySource:"https://www.aicte-india.org/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{code:3, data:3},
      blurb:"Learn to build intelligent algorithms, neural networks, and automated systems powering the modern world.",
      interestW:{tech:3, numbers:3, research:3, science:2}, skillW:{code:3, logic:3, curiosity:3}, streams:["Science"],
      colleges:["IIT Madras / IIT Hyderabad", "NIT Calicut", "Model Engineering College (MEC Kochi)"],
      entrance:"JEE Main / KEAM / Direct University Merit",
      careers:[
        {title:"Machine Learning Engineer", hot:true, desc:"Train predictive neural networks and computer vision systems"},
        {title:"Data Scientist", hot:true, desc:"Extract high-value business insights from massive enterprise datasets"},
        {title:"MLOps Specialist", hot:true, desc:"Deploy and monitor AI models in high-scale cloud production"}
      ]},

    {id:"cyber", abbr:"Cybersecurity", name:"B.Sc Cyber Forensics & Ethical Hacking",
      field:"tech",
      eligibleGroups:["bio_math", "bio", "math"],
      eligibilitySource:"https://cap.mgu.ac.in/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{code:3, data:1, debate:1, build:1},
      blurb:"Investigate digital crimes, hunt vulnerabilities, and protect critical cloud infrastructure from cyber attacks.",
      interestW:{tech:3, science:2, research:3}, skillW:{code:2, curiosity:3, detail:3}, streams:["Science"],
      colleges:["National Forensic Sciences University (NFSU)", "Amrita Vishwa Vidyapeetham", "CUSAT Kochi"],
      entrance:"NFSU Entrance Test / MG University Merit",
      careers:[
        {title:"Cyber Forensic Investigator", hot:true, desc:"Recover encrypted evidence and trace malicious hacker attacks"},
        {title:"SOC Security Analyst", hot:true, desc:"Defend corporate networks against live intrusions in real-time"},
        {title:"Ethical Hacker", hot:true, desc:"Get paid to penetrate systems and discover critical vulnerabilities"}
      ]},

    {id:"bca", abbr:"BCA Software Dev", name:"BCA — Software Engineering & Cloud Dev",
      field:"tech",
      eligibleGroups:["bio_math", "math", "commerce"],
      eligibilitySource:"https://cap.mgu.ac.in/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{code:3, data:1, visual:1},
      blurb:"Hands-on software development: build full-stack web applications, mobile platforms, and database architectures.",
      interestW:{tech:3, numbers:2, research:2}, skillW:{code:3, logic:3, curiosity:1}, streams:["Science","Commerce"],
      colleges:["Christ University (Bangalore)", "Loyola College (Chennai)", "St. Joseph's University (Bangalore)"],
      entrance:"College Entrance Test / Direct 12th Merit",
      careers:[
        {title:"Full-Stack Web Developer", hot:true, desc:"Build scalable modern web applications from frontend to database"},
        {title:"Cloud Solutions Engineer", hot:true, desc:"Architect enterprise systems on AWS, Azure, and Google Cloud"},
        {title:"Mobile App Developer", hot:false, desc:"Build native iOS and Android apps used by millions"}
      ]},

    {id:"vfx", abbr:"Animation & VFX", name:"B.A / B.Sc 3D Animation, VFX & Game Art",
      field:"creative",
      eligibleGroups:["bio_math", "bio", "math", "commerce", "humanities"],
      eligibilitySource:"https://cap.mgu.ac.in/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{visual:3, code:1},
      blurb:"Bring imagination to life through 3D character modeling, Hollywood-grade visual effects, and game assets.",
      interestW:{art:3, media:3, tech:1}, skillW:{creative:3, code:1}, streams:["Humanities","Science","Commerce"],
      colleges:["National Institute of Design (NID)", "Whistling Woods (Mumbai)", "Srishti Institute (Bangalore)"],
      entrance:"DAT / College Creative Aptitude & Portfolio",
      careers:[
        {title:"3D Character Animator", hot:true, desc:"Animate characters for global feature films and AAA games"},
        {title:"VFX Compositor", hot:true, desc:"Seamlessly integrate CGI explosions and fantasy environments into live action"},
        {title:"Game Environment Artist", hot:true, desc:"Design interactive 3D worlds for PC, console, and mobile gaming"}
      ]},

    {id:"vc", abbr:"VisCom & Media", name:"B.A Visual Communication & Filmmaking",
      field:"creative",
      eligibleGroups:["bio_math", "bio", "math", "commerce", "humanities"],
      eligibilitySource:"https://cap.mgu.ac.in/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{visual:3, debate:1, lead:1},
      blurb:"Master the art of storytelling through cinematography, digital filmmaking, advertising, and UI/UX design.",
      interestW:{media:3, speak:2, art:2, reading:2}, skillW:{creative:2, comm:3}, streams:["Humanities","Science","Commerce"],
      colleges:["Loyola College (Chennai)", "St. Xavier's (Mumbai)", "Madras Christian College (MCC)"],
      entrance:"Interview & Creative Aptitude Test",
      careers:[
        {title:"UI/UX Designer", hot:true, desc:"Design intuitive app interfaces and user journeys for tech giants"},
        {title:"Cinematographer / Director", hot:true, desc:"Direct narrative films, OTT series, and commercial brand ads"},
        {title:"Creative Content Producer", hot:true, desc:"Lead high-growth digital media channels and corporate campaigns"}
      ]},

    {id:"bba", abbr:"BBA Startups", name:"BBA — Management, Startups & Operations",
      field:"business",
      eligibleGroups:["bio_math", "bio", "math", "commerce", "humanities"],
      eligibilitySource:"https://cap.mgu.ac.in/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{money:3, lead:3},
      blurb:"Develop business acumen, corporate strategy, leadership, and startup management fundamentals.",
      interestW:{biz:3, people:2, speak:2}, skillW:{bizsense:3, lead:2, comm:2}, streams:["Commerce","Humanities","Science"],
      colleges:["IIM Indore (IPM)", "Shaheed Sukhdev College (SSCBS Delhi)", "Christ University"],
      entrance:"IPMAT / CUET / 12th Merit",
      careers:[
        {title:"Product Operations Manager", hot:true, desc:"Oversee execution and growth in high-growth companies"},
        {title:"Startup Founder / Entrepreneur", hot:true, desc:"Build, fund, and scale your own commercial venture"},
        {title:"Management Consultant", hot:false, desc:"Advise corporations on efficiency, expansion, and strategy"}
      ]},

    {id:"bcom", abbr:"B.Com Finance", name:"B.Com — Corporate Finance & Taxation",
      field:"business",
      eligibleGroups:["bio_math", "bio", "math", "commerce", "humanities"],
      eligibilitySource:"https://cap.mgu.ac.in/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{money:3, data:2},
      blurb:"Master corporate accounting, international financial reporting, tax regulations, and auditing frameworks.",
      interestW:{numbers:3, biz:2}, skillW:{logic:3, bizsense:2, detail:2}, streams:["Commerce","Science"],
      colleges:["SRCC (Delhi)", "St. Joseph's (Bangalore)", "Sacred Heart College (Thevara, Kochi)"],
      entrance:"CUET / MG University Centralized Allotment (CAP)",
      careers:[
        {title:"Financial Analyst", hot:true, desc:"Model company valuations and analyze stock portfolio investments"},
        {title:"Chartered Accountant (CA/ACCA)", hot:true, desc:"Top tier auditing, financial controllership, and CFO pathways"},
        {title:"Corporate Tax Consultant", hot:false, desc:"Guide multinational corporations through complex tax regulations"}
      ]},

    {id:"bsw", abbr:"BSW Social Work", name:"BSW — Social Work, Mental Health & CSR",
      field:"society",
      eligibleGroups:["bio_math", "bio", "math", "commerce", "humanities"],
      eligibilitySource:"https://cap.mgu.ac.in/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{listen:3, care:1, lead:1, debate:1},
      blurb:"Lead grassroots community development, psychiatric counseling, disaster response, and corporate CSR initiatives.",
      interestW:{service:3, people:3, reading:1}, skillW:{empathy:3, comm:2, lead:1}, streams:["Humanities","Commerce","Science"],
      colleges:["Tata Institute of Social Sciences (TISS)", "Rajagiri College of Social Sciences (Kochi)", "Madras School of Social Work"],
      entrance:"TISS-BAT / CUET / University Merit",
      careers:[
        {title:"Mental Health Counselor", hot:true, desc:"Help youth and families manage anxiety, depression, and trauma"},
        {title:"Corporate CSR Specialist", hot:true, desc:"Manage multi-crore corporate social responsibility foundations"},
        {title:"NGO Project Director", hot:false, desc:"Lead humanitarian operations for UNICEF, Red Cross, or local initiatives"}
      ]},

    {id:"nutr", abbr:"Clinical Nutrition", name:"B.Sc Clinical Nutrition & Dietetics",
      field:"health",
      eligibleGroups:["bio_math", "bio"],
      eligibilitySource:"https://cap.mgu.ac.in/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{body:3, care:1, listen:1},
      blurb:"Study clinical food science, medical biochemistry, and diet planning to treat and prevent chronic diseases.",
      interestW:{science:3, service:2, nature:2}, skillW:{curiosity:2, detail:2, empathy:2}, streams:["Science"],
      colleges:["Mount Carmel College (Bangalore)", "SNDT Women's University (Mumbai)", "Christian Medical College (CMC Vellore)"],
      entrance:"University Merit / College Entrance",
      careers:[
        {title:"Hospital Clinical Dietitian", hot:true, desc:"Prescribe precision therapeutic diets for ICU, cancer, and cardiac patients"},
        {title:"Sports Nutritionist", hot:true, desc:"Optimize performance and recovery for national athletes and teams"},
        {title:"Lifestyle & Wellness Coach", hot:true, desc:"Counsel clients on reversing diabetes, obesity, and gut disorders"}
      ]},

    {id:"bpharm", abbr:"B.Pharm Pharmacy", name:"B.Pharm — Pharmacy & Pharmaceutical Sciences",
      field:"health",
      eligibleGroups:["bio_math", "bio", "math"],
      eligibilitySource:"https://www.pci.gov.in/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{body:2, data:1},
      blurb:"Study drug discovery, pharmacology, chemical formulation, and pharmaceutical manufacturing.",
      interestW:{science:3, research:3, nature:2}, skillW:{detail:3, curiosity:3, logic:2}, streams:["Science"],
      colleges:["NIPER (National)", "Govt Medical College Kottayam (Pharmacy Dept)", "Manipal College of Pharmaceutical Sciences (MCOPS)", "Jamia Hamdard (Delhi)"],
      entrance:"KEAM (Kerala) / GPAT / College Merit",
      careers:[
        {title:"Pharmaceutical Formulator", hot:true, desc:"Develop new medicinal drug formulations and clinical testing"},
        {title:"Drug Safety Specialist (Pharmacovigilance)", hot:true, desc:"Monitor adverse drug reactions for global pharma companies"}
      ]},

    {id:"barch", abbr:"B.Arch Architecture", name:"B.Arch — Architecture & Spatial Planning",
      field:"creative",
      eligibleGroups:["bio_math", "math"],
      eligibilitySource:"https://www.coa.gov.in/index1.php?lang=1&level=1&sublinkid=262&lid=224",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{visual:3, build:2, data:1},
      blurb:"Design buildings, sustainable urban masterplans, interior spaces, and futuristic structural concepts.",
      interestW:{art:3, numbers:2, tech:2}, skillW:{creative:3, logic:3, detail:3}, streams:["Science"],
      colleges:["School of Planning & Architecture (SPA New Delhi)", "College of Engineering Trivandrum (CET)", "CEPT University (Ahmedabad)", "NIT Calicut"],
      entrance:"NATA (National Aptitude Test in Architecture) / JEE Paper 2",
      careers:[
        {title:"Chartered Architect", hot:true, desc:"Design residential towers, hospitals, airports, and civic spaces"},
        {title:"Sustainable Urban Designer", hot:true, desc:"Plan climate-resilient green townships and smart city layouts"}
      ]},

    {id:"nursing", abbr:"B.Sc Nursing", name:"B.Sc Nursing — Healthcare & Global Migration",
      field:"health",
      eligibleGroups:["bio_math", "bio"],
      eligibilitySource:"https://www.indiannursingcouncil.org/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{care:3, body:2, listen:2},
      blurb:"Deliver direct patient bedside care, intensive care nursing, and medical interventions in hospitals worldwide.",
      interestW:{service:3, science:3, people:2}, skillW:{empathy:3, detail:3, lead:2}, streams:["Science"],
      colleges:["Christian Medical College (CMC Vellore)", "Govt College of Nursing (Kottayam / Trivandrum)", "AIIMS New Delhi", "St. John's National Academy (Bangalore)"],
      entrance:"NEET / LBS Kerala Nursing Allotment",
      careers:[
        {title:"ICU / Critical Care Nurse", hot:true, desc:"Provide life-saving patient care in specialized hospital ICUs"},
        {title:"International Nursing Specialist", hot:true, desc:"Registered Nurse (RN) opportunities across Europe, UK, and Middle East"}
      ]},

    {id:"bpt", abbr:"Physiotherapy (BPT)", name:"BPT — Bachelor of Physiotherapy & Sports Rehab",
      field:"health",
      eligibleGroups:["bio_math", "bio"],
      eligibilitySource:"https://lbscentre.kerala.gov.in/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{body:3, care:2},
      blurb:"Diagnose movement disorders and restore physical mobility through physical therapy, kinesiology, and electrotherapy.",
      interestW:{science:3, service:3, nature:2}, skillW:{empathy:3, detail:2, curiosity:2}, streams:["Science"],
      colleges:["Manipal College of Health Professions (MCHP)", "Govt Medical College (Trivandrum)", "Sri Ramachandra (Chennai)", "KMC Mangalore"],
      entrance:"LBS Kerala Allotment / NEET / University Entrance",
      careers:[
        {title:"Sports Team Physiotherapist", hot:true, desc:"Rehabilitate high-performance athletes in football, cricket, and athletics"},
        {title:"Neuro-Rehabilitation Specialist", hot:true, desc:"Help stroke and spinal trauma patients regain movement"}
      ]},

    {id:"bhm", abbr:"Hotel Management", name:"BHM — Hotel Management & Culinary Arts",
      field:"business",
      eligibleGroups:["bio_math", "bio", "math", "commerce", "humanities"],
      eligibilitySource:"https://nchm.gov.in/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{lead:2, money:1, care:1, listen:1},
      blurb:"Master 5-star hotel operations, international culinary arts, food and beverage management, and luxury hospitality.",
      interestW:{people:3, biz:2, service:2}, skillW:{comm:3, lead:2, bizsense:2}, streams:["Humanities","Commerce","Science"],
      colleges:["Institute of Hotel Management (IHM Pusa Delhi)", "IHM Kovalam (Trivandrum)", "Welcomgroup Graduate School (WGSHA Manipal)", "IHM Mumbai"],
      entrance:"NCHMCT JEE (National Council for Hotel Management)",
      careers:[
        {title:"5-Star General Manager", hot:true, desc:"Direct operations, guest experience, and revenue of luxury resorts"},
        {title:"Executive Head Chef", hot:true, desc:"Lead Michelin-star and luxury restaurant kitchen operations"}
      ]},

    {id:"coreeng", abbr:"Core Engineering", name:"B.Tech — Core Engineering (Robotics / Mech / EV)",
      field:"tech",
      eligibleGroups:["bio_math", "math"],
      eligibilitySource:"https://www.aicte-india.org/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{build:3, data:1},
      blurb:"Design mechanical systems, automated manufacturing robotics, electric vehicles, and renewable power grids.",
      interestW:{tech:3, science:3, numbers:2}, skillW:{logic:3, code:2, curiosity:2}, streams:["Science"],
      colleges:["IIT Madras / IIT Bombay", "NIT Calicut", "College of Engineering Trivandrum (CET)", "Government Engineering College Thrissur (GEC)"],
      entrance:"JEE Advanced / JEE Main / KEAM Kerala",
      careers:[
        {title:"Robotics Automation Engineer", hot:true, desc:"Program industrial robotic arms and automated warehouse bots"},
        {title:"EV Powertrain Engineer", hot:true, desc:"Design battery management and electric drive systems for vehicles"}
      ]},

    {id:"med", abbr:"Clinical Medicine", name:"MBBS / BDS — Clinical Medicine & Surgery",
      field:"health",
      eligibleGroups:["bio_math", "bio"],
      eligibilitySource:"https://neet.nta.nic.in/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{body:3, care:3, listen:1},
      blurb:"Diagnose illnesses, perform life-saving surgeries, and manage clinical treatment protocols in hospitals.",
      interestW:{science:3, service:3, research:2}, skillW:{detail:3, empathy:3, curiosity:2}, streams:["Science"],
      colleges:["AIIMS New Delhi", "Christian Medical College (CMC Vellore)", "Govt Medical College Kottayam", "JIPMER Puducherry"],
      entrance:"NEET-UG (National Eligibility cum Entrance Test)",
      careers:[
        {title:"Physician / Surgeon", hot:true, desc:"Diagnose patient diseases and perform life-saving surgical treatments"},
        {title:"Super-Specialist Consultant", hot:true, desc:"Cardiology, Oncology, Neurology, and Pediatrics leadership"}
      ]},

    {id:"law", abbr:"Law & Legal Studies", name:"BA LLB / BBA LLB (Corporate & Cyber Law)",
      field:"society",
      eligibleGroups:["bio_math", "bio", "math", "commerce", "humanities"],
      eligibilitySource:"http://www.barcouncilofindia.org/about/legal-education/education-rules-2008/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{debate:3, lead:1},
      blurb:"Master the Constitution, criminal justice, corporate contracts, arbitration, and cyber law.",
      interestW:{speak:3, reading:3, biz:2}, skillW:{comm:3, logic:3, lead:2}, streams:["Humanities","Commerce","Science"],
      colleges:["National Law School of India (NLSIU Bangalore)", "NUALS (Kochi)", "ILS Law College (Pune)", "Govt Law College (GLC Ernakulam)"],
      entrance:"CLAT (Common Law Admission Test) / KLEE Kerala",
      careers:[
        {title:"Corporate Legal Counsel", hot:true, desc:"Draft and negotiate multi-crore commercial contracts for enterprises"},
        {title:"Cyber Law Specialist", hot:true, desc:"Defend companies in data breach litigation and digital privacy cases"}
      ]},

    {id:"uiux", abbr:"UI/UX Design", name:"B.Des — UI/UX Design & Product Innovation",
      field:"creative",
      eligibleGroups:["bio_math", "bio", "math", "commerce", "humanities"],
      eligibilitySource:"https://www.uceed.iitb.ac.in/2024/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{visual:3, code:1},
      blurb:"Design mobile app experiences, user interfaces, design systems, and digital interactive products.",
      interestW:{art:3, tech:2, media:2}, skillW:{creative:3, logic:2, curiosity:2}, streams:["Humanities","Science","Commerce"],
      colleges:["National Institute of Design (NID Ahmedabad)", "IDC School of Design (IIT Bombay)", "Srishti Manipal (Bangalore)", "MIT Institute of Design (Pune)"],
      entrance:"NID DAT / UCEED (IIT Design Entrance)",
      careers:[
        {title:"Product Designer (UI/UX)", hot:true, desc:"Architect user flows and visual design for apps used by millions"},
        {title:"Design Systems Architect", hot:true, desc:"Maintain component libraries and UX guidelines across tech teams"}
      ]},

    {id:"psych", abbr:"Psychology", name:"B.A / B.Sc Psychology & Behavioral Health",
      field:"society",
      eligibleGroups:["bio_math", "bio", "math", "commerce", "humanities"],
      eligibilitySource:"https://cap.mgu.ac.in/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{listen:3, debate:1, body:1},
      blurb:"Explore human cognition, child development, emotional therapy, and clinical mental healthcare.",
      interestW:{people:3, research:2, service:2, reading:2}, skillW:{empathy:3, comm:2, curiosity:2}, streams:["Humanities","Science","Commerce"],
      colleges:["Christ University (Bangalore)", "St. Teresa's College (Ernakulam)", "Fergusson College (Pune)", "NIMHANS (for post-grad clinical)"],
      entrance:"CUET / College Entrance & Interview",
      careers:[
        {title:"School / Adolescent Counselor", hot:true, desc:"Guide students through emotional, career, and social challenges"},
        {title:"Corporate Wellness Specialist", hot:true, desc:"Design mental health programs for employees in high-stress companies"}
      ]},

    {id:"biotech", abbr:"Biotechnology", name:"B.Sc Biotechnology & Genetic Science",
      field:"health",
      eligibleGroups:["bio_math", "bio"],
      eligibilitySource:"https://cap.mgu.ac.in/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{body:3, data:1},
      blurb:"Work at the frontier of biology: genetic engineering, vaccine synthesis, and microbial biotechnology.",
      interestW:{science:3, research:3, nature:2}, skillW:{detail:3, curiosity:3, logic:2}, streams:["Science"],
      colleges:["St. Xavier's College (Mumbai)", "Loyola College (Chennai)", "CUSAT Kochi", "Fergusson College (Pune)"],
      entrance:"CUSAT CAT / CUET / University Merit",
      careers:[
        {title:"Bio-Pharmaceutical Scientist", hot:true, desc:"Develop new therapeutic drugs and biological treatments"},
        {title:"Genetic Research Associate", hot:true, desc:"Analyze DNA sequencing for disease prevention"}
      ]},

    {id:"puresci", abbr:"Pure Sciences", name:"B.Sc Physics / Mathematics / Space Tech",
      field:"tech",
      eligibleGroups:["bio_math", "math"],
      eligibilitySource:"https://cap.mgu.ac.in/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{data:3, build:1},
      blurb:"Solve foundational mathematical theorems, quantum mechanics problems, and astronomical data models.",
      interestW:{science:3, numbers:3, research:3}, skillW:{logic:3, curiosity:3, detail:2}, streams:["Science"],
      colleges:["Indian Institute of Science (IISc Bangalore)", "IISER Thiruvananthapuram", "St. Stephen's College (Delhi)", "Loyola College (Chennai)"],
      entrance:"IISER Aptitude Test (IAT) / JEE Advanced / CUET",
      careers:[
        {title:"Quantitative Research Analyst", hot:true, desc:"Apply complex mathematical models to finance and physics"},
        {title:"Scientific Computing Specialist", hot:false, desc:"Simulate physics models and space trajectories using code"}
      ]},

    {id:"stats", abbr:"Statistics & Analytics", name:"B.Sc Statistics & Actuarial Science",
      field:"tech",
      eligibleGroups:["bio_math", "math", "commerce"],
      eligibilitySource:"https://cap.mgu.ac.in/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{data:3, code:1, money:1},
      blurb:"Master probability theory, statistical inference, financial actuarial tables, and big data analysis.",
      interestW:{numbers:3, research:3, tech:2}, skillW:{logic:3, detail:3, curiosity:2}, streams:["Science","Commerce"],
      colleges:["Indian Statistical Institute (ISI Kolkata/Bangalore)", "Hindu College (Delhi)", "Madras Christian College (MCC)", "St. Xavier's (Mumbai)"],
      entrance:"ISI Admission Test / CUET",
      careers:[
        {title:"Actuarial Analyst", hot:true, desc:"Calculate risk premiums and mathematical probabilities for global insurance"},
        {title:"Quantitative Trading Strategist", hot:true, desc:"Build mathematical models for algorithmic financial market trading"}
      ]},

    {id:"marine", abbr:"Merchant Navy", name:"B.Sc Nautical Science / Marine Engineering",
      field:"tech",
      eligibleGroups:["bio_math", "math"],
      eligibilitySource:"https://www.imu.edu.in/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{build:2, lead:2},
      blurb:"Command international cargo ships, oil tankers, and navigate global maritime routes.",
      interestW:{tech:2, science:2, numbers:2}, skillW:{lead:3, logic:2, detail:2}, streams:["Science"],
      colleges:["Indian Maritime University (IMU Kochi / Chennai)", "Tolani Maritime Institute (Pune)", "Anglo-Eastern Maritime Academy"],
      entrance:"IMU-CET (Indian Maritime University Entrance Test)",
      careers:[
        {title:"Deck Officer / Ship Captain", hot:true, desc:"Navigate and command ocean-going container vessels globally"},
        {title:"Marine Chief Engineer", hot:true, desc:"Maintain heavy marine diesel propulsion engines at sea"}
      ]},

    {id:"aviation", abbr:"Aviation & Logistics", name:"BBA in Aviation & Supply Chain Management",
      field:"business",
      eligibleGroups:["bio_math", "bio", "math", "commerce", "humanities"],
      eligibilitySource:"https://cap.mgu.ac.in/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{lead:2, money:2, build:1},
      blurb:"Direct airport terminal operations, international airline schedules, and global supply chain logistics.",
      interestW:{biz:2, people:2, tech:1}, skillW:{lead:2, bizsense:2, comm:2}, streams:["Commerce","Humanities","Science"],
      colleges:["UPES (Dehradun)", "Indian Institute of Logistics (Chennai)", "National Institute of Aviation (Kochi)", "Amity Aviation Academy"],
      entrance:"College Entrance Test / Direct 12th Merit",
      careers:[
        {title:"Airport Operations Officer", hot:true, desc:"Manage ground handling, passenger safety, and terminal logistics"},
        {title:"Global Supply Chain Lead", hot:true, desc:"Coordinate air and sea freight for international commerce"}
      ]},

    {id:"fashion", abbr:"Fashion Design", name:"B.Des — Fashion Design & Apparel Technology",
      field:"creative",
      eligibleGroups:["bio_math", "bio", "math", "commerce", "humanities"],
      eligibilitySource:"https://www.nift.ac.in/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{visual:3, money:1},
      blurb:"Create apparel collections, forecast fashion trends, and master garment construction and textile science.",
      interestW:{art:3, media:2, biz:2}, skillW:{creative:3, detail:2, bizsense:2}, streams:["Humanities","Commerce","Science"],
      colleges:["National Institute of Fashion Technology (NIFT Kannur / Delhi)", "Pearl Academy (Mumbai)", "Srishti (Bangalore)"],
      entrance:"NIFT Entrance Exam (CAT/GAT)",
      careers:[
        {title:"Fashion Apparel Designer", hot:true, desc:"Design apparel collections for export houses, brands, and couture labels"},
        {title:"Fashion Merchandiser & Buyer", hot:true, desc:"Select and purchase seasonal collections for retail chains"}
      ]},

    {id:"fintech", abbr:"FinTech Finance", name:"B.Com FinTech & International Finance (ACCA)",
      field:"business",
      eligibleGroups:["bio_math", "math", "commerce"],
      eligibilitySource:"https://cap.mgu.ac.in/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{money:3, data:2, code:1},
      blurb:"Combine corporate accounting with digital payments, blockchain assets, and automated financial modeling.",
      interestW:{numbers:3, biz:3, tech:2}, skillW:{logic:3, bizsense:3, detail:2}, streams:["Commerce","Science"],
      colleges:["St. Joseph's (Bangalore)", "Christ University", "Loyola College (Chennai)"],
      entrance:"College Entrance / MG University CAP",
      careers:[
        {title:"FinTech Risk Analyst", hot:true, desc:"Assess risk and fraud for digital banking and payment apps"},
        {title:"Investment Portfolio Manager", hot:true, desc:"Manage mutual funds, stocks, and algorithmic trading strategies"}
      ]},

    {id:"civilservices", abbr:"Public Policy & UPSC", name:"B.A Economics & Public Administration",
      field:"society",
      eligibleGroups:["bio_math", "bio", "math", "commerce", "humanities"],
      eligibilitySource:"https://cap.mgu.ac.in/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{debate:3, lead:2},
      blurb:"Prepare for Civil Services (UPSC/Kerala PSC), economic policy research, and public administration.",
      interestW:{reading:3, speak:2, service:2, people:2}, skillW:{comm:3, lead:2, logic:2}, streams:["Humanities","Commerce","Science"],
      colleges:["St. Stephen's College (Delhi)", "Loyola College (Chennai)", "Madras Christian College (MCC)", "Hindu College (Delhi)"],
      entrance:"CUET / University Merit",
      careers:[
        {title:"Civil Servant (IAS / IPS / IFS track)", hot:true, desc:"Lead government administration, districts, and foreign policy"},
        {title:"Policy Think Tank Researcher", hot:true, desc:"Analyze economic and social data to draft government policy recommendations"}
      ]},

    {id:"sports", abbr:"Sports Management", name:"BBA Sports Management & Entertainment",
      field:"business",
      eligibleGroups:["bio_math", "bio", "math", "commerce", "humanities"],
      eligibilitySource:"https://www.iismworld.com/school-of-sports-management/",
      eligibilityVerifiedOn:"2026-09-26",
      activityW:{lead:3, money:2},
      blurb:"Manage sports teams, stadium logistics, athletic sponsorship deals, and major tournament broadcasting.",
      interestW:{biz:3, people:2, service:1}, skillW:{lead:3, comm:2, bizsense:2}, streams:["Commerce","Humanities","Science"],
      colleges:["International Institute of Sports Management (IISM Mumbai)", "National Sports University (Imphal)", "Symbiosis (Pune)"],
      entrance:"SMAT / University Entrance",
      careers:[
        {title:"Sports Franchise Operations Lead", hot:true, desc:"Coordinate athlete logistics, venues, and team operations"},
        {title:"Sports Marketing & Sponsorship Manager", hot:true, desc:"Negotiate commercial brand endorsements and rights"}
      ]}
  ],
  SCENARIOS: [
    {q:"If you had 6 months to build anything on a high-end laptop, what's your dream project?",
      opts:[
        {text:"Build a full mobile app or web platform like Swiggy / Instagram from scratch", w:{bca:4, uiux:3}},
        {text:"Train a deep learning AI model that generates content, recognizes patterns, or automates decisions", w:{aiml:4, puresci:2, stats:2}},
        {text:"Set up an ethical hacking lab to uncover security holes, crack defenses, and stop hackers", w:{cyber:4, law:2}},
        {text:"Launch a tech-enabled online business or digital agency with a team", w:{bba:4, fintech:3, aviation:2}}
      ]},
    {q:"When you watch a blockbuster movie or Netflix series, which part makes you think 'I want to make that'?",
      opts:[
        {text:"The stunning 3D animation, CGI creatures, and mind-bending visual effects", w:{vfx:4, uiux:2}},
        {text:"The cinematography, camera angles, directing, and emotional storytelling", w:{vc:4, civilservices:1}},
        {text:"The UI design, graphic branding, typography, and poster artwork", w:{uiux:4, vc:2, fashion:2}},
        {text:"How the film was funded, marketed worldwide, and broke box office records", w:{bba:3, bcom:3, sports:2}}
      ]},
    {q:"You and your friends are opening a trendy cafe or startup in Kochi. Which role are you claiming?",
      opts:[
        {text:"Managing the brand, negotiating with suppliers, leading the staff, and expanding to new cities", w:{bba:4, bhm:3, aviation:2}},
        {text:"Managing all the accounts, profit margins, tax filing, investor books, and pricing strategies", w:{bcom:4, fintech:3, stats:2}},
        {text:"Designing the cafe's aesthetic, interior visuals, menu design, and social media reels", w:{vc:3, uiux:3, barch:2}},
        {text:"Building the online ordering app, loyalty algorithm, and point-of-sale software", w:{bca:3, aiml:3}}
      ]},
    {q:"You're awarded a ₹5 Lakh grant to run an impact project in your district. What problem do you solve?",
      opts:[
        {text:"Mental health counselling and rehabilitation support for struggling youth and families", w:{bsw:4, psych:4}},
        {text:"Nutritional health, clinical diet intervention, and fitness awareness in schools and hospitals", w:{nutr:4, med:3, bpharm:2, nursing:2, bpt:2}},
        {text:"Protecting elders and students from online financial fraud, identity theft, and cyber bullying", w:{cyber:4, law:3}},
        {text:"Teaching underprivileged kids practical computer programming and digital skills", w:{bca:3, bsw:2, aiml:1}}
      ]},
    {q:"Picture your ideal workday 5 years from now. Which desk or setting would you look forward to?",
      opts:[
        {text:"Dual monitors with dark mode code editors, terminal windows, or data models", w:{bca:3, aiml:3, cyber:3, stats:3, coreeng:2}},
        {text:"A design tablet with Premiere Pro / Maya / Blender rendering creative visual art", w:{vfx:3, vc:3, uiux:3, barch:2, fashion:2}},
        {text:"Meeting rooms, pitch decks, business negotiations, and corporate strategy", w:{bba:3, bcom:2, law:2, sports:2, aviation:2}},
        {text:"Hospital wards, clinics, ships, or community fieldwork — helping people directly", w:{med:3, nutr:3, nursing:3, bpt:3, bpharm:2, bsw:3, psych:3, marine:3, bhm:2}}
      ]},
    {q:"Fast forward 5 years: which professional identity sounds most exciting to you?",
      opts:[
        {text:"Software Engineer / AI Researcher / Cybersecurity Architect / Quantitative Analyst", w:{bca:3, aiml:3, cyber:3, stats:3, coreeng:2}},
        {text:"3D Animator / VFX Specialist / Visual Media Producer / Lead UI/UX Designer / Architect", w:{vfx:3, vc:3, uiux:3, barch:3, fashion:2}},
        {text:"Business Director / Startup Founder / Corporate Legal Counsel / Ship Captain / Sports Manager", w:{bba:3, bcom:3, fintech:3, law:2, marine:3, sports:2}},
        {text:"Clinical Dietitian / Doctor / Hospital Pharmacist / Physiotherapist / Civil Servant", w:{nutr:3, med:3, bpharm:3, nursing:3, bpt:3, bsw:3, psych:3, civilservices:3}}
      ]}
  ]
};

// Build fast lookup index maps
CATALOG.courses = {};
for (var _c = 0; _c < CATALOG.COURSES.length; _c++) {
  CATALOG.courses[CATALOG.COURSES[_c].id] = CATALOG.COURSES[_c];
}
CATALOG.interests = {};
for (var _i = 0; _i < CATALOG.INTERESTS.length; _i++) {
  CATALOG.interests[CATALOG.INTERESTS[_i].id] = CATALOG.INTERESTS[_i];
}
CATALOG.skills = {};
for (var _s = 0; _s < CATALOG.SKILLS.length; _s++) {
  CATALOG.skills[CATALOG.SKILLS[_s].id] = CATALOG.SKILLS[_s];
}
CATALOG.activities = {};
if (CATALOG.ACTIVITIES) {
  for (var _a = 0; _a < CATALOG.ACTIVITIES.length; _a++) {
    CATALOG.activities[CATALOG.ACTIVITIES[_a].id] = CATALOG.ACTIVITIES[_a];
  }
}
CATALOG.subjectGroups = {};
if (CATALOG.SUBJECT_GROUPS) {
  for (var _g = 0; _g < CATALOG.SUBJECT_GROUPS.length; _g++) {
    CATALOG.subjectGroups[CATALOG.SUBJECT_GROUPS[_g].id] = CATALOG.SUBJECT_GROUPS[_g];
  }
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = CATALOG;
}
