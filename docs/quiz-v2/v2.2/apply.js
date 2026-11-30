const fs = require('fs'); const Dz = require('./design.js');
const src = fs.readFileSync('catalog.js', 'utf8').split('\r\n').join('\n');
const end = src.indexOf('\n};\n') + 3;
const obj = JSON.parse(src.slice('var CATALOG = '.length, end - 1));
for (const [id, [label, w]] of Object.entries(Dz.items)) {
  obj.ACTIVITIES.push({ id, label });
  for (const c in w) { const co = obj.COURSES.find(x => x.id === c); if (!co) throw new Error('no course ' + c); co.activityW[id] = w[c]; }
}
for (const g in Dz.sets) obj.ACTIVITY_SETS[g] = Dz.sets[g];
for (const g of Object.keys(obj.ACTIVITY_SETS)) {
  const set = obj.ACTIVITY_SETS[g];
  obj.COURSES.filter(c => c.eligibleGroups.includes(g)).forEach(c => { if (!set.some(i => c.activityW[i])) console.log('UNREACHABLE', g, c.id); });
}
fs.writeFileSync('catalog.js', 'var CATALOG = ' + JSON.stringify(obj, null, 2) + ';' + src.slice(end));
