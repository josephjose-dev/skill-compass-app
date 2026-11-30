// Local browser journey through the actual handlers, with in-memory stores and a fake provider only.
const assert = require('node:assert/strict');
const { typeSchoolCode } = require('./helpers/school-code');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
const { fakeStore, spend } = require('./ai/fixtures');
const Text = require('../school-text');
const root = path.resolve(__dirname, '..');
const evidence = path.join(root, 'handoffs/evidence');
const questions = [
  'What do you enjoy making during a school festival?', 'How do you feel when a friend asks you to explain a puzzle?',
  'What kind of work makes a rainy afternoon enjoyable?', 'Tell us about a task you finished even when it felt hard.',
  'Which part of caring for plants do you find satisfying?', 'How would you like to spend a free morning at the beach?',
  'What matters most when you choose a club to join?', 'How do you feel about planning a trip for your classmates?',
  'Tell us about helping someone learn to use a phone.', 'Whose daily work do you admire and why?',
  'What would you enjoy doing at an animal shelter?', 'How do you feel about rehearsing a play with friends?',
  'Which role appeals to you when organising a sports match?', 'Tell us about finding a creative way to reuse something.',
  'What makes a day spent learning feel worthwhile to you?'
];
async function run() {
  const { createGenerateSectionHandler } = await import('../netlify/functions/generate-section.mjs');
  const { createReasonHandler } = await import('../netlify/functions/reason.mjs');
  const { createSubmitHandler } = await import('../netlify/functions/submit.mjs');
  const { createMemoryStore } = await import('../netlify/functions/lib/db.mjs');
  const memory = createMemoryStore(); await memory.putSchool({ code: '100', active: true });
  const store = { ...memory, ...fakeStore(), getSchool: memory.getSchool };
  let question = 0, sends = 0, hold = null;
  const gemini = async body => {
    sends++;
    // Keep the first call pending long enough to inspect the accessible loading screen.
    if (sends === 1) await new Promise(resolve => { hold = resolve; });
    const schema = body.generationConfig.responseJsonSchema;
    const data = JSON.parse(body.contents[0].parts[0].text.match(/<student_text>(.*?)<\/student_text>/s)[1]);
    const ids = schema.properties.questions.items.properties.id.enum;
    const first = ids.includes('N1'), count = schema.properties.questions.maxItems;
    const selected = first ? ids : [...ids.filter(id => /c\d+$/.test(id)).slice(0, count - 2), ...ids.filter(id => /w\d+$/.test(id)).slice(0, 2)];
    const output = { labels: Object.fromEntries(data.written.map(w => [w.id, 'genuine'])), extra_courses: [],
      questions: selected.map((id, i) => ({ id, type: id === 'N7' || /w\d+$/.test(id) ? 'written' : 'choice',
        text: questions[question++], dimension: ['interest', 'strength', 'values', 'work_style', 'lived_experience', 'doubt'][i],
        ...(id === 'N7' || /w\d+$/.test(id) ? {} : { options: ['a', 'b', 'c'].map((letter, k) => ({ id: id + letter,
          text: ['Making something useful', 'Exploring a new idea', 'Working together'][k], w: { [data.allowed_courses[k].id]: 2 } })) }) })) };
    if (schema.properties.confident) output.confident = false;
    return { output, tokensIn: 100, tokensOut: 100 };
  };
  const handlers = { 'generate-section': createGenerateSectionHandler({ store, mode: 'ai', questionMode: 'counsellor', spend: spend(), gemini, thinking: { questionsFor: () => null }, log: () => {} }),
    reason: createReasonHandler({ store, mode: 'off', log: () => {} }), submit: createSubmitHandler({ store }) };
  const requests = [], errors = [], external = [], audits = [];
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/.netlify/functions/')) {
        const endpoint = url.pathname.split('/').at(-1); let raw = '';
        for await (const chunk of req) raw += chunk;
        const body = raw ? JSON.parse(raw) : null; requests.push({ endpoint, body });
        let reply;
        if (endpoint === 'school') reply = Response.json({ active: true });
        else if (endpoint === 'client-fallback') reply = Response.json({ error: 'No bank needed' }, { status: 503 });
        else reply = await handlers[endpoint](new Request('http://localhost/' + endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: raw }));
        res.writeHead(reply.status, { 'Content-Type': 'application/json' }); res.end(await reply.text()); return;
      }
      const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1), target = path.resolve(root, file);
      if (!target.startsWith(root + path.sep)) { res.writeHead(404); res.end(); return; }
      res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' })[path.extname(file)] || 'application/octet-stream');
      if (file === 'ai-mode-config.js') return res.end('globalThis.SkillCompassConfig={aiMode:"ai"};');
      if (file === 'college-data.js') return res.end('globalThis.KeralaColleges=' + JSON.stringify(require('../scripts/college-data.js').publicCollegeData()) + ';');
      if (file === 'report-data.js') return res.end('globalThis.ReportData=' + JSON.stringify({ exams: require('../data/research/exams-after12.json'), template: Text.noteTemplate }) + ';');
      res.end(fs.readFileSync(target));
    } catch (error) { errors.push(String(error)); res.writeHead(500); res.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    const page = await browser.newPage({ viewport: { width: 390, height: 900 }, reducedMotion: 'reduce' });
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : (external.push(route.request().url()), route.abort()));
    await page.clock.install();
    const audit = async label => {
      await page.addScriptTag({ path: path.join(root, 'tests/axe.min.js') });
      const violations = await page.evaluate(async () => (await axe.run()).violations);
      audits.push({ label, violations }); assert.deepEqual(violations, []);
      await page.screenshot({ path: path.join(evidence, `HANDOFF-35-${label}.png`), fullPage: true });
    };
    const begin = async () => {
    await page.goto(origin);
    await typeSchoolCode(page, '100');
    for (const name of ['Start', 'Continue', 'Class 12']) await page.getByRole('button', { name, exact: true }).click();
    await page.locator('[data-combination="cs_math"]').click();
    await page.locator('#subjects button[type=submit]').click();
    await page.locator('[data-stream-fit="yes"]').click();
    if (await page.locator('#treeForm').count()) {
      while (await page.locator('#treeForm').count()) {
        await page.locator('input[name="tree_option"]').first().check();
        await page.locator('#treeForm button[type=submit]').click();
        try { await page.waitForSelector('#treeForm, #plans', { timeout: 2000 }); } catch { break; }
      }
    } else {
      for (const f of await page.locator('#ratings fieldset:has(input[type=radio])').all()) await f.locator('input[value="2"]').check();
      await page.locator('#ratings button[type=submit]').click();
      if (await page.locator('[data-field]').count()) await page.locator('[data-field]').first().click();
      for (const f of await page.locator('#choices fieldset').all()) await f.locator('input[type=checkbox]').first().check();
      await page.locator('#choices button[type=submit]').click();
    }
    await page.locator('#plan-years').selectOption({ index: 1 }); await page.locator('#plan-where').selectOption('near_home');
    await page.locator('#plan-district').selectOption('prefer_not'); await page.locator('#plans button[type=submit]').click();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.locator('#dreamForm').waitFor();
    await page.locator('#skipDream').click();
    await page.locator('#mattersForm').waitFor();
    await page.locator('#skipMatters').click();
    await page.locator('#sectionLoading').waitFor();
    };
    await begin();
    assert.equal(await page.locator('h1').innerText(), 'Preparing follow-up questions before your result');
    assert.equal(await page.locator('#sectionLoading').getAttribute('role'), 'status');
    assert.equal(await page.locator('#sectionLoading').getAttribute('aria-live'), 'polite');
    assert.equal(await page.locator('.personalising-bars span').first().evaluate(e => getComputedStyle(e).animationName), 'none');
    await audit('loading'); hold();
    for (let batch = 1; batch <= 3; batch++) {
      await page.locator('#personalised').waitFor();
      const fields = await page.locator('#personalised fieldset').all();
      assert.equal(fields.length, batch === 1 ? 4 : batch === 2 ? 6 : 7);
      for (const f of fields) {
        const textarea = f.locator('textarea'); assert.ok(await textarea.isVisible());
        if (await f.locator('input[type=checkbox]').count()) {
          assert.equal(await f.getByText('Or write your own', { exact: true }).count(), 1);
          await f.locator('input[type=checkbox]').first().check();
          await textarea.fill('I enjoy drawing posters with friends.');
        } else await textarea.fill('I enjoy making things for school festivals.');
      }
      if (batch === 3) await audit('questions');
      await page.locator('#personalised button[type=submit]').click();
    }
    await page.locator('#experience').waitFor(); await page.getByRole('button', { name: 'Skip', exact: true }).click();
    await page.getByText('0001-100', { exact: true }).waitFor(); await audit('result');
    const saved = (await memory.listResponses())[0];
    assert.equal(saved.ai_questions_asked, 15); assert.ok(Number.isInteger(saved.elapsed_ms));
    assert.equal(sends, 3); assert.equal(requests.filter(x => x.endpoint === 'generate-section').length, 3);
    assert.equal(requests.filter(x => x.endpoint === 'client-fallback').length, 0, 'the retired Fallback bank is never requested');
    assert.ok(requests.filter(x => x.endpoint === 'generate-section').every(x => Number.isInteger(x.body.elapsed_ms)));
    sends = 0; question = 0; requests.length = 0;
    await begin(); hold(); await page.locator('#personalised').waitFor();
    // Form level: ticking only "Or write your own" with an empty box is not an answer.
    const choiceSets = await page.locator('#personalised fieldset:has(input[type=checkbox])').all();
    for (const f of choiceSets.slice(1)) await f.locator('input[type=checkbox]').first().check();
    await choiceSets[0].locator('input[value=other]').check();
    await page.locator('#personalised button[type=submit]').click();
    assert.equal(await page.locator('#sectionError').innerText(), Text.t('quiz.please.choose.an.answer.for.each.2'), 'an empty write-your-own tick is refused');
    assert.equal(requests.filter(x => x.endpoint === 'generate-section').length, 1, 'nothing was sent for the refused form');
    await page.locator('#personalised textarea').first().fill('I enjoy painting and making posters.');
    // Owner 2026-11-19: no quiz time limit. Twenty (or more) minutes later the student is still on their questions.
    await page.clock.fastForward(1200000);
    await page.waitForTimeout(300);
    assert.ok(await page.locator('#personalised').isVisible(), 'no time limit: still on the AI questions after twenty minutes');
    assert.equal(await page.getByText('0002-100', { exact: true }).count(), 0, 'no template result was forced');
    assert.equal(sends, 1); assert.equal(requests.filter(x => x.endpoint === 'generate-section').length, 1);
    assert.equal(requests.filter(x => x.endpoint === 'reason').length, 0);
    assert.equal(requests.filter(x => x.endpoint === 'client-fallback').length, 0);
    await audit('no-time-limit');
    assert.deepEqual(errors, []); assert.deepEqual(external, []);
    console.log('PASS: actual handlers with fake provider, 4 + 6 + 5 questions, visible writing, accessible reduced-motion loading, Response metrics, no twenty-minute cut-off, zero external requests.');
  } finally {
    fs.writeFileSync(path.join(evidence, 'HANDOFF-35-browser.json'), JSON.stringify({ sends, audits, errors, external }, null, 2));
    await browser?.close(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
  }
}
run().catch(e => { console.error(e); process.exitCode = 1; });
