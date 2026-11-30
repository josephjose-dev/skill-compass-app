// #73: local synthetic full student journey for Ticket #73 (Guaranteed Dream slot and clash talk).
// HTTP boundaries only; drives real handlers with fake Gemini provider.
const assert = require('node:assert/strict');
const { typeSchoolCode } = require('./helpers/school-code');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const evidence = path.join(root, 'handoffs/evidence');
const Text = require('../school-text.js');
const exams = require('../data/research/exams-after12.json');

const DREAM_TEXT = 'I really love actuarial and data analysis';

async function createMock() {
  const { createGenerateSectionHandler } = await import('../netlify/functions/generate-section.mjs');
  const { createReasonHandler } = await import('../netlify/functions/reason.mjs');
  const { createSubmitHandler } = await import('../netlify/functions/submit.mjs');
  const { createMemoryStore } = await import('../netlify/functions/lib/db.mjs');
  const { fakeStore, spend } = await import('./ai/fixtures.js');

  const memory = createMemoryStore();
  await memory.putSchool({ code: '100', active: true, name: 'Synthetic School' });
  const store = { ...memory, ...fakeStore(), getSchool: memory.getSchool };

  const calls = [];

  const gemini = async body => {
    const schema = body.generationConfig?.responseJsonSchema || {};
    const promptText = body.contents?.[0]?.parts?.[0]?.text || '';
    if (schema.properties?.questions) {
      const data = JSON.parse(promptText.match(/<student_text>(.*?)<\/student_text>/s)[1]);
      const output = {
        labels: Object.fromEntries((data.written || []).map(w => [w.id, 'genuine'])),
        extra_courses: [],
        questions: [
          {
            id: 'N1',
            type: 'choice',
            text: 'How do you prefer solving technical problems?',
            options: [
              { id: 'N1a', text: 'Working with software and applications', w: { bca: 2, cyber: 1 } },
              { id: 'N1b', text: 'Building physical prototypes', w: { coreeng: 2 } },
              { id: 'N1c', text: 'Exploring mathematical algorithms', w: { aiml: 2 } }
            ]
          },
          {
            id: 'N2',
            type: 'choice',
            text: 'Which project sounds most engaging?',
            options: [
              { id: 'N2a', text: 'Securing networks against threats', w: { cyber: 2 } },
              { id: 'N2b', text: 'Creating computer graphics tools', w: { bca: 2 } },
              { id: 'N2c', text: 'Training intelligent algorithms', w: { aiml: 2 } }
            ]
          },
          {
            id: 'N3',
            type: 'choice',
            text: 'How do you like organizing project information?',
            options: [
              { id: 'N3a', text: 'Structuring databases', w: { bca: 1, cyber: 1 } },
              { id: 'N3b', text: 'Managing team schedules', w: { coreeng: 1 } },
              { id: 'N3c', text: 'Automating tasks with code', w: { aiml: 1 } }
            ]
          },
          {
            id: 'N7',
            type: 'written',
            text: 'Tell us about a time you worked with numbers or data.'
          }
        ],
        dream_course_ids: [{ course_id: 'stats', quote: 'actuarial and data analysis' }]
      };
      return { output, tokensIn: 100, tokensOut: 100 };
    }
    if (schema.properties?.adjustments) {
      const data = JSON.parse(promptText.match(/<student_text>(.*?)<\/student_text>/s)[1]);
      const top2 = data.ranking.slice(0, 2);
      const output = {
        labels: Object.fromEntries((data.written || []).map(w => [w.id, 'genuine'])),
        adjustments: [],
        dream_course_ids: [{ course_id: 'stats', quote: 'actuarial and data analysis' }],
        note: {
          courses: [
            { course_id: top2[0].id, explanation: 'You enjoy computing and practical software tools.', evidence: [] },
            { course_id: top2[1].id, explanation: 'Your mathematics background fits this technical field.', evidence: [] },
            { course_id: 'stats', explanation: 'Your interest in numbers and data fits actuarial analysis.', evidence: [{ quote: 'actuarial and data analysis' }] }
          ],
          overall: 'Your answers reflect an analytical direction. In your own words: “actuarial and data analysis”'
        }
      };
      return { output, tokensIn: 100, tokensOut: 100 };
    }
    throw new Error('Unknown gemini request: ' + JSON.stringify(schema));
  };

  const handlers = {
    'generate-section': createGenerateSectionHandler({
      store,
      mode: 'ai',
      questionMode: 'four',
      spend: spend(),
      gemini,
      thinking: { questionsFor: () => null },
      log: () => {}
    }),
    reason: createReasonHandler({
      store,
      mode: 'ai',
      spend: spend(),
      gemini,
      log: () => {}
    }),
    submit: createSubmitHandler({ store })
  };

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/.netlify/functions/')) {
        const endpoint = url.pathname.split('/').at(-1);
        let raw = '';
        for await (const chunk of req) raw += chunk;
        const body = raw ? JSON.parse(raw) : null;
        calls.push({ endpoint, body });
        let reply;
        if (endpoint === 'school') reply = Response.json({ active: true, name: 'Synthetic School' });
        else if (endpoint === 'feedback') reply = Response.json({ ok: true });
        else if (endpoint === 'client-fallback') reply = Response.json({ error: 'No bank needed' }, { status: 503 });
        else {
          reply = await handlers[endpoint](new Request('http://localhost/' + endpoint, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: raw
          }));
        }
        res.writeHead(reply.status, { 'Content-Type': 'application/json' });
        res.end(await reply.text());
        return;
      }
      const match = url.pathname.match(/^\/ai\/(.*)$/);
      if (!match) { res.writeHead(404); res.end(); return; }
      const file = match[1] || 'index.html';
      const target = path.resolve(root, file);
      if (!target.startsWith(root + path.sep)) { res.writeHead(404); res.end(); return; }
      res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' })[path.extname(file)] || 'application/octet-stream');
      if (file === 'ai-mode-config.js') return res.end('globalThis.SkillCompassConfig = ' + JSON.stringify({ aiMode: 'ai' }) + ';');
      if (file === 'college-data.js') return res.end('globalThis.KeralaColleges = ' + JSON.stringify(require('../scripts/college-data.js').publicCollegeData()) + ';');
      if (file === 'report-data.js') return res.end('globalThis.ReportData = ' + JSON.stringify({ exams, template: Text.noteTemplate }) + ';');
      if (!fs.existsSync(target)) { res.writeHead(404); res.end(); return; }
      res.end(fs.readFileSync(target));
    } catch (error) {
      res.writeHead(500);
      res.end(JSON.stringify({ error: String(error) }));
    }
  });

  const start = () => new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve('http://127.0.0.1:' + server.address().port)));
  return { calls, store, start, close: () => new Promise(resolve => server.close(resolve)) };
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const mock = await createMock();
  const origin = await mock.start();
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  const errors = [];
  page.on('pageerror', err => errors.push(err.message));

  try {
    await page.goto(origin + '/ai/');
    await typeSchoolCode(page, '100');
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByRole('button', { name: 'Class 12', exact: true }).click();
    await page.locator('[data-combination="cs_math"]').click();
    await page.locator('#subjects').waitFor();
    await page.locator('#subjects input[name=strongest]').first().check();
    await page.locator('#enjoyedSubject').selectOption({ index: 1 });
    await page.getByRole('button', { name: 'Continue', exact: true }).click();

    // Stream fit screen
    await page.locator('[data-stream-fit="yes"]').click();

    // Deep-dive tree (cs_math Yes)
    if (await page.locator('#treeForm').count()) {
      while (await page.locator('#treeForm').count()) {
        await page.locator('input[name="tree_option"]').first().check();
        await page.locator('#treeForm button[type=submit]').click();
        try { await page.waitForSelector('#treeForm, #plans', { timeout: 2000 }); } catch { break; }
      }
    }

    // Plans screen
    await page.locator('#plans').waitFor({ state: 'visible', timeout: 5000 });
    await page.locator('#plan-years').selectOption('3');
    await page.locator('#plan-where').selectOption('near_home');
    await page.locator('#plan-district').selectOption('kottayam');
    await page.getByRole('button', { name: 'See my results', exact: true }).click();

    // Dream screen
    await page.locator('#dreamForm').waitFor({ state: 'visible', timeout: 5000 });
    await page.locator('#dreamInput').fill(DREAM_TEXT);
    await page.locator('#continueDream').click();

    // Matters most screen
    await page.locator('#mattersForm').waitFor({ state: 'visible', timeout: 5000 });
    await page.locator('input[name=matters][value="work_i_enjoy"]').check();
    await page.locator('#continueMatters').click();

    // Personalised section
    await page.locator('#personalised').waitFor({ state: 'visible', timeout: 10000 });
    for (const field of await page.locator('#personalised fieldset:has(input[type=checkbox])').all()) {
      await field.locator('input[type=checkbox]').first().check();
    }
    if (await page.locator('#written-N7').count()) {
      await page.locator('#written-N7').fill('I loved working with datasets.');
    }
    if (await page.locator('#written-N8').count()) {
      await page.locator('#written-N8').fill('I built a calculator app.');
    }
    await page.locator('#personalised button[type=submit]').click();

    // Experience / Report
    await page.locator('#experience').waitFor({ state: 'visible', timeout: 5000 });
    await page.getByRole('button', { name: Text.t('experience.skip'), exact: true }).click();

    // Results screen
    await page.locator('#reportId').filter({ hasText: /^[0-9]{4}-[1-9][0-9]{2}$/ }).waitFor({ timeout: 15000 });

    const reportId = await page.locator('#reportId').innerText();
    assert.match(reportId, /^[0-9]{4}-[1-9][0-9]{2}$/, 'Valid report ID displayed');

    // 1. Report screen assertions: Card #3 is Statistics
    const thirdCardHeading = await page.locator('.course-result').nth(2).locator('h2').innerText();
    assert.match(thirdCardHeading, /3\.\s*B\.Sc Statistics/i, 'Card 3 on report must be Statistics');

    // 2. Stored submission in DB: dream course slotted to #3
    const saved = await mock.store.getResponse(reportId);
    assert.ok(saved, 'Submission must be stored in store');
    assert.equal(saved.dream_slot_applied, true, 'dream_slot_applied must be true in stored submission');
    assert.equal(saved.dream_course_id, 'stats', 'dream_course_id must be stats in stored submission');
    assert.equal(saved.final_top3[2].id, 'stats', 'final_top3[2] must be stats in stored submission');

    // School run 2026-11-03: one paid AI session per student (an early start used to make a second one).
    const newSessions = mock.calls.filter(c => c.endpoint === 'generate-section' && c.body && !c.body.ai_session_id).length;
    assert.equal(newSessions, 1, 'exactly one new AI session per student, got ' + newSessions);

    // 3. Stored AI session in DB: dream slot applied
    assert.ok(saved.session_id, 'saved submission must link to ai session');
    const aiSession = await mock.store.getAiSession(saved.session_id);
    assert.ok(aiSession, 'AI session must be stored in store');
    assert.equal(aiSession.dream_slot_applied, true, 'dream_slot_applied must be true in ai_sessions');
    assert.equal(aiSession.dream_course_id, 'stats', 'dream_course_id must be stats in ai_sessions');
    assert.equal(aiSession.ranking[2].id, 'stats', 'ai_sessions ranking[2] must be stats');

    // 4. Counsellor Note explains slotted course with exact student quote
    const noteSection = page.locator('#counsellorNote');
    await noteSection.waitFor();
    const noteText = await noteSection.innerText();
    assert.match(noteText, /actuarial and data analysis/i, 'Counsellor note must include the student dream quote');

    // 5. Banned label "Your dream" strictly absent from UI
    const bodyText = await page.innerText('body');
    assert.ok(!bodyText.toLowerCase().includes('your dream'), '"Your dream" label must never appear in UI');

    assert.equal(errors.length, 0, 'Zero page errors');

    console.log('PASS: e2e journey driving real handlers: allowed dream reached slot #3 on report & stored row.');
    console.log('PASS: "Your dream" label strictly absent from rendered UI.');
    console.log('PASS: zero page errors, deterministic server agreement.');

    if (!fs.existsSync(evidence)) fs.mkdirSync(evidence, { recursive: true });
    fs.writeFileSync(path.join(evidence, 'HANDOFF-44-e2e.txt'), [
      'Ticket #73 E2E Test Run (Fix Round 1)',
      'Status: PASSED',
      'Architecture: Real createGenerateSectionHandler, createReasonHandler, createSubmitHandler with fake Gemini provider',
      'Report ID: ' + reportId,
      'Dream text: ' + DREAM_TEXT,
      'Card 3 heading: ' + thirdCardHeading,
      'Stored submission: dream_slot_applied=true, dream_course_id=stats, final_top3[2]=stats',
      'Stored ai_session: dream_slot_applied=true, dream_course_id=stats, ranking[2]=stats',
      'Counsellor note: quotes student dream in evidence',
      'Banned label "Your dream": ABSENT',
      'Page errors: ' + errors.length
    ].join('\n') + '\n');

  } finally {
    await browser.close();
    await mock.close();
  }
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
