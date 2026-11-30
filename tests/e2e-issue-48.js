// Local synthetic journey for Nearby colleges (#48, ADR-0008): location allowed, denied and unsupported,
// at 390 and 1280 px. Proves the privacy rules (no coordinates in any request, log, storage, saved Response,
// feedback or page text), that the top 3 never change with location, axe 0, and no third-party requests.
// A mocked browser location is used; no provider, database or live service is called.
const assert = require('node:assert/strict');
const { typeSchoolCode } = require('./helpers/school-code');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const evidence = path.join(root, 'handoffs/evidence');
const Text = require('../school-text.js');
const Nearby = require('../nearby-colleges.js');
const exams = require('../data/research/exams-after12.json');
const { publicCollegeData } = require('../scripts/college-data.js');
const collegeData = publicCollegeData();
const catalog = require('../catalog.js');

// Distinctive device point, in Kottayam district. Its rounded forms are also searched for.
const DEVICE = { latitude: 9.5871234, longitude: 76.5392871 };
const NEEDLES = [/9\.5871/, /76\.5392/, /(?<![\d.])9\.59(?!\d)/, /(?<![\d.])76\.54(?!\d)/, /9\.587/, /76\.539/];
const section = { id: 'personalised', questions: Array.from({ length: 6 }, (_, i) => ({
  id: 'smoke' + i, text: 'Local synthetic question ' + (i + 1), type: i < 4 ? 'choice' : 'written',
  ...(i < 4 ? { options: [{ id: 'first', text: 'Synthetic first option' }, { id: 'second', text: 'Synthetic second option' }] } : {})
})) };
const LIKED = { code: 3, data: 3, m_code: 3, m_maths: 2, m_design: 2, visual: 1, build: 1 };

function startServer(state) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/.netlify/functions/')) {
      const endpoint = url.pathname.split('/').at(-1);
      let body = '';
      for await (const chunk of req) body += chunk;
      res.setHeader('Content-Type', 'application/json');
      if (endpoint === 'submit') { state.submits.push(body); await state.gate; res.end(JSON.stringify({ report_id: '0001-100' })); return; }
      if (endpoint === 'feedback') { state.feedback.push(body); res.end(JSON.stringify({ ok: true })); return; }
      if (endpoint === 'generate-section') { res.writeHead(503); res.end('{}'); return; }
      res.end(JSON.stringify(({ school: { active: true }, 'client-fallback': { section } })[endpoint] || {}));
      return;
    }
    const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    const target = path.resolve(root, file);
    if (!target.startsWith(root + path.sep)) { res.writeHead(404); res.end(); return; }
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' })[path.extname(file)] || 'application/octet-stream');
    if (file === 'ai-mode-config.js') return res.end('globalThis.SkillCompassConfig = ' + JSON.stringify({ aiMode: 'fallback' }) + ';');
    if (file === 'report-data.js') return res.end('globalThis.ReportData = ' + JSON.stringify({ exams, template: Text.noteTemplate }) + ';');
    if (file === 'college-data.js') return res.end('globalThis.KeralaColleges = ' + JSON.stringify(collegeData) + ';');
    if (!fs.existsSync(target)) { res.writeHead(404); res.end(); return; }
    res.end(fs.readFileSync(target));
  });
}

function instrument(mode, device) {
  window.__sink = []; window.__geoCalls = 0;
  const record = (kind, args) => { try { window.__sink.push(kind + ' ' + args.map(a => typeof a === 'string' ? a : JSON.stringify(a)).join(' ')); } catch { /* unserialisable */ } };
  for (const k of ['log', 'info', 'warn', 'error', 'debug']) { const original = console[k]; console[k] = (...a) => { record('console.' + k, a); original.apply(console, a); }; }
  const nativeFetch = window.fetch;
  window.fetch = (input, init) => { record('fetch', [String(input && input.url || input), init && init.body || '']); return nativeFetch.call(window, input, init); };
  const open = XMLHttpRequest.prototype.open, send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url) { record('xhr.open', [method, String(url)]); return open.apply(this, arguments); };
  XMLHttpRequest.prototype.send = function (body) { record('xhr.send', [String(body)]); return send.apply(this, arguments); };
  navigator.sendBeacon = (url, data) => { record('beacon', [String(url), String(data)]); return true; };
  const setItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) { record('storage', [key, value]); return setItem.call(this, key, value); };
  const NativeSocket = window.WebSocket;
  window.WebSocket = function (url) { record('websocket', [String(url)]); return new NativeSocket(url); };
  if (mode === 'unsupported') { Object.defineProperty(navigator, 'geolocation', { value: undefined, configurable: true }); return; }
  const geo = navigator.geolocation;
  if (mode === 'denied') {
    geo.getCurrentPosition = (ok, err) => { window.__geoCalls++; setTimeout(() => err({ code: 1, message: 'User denied Geolocation' }), 50); };
  } else {
    const original = geo.getCurrentPosition.bind(geo);
    geo.getCurrentPosition = (...args) => { window.__geoCalls++; return original(...args); };
  }
  const watch = geo.watchPosition ? geo.watchPosition.bind(geo) : null;
  geo.watchPosition = (...args) => { window.__geoCalls += 100; return watch && watch(...args); };
  void device;
}

async function runQuiz(page, origin, { where, district }) {
  await page.goto(origin + '/');
  await typeSchoolCode(page, '100');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click(); // #41 promise screen
  await page.getByRole('button', { name: 'Class 12', exact: true }).click();
  await page.locator('[data-group=math]').click();
  await page.getByRole('button', { name: 'Yes', exact: true }).click(); // Did you take Maths?
  await page.locator('#subjects').waitFor(); // #41 Strongest subjects are optional
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  for (const field of await page.locator('#ratings fieldset:has(input[type=radio])').all()) {
    const name = await field.locator('input[type=radio]').first().getAttribute('name');
    await field.locator(`input[value="${LIKED[name] ?? 0}"]`).check();
  }
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  if (await page.locator('[data-field]').count()) await page.locator('[data-field]').first().click();
  for (const field of await page.locator('#choices fieldset').all()) await field.locator('input[type=checkbox]').first().check();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.locator('#plans').waitFor();
  await page.locator('#plan-years').selectOption('3'); await page.locator('#plan-where').selectOption(where); await page.locator('#plan-district').selectOption(district);
  await page.getByRole('button', { name: 'See my results', exact: true }).click();
  await page.locator('#personalised').waitFor();
  for (const field of await page.locator('#personalised fieldset').all()) {
    if (await field.locator('input[type=checkbox]').count()) await field.locator('input[type=checkbox]').first().check();
    else await field.locator('textarea').fill('I enjoy building small projects.');
  }
  await page.getByRole('button', { name: 'Continue', exact: true }).click(); await page.locator('#experience').waitFor(); await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await page.locator('.course-result').first().waitFor();
}

const top3 = page => page.evaluate(() => [...document.querySelectorAll('.course-result')].map(a => [a.querySelector('h2').textContent, a.querySelector('h2 + p').textContent]));
const leaks = text => NEEDLES.filter(needle => needle.test(text)).map(String);
const offered = id => collegeData.colleges.filter(c => c.courseIds.includes(id)).length;
const kmOf = text => Number(/About (\d+) km/.exec(text)[1]);

async function scenario(browser, origin, state, width, mode, audits, external, errors, results) {
  const release = state.release;
  const context = await browser.newContext({ viewport: { width, height: 900 }, geolocation: DEVICE, permissions: mode === 'allowed' ? ['geolocation'] : [] });
  const page = await context.newPage();
  const requests = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', request => requests.push(request.url() + ' ' + (request.postData() || '')));
  await page.route('**/*', route => {
    if (new URL(route.request().url()).origin !== origin) { external.push(route.request().url()); return route.abort(); }
    return route.continue();
  });
  await page.addInitScript(instrument, mode);
  const plans = mode === 'allowed' ? { where: 'near_home', district: 'kottayam' } : { where: 'kerala', district: 'prefer_not' };
  await runQuiz(page, origin, plans);
  // Nothing has asked the phone for its location yet, and no list pretends to know it.
  assert.equal(await page.evaluate(() => window.__geoCalls), 0, 'location requested before the tap');
  const before = await top3(page);
  assert.equal(before.length, 3);
  const article = i => page.locator('.course-result').nth(i);
  const ids = await page.evaluate(names => names.map(name => CATALOG.COURSES.find(c => c.name === name.replace(/^\d+\.\s*/, '')).id), before.map(r => r[0]));
  const listed = ids.map(id => collegeData.colleges.some(c => c.courseIds.includes(id)));
  for (let i = 0; i < 3; i++) {
    const section = article(i).locator('.nearby-list');
    await section.waitFor();
    assert.equal(await section.getByRole('heading', { name: 'Nearby colleges' }).count(), 1);
    // Well-known list stays exactly where it was.
    assert.equal(await article(i).getByRole('heading', { name: 'Colleges to explore' }).count(), 1);
    if (!listed[i]) assert.match(await section.innerText(), /Not yet listed/);
  }
  const panel = page.locator('#nearbyPanel');
  await panel.waitFor();
  const find = page.getByRole('button', { name: 'Find colleges near me', exact: true });
  const picker = page.locator('#nearbyDistrict');
  assert.equal(await find.count(), 1);
  async function audit(name) {
    await page.addScriptTag({ path: path.join(root, 'tests/axe.min.js') });
    const violations = await page.evaluate(async () => (await axe.run()).violations);
    audits.push({ width, mode, name, violations }); assert.deepEqual(violations, []);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'horizontal overflow');
  }
  const shot = name => page.screenshot({ path: path.join(evidence, `issue-48-${width}-${mode}-${name}.png`), fullPage: true });

  if (mode === 'allowed') {
    assert.match(await page.locator('#nearbyStatus').innerText(), /centre of Kottayam district/);   // the plans district stood in until the tap
    await find.click();
    await page.getByText('Showing colleges near where you are now.').waitFor();
    assert.equal(await page.evaluate(() => window.__geoCalls), 1, 'exactly one request, on the tap');
    const lists = [], names = [];
    for (let i = 0; i < 3; i++) { lists.push(await article(i).locator('.nearby-list').innerText()); names.push(await article(i).locator('.nearby-list a.nearby-name').allInnerTexts()); }
    ids.forEach((id, i) => {
      if (!listed[i]) return;
      const expected = Nearby.forCourse(collegeData, { courseId: id, origin: { lat: Math.round(DEVICE.latitude * 100) / 100, lon: Math.round(DEVICE.longitude * 100) / 100 }, nearHome: true });
      assert.equal(expected.items.length, Math.min(8, offered(id)));
      assert.deepEqual(expected.items.map(item => item.name), names[i]);
      const km = [...lists[i].matchAll(/About (\d+) km/g)].map(m => Number(m[1]));
      assert.deepEqual(km, [...km].sort((a, b) => a - b));
      assert.match(lists[i], /OpenStreetMap/);
    });
    await audit('located'); await shot('located');
  } else if (mode === 'denied') {
    assert.match(await article(0).locator('.nearby-list').innerText(), /Tap Find colleges near me or choose your district|Not yet listed/);
    await find.click();
    await page.getByText('We could not use your location. Choose your district instead.').waitFor();
    assert.equal(await page.evaluate(() => window.__geoCalls), 1);
    await audit('denied'); await shot('denied');
    await picker.selectOption('idukki');
    await page.getByText('Showing colleges near the centre of Idukki district.').waitFor();
    const firstListed = ids.indexOf([...ids].filter(id => offered(id)).sort((a, b) => offered(b) - offered(a))[0]);
    const text = await article(firstListed).locator('.nearby-list').innerText();
    const km = [...text.matchAll(/About (\d+) km/g)].map(m => Number(m[1]));
    assert.equal(km.length, Math.min(3, offered(ids[firstListed])), 'everyday list shows the nearest few');
    assert.deepEqual(km, [...km].sort((a, b) => a - b));
    assert.equal(kmOf(text), km[0]);
    await audit('district'); await shot('district');
  } else {
    await find.click();
    await page.getByText('Your phone could not tell where you are. Choose your district instead.').waitFor();
    await picker.selectOption('palakkad');
    await page.getByText('Showing colleges near the centre of Palakkad district.').waitFor();
    await audit('unsupported-district');
  }
  const during = await top3(page);
  assert.deepEqual(during, before, 'the top 3 changed with location');

  // The save is still in flight: let it finish, then everything re-renders. The Nearby lists must survive and the top 3 must not move.
  release();
  await page.locator('#reportId', { hasText: '0001-100' }).waitFor();
  await page.locator('.nearby-list').first().waitFor();
  assert.deepEqual(await top3(page), before);
  assert.equal(await page.locator('.nearby-list').count(), 3);
  if (mode !== 'unsupported') assert.ok(await page.locator('.nearby-list li').count() > 0);
  // Send feedback after location was used: it must carry nothing about where the student is.
  await page.locator('#felt_right').selectOption('3'); await page.locator('#discovered_course').selectOption('yes'); await page.locator('#recommend').selectOption('7');
  await page.locator('#wanted_course_id').selectOption(ids[0]);
  await page.getByRole('button', { name: 'Send feedback' }).click();
  await page.getByText('Thank you for your feedback.', { exact: false }).waitFor();

  // Privacy: every request, saved Response, feedback, log, storage entry and the printed page itself.
  const visited = await page.evaluate(() => ({ sink: window.__sink, local: JSON.stringify({ ...localStorage }), session: JSON.stringify({ ...sessionStorage }), cookie: document.cookie, href: location.href, name: window.name, title: document.title, text: document.body.innerText, html: document.documentElement.outerHTML }));
  const everything = { requests: requests.join('\n'), submits: state.submits.join('\n'), feedback: state.feedback.join('\n'), sink: visited.sink.join('\n'), local: visited.local, session: visited.session, cookie: visited.cookie, href: visited.href, name: visited.name, title: visited.title, text: visited.text, html: visited.html };
  for (const [where, text] of Object.entries(everything)) assert.deepEqual(leaks(text), [], 'coordinates found in ' + where);
  assert.equal(state.submits.length, 1);
  assert.doesNotMatch(state.submits[0] + state.feedback[0], /latitude|longitude|geolocation|"lat"|"lon"|nearby/i);
  assert.equal(await page.locator('[class*=bvm i], [class*=spotlight i], [data-bvm]').count(), 0);
  results.push({ width, mode, ids, top3: before, requests: requests.length, submitBytes: state.submits[0].length });
  await context.close();
}

async function run() {
  let browser;
  const audits = [], external = [], errors = [], results = [];
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    for (const width of [390, 1280]) for (const mode of ['allowed', 'denied', 'unsupported']) {
      // Each scenario has its own server state so request records cannot mix.
      const own = { submits: [], feedback: [] };
      own.gate = new Promise(resolve => { own.release = resolve; });
      const scenarioServer = startServer(own);
      await new Promise(resolve => scenarioServer.listen(0, '127.0.0.1', resolve));
      try { await scenario(browser, 'http://127.0.0.1:' + scenarioServer.address().port, own, width, mode, audits, external, errors, results); }
      finally { await new Promise(resolve => scenarioServer.close(resolve)); }
    }
    assert.deepEqual(external, [], 'third-party requests (including map tiles)');
    assert.deepEqual(errors, []);
    const first = JSON.stringify(results[0].top3);
    for (const r of results) assert.equal(JSON.stringify(r.top3), first, 'top 3 differs between runs');
    assert.ok(results.some(r => r.ids.some(id => !collegeData.colleges.some(c => c.courseIds.includes(id)))), 'a Course with no Kerala record exercised');
    console.log('PASS: Nearby colleges, location allowed/denied/unsupported at 390/1280, top 3 identical in all runs, no coordinates in any request/log/storage/Response/feedback/page, axe 0, third-party requests 0.');
  } finally {
    fs.writeFileSync(path.join(evidence, 'issue-48-browser-audits.json'), JSON.stringify({ audits, external, errors, results }, null, 2));
    await browser?.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
