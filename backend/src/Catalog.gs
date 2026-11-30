/* Display words live in the English Text catalog; IDs, weights and sources stay here. */
var CatalogText = typeof module !== "undefined" && module.exports ? require("./school-text.js") : SchoolText;
var CATALOG = {
  "version": "2026-10-09.1",
  "QUIZ_VERSION": 2,
  "SUBJECT_GROUPS": [
    {
      "id": "bio_math",
      "label": CatalogText.t("catalog.SUBJECT_GROUPS.bio_math.label")
    },
    {
      "id": "bio",
      "label": CatalogText.t("catalog.SUBJECT_GROUPS.bio.label")
    },
    {
      "id": "math",
      "label": CatalogText.t("catalog.SUBJECT_GROUPS.math.label")
    },
    {
      "id": "commerce",
      "label": CatalogText.t("catalog.SUBJECT_GROUPS.commerce.label")
    },
    {
      "id": "humanities",
      "label": CatalogText.t("catalog.SUBJECT_GROUPS.humanities.label")
    }
  ],
  "ACTIVITY_SCALE": [
    {
      "v": 0,
      "label": CatalogText.t("catalog.ACTIVITY_SCALE.0.label")
    },
    {
      "v": 1,
      "label": CatalogText.t("catalog.ACTIVITY_SCALE.1.label")
    },
    {
      "v": 2,
      "label": CatalogText.t("catalog.ACTIVITY_SCALE.2.label")
    },
    {
      "v": 3,
      "label": CatalogText.t("catalog.ACTIVITY_SCALE.3.label")
    }
  ],
  "ACTIVITIES": [
    {
      "id": "code",
      "label": CatalogText.t("catalog.ACTIVITIES.code.label")
    },
    {
      "id": "data",
      "label": CatalogText.t("catalog.ACTIVITIES.data.label")
    },
    {
      "id": "body",
      "label": CatalogText.t("catalog.ACTIVITIES.body.label")
    },
    {
      "id": "care",
      "label": CatalogText.t("catalog.ACTIVITIES.care.label")
    },
    {
      "id": "listen",
      "label": CatalogText.t("catalog.ACTIVITIES.listen.label")
    },
    {
      "id": "visual",
      "label": CatalogText.t("catalog.ACTIVITIES.visual.label")
    },
    {
      "id": "lead",
      "label": CatalogText.t("catalog.ACTIVITIES.lead.label")
    },
    {
      "id": "money",
      "label": CatalogText.t("catalog.ACTIVITIES.money.label")
    },
    {
      "id": "debate",
      "label": CatalogText.t("catalog.ACTIVITIES.debate.label")
    },
    {
      "id": "build",
      "label": CatalogText.t("catalog.ACTIVITIES.build.label")
    },
    {
      "id": "b_body",
      "label": CatalogText.t("catalog.ACTIVITIES.b_body.label")
    },
    {
      "id": "b_care",
      "label": CatalogText.t("catalog.ACTIVITIES.b_care.label")
    },
    {
      "id": "b_people",
      "label": CatalogText.t("catalog.ACTIVITIES.b_people.label")
    },
    {
      "id": "b_fitness",
      "label": CatalogText.t("catalog.ACTIVITIES.b_fitness.label")
    },
    {
      "id": "b_food",
      "label": CatalogText.t("catalog.ACTIVITIES.b_food.label")
    },
    {
      "id": "b_lab",
      "label": CatalogText.t("catalog.ACTIVITIES.b_lab.label")
    },
    {
      "id": "b_digital",
      "label": CatalogText.t("catalog.ACTIVITIES.b_digital.label")
    },
    {
      "id": "b_design",
      "label": CatalogText.t("catalog.ACTIVITIES.b_design.label")
    },
    {
      "id": "b_business",
      "label": CatalogText.t("catalog.ACTIVITIES.b_business.label")
    },
    {
      "id": "b_society",
      "label": CatalogText.t("catalog.ACTIVITIES.b_society.label")
    },
    {
      "id": "m_code",
      "label": CatalogText.t("catalog.ACTIVITIES.m_code.label")
    },
    {
      "id": "m_maths",
      "label": CatalogText.t("catalog.ACTIVITIES.m_maths.label")
    },
    {
      "id": "m_design",
      "label": CatalogText.t("catalog.ACTIVITIES.m_design.label")
    },
    {
      "id": "m_security",
      "label": CatalogText.t("catalog.ACTIVITIES.m_security.label")
    },
    {
      "id": "m_machines",
      "label": CatalogText.t("catalog.ACTIVITIES.m_machines.label")
    },
    {
      "id": "m_money",
      "label": CatalogText.t("catalog.ACTIVITIES.m_money.label")
    },
    {
      "id": "m_travel",
      "label": CatalogText.t("catalog.ACTIVITIES.m_travel.label")
    },
    {
      "id": "m_chem",
      "label": CatalogText.t("catalog.ACTIVITIES.m_chem.label")
    },
    {
      "id": "m_people",
      "label": CatalogText.t("catalog.ACTIVITIES.m_people.label")
    },
    {
      "id": "m_runbiz",
      "label": CatalogText.t("catalog.ACTIVITIES.m_runbiz.label")
    },
    {
      "id": "c_code",
      "label": CatalogText.t("catalog.ACTIVITIES.c_code.label")
    },
    {
      "id": "c_numbers",
      "label": CatalogText.t("catalog.ACTIVITIES.c_numbers.label")
    },
    {
      "id": "c_markets",
      "label": CatalogText.t("catalog.ACTIVITIES.c_markets.label")
    },
    {
      "id": "c_accounts",
      "label": CatalogText.t("catalog.ACTIVITIES.c_accounts.label")
    },
    {
      "id": "c_runbiz",
      "label": CatalogText.t("catalog.ACTIVITIES.c_runbiz.label")
    },
    {
      "id": "c_sell",
      "label": CatalogText.t("catalog.ACTIVITIES.c_sell.label")
    },
    {
      "id": "c_host",
      "label": CatalogText.t("catalog.ACTIVITIES.c_host.label")
    },
    {
      "id": "c_design",
      "label": CatalogText.t("catalog.ACTIVITIES.c_design.label")
    },
    {
      "id": "c_listen",
      "label": CatalogText.t("catalog.ACTIVITIES.c_listen.label")
    },
    {
      "id": "c_society",
      "label": CatalogText.t("catalog.ACTIVITIES.c_society.label")
    },
    {
      "id": "h_draw",
      "label": CatalogText.t("catalog.ACTIVITIES.h_draw.label")
    },
    {
      "id": "h_film",
      "label": CatalogText.t("catalog.ACTIVITIES.h_film.label")
    },
    {
      "id": "h_mind",
      "label": CatalogText.t("catalog.ACTIVITIES.h_mind.label")
    },
    {
      "id": "h_style",
      "label": CatalogText.t("catalog.ACTIVITIES.h_style.label")
    },
    {
      "id": "h_help",
      "label": CatalogText.t("catalog.ACTIVITIES.h_help.label")
    },
    {
      "id": "h_debate",
      "label": CatalogText.t("catalog.ACTIVITIES.h_debate.label")
    },
    {
      "id": "h_news",
      "label": CatalogText.t("catalog.ACTIVITIES.h_news.label")
    },
    {
      "id": "h_host",
      "label": CatalogText.t("catalog.ACTIVITIES.h_host.label")
    },
    {
      "id": "h_runbiz",
      "label": CatalogText.t("catalog.ACTIVITIES.h_runbiz.label")
    },
    {
      "id": "h_accounts",
      "label": CatalogText.t("catalog.ACTIVITIES.h_accounts.label")
    }
  ],
  "FIELD_PICKER": {
    "question": CatalogText.t("catalog.FIELD_PICKER.question"),
    "options": [
      {
        "id": "tech",
        "text": CatalogText.t("catalog.FIELD_PICKER.options.tech.text")
      },
      {
        "id": "health",
        "text": CatalogText.t("catalog.FIELD_PICKER.options.health.text")
      },
      {
        "id": "creative",
        "text": CatalogText.t("catalog.FIELD_PICKER.options.creative.text")
      },
      {
        "id": "business",
        "text": CatalogText.t("catalog.FIELD_PICKER.options.business.text")
      },
      {
        "id": "society",
        "text": CatalogText.t("catalog.FIELD_PICKER.options.society.text")
      }
    ]
  },
  "TIEBREAKERS": {
    "health": [
      {
        "id": "H1",
        "question": CatalogText.t("catalog.TIEBREAKERS.health.H1.question"),
        "options": [
          {
            "id": "H1_med",
            "text": CatalogText.t("catalog.TIEBREAKERS.health.H1.options.H1_med.text"),
            "w": {
              "med": 3
            }
          },
          {
            "id": "H1_nursing",
            "text": CatalogText.t("catalog.TIEBREAKERS.health.H1.options.H1_nursing.text"),
            "w": {
              "nursing": 3
            }
          },
          {
            "id": "H1_bpt",
            "text": CatalogText.t("catalog.TIEBREAKERS.health.H1.options.H1_bpt.text"),
            "w": {
              "bpt": 3
            }
          },
          {
            "id": "H1_nutr",
            "text": CatalogText.t("catalog.TIEBREAKERS.health.H1.options.H1_nutr.text"),
            "w": {
              "nutr": 3
            }
          },
          {
            "id": "H1_bpharm",
            "text": CatalogText.t("catalog.TIEBREAKERS.health.H1.options.H1_bpharm.text"),
            "w": {
              "bpharm": 3
            }
          },
          {
            "id": "H1_biotech",
            "text": CatalogText.t("catalog.TIEBREAKERS.health.H1.options.H1_biotech.text"),
            "w": {
              "biotech": 3
            }
          }
        ]
      },
      {
        "id": "H2",
        "question": CatalogText.t("catalog.TIEBREAKERS.health.H2.question"),
        "options": [
          {
            "id": "H2_hospital",
            "text": CatalogText.t("catalog.TIEBREAKERS.health.H2.options.H2_hospital.text"),
            "w": {
              "med": 2,
              "nursing": 2,
              "bpt": 1
            }
          },
          {
            "id": "H2_clinic",
            "text": CatalogText.t("catalog.TIEBREAKERS.health.H2.options.H2_clinic.text"),
            "w": {
              "nutr": 2,
              "bpharm": 1,
              "biotech": 1,
              "bpt": 1
            }
          },
          {
            "id": "H2_avoid",
            "text": CatalogText.t("catalog.TIEBREAKERS.health.H2.options.H2_avoid.text"),
            "w": {
              "bpharm": 2,
              "biotech": 2,
              "nutr": 1
            }
          }
        ]
      }
    ],
    "tech": [
      {
        "id": "T1",
        "question": CatalogText.t("catalog.TIEBREAKERS.tech.T1.question"),
        "options": [
          {
            "id": "T1_bca",
            "text": CatalogText.t("catalog.TIEBREAKERS.tech.T1.options.T1_bca.text"),
            "w": {
              "bca": 3
            }
          },
          {
            "id": "T1_aiml",
            "text": CatalogText.t("catalog.TIEBREAKERS.tech.T1.options.T1_aiml.text"),
            "w": {
              "aiml": 3
            }
          },
          {
            "id": "T1_cyber",
            "text": CatalogText.t("catalog.TIEBREAKERS.tech.T1.options.T1_cyber.text"),
            "w": {
              "cyber": 3
            }
          },
          {
            "id": "T1_coreeng",
            "text": CatalogText.t("catalog.TIEBREAKERS.tech.T1.options.T1_coreeng.text"),
            "w": {
              "coreeng": 3
            }
          },
          {
            "id": "T1_stats",
            "text": CatalogText.t("catalog.TIEBREAKERS.tech.T1.options.T1_stats.text"),
            "w": {
              "stats": 3
            }
          },
          {
            "id": "T1_puresci",
            "text": CatalogText.t("catalog.TIEBREAKERS.tech.T1.options.T1_puresci.text"),
            "w": {
              "puresci": 3
            }
          },
          {
            "id": "T1_marine",
            "text": CatalogText.t("catalog.TIEBREAKERS.tech.T1.options.T1_marine.text"),
            "w": {
              "marine": 3
            }
          }
        ]
      },
      {
        "id": "T2",
        "question": CatalogText.t("catalog.TIEBREAKERS.tech.T2.question"),
        "options": [
          {
            "id": "T2_desk",
            "text": CatalogText.t("catalog.TIEBREAKERS.tech.T2.options.T2_desk.text"),
            "w": {
              "bca": 2,
              "aiml": 1,
              "cyber": 1
            }
          },
          {
            "id": "T2_workshop",
            "text": CatalogText.t("catalog.TIEBREAKERS.tech.T2.options.T2_workshop.text"),
            "w": {
              "coreeng": 2,
              "marine": 1
            }
          },
          {
            "id": "T2_data",
            "text": CatalogText.t("catalog.TIEBREAKERS.tech.T2.options.T2_data.text"),
            "w": {
              "aiml": 2,
              "stats": 2,
              "puresci": 2
            }
          },
          {
            "id": "T2_move",
            "text": CatalogText.t("catalog.TIEBREAKERS.tech.T2.options.T2_move.text"),
            "w": {
              "marine": 3,
              "coreeng": 1
            }
          }
        ]
      }
    ],
    "creative": [
      {
        "id": "C1",
        "question": CatalogText.t("catalog.TIEBREAKERS.creative.C1.question"),
        "options": [
          {
            "id": "C1_vfx",
            "text": CatalogText.t("catalog.TIEBREAKERS.creative.C1.options.C1_vfx.text"),
            "w": {
              "vfx": 3
            }
          },
          {
            "id": "C1_vc",
            "text": CatalogText.t("catalog.TIEBREAKERS.creative.C1.options.C1_vc.text"),
            "w": {
              "vc": 3
            }
          },
          {
            "id": "C1_uiux",
            "text": CatalogText.t("catalog.TIEBREAKERS.creative.C1.options.C1_uiux.text"),
            "w": {
              "uiux": 3
            }
          },
          {
            "id": "C1_barch",
            "text": CatalogText.t("catalog.TIEBREAKERS.creative.C1.options.C1_barch.text"),
            "w": {
              "barch": 3
            }
          },
          {
            "id": "C1_fashion",
            "text": CatalogText.t("catalog.TIEBREAKERS.creative.C1.options.C1_fashion.text"),
            "w": {
              "fashion": 3
            }
          }
        ]
      },
      {
        "id": "C2",
        "question": CatalogText.t("catalog.TIEBREAKERS.creative.C2.question"),
        "options": [
          {
            "id": "C2_story",
            "text": CatalogText.t("catalog.TIEBREAKERS.creative.C2.options.C2_story.text"),
            "w": {
              "vc": 2,
              "vfx": 1
            }
          },
          {
            "id": "C2_useful",
            "text": CatalogText.t("catalog.TIEBREAKERS.creative.C2.options.C2_useful.text"),
            "w": {
              "uiux": 2,
              "barch": 1
            }
          },
          {
            "id": "C2_beautiful",
            "text": CatalogText.t("catalog.TIEBREAKERS.creative.C2.options.C2_beautiful.text"),
            "w": {
              "fashion": 2,
              "barch": 2
            }
          },
          {
            "id": "C2_craft",
            "text": CatalogText.t("catalog.TIEBREAKERS.creative.C2.options.C2_craft.text"),
            "w": {
              "vfx": 2,
              "uiux": 1
            }
          }
        ]
      }
    ],
    "business": [
      {
        "id": "B1",
        "question": CatalogText.t("catalog.TIEBREAKERS.business.B1.question"),
        "options": [
          {
            "id": "B1_bba",
            "text": CatalogText.t("catalog.TIEBREAKERS.business.B1.options.B1_bba.text"),
            "w": {
              "bba": 3
            }
          },
          {
            "id": "B1_bcom",
            "text": CatalogText.t("catalog.TIEBREAKERS.business.B1.options.B1_bcom.text"),
            "w": {
              "bcom": 3
            }
          },
          {
            "id": "B1_fintech",
            "text": CatalogText.t("catalog.TIEBREAKERS.business.B1.options.B1_fintech.text"),
            "w": {
              "fintech": 3
            }
          },
          {
            "id": "B1_bhm",
            "text": CatalogText.t("catalog.TIEBREAKERS.business.B1.options.B1_bhm.text"),
            "w": {
              "bhm": 3
            }
          },
          {
            "id": "B1_aviation",
            "text": CatalogText.t("catalog.TIEBREAKERS.business.B1.options.B1_aviation.text"),
            "w": {
              "aviation": 3
            }
          },
          {
            "id": "B1_sports",
            "text": CatalogText.t("catalog.TIEBREAKERS.business.B1.options.B1_sports.text"),
            "w": {
              "sports": 3
            }
          }
        ]
      },
      {
        "id": "B2",
        "question": CatalogText.t("catalog.TIEBREAKERS.business.B2.question"),
        "options": [
          {
            "id": "B2_meetings",
            "text": CatalogText.t("catalog.TIEBREAKERS.business.B2.options.B2_meetings.text"),
            "w": {
              "bba": 2,
              "sports": 1,
              "aviation": 1
            }
          },
          {
            "id": "B2_spreadsheets",
            "text": CatalogText.t("catalog.TIEBREAKERS.business.B2.options.B2_spreadsheets.text"),
            "w": {
              "bcom": 2,
              "fintech": 2
            }
          },
          {
            "id": "B2_hospitality",
            "text": CatalogText.t("catalog.TIEBREAKERS.business.B2.options.B2_hospitality.text"),
            "w": {
              "bhm": 2,
              "aviation": 1,
              "sports": 1
            }
          },
          {
            "id": "B2_stadium",
            "text": CatalogText.t("catalog.TIEBREAKERS.business.B2.options.B2_stadium.text"),
            "w": {
              "sports": 2,
              "aviation": 2
            }
          }
        ]
      }
    ],
    "society": [
      {
        "id": "S1",
        "question": CatalogText.t("catalog.TIEBREAKERS.society.S1.question"),
        "options": [
          {
            "id": "S1_psych",
            "text": CatalogText.t("catalog.TIEBREAKERS.society.S1.options.S1_psych.text"),
            "w": {
              "psych": 3
            }
          },
          {
            "id": "S1_bsw",
            "text": CatalogText.t("catalog.TIEBREAKERS.society.S1.options.S1_bsw.text"),
            "w": {
              "bsw": 3
            }
          },
          {
            "id": "S1_law",
            "text": CatalogText.t("catalog.TIEBREAKERS.society.S1.options.S1_law.text"),
            "w": {
              "law": 3
            }
          },
          {
            "id": "S1_civilservices",
            "text": CatalogText.t("catalog.TIEBREAKERS.society.S1.options.S1_civilservices.text"),
            "w": {
              "civilservices": 3
            }
          }
        ]
      },
      {
        "id": "S2",
        "question": CatalogText.t("catalog.TIEBREAKERS.society.S2.question"),
        "options": [
          {
            "id": "S2_conversations",
            "text": CatalogText.t("catalog.TIEBREAKERS.society.S2.options.S2_conversations.text"),
            "w": {
              "psych": 2,
              "bsw": 1
            }
          },
          {
            "id": "S2_community",
            "text": CatalogText.t("catalog.TIEBREAKERS.society.S2.options.S2_community.text"),
            "w": {
              "bsw": 2,
              "civilservices": 1
            }
          },
          {
            "id": "S2_arguing",
            "text": CatalogText.t("catalog.TIEBREAKERS.society.S2.options.S2_arguing.text"),
            "w": {
              "law": 2,
              "civilservices": 1
            }
          },
          {
            "id": "S2_data",
            "text": CatalogText.t("catalog.TIEBREAKERS.society.S2.options.S2_data.text"),
            "w": {
              "civilservices": 2,
              "psych": 1
            }
          }
        ]
      }
    ]
  },
  "SCORING": {
    "W1": 0.6,
    "SECOND_FIELD_MARGIN": 0.1,
    "AMBIGUITY_SPREAD": 5
  },
  "COURSES": [
    {
      "id": "aiml",
      "abbr": CatalogText.t("catalog.COURSES.aiml.abbr"),
      "name": CatalogText.t("catalog.COURSES.aiml.name"),
      "field": "tech",
      "eligibleGroups": [
        "bio_math",
        "math"
      ],
      "requiresMaths": true,
      "eligibilitySource": "https://www.aicte-india.org/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "code": 3,
        "data": 3,
        "m_code": 3,
        "m_maths": 2
      },
      "blurb": CatalogText.t("catalog.COURSES.aiml.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.aiml.colleges.0"),
        CatalogText.t("catalog.COURSES.aiml.colleges.1"),
        CatalogText.t("catalog.COURSES.aiml.colleges.2")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.aiml.collegeLinks.0.name"),
          "url": "https://nitc.ac.in/admissions-ug",
          "source": "https://nitc.ac.in/admissions-ug",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.aiml.collegeLinks.1.name"),
          "url": "https://www.mec.ac.in/admissions",
          "source": "https://www.mec.ac.in/admissions",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.aiml.entrance"),
      "careers": [
        {
          "title": "Machine Learning Engineer",
          "hot": true,
          "desc": "Train predictive neural networks and computer vision systems"
        },
        {
          "title": "Data Scientist",
          "hot": true,
          "desc": "Extract high-value business insights from massive enterprise datasets"
        },
        {
          "title": "MLOps Specialist",
          "hot": true,
          "desc": "Deploy and monitor AI models in high-scale cloud production"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.aiml.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.aiml.workDay"),
      "profileSource": "https://www.aicte-india.org/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "cyber",
      "subjectEligibility": {
        "routes": [
          [
            "maths"
          ]
        ],
        "source": "https://cap.mgu.ac.in/collegeinfo/eligibility.jsp",
        "verifiedOn": "2026-10-29",
        "notes": "MGU BSc Cyber Forensics only: Maths and any three science subjects including Maths. Medium confidence; ambiguous Maths wording, cycle unconfirmed. Not every Cyber Security programme.",
        "minimumScienceSubjects": 3
      },
      "abbr": CatalogText.t("catalog.COURSES.cyber.abbr"),
      "name": CatalogText.t("catalog.COURSES.cyber.name"),
      "field": "tech",
      "eligibleGroups": [
        "bio_math",
        "bio",
        "math"
      ],
      "eligibilitySource": "https://cap.mgu.ac.in/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "code": 3,
        "data": 1,
        "debate": 1,
        "build": 1,
        "b_lab": 2,
        "b_digital": 3,
        "m_code": 2,
        "m_security": 3
      },
      "blurb": CatalogText.t("catalog.COURSES.cyber.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.cyber.colleges.0"),
        CatalogText.t("catalog.COURSES.cyber.colleges.1"),
        CatalogText.t("catalog.COURSES.cyber.colleges.2")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.cyber.collegeLinks.0.name"),
          "url": "https://www.nfsu.ac.in/",
          "source": "https://www.nfsu.ac.in/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.cyber.collegeLinks.1.name"),
          "url": "https://www.amrita.edu/academics/?dgr=undergraduate",
          "source": "https://www.amrita.edu/academics/?dgr=undergraduate",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.cyber.entrance"),
      "careers": [
        {
          "title": "Cyber Forensic Investigator",
          "hot": true,
          "desc": "Recover encrypted evidence and trace malicious hacker attacks"
        },
        {
          "title": "SOC Security Analyst",
          "hot": true,
          "desc": "Defend corporate networks against live intrusions in real-time"
        },
        {
          "title": "Ethical Hacker",
          "hot": true,
          "desc": "Get paid to penetrate systems and discover critical vulnerabilities"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.cyber.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.cyber.workDay"),
      "profileSource": "https://cap.mgu.ac.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "bca",
      "subjectEligibility": {
        "routes": [
          [
            "maths"
          ],
          [
            "computer_science"
          ],
          [
            "computer_applications"
          ],
          [
            "accountancy"
          ],
          [
            "statistics"
          ]
        ],
        "source": "https://cap.mgu.ac.in/collegeinfo/eligibility.jsp",
        "verifiedOn": "2026-10-29",
        "notes": "MGU accepts CS, Maths, Statistics or Accountancy; Kerala also accepts Computer Applications. Plain Commerce uses MGU Accountancy route only. MGU cycle unconfirmed."
      },
      "abbr": CatalogText.t("catalog.COURSES.bca.abbr"),
      "name": CatalogText.t("catalog.COURSES.bca.name"),
      "field": "tech",
      "eligibleGroups": [
        "bio_math",
        "math",
        "commerce"
      ],
      "eligibilitySource": "https://cap.mgu.ac.in/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "code": 3,
        "data": 1,
        "visual": 1,
        "m_code": 3,
        "m_design": 2,
        "c_code": 3,
        "c_numbers": 2
      },
      "blurb": CatalogText.t("catalog.COURSES.bca.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.bca.colleges.0"),
        CatalogText.t("catalog.COURSES.bca.colleges.1"),
        CatalogText.t("catalog.COURSES.bca.colleges.2")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.bca.collegeLinks.0.name"),
          "url": "https://christuniversity.in/",
          "source": "https://christuniversity.in/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.bca.collegeLinks.1.name"),
          "url": "https://www.loyolacollege.edu/admission/courses-offered",
          "source": "https://www.loyolacollege.edu/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.bca.collegeLinks.2.name"),
          "url": "https://www.sju.edu.in/admissions/all-programmes.php",
          "source": "https://www.sju.edu.in/admissions/all-programmes.php",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.bca.entrance"),
      "careers": [
        {
          "title": "Full-Stack Web Developer",
          "hot": true,
          "desc": "Build scalable modern web applications from frontend to database"
        },
        {
          "title": "Cloud Solutions Engineer",
          "hot": true,
          "desc": "Architect enterprise systems on AWS, Azure, and Google Cloud"
        },
        {
          "title": "Mobile App Developer",
          "hot": false,
          "desc": "Build native iOS and Android apps used by millions"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.bca.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.bca.workDay"),
      "profileSource": "https://cap.mgu.ac.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "vfx",
      "abbr": CatalogText.t("catalog.COURSES.vfx.abbr"),
      "name": CatalogText.t("catalog.COURSES.vfx.name"),
      "field": "creative",
      "eligibleGroups": [
        "bio_math",
        "bio",
        "math",
        "commerce",
        "humanities"
      ],
      "eligibilitySource": "https://cap.mgu.ac.in/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "visual": 3,
        "code": 1,
        "b_digital": 2,
        "b_design": 3,
        "m_code": 2,
        "m_design": 3,
        "c_code": 2,
        "c_design": 3,
        "h_draw": 3,
        "h_film": 2
      },
      "blurb": CatalogText.t("catalog.COURSES.vfx.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.vfx.colleges.0"),
        CatalogText.t("catalog.COURSES.vfx.colleges.1"),
        CatalogText.t("catalog.COURSES.vfx.colleges.2")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.vfx.collegeLinks.0.name"),
          "url": "https://www.nid.edu/academics/programmes.html",
          "source": "https://www.nid.edu/academics/programmes.html",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.vfx.collegeLinks.1.name"),
          "url": "https://www.whistlingwoods.net/programmes/",
          "source": "https://www.whistlingwoods.net/programmes/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.vfx.collegeLinks.2.name"),
          "url": "https://srishtimanipalinstitute.in/academics-overview/programs-courses/",
          "source": "https://srishtimanipalinstitute.in/academics-overview/programs-courses/",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.vfx.entrance"),
      "careers": [
        {
          "title": "3D Character Animator",
          "hot": true,
          "desc": "Animate characters for global feature films and AAA games"
        },
        {
          "title": "VFX Compositor",
          "hot": true,
          "desc": "Seamlessly integrate CGI explosions and fantasy environments into live action"
        },
        {
          "title": "Game Environment Artist",
          "hot": true,
          "desc": "Design interactive 3D worlds for PC, console, and mobile gaming"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.vfx.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.vfx.workDay"),
      "profileSource": "https://cap.mgu.ac.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "vc",
      "abbr": CatalogText.t("catalog.COURSES.vc.abbr"),
      "name": CatalogText.t("catalog.COURSES.vc.name"),
      "field": "creative",
      "eligibleGroups": [
        "bio_math",
        "bio",
        "math",
        "commerce",
        "humanities"
      ],
      "eligibilitySource": "https://cap.mgu.ac.in/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "visual": 3,
        "debate": 1,
        "lead": 1,
        "b_people": 2,
        "b_design": 3,
        "m_design": 3,
        "m_people": 2,
        "c_sell": 2,
        "c_design": 3,
        "h_draw": 2,
        "h_film": 3
      },
      "blurb": CatalogText.t("catalog.COURSES.vc.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.vc.colleges.0"),
        CatalogText.t("catalog.COURSES.vc.colleges.1"),
        CatalogText.t("catalog.COURSES.vc.colleges.2")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.vc.collegeLinks.0.name"),
          "url": "https://www.loyolacollege.edu/admission/courses-offered",
          "source": "https://www.loyolacollege.edu/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.vc.collegeLinks.1.name"),
          "url": "https://xaviers.ac/admissions",
          "source": "https://xaviers.ac/admissions",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.vc.collegeLinks.2.name"),
          "url": "https://mcc.edu.in/",
          "source": "https://mcc.edu.in/",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.vc.entrance"),
      "careers": [
        {
          "title": "UI/UX Designer",
          "hot": true,
          "desc": "Design intuitive app interfaces and user journeys for tech giants"
        },
        {
          "title": "Cinematographer / Director",
          "hot": true,
          "desc": "Direct narrative films, OTT series, and commercial brand ads"
        },
        {
          "title": "Creative Content Producer",
          "hot": true,
          "desc": "Lead high-growth digital media channels and corporate campaigns"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.vc.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.vc.workDay"),
      "profileSource": "https://cap.mgu.ac.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "bba",
      "abbr": CatalogText.t("catalog.COURSES.bba.abbr"),
      "name": CatalogText.t("catalog.COURSES.bba.name"),
      "field": "business",
      "eligibleGroups": [
        "bio_math",
        "bio",
        "math",
        "commerce",
        "humanities"
      ],
      "eligibilitySource": "https://cap.mgu.ac.in/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "money": 3,
        "lead": 3,
        "b_people": 2,
        "b_business": 3,
        "m_money": 2,
        "m_runbiz": 3,
        "c_runbiz": 3,
        "c_sell": 2,
        "h_runbiz": 3,
        "h_accounts": 2
      },
      "blurb": CatalogText.t("catalog.COURSES.bba.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.bba.colleges.0"),
        CatalogText.t("catalog.COURSES.bba.colleges.1"),
        CatalogText.t("catalog.COURSES.bba.colleges.2")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.bba.collegeLinks.0.name"),
          "url": "https://www.iimidr.ac.in/",
          "source": "https://www.iimidr.ac.in/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.bba.collegeLinks.1.name"),
          "url": "https://sscbs.du.ac.in/",
          "source": "https://sscbs.du.ac.in/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.bba.collegeLinks.2.name"),
          "url": "https://christuniversity.in/",
          "source": "https://christuniversity.in/",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.bba.entrance"),
      "careers": [
        {
          "title": "Product Operations Manager",
          "hot": true,
          "desc": "Oversee execution and growth in high-growth companies"
        },
        {
          "title": "Startup Founder / Entrepreneur",
          "hot": true,
          "desc": "Build, fund, and scale your own commercial venture"
        },
        {
          "title": "Management Consultant",
          "hot": false,
          "desc": "Advise corporations on efficiency, expansion, and strategy"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.bba.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.bba.workDay"),
      "profileSource": "https://cap.mgu.ac.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "bcom",
      "abbr": CatalogText.t("catalog.COURSES.bcom.abbr"),
      "name": CatalogText.t("catalog.COURSES.bcom.name"),
      "field": "business",
      "eligibleGroups": [
        "bio_math",
        "bio",
        "math",
        "commerce",
        "humanities"
      ],
      "eligibilitySource": "https://cap.mgu.ac.in/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "money": 3,
        "data": 2,
        "b_business": 3,
        "m_maths": 2,
        "m_money": 3,
        "c_numbers": 2,
        "c_accounts": 3,
        "h_runbiz": 2,
        "h_accounts": 3
      },
      "blurb": CatalogText.t("catalog.COURSES.bcom.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.bcom.colleges.0"),
        CatalogText.t("catalog.COURSES.bcom.colleges.1"),
        CatalogText.t("catalog.COURSES.bcom.colleges.2")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.bcom.collegeLinks.0.name"),
          "url": "https://www.srcc.edu/",
          "source": "https://www.srcc.edu/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.bcom.collegeLinks.1.name"),
          "url": "https://www.shcollege.ac.in/ug-admissions/",
          "source": "https://www.shcollege.ac.in/ug-admissions/",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.bcom.entrance"),
      "careers": [
        {
          "title": "Financial Analyst",
          "hot": true,
          "desc": "Model company valuations and analyze stock portfolio investments"
        },
        {
          "title": "Chartered Accountant (CA/ACCA)",
          "hot": true,
          "desc": "Top tier auditing, financial controllership, and CFO pathways"
        },
        {
          "title": "Corporate Tax Consultant",
          "hot": false,
          "desc": "Guide multinational corporations through complex tax regulations"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.bcom.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.bcom.workDay"),
      "profileSource": "https://cap.mgu.ac.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "bsw",
      "abbr": CatalogText.t("catalog.COURSES.bsw.abbr"),
      "name": CatalogText.t("catalog.COURSES.bsw.name"),
      "field": "society",
      "eligibleGroups": [
        "bio_math",
        "bio",
        "math",
        "commerce",
        "humanities"
      ],
      "eligibilitySource": "https://cap.mgu.ac.in/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "listen": 3,
        "care": 1,
        "lead": 1,
        "debate": 1,
        "b_care": 2,
        "b_people": 3,
        "m_people": 3,
        "c_listen": 3,
        "c_society": 2,
        "h_mind": 2,
        "h_help": 3
      },
      "blurb": CatalogText.t("catalog.COURSES.bsw.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.bsw.colleges.0"),
        CatalogText.t("catalog.COURSES.bsw.colleges.1"),
        CatalogText.t("catalog.COURSES.bsw.colleges.2")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.bsw.collegeLinks.0.name"),
          "url": "https://tiss.ac.in/",
          "source": "https://tiss.ac.in/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.bsw.collegeLinks.1.name"),
          "url": "https://rajagiri.edu/",
          "source": "https://rajagiri.edu/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.bsw.collegeLinks.2.name"),
          "url": "https://mssw.in/admissions",
          "source": "https://mssw.in/admissions",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.bsw.entrance"),
      "careers": [
        {
          "title": "Mental Health Counselor",
          "hot": true,
          "desc": "Help youth and families manage anxiety, depression, and trauma"
        },
        {
          "title": "Corporate CSR Specialist",
          "hot": true,
          "desc": "Manage multi-crore corporate social responsibility foundations"
        },
        {
          "title": "NGO Project Director",
          "hot": false,
          "desc": "Lead humanitarian operations for UNICEF, Red Cross, or local initiatives"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.bsw.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.bsw.workDay"),
      "profileSource": "https://cap.mgu.ac.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "nutr",
      "abbr": CatalogText.t("catalog.COURSES.nutr.abbr"),
      "name": CatalogText.t("catalog.COURSES.nutr.name"),
      "field": "health",
      "eligibleGroups": [
        "bio_math",
        "bio"
      ],
      "eligibilitySource": "https://cap.mgu.ac.in/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "body": 3,
        "care": 1,
        "listen": 1,
        "b_body": 2,
        "b_food": 3
      },
      "blurb": CatalogText.t("catalog.COURSES.nutr.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.nutr.colleges.0"),
        CatalogText.t("catalog.COURSES.nutr.colleges.1"),
        CatalogText.t("catalog.COURSES.nutr.colleges.2")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.nutr.collegeLinks.0.name"),
          "url": "https://sndt.ac.in/",
          "source": "https://sndt.ac.in/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.nutr.collegeLinks.1.name"),
          "url": "https://www.cmch-vellore.edu/",
          "source": "https://www.cmch-vellore.edu/wp-content/uploads/sites/14/2026/03/CMC-Vellore-Admission-Notice-2026-revised-13-03-2026.pdf",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.nutr.entrance"),
      "careers": [
        {
          "title": "Hospital Clinical Dietitian",
          "hot": true,
          "desc": "Prescribe precision therapeutic diets for ICU, cancer, and cardiac patients"
        },
        {
          "title": "Sports Nutritionist",
          "hot": true,
          "desc": "Optimize performance and recovery for national athletes and teams"
        },
        {
          "title": "Lifestyle & Wellness Coach",
          "hot": true,
          "desc": "Counsel clients on reversing diabetes, obesity, and gut disorders"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.nutr.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.nutr.workDay"),
      "profileSource": "https://cap.mgu.ac.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "bpharm",
      "subjectEligibility": {
        "routes": [
          [
            "physics",
            "chemistry",
            "biology"
          ],
          [
            "physics",
            "chemistry",
            "maths"
          ]
        ],
        "source": "https://www.cee.kerala.gov.in/keam2026/pdf/Prospectus.pdf",
        "verifiedOn": "2026-10-29",
        "notes": "CEE B.Pharm: Physics, Chemistry and Biology or Maths. English, marks and other conditions still apply; subject selection does not guarantee admission."
      },
      "abbr": CatalogText.t("catalog.COURSES.bpharm.abbr"),
      "name": CatalogText.t("catalog.COURSES.bpharm.name"),
      "field": "health",
      "eligibleGroups": [
        "bio_math",
        "bio",
        "math"
      ],
      "eligibilitySource": "https://www.pci.gov.in/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "body": 2,
        "data": 1,
        "b_body": 2,
        "b_lab": 3,
        "m_maths": 2,
        "m_chem": 3
      },
      "blurb": CatalogText.t("catalog.COURSES.bpharm.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.bpharm.colleges.0"),
        CatalogText.t("catalog.COURSES.bpharm.colleges.1"),
        CatalogText.t("catalog.COURSES.bpharm.colleges.2"),
        CatalogText.t("catalog.COURSES.bpharm.colleges.3")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.bpharm.collegeLinks.0.name"),
          "url": "https://www.kottayammedicalcollege.org/",
          "source": "https://www.kottayammedicalcollege.org/",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.bpharm.entrance"),
      "careers": [
        {
          "title": "Pharmaceutical Formulator",
          "hot": true,
          "desc": "Develop new medicinal drug formulations and clinical testing"
        },
        {
          "title": "Drug Safety Specialist (Pharmacovigilance)",
          "hot": true,
          "desc": "Monitor adverse drug reactions for global pharma companies"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.bpharm.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.bpharm.workDay"),
      "profileSource": "https://www.pci.nic.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "barch",
      "subjectEligibility": {
        "routes": [
          [
            "physics",
            "maths",
            "chemistry"
          ],
          [
            "physics",
            "maths",
            "biology"
          ],
          [
            "physics",
            "maths",
            "computer_science"
          ],
          [
            "physics",
            "maths",
            "business_studies"
          ]
        ],
        "source": "https://www.cee.kerala.gov.in/keam2026/pdf/Prospectus.pdf",
        "verifiedOn": "2026-10-29",
        "notes": "CEE/CoA 10+2 route: Physics and Maths plus a listed third subject. Diploma route and unlisted technical electives are not inferred."
      },
      "abbr": CatalogText.t("catalog.COURSES.barch.abbr"),
      "name": CatalogText.t("catalog.COURSES.barch.name"),
      "field": "creative",
      "eligibleGroups": [
        "bio_math",
        "math"
      ],
      "requiresMaths": true,
      "eligibilitySource": "https://www.coa.gov.in/index1.php?lang=1&level=1&sublinkid=262&lid=224",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "visual": 3,
        "build": 2,
        "data": 1,
        "m_design": 3,
        "m_machines": 2
      },
      "blurb": CatalogText.t("catalog.COURSES.barch.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.barch.colleges.0"),
        CatalogText.t("catalog.COURSES.barch.colleges.1"),
        CatalogText.t("catalog.COURSES.barch.colleges.2"),
        CatalogText.t("catalog.COURSES.barch.colleges.3")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.barch.collegeLinks.0.name"),
          "url": "https://spa.ac.in/",
          "source": "https://spa.ac.in/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.barch.collegeLinks.1.name"),
          "url": "https://cept.ac.in/",
          "source": "https://cept.ac.in/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.barch.collegeLinks.2.name"),
          "url": "https://nitc.ac.in/admissions-ug",
          "source": "https://nitc.ac.in/admissions-ug",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.barch.entrance"),
      "careers": [
        {
          "title": "Chartered Architect",
          "hot": true,
          "desc": "Design residential towers, hospitals, airports, and civic spaces"
        },
        {
          "title": "Sustainable Urban Designer",
          "hot": true,
          "desc": "Plan climate-resilient green townships and smart city layouts"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.barch.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.barch.workDay"),
      "profileSource": "https://www.coa.gov.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "nursing",
      "abbr": CatalogText.t("catalog.COURSES.nursing.abbr"),
      "name": CatalogText.t("catalog.COURSES.nursing.name"),
      "field": "health",
      "eligibleGroups": [
        "bio_math",
        "bio"
      ],
      "eligibilitySource": "https://www.indiannursingcouncil.org/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "care": 3,
        "body": 2,
        "listen": 2,
        "b_care": 3,
        "b_people": 2
      },
      "blurb": CatalogText.t("catalog.COURSES.nursing.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.nursing.colleges.0"),
        CatalogText.t("catalog.COURSES.nursing.colleges.1"),
        CatalogText.t("catalog.COURSES.nursing.colleges.2"),
        CatalogText.t("catalog.COURSES.nursing.colleges.3")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.nursing.collegeLinks.0.name"),
          "url": "https://www.cmch-vellore.edu/",
          "source": "https://www.cmch-vellore.edu/wp-content/uploads/sites/14/2026/03/CMC-Vellore-Admission-Notice-2026-revised-13-03-2026.pdf",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.nursing.collegeLinks.1.name"),
          "url": "https://www.aiims.edu/",
          "source": "https://www.aiims.edu/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.nursing.collegeLinks.2.name"),
          "url": "https://www.stjohns.in/",
          "source": "https://www.stjohns.in/",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.nursing.entrance"),
      "careers": [
        {
          "title": "ICU / Critical Care Nurse",
          "hot": true,
          "desc": "Provide life-saving patient care in specialized hospital ICUs"
        },
        {
          "title": "International Nursing Specialist",
          "hot": true,
          "desc": "Registered Nurse (RN) opportunities across Europe, UK, and Middle East"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.nursing.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.nursing.workDay"),
      "profileSource": "https://www.indiannursingcouncil.org/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "bpt",
      "abbr": CatalogText.t("catalog.COURSES.bpt.abbr"),
      "name": CatalogText.t("catalog.COURSES.bpt.name"),
      "field": "health",
      "eligibleGroups": [
        "bio_math",
        "bio"
      ],
      "eligibilitySource": "https://lbscentre.kerala.gov.in/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "body": 3,
        "care": 2,
        "b_body": 2,
        "b_fitness": 3
      },
      "blurb": CatalogText.t("catalog.COURSES.bpt.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.bpt.colleges.0"),
        CatalogText.t("catalog.COURSES.bpt.colleges.1"),
        CatalogText.t("catalog.COURSES.bpt.colleges.2"),
        CatalogText.t("catalog.COURSES.bpt.colleges.3")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.bpt.collegeLinks.0.name"),
          "url": "https://www.tmc.kerala.gov.in/",
          "source": "https://www.tmc.kerala.gov.in/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.bpt.collegeLinks.1.name"),
          "url": "https://sriramachandra.edu/",
          "source": "https://sriramachandra.edu/",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.bpt.entrance"),
      "careers": [
        {
          "title": "Sports Team Physiotherapist",
          "hot": true,
          "desc": "Rehabilitate high-performance athletes in football, cricket, and athletics"
        },
        {
          "title": "Neuro-Rehabilitation Specialist",
          "hot": true,
          "desc": "Help stroke and spinal trauma patients regain movement"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.bpt.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.bpt.workDay"),
      "profileSource": "https://cap.mgu.ac.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "bhm",
      "abbr": CatalogText.t("catalog.COURSES.bhm.abbr"),
      "name": CatalogText.t("catalog.COURSES.bhm.name"),
      "field": "business",
      "eligibleGroups": [
        "bio_math",
        "bio",
        "math",
        "commerce",
        "humanities"
      ],
      "eligibilitySource": "https://nchm.gov.in/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "lead": 2,
        "money": 1,
        "care": 1,
        "listen": 1,
        "b_food": 2,
        "b_business": 3,
        "m_travel": 2,
        "m_runbiz": 3,
        "c_sell": 2,
        "c_host": 3,
        "h_host": 3,
        "h_runbiz": 2
      },
      "blurb": CatalogText.t("catalog.COURSES.bhm.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.bhm.colleges.0"),
        CatalogText.t("catalog.COURSES.bhm.colleges.1"),
        CatalogText.t("catalog.COURSES.bhm.colleges.2"),
        CatalogText.t("catalog.COURSES.bhm.colleges.3")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.bhm.collegeLinks.0.name"),
          "url": "https://ihmpusa.net/",
          "source": "https://ihmpusa.net/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.bhm.collegeLinks.1.name"),
          "url": "https://www.ihmctkovalam.ac.in/",
          "source": "https://www.ihmctkovalam.ac.in/",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.bhm.entrance"),
      "careers": [
        {
          "title": "5-Star General Manager",
          "hot": true,
          "desc": "Direct operations, guest experience, and revenue of luxury resorts"
        },
        {
          "title": "Executive Head Chef",
          "hot": true,
          "desc": "Lead Michelin-star and luxury restaurant kitchen operations"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.bhm.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.bhm.workDay"),
      "profileSource": "https://www.nchm.gov.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "coreeng",
      "subjectEligibility": {
        "routes": [
          [
            "physics",
            "maths",
            "chemistry"
          ],
          [
            "physics",
            "maths",
            "computer_science"
          ],
          [
            "physics",
            "maths",
            "biology"
          ]
        ],
        "source": "https://www.cee.kerala.gov.in/keam2026/pdf/Prospectus.pdf",
        "verifiedOn": "2026-10-29",
        "notes": "CEE BTech: Physics and Maths; Chemistry or its ordered replacements CS, Biotechnology, Biology. Only represented subjects are checked; marks/entrance conditions also apply."
      },
      "abbr": CatalogText.t("catalog.COURSES.coreeng.abbr"),
      "name": CatalogText.t("catalog.COURSES.coreeng.name"),
      "field": "tech",
      "eligibleGroups": [
        "bio_math",
        "math"
      ],
      "requiresMaths": true,
      "eligibilitySource": "https://www.aicte-india.org/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "build": 3,
        "data": 1,
        "m_maths": 2,
        "m_machines": 3
      },
      "blurb": CatalogText.t("catalog.COURSES.coreeng.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.coreeng.colleges.0"),
        CatalogText.t("catalog.COURSES.coreeng.colleges.1"),
        CatalogText.t("catalog.COURSES.coreeng.colleges.2"),
        CatalogText.t("catalog.COURSES.coreeng.colleges.3")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.coreeng.collegeLinks.0.name"),
          "url": "https://nitc.ac.in/admissions-ug",
          "source": "https://nitc.ac.in/admissions-ug",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.coreeng.entrance"),
      "careers": [
        {
          "title": "Robotics Automation Engineer",
          "hot": true,
          "desc": "Program industrial robotic arms and automated warehouse bots"
        },
        {
          "title": "EV Powertrain Engineer",
          "hot": true,
          "desc": "Design battery management and electric drive systems for vehicles"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.coreeng.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.coreeng.workDay"),
      "profileSource": "https://www.aicte-india.org/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "med",
      "abbr": CatalogText.t("catalog.COURSES.med.abbr"),
      "name": CatalogText.t("catalog.COURSES.med.name"),
      "field": "health",
      "eligibleGroups": [
        "bio_math",
        "bio"
      ],
      "eligibilitySource": "https://neet.nta.nic.in/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "body": 3,
        "care": 3,
        "listen": 1,
        "b_body": 3,
        "b_care": 2
      },
      "blurb": CatalogText.t("catalog.COURSES.med.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.med.colleges.0"),
        CatalogText.t("catalog.COURSES.med.colleges.1"),
        CatalogText.t("catalog.COURSES.med.colleges.2"),
        CatalogText.t("catalog.COURSES.med.colleges.3")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.med.collegeLinks.0.name"),
          "url": "https://www.aiims.edu/",
          "source": "https://www.aiims.edu/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.med.collegeLinks.1.name"),
          "url": "https://www.cmch-vellore.edu/",
          "source": "https://www.cmch-vellore.edu/wp-content/uploads/sites/14/2026/03/CMC-Vellore-Admission-Notice-2026-revised-13-03-2026.pdf",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.med.collegeLinks.2.name"),
          "url": "https://www.kottayammedicalcollege.org/",
          "source": "https://www.kottayammedicalcollege.org/",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.med.entrance"),
      "careers": [
        {
          "title": "Physician / Surgeon",
          "hot": true,
          "desc": "Diagnose patient diseases and perform life-saving surgical treatments"
        },
        {
          "title": "Super-Specialist Consultant",
          "hot": true,
          "desc": "Cardiology, Oncology, Neurology, and Pediatrics leadership"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.med.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.med.workDay"),
      "profileSource": "https://www.nmc.org.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "law",
      "abbr": CatalogText.t("catalog.COURSES.law.abbr"),
      "name": CatalogText.t("catalog.COURSES.law.name"),
      "field": "society",
      "eligibleGroups": [
        "bio_math",
        "bio",
        "math",
        "commerce",
        "humanities"
      ],
      "eligibilitySource": "http://www.barcouncilofindia.org/about/legal-education/education-rules-2008/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "debate": 3,
        "lead": 1,
        "b_people": 2,
        "b_society": 3,
        "m_people": 3,
        "c_listen": 2,
        "c_society": 3,
        "h_debate": 3,
        "h_news": 2
      },
      "blurb": CatalogText.t("catalog.COURSES.law.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.law.colleges.0"),
        CatalogText.t("catalog.COURSES.law.colleges.1"),
        CatalogText.t("catalog.COURSES.law.colleges.2"),
        CatalogText.t("catalog.COURSES.law.colleges.3")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.law.collegeLinks.0.name"),
          "url": "https://www.nls.ac.in/programmes/",
          "source": "https://www.nls.ac.in/programmes/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.law.collegeLinks.1.name"),
          "url": "https://www.nuals.ac.in/",
          "source": "https://www.nuals.ac.in/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.law.collegeLinks.2.name"),
          "url": "https://ilslaw.edu/",
          "source": "https://ilslaw.edu/",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.law.entrance"),
      "careers": [
        {
          "title": "Corporate Legal Counsel",
          "hot": true,
          "desc": "Draft and negotiate multi-crore commercial contracts for enterprises"
        },
        {
          "title": "Cyber Law Specialist",
          "hot": true,
          "desc": "Defend companies in data breach litigation and digital privacy cases"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.law.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.law.workDay"),
      "profileSource": "https://www.barcouncilofindia.org/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "uiux",
      "abbr": CatalogText.t("catalog.COURSES.uiux.abbr"),
      "name": CatalogText.t("catalog.COURSES.uiux.name"),
      "field": "creative",
      "eligibleGroups": [
        "bio_math",
        "bio",
        "math",
        "commerce",
        "humanities"
      ],
      "eligibilitySource": "https://www.uceed.iitb.ac.in/2024/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "visual": 3,
        "code": 1,
        "b_digital": 2,
        "b_design": 3,
        "m_code": 2,
        "m_design": 3,
        "c_code": 3,
        "c_design": 2,
        "h_draw": 3,
        "h_mind": 2
      },
      "blurb": CatalogText.t("catalog.COURSES.uiux.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.uiux.colleges.0"),
        CatalogText.t("catalog.COURSES.uiux.colleges.1"),
        CatalogText.t("catalog.COURSES.uiux.colleges.2"),
        CatalogText.t("catalog.COURSES.uiux.colleges.3")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.uiux.collegeLinks.0.name"),
          "url": "https://www.nid.edu/academics/programmes.html",
          "source": "https://www.nid.edu/academics/programmes.html",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.uiux.collegeLinks.1.name"),
          "url": "https://www.idc.iitb.ac.in/",
          "source": "https://www.idc.iitb.ac.in/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.uiux.collegeLinks.2.name"),
          "url": "https://srishtimanipalinstitute.in/academics-overview/programs-courses/",
          "source": "https://srishtimanipalinstitute.in/academics-overview/programs-courses/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.uiux.collegeLinks.3.name"),
          "url": "https://www.mitid.edu.in/",
          "source": "https://www.mitid.edu.in/",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.uiux.entrance"),
      "careers": [
        {
          "title": "Product Designer (UI/UX)",
          "hot": true,
          "desc": "Architect user flows and visual design for apps used by millions"
        },
        {
          "title": "Design Systems Architect",
          "hot": true,
          "desc": "Maintain component libraries and UX guidelines across tech teams"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.uiux.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.uiux.workDay"),
      "profileSource": "https://www.aicte-india.org/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "psych",
      "abbr": CatalogText.t("catalog.COURSES.psych.abbr"),
      "name": CatalogText.t("catalog.COURSES.psych.name"),
      "field": "society",
      "eligibleGroups": [
        "bio_math",
        "bio",
        "math",
        "commerce",
        "humanities"
      ],
      "eligibilitySource": "https://cap.mgu.ac.in/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "listen": 3,
        "debate": 1,
        "b_body": 2,
        "b_people": 3,
        "m_people": 3,
        "c_listen": 3,
        "c_society": 2,
        "h_mind": 3,
        "h_help": 2
      },
      "blurb": CatalogText.t("catalog.COURSES.psych.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.psych.colleges.0"),
        CatalogText.t("catalog.COURSES.psych.colleges.1"),
        CatalogText.t("catalog.COURSES.psych.colleges.2"),
        CatalogText.t("catalog.COURSES.psych.colleges.3")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.psych.collegeLinks.0.name"),
          "url": "https://christuniversity.in/",
          "source": "https://christuniversity.in/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.psych.collegeLinks.1.name"),
          "url": "https://teresas.ac.in/admissions/",
          "source": "https://teresas.ac.in/admissions/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.psych.collegeLinks.2.name"),
          "url": "https://www.fergusson.edu/",
          "source": "https://fergusson.edu/application-forms",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.psych.entrance"),
      "careers": [
        {
          "title": "School / Adolescent Counselor",
          "hot": true,
          "desc": "Guide students through emotional, career, and social challenges"
        },
        {
          "title": "Corporate Wellness Specialist",
          "hot": true,
          "desc": "Design mental health programs for employees in high-stress companies"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.psych.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.psych.workDay"),
      "profileSource": "https://cap.mgu.ac.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "biotech",
      "abbr": CatalogText.t("catalog.COURSES.biotech.abbr"),
      "name": CatalogText.t("catalog.COURSES.biotech.name"),
      "field": "health",
      "eligibleGroups": [
        "bio_math",
        "bio"
      ],
      "eligibilitySource": "https://cap.mgu.ac.in/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "body": 3,
        "data": 1,
        "b_body": 2,
        "b_lab": 3
      },
      "blurb": CatalogText.t("catalog.COURSES.biotech.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.biotech.colleges.0"),
        CatalogText.t("catalog.COURSES.biotech.colleges.1"),
        CatalogText.t("catalog.COURSES.biotech.colleges.2"),
        CatalogText.t("catalog.COURSES.biotech.colleges.3")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.biotech.collegeLinks.0.name"),
          "url": "https://xaviers.ac/admissions",
          "source": "https://xaviers.ac/admissions",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.biotech.collegeLinks.1.name"),
          "url": "https://www.loyolacollege.edu/admission/courses-offered",
          "source": "https://www.loyolacollege.edu/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.biotech.collegeLinks.2.name"),
          "url": "https://www.fergusson.edu/",
          "source": "https://fergusson.edu/application-forms",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.biotech.entrance"),
      "careers": [
        {
          "title": "Bio-Pharmaceutical Scientist",
          "hot": true,
          "desc": "Develop new therapeutic drugs and biological treatments"
        },
        {
          "title": "Genetic Research Associate",
          "hot": true,
          "desc": "Analyze DNA sequencing for disease prevention"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.biotech.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.biotech.workDay"),
      "profileSource": "https://cap.mgu.ac.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "puresci",
      "abbr": CatalogText.t("catalog.COURSES.puresci.abbr"),
      "name": CatalogText.t("catalog.COURSES.puresci.name"),
      "field": "tech",
      "eligibleGroups": [
        "bio_math",
        "math"
      ],
      "requiresMaths": true,
      "eligibilitySource": "https://cap.mgu.ac.in/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "data": 3,
        "build": 1,
        "m_maths": 3,
        "m_machines": 2
      },
      "blurb": CatalogText.t("catalog.COURSES.puresci.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.puresci.colleges.0"),
        CatalogText.t("catalog.COURSES.puresci.colleges.1"),
        CatalogText.t("catalog.COURSES.puresci.colleges.2"),
        CatalogText.t("catalog.COURSES.puresci.colleges.3")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.puresci.collegeLinks.0.name"),
          "url": "https://iisc.ac.in/",
          "source": "https://iisc.ac.in/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.puresci.collegeLinks.1.name"),
          "url": "https://www.iisertvm.ac.in/",
          "source": "https://www.iisertvm.ac.in/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.puresci.collegeLinks.2.name"),
          "url": "https://www.ststephens.edu/",
          "source": "https://www.ststephens.edu/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.puresci.collegeLinks.3.name"),
          "url": "https://www.loyolacollege.edu/admission/courses-offered",
          "source": "https://www.loyolacollege.edu/",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.puresci.entrance"),
      "careers": [
        {
          "title": "Quantitative Research Analyst",
          "hot": true,
          "desc": "Apply complex mathematical models to finance and physics"
        },
        {
          "title": "Scientific Computing Specialist",
          "hot": false,
          "desc": "Simulate physics models and space trajectories using code"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.puresci.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.puresci.workDay"),
      "profileSource": "https://cap.mgu.ac.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "stats",
      "subjectEligibility": {
        "routes": [
          [
            "maths"
          ],
          [
            "statistics"
          ]
        ],
        "source": "https://cap.mgu.ac.in/collegeinfo/eligibility.jsp",
        "verifiedOn": "2026-10-29",
        "notes": "MGU accepts Maths or Statistics (cycle unconfirmed). Kerala requires Maths plus Physics, CS or Statistics. Commerce Maths is a partial university route, not universal eligibility; Actuarial Science not independently verified."
      },
      "abbr": CatalogText.t("catalog.COURSES.stats.abbr"),
      "name": CatalogText.t("catalog.COURSES.stats.name"),
      "field": "tech",
      "eligibleGroups": [
        "bio_math",
        "math",
        "commerce"
      ],
      "eligibilitySource": "https://cap.mgu.ac.in/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "data": 3,
        "code": 1,
        "money": 1,
        "m_maths": 3,
        "m_money": 2,
        "c_numbers": 3,
        "c_markets": 2
      },
      "blurb": CatalogText.t("catalog.COURSES.stats.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.stats.colleges.0"),
        CatalogText.t("catalog.COURSES.stats.colleges.1"),
        CatalogText.t("catalog.COURSES.stats.colleges.2"),
        CatalogText.t("catalog.COURSES.stats.colleges.3")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.stats.collegeLinks.0.name"),
          "url": "https://www.isical.ac.in/",
          "source": "https://www.isical.ac.in/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.stats.collegeLinks.1.name"),
          "url": "https://hinducollege.ac.in/",
          "source": "https://hinducollege.ac.in/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.stats.collegeLinks.2.name"),
          "url": "https://mcc.edu.in/",
          "source": "https://mcc.edu.in/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.stats.collegeLinks.3.name"),
          "url": "https://xaviers.ac/admissions",
          "source": "https://xaviers.ac/admissions",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.stats.entrance"),
      "careers": [
        {
          "title": "Actuarial Analyst",
          "hot": true,
          "desc": "Calculate risk premiums and mathematical probabilities for global insurance"
        },
        {
          "title": "Quantitative Trading Strategist",
          "hot": true,
          "desc": "Build mathematical models for algorithmic financial market trading"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.stats.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.stats.workDay"),
      "profileSource": "https://cap.mgu.ac.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "marine",
      "abbr": CatalogText.t("catalog.COURSES.marine.abbr"),
      "name": CatalogText.t("catalog.COURSES.marine.name"),
      "field": "tech",
      "eligibleGroups": [
        "bio_math",
        "math"
      ],
      "requiresMaths": true,
      "eligibilitySource": "https://www.imu.edu.in/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "build": 2,
        "lead": 2,
        "m_machines": 2,
        "m_travel": 3
      },
      "blurb": CatalogText.t("catalog.COURSES.marine.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.marine.colleges.0"),
        CatalogText.t("catalog.COURSES.marine.colleges.1"),
        CatalogText.t("catalog.COURSES.marine.colleges.2")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.marine.collegeLinks.0.name"),
          "url": "https://tmi.tolani.edu/",
          "source": "https://tmi.tolani.edu/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.marine.collegeLinks.1.name"),
          "url": "https://www.aema.edu.in/",
          "source": "https://www.aema.edu.in/",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.marine.entrance"),
      "careers": [
        {
          "title": "Deck Officer / Ship Captain",
          "hot": true,
          "desc": "Navigate and command ocean-going container vessels globally"
        },
        {
          "title": "Marine Chief Engineer",
          "hot": true,
          "desc": "Maintain heavy marine diesel propulsion engines at sea"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.marine.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.marine.workDay"),
      "profileSource": "https://www.dgshipping.gov.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "aviation",
      "abbr": CatalogText.t("catalog.COURSES.aviation.abbr"),
      "name": CatalogText.t("catalog.COURSES.aviation.name"),
      "field": "business",
      "eligibleGroups": [
        "bio_math",
        "bio",
        "math",
        "commerce",
        "humanities"
      ],
      "eligibilitySource": "https://cap.mgu.ac.in/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "lead": 2,
        "money": 2,
        "b_business": 3,
        "m_travel": 3,
        "m_runbiz": 2,
        "c_runbiz": 2,
        "c_host": 3,
        "h_host": 3,
        "h_runbiz": 2
      },
      "blurb": CatalogText.t("catalog.COURSES.aviation.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.aviation.colleges.0"),
        CatalogText.t("catalog.COURSES.aviation.colleges.1"),
        CatalogText.t("catalog.COURSES.aviation.colleges.2"),
        CatalogText.t("catalog.COURSES.aviation.colleges.3")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.aviation.collegeLinks.0.name"),
          "url": "https://www.upes.ac.in/admissions",
          "source": "https://www.upes.ac.in/admissions",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.aviation.collegeLinks.1.name"),
          "url": "https://www.iil.edu.in/",
          "source": "https://www.iil.edu.in/",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.aviation.entrance"),
      "careers": [
        {
          "title": "Airport Operations Officer",
          "hot": true,
          "desc": "Manage ground handling, passenger safety, and terminal logistics"
        },
        {
          "title": "Global Supply Chain Lead",
          "hot": true,
          "desc": "Coordinate air and sea freight for international commerce"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.aviation.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.aviation.workDay"),
      "profileSource": "https://cap.mgu.ac.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "fashion",
      "abbr": CatalogText.t("catalog.COURSES.fashion.abbr"),
      "name": CatalogText.t("catalog.COURSES.fashion.name"),
      "field": "creative",
      "eligibleGroups": [
        "bio_math",
        "bio",
        "math",
        "commerce",
        "humanities"
      ],
      "eligibilitySource": "https://www.nift.ac.in/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "visual": 3,
        "money": 1,
        "b_design": 3,
        "b_business": 2,
        "m_design": 3,
        "m_runbiz": 2,
        "c_sell": 2,
        "c_design": 3,
        "h_draw": 2,
        "h_style": 3
      },
      "blurb": CatalogText.t("catalog.COURSES.fashion.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.fashion.colleges.0"),
        CatalogText.t("catalog.COURSES.fashion.colleges.1"),
        CatalogText.t("catalog.COURSES.fashion.colleges.2")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.fashion.collegeLinks.0.name"),
          "url": "https://www.nift.ac.in/",
          "source": "https://www.nift.ac.in/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.fashion.collegeLinks.1.name"),
          "url": "https://pearlacademy.com/programs",
          "source": "https://pearlacademy.com/programs",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.fashion.collegeLinks.2.name"),
          "url": "https://srishtimanipalinstitute.in/academics-overview/programs-courses/",
          "source": "https://srishtimanipalinstitute.in/academics-overview/programs-courses/",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.fashion.entrance"),
      "careers": [
        {
          "title": "Fashion Apparel Designer",
          "hot": true,
          "desc": "Design apparel collections for export houses, brands, and couture labels"
        },
        {
          "title": "Fashion Merchandiser & Buyer",
          "hot": true,
          "desc": "Select and purchase seasonal collections for retail chains"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.fashion.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.fashion.workDay"),
      "profileSource": "https://www.nift.ac.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "fintech",
      "subjectEligibility": {
        "routes": [
          []
        ],
        "source": "https://www.shcollege.ac.in/wp-content/uploads/SHC_UG_Prospectus_2026.pdf",
        "verifiedOn": "2026-10-29",
        "notes": "Sacred Heart BCom FinTech and Digital Finance permits other combinations at its aggregate threshold. No universal Maths requirement. Exact International Finance/ACCA combination unverified."
      },
      "abbr": CatalogText.t("catalog.COURSES.fintech.abbr"),
      "name": CatalogText.t("catalog.COURSES.fintech.name"),
      "field": "business",
      "eligibleGroups": [
        "bio_math",
        "math",
        "commerce"
      ],
      "eligibilitySource": "https://cap.mgu.ac.in/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "money": 3,
        "data": 2,
        "code": 1,
        "m_code": 2,
        "m_money": 3,
        "c_code": 2,
        "c_markets": 3
      },
      "blurb": CatalogText.t("catalog.COURSES.fintech.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.fintech.colleges.0"),
        CatalogText.t("catalog.COURSES.fintech.colleges.1"),
        CatalogText.t("catalog.COURSES.fintech.colleges.2")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.fintech.collegeLinks.0.name"),
          "url": "https://christuniversity.in/",
          "source": "https://christuniversity.in/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.fintech.collegeLinks.1.name"),
          "url": "https://www.loyolacollege.edu/admission/courses-offered",
          "source": "https://www.loyolacollege.edu/",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.fintech.entrance"),
      "careers": [
        {
          "title": "FinTech Risk Analyst",
          "hot": true,
          "desc": "Assess risk and fraud for digital banking and payment apps"
        },
        {
          "title": "Investment Portfolio Manager",
          "hot": true,
          "desc": "Manage mutual funds, stocks, and algorithmic trading strategies"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.fintech.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.fintech.workDay"),
      "profileSource": "https://cap.mgu.ac.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "civilservices",
      "abbr": CatalogText.t("catalog.COURSES.civilservices.abbr"),
      "name": CatalogText.t("catalog.COURSES.civilservices.name"),
      "field": "society",
      "eligibleGroups": [
        "bio_math",
        "bio",
        "math",
        "commerce",
        "humanities"
      ],
      "eligibilitySource": "https://cap.mgu.ac.in/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "debate": 3,
        "lead": 2,
        "b_business": 2,
        "b_society": 3,
        "m_people": 3,
        "c_listen": 2,
        "c_society": 3,
        "h_debate": 2,
        "h_news": 3
      },
      "blurb": CatalogText.t("catalog.COURSES.civilservices.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.civilservices.colleges.0"),
        CatalogText.t("catalog.COURSES.civilservices.colleges.1"),
        CatalogText.t("catalog.COURSES.civilservices.colleges.2"),
        CatalogText.t("catalog.COURSES.civilservices.colleges.3")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.civilservices.collegeLinks.0.name"),
          "url": "https://www.ststephens.edu/",
          "source": "https://www.ststephens.edu/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.civilservices.collegeLinks.1.name"),
          "url": "https://www.loyolacollege.edu/admission/courses-offered",
          "source": "https://www.loyolacollege.edu/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.civilservices.collegeLinks.2.name"),
          "url": "https://mcc.edu.in/",
          "source": "https://mcc.edu.in/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.civilservices.collegeLinks.3.name"),
          "url": "https://hinducollege.ac.in/",
          "source": "https://hinducollege.ac.in/",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.civilservices.entrance"),
      "careers": [
        {
          "title": "Civil Servant (IAS / IPS / IFS track)",
          "hot": true,
          "desc": "Lead government administration, districts, and foreign policy"
        },
        {
          "title": "Policy Think Tank Researcher",
          "hot": true,
          "desc": "Analyze economic and social data to draft government policy recommendations"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.civilservices.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.civilservices.workDay"),
      "profileSource": "https://cap.mgu.ac.in/",
      "profileVerifiedOn": "2026-09-26"
    },
    {
      "id": "sports",
      "abbr": CatalogText.t("catalog.COURSES.sports.abbr"),
      "name": CatalogText.t("catalog.COURSES.sports.name"),
      "field": "business",
      "eligibleGroups": [
        "bio_math",
        "bio",
        "math",
        "commerce",
        "humanities"
      ],
      "eligibilitySource": "https://www.iismworld.com/school-of-sports-management/",
      "eligibilityVerifiedOn": "2026-09-26",
      "activityW": {
        "lead": 3,
        "money": 2,
        "b_fitness": 3,
        "b_business": 2,
        "m_travel": 2,
        "m_runbiz": 3,
        "c_runbiz": 3,
        "c_host": 2,
        "h_host": 2,
        "h_runbiz": 3
      },
      "blurb": CatalogText.t("catalog.COURSES.sports.blurb"),
      "colleges": [
        CatalogText.t("catalog.COURSES.sports.colleges.0"),
        CatalogText.t("catalog.COURSES.sports.colleges.1"),
        CatalogText.t("catalog.COURSES.sports.colleges.2")
      ],
      "collegeLinks": [
        {
          "name": CatalogText.t("catalog.COURSES.sports.collegeLinks.0.name"),
          "url": "https://www.iismworld.com/",
          "source": "https://www.iismworld.com/",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.sports.collegeLinks.1.name"),
          "url": "https://www.nsu.ac.in/admission-process",
          "source": "https://www.nsu.ac.in/admission-process",
          "verifiedOn": "2026-10-09"
        },
        {
          "name": CatalogText.t("catalog.COURSES.sports.collegeLinks.2.name"),
          "url": "https://www.ssss.edu.in/",
          "source": "https://www.ssss.edu.in/",
          "verifiedOn": "2026-10-09"
        }
      ],
      "entrance": CatalogText.t("catalog.COURSES.sports.entrance"),
      "careers": [
        {
          "title": "Sports Franchise Operations Lead",
          "hot": true,
          "desc": "Coordinate athlete logistics, venues, and team operations"
        },
        {
          "title": "Sports Marketing & Sponsorship Manager",
          "hot": true,
          "desc": "Negotiate commercial brand endorsements and rights"
        }
      ],
      "studyCore": CatalogText.t("catalog.COURSES.sports.studyCore"),
      "workDay": CatalogText.t("catalog.COURSES.sports.workDay"),
      "profileSource": "https://cap.mgu.ac.in/",
      "profileVerifiedOn": "2026-09-26"
    }
  ],
  "ACTIVITY_SETS": {
    "bio_math": [
      "code",
      "data",
      "body",
      "care",
      "listen",
      "visual",
      "lead",
      "money",
      "debate",
      "build"
    ],
    "math": [
      "m_code",
      "m_security",
      "m_machines",
      "m_maths",
      "m_travel",
      "m_design",
      "m_chem",
      "m_money",
      "m_runbiz",
      "m_people"
    ],
    "bio": [
      "b_body",
      "b_care",
      "b_fitness",
      "b_food",
      "b_lab",
      "b_digital",
      "b_design",
      "b_people",
      "b_society",
      "b_business"
    ],
    "commerce": [
      "c_accounts",
      "c_markets",
      "c_numbers",
      "c_code",
      "c_runbiz",
      "c_host",
      "c_sell",
      "c_design",
      "c_listen",
      "c_society"
    ],
    "humanities": [
      "h_draw",
      "h_film",
      "h_style",
      "h_mind",
      "h_help",
      "h_debate",
      "h_news",
      "h_host",
      "h_runbiz",
      "h_accounts"
    ]
  },
  "FIELD_JOINS": {
    "math": {
      "bpharm": "tech"
    },
    "bio": {
      "cyber": "health"
    }
  },
  "JOIN_OPTIONS": {
    "math": {
      "T1": [
        {
          "id": "T1_bpharm",
          "text": CatalogText.t("catalog.JOIN_OPTIONS.math.T1.T1_bpharm.text"),
          "w": {
            "bpharm": 3
          }
        }
      ],
      "T2": {
        "T2_data": {
          "bpharm": 2
        }
      }
    },
    "bio": {
      "H1": [
        {
          "id": "H1_cyber",
          "text": CatalogText.t("catalog.JOIN_OPTIONS.bio.H1.H1_cyber.text"),
          "w": {
            "cyber": 3
          }
        }
      ]
    }
  },
  "PATHWAYS": [
    {
      "id": "mgu_fyugp_bcom_to_bca",
      "scope": "mgu_kerala",
      "scopeLabel": "MG University / Kerala",
      "title": "Switch from B.Com to BCA after Year 1",
      "badge": "MG University 1-Year Switch",
      "fromStreams": [
        "commerce",
        "humanities"
      ],
      "fromCourses": [
        "bcom"
      ],
      "targetCourse": "bca",
      "timing": "End of 1st Year (Semester 2)",
      "summary": "If you join B.Com in Kerala and discover you prefer coding or software, MG University rules officially let you switch your major to BCA at the end of your 1st year without losing any time. Colleges have extra reserved seats specifically for this switch.",
      "prerequisite": "Pick Computer Applications or Data Analytics as your minor subject in Year 1.",
      "authority": "MG University FYUGP Regulations 2024 (Official University Rule)",
      "authorityUrl": "https://cap.mgu.ac.in/"
    },
    {
      "id": "mgu_fyugp_tech_minor",
      "scope": "mgu_kerala",
      "scopeLabel": "MG University / Kerala",
      "title": "Add an AI or Coding Minor to your Degree",
      "badge": "Tech on the Side",
      "fromStreams": [
        "commerce",
        "humanities"
      ],
      "fromCourses": [
        "bcom",
        "english",
        "psych",
        "bba",
        "economics"
      ],
      "targetCourse": "aiml",
      "timing": "Starts from Semester 1",
      "summary": "Want the safety of a Commerce or Arts degree while also learning tech? You can study B.Com, English, or Psychology as your main subject while taking university-certified classes in AI, Cyber Security, or Web Development on the side.",
      "prerequisite": "Choose tech as your minor subject when you pick classes in Semester 1.",
      "authority": "MG University Four-Year Undergraduate Regulations",
      "authorityUrl": "https://cap.mgu.ac.in/"
    },
    {
      "id": "national_christ_bca",
      "scope": "national",
      "scopeLabel": "Nationwide / Out of Kerala",
      "title": "Study BCA Directly (No Class 12 Maths Needed)",
      "badge": "Direct National Admission",
      "fromStreams": [
        "commerce",
        "humanities"
      ],
      "fromCourses": [
        "all"
      ],
      "targetCourse": "bca",
      "timing": "Immediate Admission after Class 12",
      "summary": "Didn't take Maths in Plus Two but still want a BCA degree? Top national universities outside Kerala (like Christ University Bangalore and Symbiosis Pune) admit Commerce and Humanities students directly into BCA through an aptitude test and interview.",
      "prerequisite": "Apply for the university's entrance test and skill interview.",
      "authority": "Christ University & Symbiosis Admissions Guidelines",
      "authorityUrl": "https://christuniversity.in"
    },
    {
      "id": "national_aicte_mca_bridge",
      "scope": "national",
      "scopeLabel": "Nationwide / Out of Kerala",
      "title": "Switch to Tech Later with an MCA Master's Degree",
      "badge": "Master's Degree Switch",
      "fromStreams": [
        "commerce",
        "humanities",
        "bio"
      ],
      "fromCourses": [
        "all"
      ],
      "targetCourse": "aiml",
      "timing": "After finishing any 3 or 4-year Degree",
      "summary": "Even if you do B.Com, B.A, or B.Sc now, national rules allow any graduate to do a Master in Computer Applications (MCA) later. Colleges offer a beginner math and coding class in your first semester so you can catch up easily.",
      "prerequisite": "Any bachelor's degree with 50% marks + Kerala MCA Entrance or NIMCET.",
      "authority": "AICTE India National Regulations (NEP Aligned)",
      "authorityUrl": "https://www.aicte-india.org"
    },
    {
      "id": "national_uceed_design",
      "scope": "national",
      "scopeLabel": "Nationwide / Out of Kerala",
      "title": "High-Paying App & Tech Design (B.Des) — Open to All Streams",
      "badge": "Creative Tech Career",
      "fromStreams": [
        "commerce",
        "humanities",
        "bio_math",
        "math"
      ],
      "fromCourses": [
        "all"
      ],
      "targetCourse": "uiux",
      "timing": "Immediate Admission after Class 12",
      "summary": "Love creative ideas, apps, and gaming? Students from ANY stream (Science, Commerce, or Humanities) can join top institutes like IIT Bombay (UCEED) or NID to build high-paying careers designing apps, games, and digital products.",
      "prerequisite": "Appear for the national design entrance exam (UCEED or NID DAT).",
      "authority": "UCEED / IIT Bombay Guidelines",
      "authorityUrl": "https://www.uceed.iitb.ac.in/"
    }
  ]
};

// Build fast lookup index maps
CATALOG.courses = {};
for (var _c = 0; _c < CATALOG.COURSES.length; _c++) {
  CATALOG.courses[CATALOG.COURSES[_c].id] = CATALOG.COURSES[_c];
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
