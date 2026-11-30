// scripts/ai-profiles.mjs — 12 Genuinely Ambiguous Quiz v2 Profiles
// Used by eval-note.mjs and perf-ai.mjs
// All 12 profiles have spread <= 5, selected using scoring.js across all 5 Plus Two subject groups.

export const V2_PROFILES = [
  {
    "id": "profile_bio_math_1",
    "subject_group": "bio_math",
    "activities": {
        "code": 2,
        "data": 1,
        "body": 0,
        "care": 0,
        "listen": 3,
        "visual": 3,
        "lead": 2,
        "money": 1,
        "debate": 3,
        "build": 2
    },
    "tie_answers": [
        "C1_fashion",
        "C2_beautiful",
        "S1_law",
        "S2_arguing"
    ],
    "ranked": [
        {
            "id": "law",
            "pct": 95
        },
        {
            "id": "fashion",
            "pct": 90
        },
        {
            "id": "cyber",
            "pct": 67
        }
    ],
    "spread": 5,
    "label": "Bio-Math: Law vs Fashion Design (Spread 5%)",
    "quiz_version": 2
},
  {
    "id": "profile_bio_math_2",
    "subject_group": "bio_math",
    "activities": {
        "code": 1,
        "data": 3,
        "body": 0,
        "care": 0,
        "listen": 1,
        "visual": 2,
        "lead": 1,
        "money": 3,
        "debate": 3,
        "build": 3
    },
    "tie_answers": [
        "T1_coreeng",
        "T2_desk",
        "B1_bba",
        "B2_hospitality"
    ],
    "ranked": [
        {
            "id": "coreeng",
            "pct": 84
        },
        {
            "id": "barch",
            "pct": 83
        },
        {
            "id": "law",
            "pct": 83
        }
    ],
    "spread": 1,
    "label": "Bio-Math: Core Engineering vs Architecture (Spread 1%)",
    "quiz_version": 2
},
  {
    "id": "profile_bio_math_3",
    "subject_group": "bio_math",
    "activities": {
        "code": 2,
        "data": 1,
        "body": 3,
        "care": 1,
        "listen": 3,
        "visual": 3,
        "lead": 2,
        "money": 1,
        "debate": 3,
        "build": 1
    },
    "tie_answers": [
        "S1_bsw",
        "S2_community",
        "C1_vc",
        "C2_useful"
    ],
    "ranked": [
        {
            "id": "bsw",
            "pct": 90
        },
        {
            "id": "nutr",
            "pct": 87
        },
        {
            "id": "biotech",
            "pct": 83
        }
    ],
    "spread": 3,
    "label": "Bio-Math: Social Work vs Nutrition & Dietetics (Spread 3%)",
    "quiz_version": 2
},
  {
    "id": "profile_bio_1",
    "subject_group": "bio",
    "activities": {
        "code": 1,
        "data": 3,
        "body": 3,
        "care": 1,
        "listen": 2,
        "visual": 2,
        "lead": 0,
        "money": 1,
        "debate": 3,
        "build": 1
    },
    "tie_answers": [
        "H1_nursing",
        "H2_avoid"
    ],
    "ranked": [
        {
            "id": "psych",
            "pct": 80
        },
        {
            "id": "bpharm",
            "pct": 76
        },
        {
            "id": "biotech",
            "pct": 76
        }
    ],
    "spread": 4,
    "label": "Biology: Psychology vs Pharmacy (Spread 4%)",
    "quiz_version": 2
},
  {
    "id": "profile_bio_2",
    "subject_group": "bio",
    "activities": {
        "code": 0,
        "data": 0,
        "body": 1,
        "care": 3,
        "listen": 3,
        "visual": 3,
        "lead": 3,
        "money": 3,
        "debate": 0,
        "build": 0
    },
    "tie_answers": [
        "C1_vc",
        "C2_story",
        "B1_sports",
        "B2_spreadsheets"
    ],
    "ranked": [
        {
            "id": "vc",
            "pct": 88
        },
        {
            "id": "sports",
            "pct": 84
        },
        {
            "id": "bsw",
            "pct": 83
        }
    ],
    "spread": 4,
    "label": "Biology: Visual Media vs Sports Management (Spread 4%)",
    "quiz_version": 2
},
  {
    "id": "profile_math_1",
    "subject_group": "math",
    "activities": {
        "code": 3,
        "data": 2,
        "body": 0,
        "care": 1,
        "listen": 3,
        "visual": 2,
        "lead": 1,
        "money": 3,
        "debate": 1,
        "build": 1
    },
    "tie_answers": [
        "B1_bcom",
        "B2_hospitality",
        "T1_marine",
        "T2_desk"
    ],
    "ranked": [
        {
            "id": "bcom",
            "pct": 76
        },
        {
            "id": "vfx",
            "pct": 75
        },
        {
            "id": "uiux",
            "pct": 75
        }
    ],
    "spread": 1,
    "label": "Maths: Commerce vs VFX & Animation (Spread 1%)",
    "quiz_version": 2
},
  {
    "id": "profile_math_2",
    "subject_group": "math",
    "activities": {
        "code": 2,
        "data": 0,
        "body": 0,
        "care": 3,
        "listen": 1,
        "visual": 2,
        "lead": 2,
        "money": 1,
        "debate": 2,
        "build": 3
    },
    "tie_answers": [
        "T1_bca",
        "T2_move"
    ],
    "ranked": [
        {
            "id": "marine",
            "pct": 70
        },
        {
            "id": "vfx",
            "pct": 67
        },
        {
            "id": "vc",
            "pct": 67
        }
    ],
    "spread": 3,
    "label": "Maths: Marine Science vs VFX & Animation (Spread 3%)",
    "quiz_version": 2
},
  {
    "id": "profile_commerce_1",
    "subject_group": "commerce",
    "activities": {
        "code": 3,
        "data": 2,
        "body": 1,
        "care": 3,
        "listen": 1,
        "visual": 2,
        "lead": 0,
        "money": 1,
        "debate": 1,
        "build": 3
    },
    "tie_answers": [
        "T1_cyber",
        "T2_data"
    ],
    "ranked": [
        {
            "id": "vfx",
            "pct": 75
        },
        {
            "id": "uiux",
            "pct": 75
        },
        {
            "id": "fashion",
            "pct": 58
        }
    ],
    "spread": 0,
    "label": "Commerce: VFX & Animation vs UI/UX Design (Spread 0%)",
    "quiz_version": 2
},
  {
    "id": "profile_commerce_2",
    "subject_group": "commerce",
    "activities": {
        "code": 3,
        "data": 2,
        "body": 0,
        "care": 3,
        "listen": 3,
        "visual": 3,
        "lead": 3,
        "money": 1,
        "debate": 1,
        "build": 3
    },
    "tie_answers": [
        "C1_uiux",
        "C2_craft",
        "T1_marine",
        "T2_move"
    ],
    "ranked": [
        {
            "id": "uiux",
            "pct": 92
        },
        {
            "id": "bsw",
            "pct": 89
        },
        {
            "id": "bhm",
            "pct": 87
        }
    ],
    "spread": 3,
    "label": "Commerce: UI/UX Design vs Social Work (Spread 3%)",
    "quiz_version": 2
},
  {
    "id": "profile_humanities_1",
    "subject_group": "humanities",
    "activities": {
        "code": 3,
        "data": 0,
        "body": 0,
        "care": 2,
        "listen": 0,
        "visual": 2,
        "lead": 3,
        "money": 3,
        "debate": 1,
        "build": 0
    },
    "tie_answers": [
        "B1_bcom",
        "B2_stadium"
    ],
    "ranked": [
        {
            "id": "sports",
            "pct": 76
        },
        {
            "id": "vfx",
            "pct": 75
        },
        {
            "id": "uiux",
            "pct": 75
        }
    ],
    "spread": 1,
    "label": "Humanities: Sports Management vs VFX & Animation (Spread 1%)",
    "quiz_version": 2
},
  {
    "id": "profile_humanities_2",
    "subject_group": "humanities",
    "activities": {
        "code": 1,
        "data": 1,
        "body": 0,
        "care": 3,
        "listen": 1,
        "visual": 2,
        "lead": 3,
        "money": 2,
        "debate": 2,
        "build": 2
    },
    "tie_answers": [
        "B1_bba",
        "B2_stadium",
        "S1_psych",
        "S2_arguing"
    ],
    "ranked": [
        {
            "id": "bba",
            "pct": 74
        },
        {
            "id": "vc",
            "pct": 73
        },
        {
            "id": "sports",
            "pct": 68
        }
    ],
    "spread": 1,
    "label": "Humanities: BBA vs Visual Media (Spread 1%)",
    "quiz_version": 2
},
  {
    "id": "profile_humanities_3",
    "subject_group": "humanities",
    "activities": {
        "code": 1,
        "data": 0,
        "body": 3,
        "care": 3,
        "listen": 3,
        "visual": 1,
        "lead": 3,
        "money": 3,
        "debate": 1,
        "build": 1
    },
    "tie_answers": [
        "B1_fintech",
        "B2_spreadsheets"
    ],
    "ranked": [
        {
            "id": "bsw",
            "pct": 89
        },
        {
            "id": "psych",
            "pct": 87
        },
        {
            "id": "bba",
            "pct": 60
        }
    ],
    "spread": 2,
    "label": "Humanities: Social Work vs Psychology (Spread 2%)",
    "quiz_version": 2
}
];

export const V1_PROFILES = [
  {
    stream: "Science",
    ranked: [{ id: "aiml", pct: 88 }, { id: "bca", pct: 84 }, { id: "cyber", pct: 79 }],
    scenario_answers: ["s0_o0", "s1_o1", "s2_o0", "s3_o2", "s4_o1", "s5_o0"],
    top_interest_ids: ["tech", "numbers", "research"],
    top_skill_ids: ["logic", "code", "curiosity"]
  },
  {
    stream: "Commerce",
    ranked: [{ id: "bcom", pct: 82 }, { id: "fintech", pct: 79 }, { id: "bba", pct: 75 }],
    scenario_answers: ["s0_o2", "s1_o0", "s2_o2", "s3_o0", "s4_o0", "s5_o2"],
    top_interest_ids: ["biz", "numbers", "reading"],
    top_skill_ids: ["bizsense", "comm", "detail"]
  },
  {
    stream: "Humanities",
    ranked: [{ id: "vc", pct: 85 }, { id: "vfx", pct: 81 }, { id: "psych", pct: 74 }],
    scenario_answers: ["s0_o1", "s1_o2", "s2_o1", "s3_o1", "s4_o2", "s5_o1"],
    top_interest_ids: ["art", "media", "speak"],
    top_skill_ids: ["creative", "comm", "empathy"]
  },
  {
    stream: "Science",
    ranked: [{ id: "biotech", pct: 80 }, { id: "bpharm", pct: 76 }, { id: "nursing", pct: 70 }],
    scenario_answers: ["s0_o0", "s1_o1", "s2_o0", "s3_o2", "s4_o0", "s5_o0"],
    top_interest_ids: ["science", "research", "nature"],
    top_skill_ids: ["logic", "detail", "curiosity"]
  },
  {
    stream: "Commerce",
    ranked: [{ id: "stats", pct: 86 }, { id: "bca", pct: 82 }, { id: "bba", pct: 78 }],
    scenario_answers: ["s0_o2", "s1_o0", "s2_o0", "s3_o2", "s4_o1", "s5_o0"],
    top_interest_ids: ["numbers", "tech", "biz"],
    top_skill_ids: ["logic", "detail", "bizsense"]
  },
  {
    stream: "Humanities",
    ranked: [{ id: "uiux", pct: 83 }, { id: "vc", pct: 79 }, { id: "barch", pct: 72 }],
    scenario_answers: ["s0_o1", "s1_o2", "s2_o1", "s3_o1", "s4_o2", "s5_o1"],
    top_interest_ids: ["art", "tech", "media"],
    top_skill_ids: ["creative", "empathy", "detail"]
  },
  {
    stream: "Science",
    ranked: [{ id: "coreeng", pct: 87 }, { id: "aiml", pct: 83 }, { id: "cyber", pct: 80 }],
    scenario_answers: ["s0_o0", "s1_o0", "s2_o0", "s3_o2", "s4_o1", "s5_o0"],
    top_interest_ids: ["tech", "science", "numbers"],
    top_skill_ids: ["logic", "code", "curiosity"]
  },
  {
    stream: "Commerce",
    ranked: [{ id: "bba", pct: 84 }, { id: "bcom", pct: 81 }, { id: "fintech", pct: 76 }],
    scenario_answers: ["s0_o2", "s1_o0", "s2_o2", "s3_o0", "s4_o0", "s5_o2"],
    top_interest_ids: ["biz", "speak", "people"],
    top_skill_ids: ["lead", "comm", "bizsense"]
  },
  {
    stream: "Humanities",
    ranked: [{ id: "bsw", pct: 81 }, { id: "psych", pct: 78 }, { id: "law", pct: 72 }],
    scenario_answers: ["s0_o2", "s1_o2", "s2_o1", "s3_o0", "s4_o2", "s5_o1"],
    top_interest_ids: ["service", "people", "reading"],
    top_skill_ids: ["empathy", "comm", "lead"]
  },
  {
    stream: "Science",
    ranked: [{ id: "nursing", pct: 82 }, { id: "bpt", pct: 79 }, { id: "bpharm", pct: 75 }],
    scenario_answers: ["s0_o2", "s1_o1", "s2_o0", "s3_o2", "s4_o0", "s5_o0"],
    top_interest_ids: ["service", "science", "nature"],
    top_skill_ids: ["empathy", "detail", "curiosity"]
  },
  {
    stream: "Commerce",
    ranked: [{ id: "fintech", pct: 85 }, { id: "bcom", pct: 82 }, { id: "aiml", pct: 79 }],
    scenario_answers: ["s0_o0", "s1_o0", "s2_o2", "s3_o2", "s4_o1", "s5_o0"],
    top_interest_ids: ["numbers", "tech", "biz"],
    top_skill_ids: ["logic", "code", "bizsense"]
  },
  {
    stream: "Humanities",
    ranked: [{ id: "law", pct: 88 }, { id: "bsw", pct: 84 }, { id: "psych", pct: 79 }],
    scenario_answers: ["s0_o2", "s1_o0", "s2_o1", "s3_o0", "s4_o2", "s5_o1"],
    top_interest_ids: ["speak", "reading", "service"],
    top_skill_ids: ["comm", "logic", "lead"]
  }
];

export default V2_PROFILES;
