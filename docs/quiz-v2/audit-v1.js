// Quiz validity audit: replicates index.html computeResults() exactly.
const C = require("./catalog-v1.frozen.js");
const I = C.INTERESTS.map(x => x.id), S = C.SKILLS.map(x => x.id);

function score(st) {
  return C.COURSES.map(c => {
    let s = 0, m = 0;
    for (const k in c.interestW) { s += c.interestW[k] * (st.interest[k] || 0); m += c.interestW[k] * 3; }
    for (const k in c.skillW) { s += c.skillW[k] * (st.skill[k] || 0); m += c.skillW[k] * 3; }
    const si = c.streams.indexOf(st.stream);
    s += si === 0 ? 5 : si === 1 ? 3 : si >= 2 ? 2 : 0; m += 5;
    C.SCENARIOS.forEach((sc, i) => {
      let mx = 0; sc.opts.forEach(o => { if (o.w[c.id] > mx) mx = o.w[c.id]; });
      if (mx > 0) { m += mx; const o = sc.opts[st.scenario[i]]; if (o && o.w[c.id]) s += o.w[c.id]; }
    });
    return { id: c.id, pct: Math.round(s / m * 100), raw: s / m };
  }).sort((a, b) => b.pct - a.pct);
}
function mk(stream, is, ss, sc) {
  const st = { stream, interest: {}, skill: {}, scenario: sc.split("").map(Number) };
  I.forEach((id, i) => st.interest[id] = +is[i]); S.forEach((id, i) => st.skill[id] = +ss[i]);
  return st;
}
// Personas written from what each course actually involves (not from the weights).
// interests: reading numbers science tech art media speak people biz nature service research
// skills: logic code creative comm lead empathy bizsense detail curiosity
const P = {
  aiml: ["Science", "132301011002", "331111123", "103300"],
  cyber: ["Science", "122300010013", "320111033", "203200"],
  bca: ["Science", "021311011001", "231111122", "023300"],
  vfx: ["Humanities", "100233010000", "113101022", "002311"],
  vc: ["Humanities", "200123221011", "103322112", "312011"],
  bba: ["Commerce", "120101223010", "201231311", "330222"],
  bcom: ["Commerce", "130100112001", "300111231", "331222"],
  bsw: ["Humanities", "200011230131", "101223012", "310033"],
  nutr: ["Science", "113000120321", "201212022", "310133"],
  bpharm: ["Science", "123100011212", "200111132", "101133"],
  barch: ["Science", "121231010101", "203111032", "022311"],
  nursing: ["Science", "113000130230", "100213031", "310133"],
  bpt: ["Science", "013001120331", "201213022", "310133"],
  bhm: ["Commerce", "010011232220", "102322221", "330122"],
  coreeng: ["Science", "033310001102", "322110123", "103300"],
  med: ["Science", "213000120232", "200213033", "110133"],
  law: ["Humanities", "310001322022", "301321122", "210222"],
  uiux: ["Humanities", "110232121001", "213212122", "022311"],
  psych: ["Humanities", "311011130123", "201213023", "110033"],
  biotech: ["Science", "213100000313", "210101033", "101133"],
  puresci: ["Science", "233200000103", "321100023", "101300"],
  stats: ["Commerce", "131200012002", "310100232", "131300"],
  marine: ["Science", "022200111200", "200231122", "300232"],
  aviation: ["Commerce", "010201222020", "200322221", "330222"],
  fashion: ["Humanities", "100032122000", "103211221", "322011"],
  fintech: ["Commerce", "030300103001", "320110322", "331202"],
  civilservices: ["Humanities", "310000321132", "200332122", "310223"],
  sports: ["Commerce", "010002223310", "101232211", "330122"],
};
let rng = 12345; const rnd = () => (rng = (rng * 1103515245 + 12345) % 2147483648) / 2147483648;
const perturb = st => {
  const n = JSON.parse(JSON.stringify(st));
  for (const k in n.interest) if (rnd() < 0.3) n.interest[k] = Math.max(0, Math.min(3, n.interest[k] + (rnd() < .5 ? -1 : 1)));
  for (const k in n.skill) if (rnd() < 0.3) n.skill[k] = Math.max(0, Math.min(3, n.skill[k] + (rnd() < .5 ? -1 : 1)));
  n.scenario = n.scenario.map(v => rnd() < 0.2 ? Math.floor(rnd() * 4) : v);
  return n;
};
console.log("## 1. Persona test (target course -> rank, top 3, spread)");
let t1 = 0, t3 = 0, robust = {};
for (const id in P) {
  const st = mk(...P[id]); const r = score(st); const rank = r.findIndex(x => x.id === id) + 1;
  if (rank === 1) t1++; if (rank <= 3) t3++;
  let hit = 0; for (let k = 0; k < 300; k++) { const rr = score(perturb(st)); if (rr.slice(0, 3).some(x => x.id === id)) hit++; }
  robust[id] = hit / 300;
  console.log(`${id.padEnd(14)} rank ${String(rank).padStart(2)} | top3: ${r.slice(0, 3).map(x => x.id + " " + x.pct).join(", ")} | spread ${r[0].pct - r[1].pct} | noisy top3 hit ${(hit / 3).toFixed(0)}%`);
}
console.log(`TOP-1 ${t1}/28, TOP-3 ${t3}/28, mean noisy top-3 hit ${(Object.values(robust).reduce((a, b) => a + b) / 28 * 100).toFixed(0)}%`);

console.log("\n## 2. Random students (10k): who wins, how often ambiguous, eligibility");
const wins = {}, sci = new Set(C.COURSES.filter(c => c.streams.length === 1 && c.streams[0] === "Science").map(c => c.id));
let amb = 0, inel = 0, nonSci = 0;
for (let k = 0; k < 10000; k++) {
  const stream = ["Science", "Commerce", "Humanities"][k % 3];
  const st = { stream, interest: {}, skill: {}, scenario: [] };
  I.forEach(id => st.interest[id] = Math.floor(rnd() * 4)); S.forEach(id => st.skill[id] = Math.floor(rnd() * 4));
  for (let i = 0; i < 6; i++) st.scenario.push(Math.floor(rnd() * 4));
  const r = score(st); wins[r[0].id] = (wins[r[0].id] || 0) + 1; if (r[0].pct - r[1].pct <= 15) amb++;
  if (stream !== "Science") { nonSci++; if (r.slice(0, 3).some(x => sci.has(x.id))) inel++; }
}
console.log("top-1 share:", Object.entries(wins).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / 100).toFixed(1)}%`).join(", "));
console.log("never top-1:", C.COURSES.map(c => c.id).filter(id => !wins[id]).join(", ") || "none");
console.log(`spread <= 15 (AI triggered): ${(amb / 100).toFixed(0)}%`);
console.log(`non-Science students with a Science-only course in top 3: ${(inel / nonSci * 100).toFixed(0)}%`);
console.log("Science-only courses:", [...sci].join(", "));

console.log("\n## 3. Most similar course pairs (cosine over all question weights)");
const vec = c => {
  const v = []; I.forEach(k => v.push(c.interestW[k] || 0)); S.forEach(k => v.push(c.skillW[k] || 0));
  C.SCENARIOS.forEach(sc => sc.opts.forEach(o => v.push(o.w[c.id] || 0))); return v;
};
const cos = (a, b) => { let d = 0, x = 0, y = 0; a.forEach((_, i) => { d += a[i] * b[i]; x += a[i] ** 2; y += b[i] ** 2; }); return d / Math.sqrt(x * y); };
const pairs = [];
C.COURSES.forEach((a, i) => C.COURSES.slice(i + 1).forEach(b => pairs.push([a.id, b.id, cos(vec(a), vec(b))])));
pairs.sort((a, b) => b[2] - a[2]).slice(0, 14).forEach(p => console.log(`${p[0]} ~ ${p[1]}: ${p[2].toFixed(2)}`));

console.log("\n## 4. Scenario coverage (courses appearing in no / one scenario)");
const cnt = {}; C.COURSES.forEach(c => cnt[c.id] = 0);
C.SCENARIOS.forEach(sc => { const seen = new Set(); sc.opts.forEach(o => Object.keys(o.w).forEach(k => seen.add(k))); seen.forEach(k => cnt[k]++); });
console.log(Object.entries(cnt).filter(([, v]) => v <= 1).map(([k, v]) => `${k}:${v}`).join(", "));
console.log("\n## 5. Question usage (how many courses each item is weighted for)");
console.log("interests:", I.map(k => k + ":" + C.COURSES.filter(c => c.interestW[k]).length).join(" "));
console.log("skills:", S.map(k => k + ":" + C.COURSES.filter(c => c.skillW[k]).length).join(" "));
