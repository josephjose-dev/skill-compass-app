const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

test('built student page has every same-origin HTML and CSS asset in dist', () => {
  const root = path.resolve(__dirname, '..');
  execFileSync(process.execPath, ['scripts/build-dist.js'], { cwd: root });
  const html = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8');
  const assets = [...html.matchAll(/<(?:script|link|img|source)\b[^>]*?\b(?:src|href)=["']([^"']+)["']/gi)].map(m => m[1]);
  for (const css of assets.filter(a => a.endsWith('.css'))) {
    assert.ok(fs.existsSync(path.join(root, 'dist', css)), css + ' missing from dist');
    const text = fs.readFileSync(path.join(root, 'dist', css), 'utf8');
    assets.push(...[...text.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map(m => path.posix.join(path.posix.dirname(css), m[1])));
  }
  for (const asset of assets) {
    assert.ok(!/^(?:https?:)?\/\//.test(asset), 'Student asset must be same-origin');
    assert.ok(fs.existsSync(path.join(root, 'dist', asset)), asset + ' missing from dist');
  }
  for (const privatePath of ['local', 'handoffs', 'tests', 'backend', '.env']) {
    assert.equal(fs.existsSync(path.join(root, 'dist', privatePath)), false, 'Private path copied: ' + privatePath);
  }
});

test('built report data contains only the approved public note text, with no internal status or rules', () => {
  const root = path.resolve(__dirname, '..');
  execFileSync(process.execPath, ['scripts/build-dist.js'], { cwd: root });
  const browser = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(root, 'dist/report-data.js'), 'utf8'), browser);
  const shipped = JSON.parse(JSON.stringify(browser.ReportData.template));
  assert.deepEqual(Object.keys(shipped).sort(), ['clear', 'close', 'closing']);
  const approved = require('../school-text.js').noteTemplate;
  assert.deepEqual(shipped.clear, approved.clear);
  assert.deepEqual(shipped.close, approved.close);
  assert.equal(shipped.closing, approved.closing);
});

test('the dist build ships the college data the page needs, and only that: no research fields', () => {
  const { validateCollegeDataset } = require('../college-dataset.js');
  const colleges = require('../data/kerala-colleges.json');
  const root = path.resolve(__dirname, '..');
  execFileSync(process.execPath, ['scripts/build-dist.js'], { cwd: root });
  const browser = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(root, 'dist/college-data.js'), 'utf8'), browser);
  const shipped = JSON.parse(JSON.stringify(browser.KeralaColleges));
  assert.equal(shipped.colleges.length, colleges.colleges.length);
  assert.match(shipped.attribution, /OpenStreetMap contributors.*ODbL/);
  assert.equal(shipped.districts.length, 14);
  for (const college of shipped.colleges) {
    assert.deepEqual(Object.keys(college).sort(), ['coordPrecision', 'courseIds', 'district', 'lat', 'lon', 'name', 'officialUrl', 'source', 'verifiedOn']);
  }
  const original = colleges.colleges.find(c => c.name === shipped.colleges[0].name);
  assert.deepEqual(shipped.colleges[0].courseIds, original.courseIds);
  assert.equal(shipped.colleges[0].officialUrl, original.officialUrl);
  for (const asset of ['nearby-colleges.js', 'school-nearby.js', 'college-data.js']) assert.ok(fs.existsSync(path.join(root, 'dist', asset)), asset + ' missing from dist');
  assert.match(fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8'), /college-data\.js[\s\S]*nearby-colleges\.js[\s\S]*school-nearby\.js/);
  assert.deepEqual(validateCollegeDataset(colleges, require('../catalog.js').COURSES.map(c => c.id)), []);
});
