const path = require('path'); const S = require(path.resolve('scoring.js')); const C = require(path.resolve('catalog.js'));
let seed = +(process.env.SEED||4242); const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const GROUPS = Object.keys(C.ACTIVITY_SETS);
const course = id => C.COURSES.find(c => c.id === id);
function answerTies(g, ratings, target, noise) {
  const info = S.fieldsToAsk(g, ratings); let pick = null, fields = info.fields || [];
  if (info.needsPicker) { const opts = info.pickerOptions.map(o => o.id); const tf = course(target) ? course(target).field : null;
    pick = (!noise || rnd() > 0.2) && target && opts.includes(tf) ? tf : opts[Math.floor(rnd() * opts.length)]; fields = S.fieldsToAsk(g, ratings, pick).fields; }
  const ans = {};
  for (const f of fields) for (const q of S.visibleTiebreakers(g, f)) {
    let best = null, bw = 0; for (const o of q.options) { const w = (o.w || {})[target] || 0; if (w > bw) { bw = w; best = o; } }
    ans[q.id] = (best && !(noise && rnd() < 0.2)) ? best.id : q.options[Math.floor(rnd() * q.options.length)].id;
  }
  return { ans, pick };
}
function persona(g, target) { const r = {}; for (const it of C.ACTIVITY_SETS[g]) { const w = course(target).activityW[it] || 0; r[it] = w >= 2 ? 3 : w === 1 ? 2 : Math.floor(rnd() * 2); } return r; }
let rows = [], t1 = 0, t3 = 0, n = 0, worst = [];
for (const g of GROUPS) for (const c of S.eligibleCourses(g)) {
  n++; const r = persona(g, c); const { ans, pick } = answerTies(g, r, c, false); const res = S.score(g, r, ans, pick);
  const rank = res.findIndex(x => x.id === c) + 1; if (rank === 1) t1++; if (rank <= 3) t3++;
  let hit = 0; for (let k = 0; k < 200; k++) { const rr = persona(g, c); for (const a in rr) if (rnd() < 0.3) rr[a] = Math.max(0, Math.min(3, rr[a] + (rnd() < .5 ? -1 : 1)));
    const t = answerTies(g, rr, c, true); if (S.score(g, rr, t.ans, t.pick).slice(0, 3).some(x => x.id === c)) hit++; }
  worst.push([g + ':' + c, hit / 200]); if (rank > 1) rows.push(`${g}:${c} rank ${rank} (top: ${res.slice(0, 2).map(x => x.id).join(',')})`);
}
worst.sort((a, b) => a[1] - b[1]);
console.log(`Clear persona per (stream, course): top-1 ${t1}/${n}, top-3 ${t3}/${n}`); rows.forEach(r => console.log('  miss', r));
console.log(`Noisy top-3 mean ${(worst.reduce((a, b) => a + b[1], 0) / n * 100).toFixed(1)}%, worst: ${worst.slice(0, 5).map(x => x[0] + ' ' + (x[1] * 100).toFixed(0) + '%').join(', ')}`);
const exp = {}, obs = {}; let inel = 0;
for (let k = 0; k < 40000; k++) { const g = GROUPS[k % 5]; const r = {}; C.ACTIVITY_SETS[g].forEach(a => r[a] = Math.floor(rnd() * 4));
  const el = S.eligibleCourses(g); el.forEach(id => exp[id] = (exp[id] || 0) + 1 / el.length);
  const { ans, pick } = answerTies(g, r, null, true); const res = S.score(g, r, ans, pick); obs[res[0].id] = (obs[res[0].id] || 0) + 1; if (res.slice(0, 3).some(x => !el.includes(x.id))) inel++; }
const fr = C.COURSES.map(c => [c.id, (obs[c.id] || 0) / exp[c.id]]).sort((a, b) => b[1] - a[1]);
console.log(`Fairness max/min ${(fr[0][1] / fr[fr.length - 1][1]).toFixed(2)} | high ${fr.slice(0, 3).map(x => x[0] + ' ' + x[1].toFixed(2)).join(', ')} | low ${fr.slice(-3).map(x => x[0] + ' ' + x[1].toFixed(2)).join(', ')} | ineligible ${inel}`);
for (const g of GROUPS) { const e = {}, o = {}; const el = S.eligibleCourses(g);
  for (let k = 0; k < 12000; k++) { const r = {}; C.ACTIVITY_SETS[g].forEach(a => r[a] = Math.floor(rnd() * 4)); const t = answerTies(g, r, null, true); const top = S.score(g, r, t.ans, t.pick)[0].id; o[top] = (o[top] || 0) + 1; }
  const f = el.map(id => [id, (o[id] || 0) / (12000 / el.length)]).sort((a, b) => b[1] - a[1]);
  console.log(`${g.padEnd(10)} ratio ${(f[0][1] / Math.max(f[f.length - 1][1], 0.01)).toFixed(2)} high ${f.slice(0, 2).map(x => x[0] + ' ' + x[1].toFixed(2)).join(', ')} low ${f.slice(-3).map(x => x[0] + ' ' + x[1].toFixed(2)).join(', ')}`); }
