// Owner 2026-11-19: no time limit, and a failed AI request never throws away AI work. Local browser journey through the
// actual handlers, with in-memory stores and a fake provider only (no network, no paid calls).
const assert = require('node:assert/strict');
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
  const requests = [], errors = [], external = [], audits = [], replies = [];
  let failNext = null; // a predicate on (endpoint, body): the matching request gets a plain 503 (not retryable)
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/.netlify/functions/')) {
        const endpoint = url.pathname.split('/').at(-1); let raw = '';
        for await (const chunk of req) raw += chunk;
        const body = raw ? JSON.parse(raw) : null; requests.push({ endpoint, body });
        let reply;
        if (failNext && failNext(endpoint, body)) { failNext = null; reply = Response.json({ error: 'Overloaded' }, { status: 503 }); }
        else if (endpoint === 'school') reply = Response.json({ active: true });
        else if (endpoint === 'client-fallback') reply = Response.json({ error: 'No bank needed' }, { status: 503 });
        else reply = await handlers[endpoint](new Request('http://localhost/' + endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: raw }));
        replies.push({ endpoint, status: reply.status });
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
      await page.screenshot({ path: path.join(evidence, `NO-LIMIT-${label}.png`), fullPage: true });
    };
    const begin = async () => {
    await page.goto(origin);
    // No school code: the open link starts on the welcome screen; report id 0001-100 below proves school_code 100.
    await page.locator('#start').waitFor();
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
    };
    const answerForm = async () => {
      await page.locator('#personalised').waitFor();
      for (const f of await page.locator('#personalised fieldset').all()) {
        if (await f.locator('input[type=checkbox]').count()) await f.locator('input[type=checkbox]').first().check();
        else await f.locator('textarea').fill('I enjoy making things for school festivals.');
      }
      await page.locator('#personalised button[type=submit]').click();
    };
    const count = endpoint => requests.filter(x => x.endpoint === endpoint).length;

    // A. The first AI request fails: "Try again" (not the template), and one retry sends exactly one new request.
    failNext = endpoint => endpoint === 'generate-section';
    await begin();
    await page.locator('#retrySection').waitFor();
    assert.equal(await page.locator('#resultNow').innerText(), Text.t('quiz.show.result.now'));
    assert.equal(count('generate-section'), 1);
    await audit('no-limit-retry');
    await page.locator('#retrySection').click();
    await page.locator('#personalised').waitFor();
    assert.equal(count('generate-section'), 2, 'Try again sent exactly one new request');
    assert.equal(count('reason'), 0);

    // B. The second batch fails: the section closes with batch 1 plus the closing questions, and the note is still
    // requested with batches_seen 1 and every answered id.
    const firstIds = await page.locator('#personalised fieldset').evaluateAll(fs => fs.length);
    failNext = (endpoint, body) => endpoint === 'generate-section' && body?.ai_session_id;
    await answerForm();
    await page.locator('#personalised').waitFor();
    const closingFields = await page.locator('#personalised fieldset').count();
    assert.ok(closingFields >= 1 && closingFields <= 2, 'only the closing questions follow a failed batch');
    await answerForm();
    if (await page.locator('#experience').count() === 0) await page.locator('#experience').waitFor();
    await page.getByRole('button', { name: 'Skip', exact: true }).click();
    await page.getByText('0001-100', { exact: true }).waitFor();
    const reasonCalls = requests.filter(x => x.endpoint === 'reason');
    assert.equal(reasonCalls.length, 1, 'the note is still requested');
    assert.equal(reasonCalls[0].body.batches_seen, 1);
    assert.ok(Object.keys(reasonCalls[0].body.section_answers).length + Object.keys(reasonCalls[0].body.written || {}).length >= firstIds,
      'batch 1 answers are kept');
    assert.equal(replies.filter(x => x.endpoint === 'reason')[0].status, 200, 'reason accepted the truncated section');
    assert.equal(count('client-fallback'), 0);
    assert.deepEqual(errors, []); assert.deepEqual(external, []);
    console.log('PASS: failed first batch shows Try again and retries with one request; failed batch 2 keeps batch 1 and still asks for the note (batches_seen 1).');
  } finally {
    await browser?.close(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
  }
}
run().catch(e => { console.error(e); process.exitCode = 1; });
