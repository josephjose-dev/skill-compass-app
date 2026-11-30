// Quiz v2.2 per-stream activity sets. Rule: each course is measured by a main activity (3)
// and a supporting activity (2) within its stream; each item asks about ONE activity; no duplicates within a stream.
const T = {
  // bio
  b_body: "Learning how the human body works",
  b_care: "Taking care of people who are sick or injured",
  b_fitness: "Exercise, sport and helping people recover from injuries",
  b_food: "Planning healthy meals and learning about nutrition",
  b_lab: "Doing lab experiments, like testing medicines or samples",
  b_digital: "Working on computers: software, security or digital evidence",
  b_design: "Drawing, designing or editing photos and videos",
  b_people: "Listening to someone's problems and helping them feel better",
  b_society: "Debating news, law or how the government works",
  b_business: "Running a business, an event or a team",
  // math
  m_code: "Writing code or building an app or website",
  m_security: "Finding security holes and protecting computers from hackers",
  m_machines: "Building or fixing machines, engines or gadgets",
  m_maths: "Solving tricky maths or physics problems",
  m_travel: "Travelling and working outdoors, even at sea",
  m_design: "Designing buildings, app screens, clothes or animations",
  m_chem: "Doing chemistry experiments",
  m_money: "Managing money, accounts or investments",
  m_runbiz: "Running a business, an event or a team",
  m_people: "Helping people, or debating how society should work",
  // commerce
  c_accounts: "Keeping accounts, checking bills or managing a budget",
  c_markets: "Following the stock market, banking or digital payments",
  c_numbers: "Working with numbers, charts and statistics",
  c_code: "Writing code or building an app or website",
  c_runbiz: "Starting or running a business",
  c_host: "Welcoming guests, or planning events and travel",
  c_sell: "Selling to customers or growing a brand",
  c_design: "Designing posters, videos or clothes",
  c_listen: "Listening to someone's problems and helping them feel better",
  c_society: "Debating news, law or how the government works",
  // humanities
  h_draw: "Drawing, sketching or designing posters",
  h_film: "Shooting and editing videos or photos",
  h_style: "Putting together outfits and following fashion",
  h_mind: "Understanding why people think and act the way they do",
  h_help: "Supporting families or communities through hard times",
  h_debate: "Debating or arguing a point in front of others",
  h_news: "Following news, history or how the government works",
  h_host: "Welcoming guests, or planning events and travel",
  h_runbiz: "Running a business, a club or a sports team",
  h_accounts: "Keeping accounts or managing a budget",
};
// course -> [main, supporting] per stream
const P = {
  bio: { med:["b_body","b_care"], nursing:["b_care","b_people"], bpt:["b_fitness","b_body"], nutr:["b_food","b_body"],
    bpharm:["b_lab","b_body"], biotech:["b_lab","b_body"], cyber:["b_digital","b_lab"], vfx:["b_design","b_digital"],
    uiux:["b_design","b_digital"], vc:["b_design","b_people"], fashion:["b_design","b_business"], bba:["b_business","b_people"],
    bcom:["b_business"], bhm:["b_business","b_food"], aviation:["b_business"], sports:["b_fitness","b_business"],
    psych:["b_people","b_body"], bsw:["b_people","b_care"], law:["b_society","b_people"], civilservices:["b_society","b_business"] },
  math: { aiml:["m_code","m_maths"], bca:["m_code","m_design"], cyber:["m_security","m_code"], coreeng:["m_machines","m_maths"],
    stats:["m_maths","m_money"], puresci:["m_maths","m_machines"], marine:["m_travel","m_machines"], bpharm:["m_chem","m_maths"],
    barch:["m_design","m_machines"], uiux:["m_design","m_code"], vfx:["m_design","m_code"], vc:["m_design","m_people"],
    fashion:["m_design","m_runbiz"], bba:["m_runbiz","m_money"], bcom:["m_money","m_maths"], fintech:["m_money","m_code"],
    bhm:["m_runbiz","m_travel"], aviation:["m_travel","m_runbiz"], sports:["m_runbiz","m_travel"],
    psych:["m_people"], bsw:["m_people"], law:["m_people"], civilservices:["m_people"] },
  commerce: { bca:["c_code","c_numbers"], stats:["c_numbers","c_markets"], fintech:["c_markets","c_code"], bcom:["c_accounts","c_numbers"],
    bba:["c_runbiz","c_sell"], sports:["c_runbiz","c_host"], bhm:["c_host","c_sell"], aviation:["c_host","c_runbiz"],
    fashion:["c_design","c_sell"], vfx:["c_design","c_code"], uiux:["c_code","c_design"], vc:["c_design","c_sell"],
    psych:["c_listen","c_society"], bsw:["c_listen","c_society"], law:["c_society","c_listen"], civilservices:["c_society","c_listen"] },
  humanities: { vfx:["h_draw","h_film"], vc:["h_film","h_draw"], uiux:["h_draw","h_mind"], fashion:["h_style","h_draw"],
    psych:["h_mind","h_help"], bsw:["h_help","h_mind"], law:["h_debate","h_news"], civilservices:["h_news","h_debate"],
    bhm:["h_host","h_runbiz"], aviation:["h_host","h_runbiz"], sports:["h_runbiz","h_host"], bba:["h_runbiz","h_accounts"], bcom:["h_accounts","h_runbiz"] },
};
const items = {}; const sets = {};
for (const g in P) { const set = new Set();
  for (const c in P[g]) { const [a, b] = P[g][c]; set.add(a); if (b) set.add(b);
    (items[a] = items[a] || [T[a], {}])[1][c] = 3; if (b) (items[b] = items[b] || [T[b], {}])[1][c] = 2; }
  sets[g] = Object.keys(T).filter(k => set.has(k)); }
module.exports = { items, sets };
