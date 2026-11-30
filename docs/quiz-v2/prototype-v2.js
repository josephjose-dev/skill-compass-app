// Quiz v2 prototype: eligibility filter -> 10 activity ratings -> 2 tie-breakers per shortlisted field.
const A = ["code", "data", "body", "care", "listen", "visual", "lead", "money", "debate", "build"];
const SUBJ = ["bio_math", "bio", "math", "commerce", "humanities"];
const ALL = SUBJ, SCI = ["bio_math", "bio", "math"], BIO = ["bio_math", "bio"], MATH = ["bio_math", "math"];
// Per-course: field, eligible subject groups (PROVISIONAL — to verify), stage-1 weights.
const COURSES = {
  aiml: ["tech", MATH, { code: 3, data: 3 }],
  bca: ["tech", ["bio_math", "math", "commerce"], { code: 3, data: 1, visual: 1 }],
  cyber: ["tech", SCI, { code: 3, data: 1, debate: 1, build: 1 }],
  coreeng: ["tech", MATH, { build: 3, data: 1 }],
  stats: ["tech", ["bio_math", "math", "commerce"], { data: 3, code: 1, money: 1 }],
  puresci: ["tech", MATH, { data: 3, build: 1 }],
  marine: ["tech", MATH, { build: 2, lead: 2 }],
  med: ["health", BIO, { body: 3, care: 3, listen: 1 }],
  nursing: ["health", BIO, { care: 3, body: 2, listen: 2 }],
  bpt: ["health", BIO, { body: 3, care: 2 }],
  nutr: ["health", BIO, { body: 3, care: 1, listen: 1 }],
  bpharm: ["health", SCI, { body: 2, data: 1 }],
  biotech: ["health", BIO, { body: 3, data: 1 }],
  vfx: ["creative", ALL, { visual: 3, code: 1 }],
  vc: ["creative", ALL, { visual: 3, debate: 1, lead: 1 }],
  uiux: ["creative", ALL, { visual: 3, code: 1 }],
  barch: ["creative", MATH, { visual: 3, build: 2, data: 1 }],
  fashion: ["creative", ALL, { visual: 3, money: 1 }],
  bba: ["business", ALL, { money: 3, lead: 3 }],
  bcom: ["business", ALL, { money: 3, data: 2 }],
  fintech: ["business", ["bio_math", "math", "commerce"], { money: 3, data: 2, code: 1 }],
  bhm: ["business", ALL, { lead: 2, money: 1, care: 1, listen: 1 }],
  aviation: ["business", ALL, { lead: 2, money: 2, build: 1 }],
  sports: ["business", ALL, { lead: 3, money: 2 }],
  psych: ["society", ALL, { listen: 3, debate: 1, body: 1 }],
  bsw: ["society", ALL, { listen: 3, care: 1, lead: 1, debate: 1 }],
  law: ["society", ALL, { debate: 3, lead: 1 }],
  civilservices: ["society", ALL, { debate: 3, lead: 2 }],
};
// Tie-breakers: [question id, field, options as weight maps]
const TIE = {
  health: [["H1", [{ med: 3 }, { nursing: 3 }, { bpt: 3 }, { nutr: 3 }, { bpharm: 3 }, { biotech: 3 }]],
           ["H2", [{ med: 2, nursing: 2, bpt: 1 }, { nutr: 2, bpharm: 1, biotech: 1, bpt: 1 }, { bpharm: 2, biotech: 2, nutr: 1 }]]],
  tech: [["T1", [{ bca: 3 }, { aiml: 3 }, { cyber: 3 }, { coreeng: 3 }, { stats: 3 }, { puresci: 3 }, { marine: 3 }]],
         ["T2", [{ bca: 2, aiml: 1, cyber: 1 }, { coreeng: 2, marine: 1 }, { aiml: 2, stats: 2, puresci: 2 }, { marine: 3, coreeng: 1 }]]],
  creative: [["C1", [{ vfx: 3 }, { vc: 3 }, { uiux: 3 }, { barch: 3 }, { fashion: 3 }]],
             ["C2", [{ vc: 2, vfx: 1 }, { uiux: 2, barch: 1 }, { fashion: 2, barch: 2 }, { vfx: 2, uiux: 1 }]]],
  business: [["B1", [{ bba: 3 }, { bcom: 3 }, { fintech: 3 }, { bhm: 3 }, { aviation: 3 }, { sports: 3 }]],
             ["B2", [{ bba: 2, sports: 1, aviation: 1 }, { bcom: 2, fintech: 2 }, { bhm: 2, aviation: 1, sports: 1 }, { sports: 2, aviation: 2 }]]],
  society: [["S1", [{ psych: 3 }, { bsw: 3 }, { law: 3 }, { civilservices: 3 }]],
            ["S2", [{ psych: 2, bsw: 1 }, { bsw: 2, civilservices: 1 }, { law: 2, civilservices: 1 }, { civilservices: 2, psych: 1 }]]],
};
const tieMax = {}; // max tie points per course within its field
for (const f in TIE) TIE[f].forEach(([, opts]) => { const m = {}; opts.forEach(o => { for (const k in o) m[k] = Math.max(m[k] || 0, o[k]); }); for (const k in m) tieMax[k] = (tieMax[k] || 0) + m[k]; });

const SECOND_FIELD_MARGIN = 0.10, W1 = 0.6;
function s1(ratings, w) { let s = 0, m = 0; for (const k in w) { s += w[k] * ratings[k]; m += w[k] * 3; } return s / m; }
function run(st, answer) { // answer(qid, nOpts) -> option index
  const elig = Object.keys(COURSES).filter(id => COURSES[id][1].includes(st.subj));
  const base = {}; elig.forEach(id => base[id] = s1(st.r, COURSES[id][2]));
  const field = {}; elig.forEach(id => { const f = COURSES[id][0]; field[f] = Math.max(field[f] || 0, base[id]); });
  const fr = Object.entries(field).sort((a, b) => b[1] - a[1]);
  const asked = [fr[0][0]]; if (fr[1] && fr[0][1] - fr[1][1] <= SECOND_FIELD_MARGIN) asked.push(fr[1][0]);
  const tie = {}; let nq = 0;
  asked.forEach(f => TIE[f].forEach(([qid, opts]) => { nq++; const o = opts[answer(qid, opts.length)]; for (const k in o) tie[k] = (tie[k] || 0) + o[k]; }));
  const res = elig.map(id => {
    const t = asked.includes(COURSES[id][0]) ? (tie[id] || 0) / tieMax[id] : base[id];
    return { id, pct: Math.round(100 * (W1 * base[id] + (1 - W1) * t)) };
  }).sort((a, b) => b.pct - a.pct);
  return { res, nq, asked };
}
// Personas: subject group, 10 ratings (code data body care listen visual lead money debate build), own-field tie answers.
const P = {
  aiml: ["math", "3300010101", { T1: 1, T2: 2 }], bca: ["commerce", "3200111101", { T1: 0, T2: 0 }],
  cyber: ["bio_math", "2210000012", { T1: 2, T2: 0 }], coreeng: ["math", "1200011003", { T1: 3, T2: 1 }],
  stats: ["commerce", "1300000210", { T1: 4, T2: 2 }], puresci: ["bio_math", "1310000012", { T1: 5, T2: 2 }],
  marine: ["math", "0100003103", { T1: 6, T2: 3 }], med: ["bio_math", "0133201010", { H1: 0, H2: 0 }],
  nursing: ["bio", "0023301000", { H1: 1, H2: 0 }], bpt: ["bio", "0032201001", { H1: 2, H2: 0 }],
  nutr: ["bio", "0132210000", { H1: 3, H2: 1 }], bpharm: ["bio_math", "0231000101", { H1: 4, H2: 2 }],
  biotech: ["bio", "1230000001", { H1: 5, H2: 2 }], vfx: ["humanities", "1000030001", { C1: 0, C2: 3 }],
  vc: ["humanities", "0000132020", { C1: 1, C2: 0 }], uiux: ["math", "2100130100", { C1: 2, C2: 1 }],
  barch: ["math", "0200031002", { C1: 3, C2: 2 }], fashion: ["commerce", "0000131200", { C1: 4, C2: 2 }],
  bba: ["commerce", "0100103310", { B1: 0, B2: 0 }], bcom: ["commerce", "0300000300", { B1: 1, B2: 1 }],
  fintech: ["commerce", "2300001300", { B1: 2, B2: 1 }], bhm: ["commerce", "0001212100", { B1: 3, B2: 2 }],
  aviation: ["humanities", "0100102201", { B1: 4, B2: 3 }], sports: ["commerce", "0110103200", { B1: 5, B2: 3 }],
  psych: ["humanities", "0111300020", { S1: 0, S2: 0 }], bsw: ["humanities", "0002302010", { S1: 1, S2: 1 }],
  law: ["commerce", "0100102130", { S1: 2, S2: 2 }], civilservices: ["humanities", "0100102030", { S1: 3, S2: 3 }],
};
let seed = 777; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const toR = s => { const r = {}; A.forEach((k, i) => r[k] = +s[i]); return r; };
const clamp = v => Math.max(0, Math.min(3, v));
let t1 = 0, t3 = 0, qs = [], noisy = [], spreads = [];
console.log("## Persona test (clean answers; noisy = 300 runs, 30% ratings ±1, 20% tie answers random)");
for (const id in P) {
  const [subj, rs, own] = P[id];
  const ans = noise => (q, n) => (own[q] !== undefined && !(noise && rnd() < 0.2)) ? own[q] : Math.floor(rnd() * n);
  const { res, nq } = run({ subj, r: toR(rs) }, ans(false));
  const rank = res.findIndex(x => x.id === id) + 1; if (rank === 1) t1++; if (rank <= 3) t3++; qs.push(nq); spreads.push(res[0].pct - res[1].pct);
  let hit = 0; for (let k = 0; k < 300; k++) { const r = toR(rs); for (const a in r) if (rnd() < 0.3) r[a] = clamp(r[a] + (rnd() < .5 ? -1 : 1)); if (run({ subj, r }, ans(true)).res.slice(0, 3).some(x => x.id === id)) hit++; }
  noisy.push(hit / 300);
  console.log(`${id.padEnd(14)} rank ${rank} | ${res.slice(0, 3).map(x => x.id + " " + x.pct).join(", ")} | spread ${res[0].pct - res[1].pct} | tie Qs ${nq} | noisy top3 ${(hit / 3).toFixed(0)}%`);
}
console.log(`TOP-1 ${t1}/28  TOP-3 ${t3}/28  mean noisy top-3 ${(noisy.reduce((a, b) => a + b) / 28 * 100).toFixed(0)}%  worst ${(Math.min(...noisy) * 100).toFixed(0)}%`);
console.log(`taps per student: 1 + 10 + tie Qs (${Math.min(...qs)}-${Math.max(...qs)}) => ${11 + Math.min(...qs)}-${11 + Math.max(...qs)}`);
console.log("persona spreads:", spreads.join(" "));

console.log("\n## Random students (20k, subject groups equally likely)");
const wins = {}, spreadHist = {}; let inel = 0, taps = 0;
for (let k = 0; k < 20000; k++) {
  const subj = SUBJ[k % 5]; const r = {}; A.forEach(a => r[a] = Math.floor(rnd() * 4));
  const { res, nq } = run({ subj, r }, (q, n) => Math.floor(rnd() * n)); taps += 11 + nq;
  wins[res[0].id] = (wins[res[0].id] || 0) + 1;
  const sp = res[0].pct - res[1].pct; const b = sp <= 3 ? "<=3" : sp <= 5 ? "4-5" : sp <= 10 ? "6-10" : ">10"; spreadHist[b] = (spreadHist[b] || 0) + 1;
  if (res.slice(0, 3).some(x => !COURSES[x.id][1].includes(subj))) inel++;
}
const ws = Object.entries(wins).sort((a, b) => b[1] - a[1]);
console.log("top-1 share:", ws.map(([k, v]) => `${k} ${(v / 200).toFixed(1)}%`).join(", "));
console.log(`max/min ratio ${(ws[0][1] / ws[ws.length - 1][1]).toFixed(1)} | never top-1: ${Object.keys(COURSES).filter(c => !wins[c]).join(",") || "none"}`);
console.log("spread histogram:", Object.entries(spreadHist).map(([k, v]) => `${k}: ${(v / 200).toFixed(0)}%`).join(", "));
console.log(`ineligible in top 3: ${inel} | mean taps ${(taps / 20000).toFixed(1)}`);

// Fairness: observed wins vs expected fair share (1 / #eligible courses) among random students.
const exp = {}, obs = {};
for (let k = 0; k < 40000; k++) {
  const subj = SUBJ[k % 5]; const r = {}; A.forEach(a => r[a] = Math.floor(rnd() * 4));
  const el = Object.keys(COURSES).filter(id => COURSES[id][1].includes(subj));
  el.forEach(id => exp[id] = (exp[id] || 0) + 1 / el.length);
  const top = run({ subj, r }, (q, n) => Math.floor(rnd() * n)).res[0].id; obs[top] = (obs[top] || 0) + 1;
}
const fr = Object.keys(COURSES).map(id => [id, (obs[id] || 0) / exp[id]]).sort((a, b) => b[1] - a[1]);
console.log("\n## Fairness (observed / fair share), target max/min <= 3");
console.log(fr.map(([k, v]) => `${k} ${v.toFixed(2)}`).join(", "));
console.log(`max/min ${(fr[0][1] / fr[fr.length - 1][1]).toFixed(1)}`);
