const test = require('node:test');
const assert = require('node:assert/strict');
const Text = require('../school-text.js');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const os = require('node:os');
const { enterSchoolCode } = require('./helpers/school-code');

test('new student modules and page scripts require explicit copy review', () => {
  const { discoverFiles, scan } = require('../scripts/check-student-text.js');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'student-text-'));
  try {
    fs.writeFileSync(path.join(root, 'index.html'), '<script src="extra.js"></script>');
    fs.writeFileSync(path.join(root, 'school-new.js'), 'const label = "Unreviewed copy";');
    fs.writeFileSync(path.join(root, 'extra.js'), 'const label = "More copy";');
    const files = discoverFiles(root);
    for (const file of ['school-new.js', 'extra.js']) {
      assert.ok(files.includes(file), file);
      assert.match(scan(file, fs.readFileSync(path.join(root, file), 'utf8')).join('\n'), /not listed.*allowlist/i);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('Text returns unchanged English copy and interpolates values as data', () => {
  assert.equal(Text.t('action.back'), 'Back');
  assert.equal(Text.t('report.match', { score: 73 }), 'Match score: 73%');
  assert.equal(Text.t('report.match', { score: '<img>' }), 'Match score: <img>%');
  assert.throws(() => Text.t('missing.message'), /Unknown message/);
  assert.throws(() => Text.t('report.match'), /Missing variable/);
});

test('catalog IDs and English messages are unique and non-empty', () => {
  const source = fs.readFileSync(path.join(__dirname, '../school-text.js'), 'utf8');
  const ids = [...source.matchAll(/^  "([^"]+)":/gm)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length > 100);
  for (const [id, value] of Object.entries(Text.messages)) {
    assert.ok(id.trim() && value.trim(), id);
  }
});

test('fixed quiz copy is in Text and retains the original English', () => {
  assert.equal(Text.t('catalog.SUBJECT_GROUPS.bio_math.label'), 'Biology and Maths');
  assert.equal(Text.t('catalog.ACTIVITY_SCALE.0.label'), 'Not for me');
  assert.equal(require('../catalog.js').SUBJECT_GROUPS[0].label, 'Biology and Maths');
});

test('note review metadata points to existing Text messages', () => {
  const metadata = require('../data/ai/note-template.json');
  const pointers = [...Object.values(metadata.clear), ...Object.values(metadata.close), metadata.closing];
  for (const { messageId } of pointers) assert.ok(Object.hasOwn(Text.messages, messageId), messageId);
});

test('legacy backend loads Text before the catalog that eagerly reads it', () => {
  const { SRC_FILES } = require('../runtime/loadBackend.js');
  assert.equal(SRC_FILES[0], 'SchoolText.gs');
  assert.ok(SRC_FILES.indexOf('SchoolText.gs') < SRC_FILES.indexOf('Catalog.gs'));
});

test('retired profile generator refuses to flatten Text references into literals', async () => {
  await assert.rejects(import('../scripts/update-catalog-profiles.mjs'), /retired.*Text/i);
});

test('unchanged renderers retain their English markup; plans add catalog-backed Other controls', async () => {
  async function render(phase) {
    const output = {}, nodes = new Map();
    const node = id => {
      if (!nodes.has(id)) nodes.set(id, { innerHTML: '', focus() {}, removeAttribute() {}, querySelectorAll() { return []; },
        insertAdjacentHTML(position, html) { (output[id] ||= []).push([position, html]); } });
      return nodes.get(id);
    };
    const context = vm.createContext({ SchoolText: Text, NoteText: require('../note-text.js'),
      CourseLinks: require('../course-links.js'), ReportData: { exams: require('../data/research/exams-after12.json'), template: Text.noteTemplate },
      Scoring: require('../scoring.js'), SchoolContract: require('../school-contract.js'), SkillCompassConfig: { aiMode: 'ai' },
      AbortSignal, performance, fetch: async () => ({ ok: true, json: async () => ({ active: true }) }),
      window: { scrollTo() {}, addEventListener() {} },
      document: { title: Text.t('page.title'), getElementById: node,
        querySelector(selector) { return node(selector); },
        querySelectorAll(selector) { return selector === '.course-result' ? [0,1,2].map(i => node('course' + i)) : []; } } });
    const source = file => fs.readFileSync(path.join(__dirname, '..', phase === 'before'
      ? 'tests/fixtures/issue-38-before-' + file + '.txt' : file), 'utf8');
    vm.runInContext(source('catalog.js'), context);
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../ai-mode.js'), 'utf8'), context);
    for (const file of ['school-plans.js', 'school-written.js', 'school-report.js', 'school-plan-screen.js', 'school-personalised.js', 'school-quiz.js']) {
      vm.runInContext(source(file), context);
      // These legacy modules expose their interfaces on window.
      Object.assign(context, context.window);
    }
    // 2026-11-02: the welcome landing now follows the school-code screen; compare the landing itself.
    if (phase === 'after') await enterSchoolCode(node);
    // 2026-11-02 review CODE-ENTRY: the landing adds one new line (current code + Change school code) that the frozen
    // copy never had; set aside exactly that paragraph and compare the rest unchanged.
    output.landing = node('quizMain').innerHTML.replace(/<p class="school-code-current">[\s\S]*?<\/p>/, '');
    const ranking = [{ id: 'aiml', pct: 100 }, { id: 'cyber', pct: 90 }, { id: 'bca', pct: 80 }];
    output.base = context.SchoolReport.base({ ranking });
    context.SchoolReport.mount({ ranking, ratings: { code: 3, data: 2 } });
    output.written = context.SchoolWritten.markup('q', 'A synthetic answer', true, Text.escapeHtml);
    const show = (title, html, step) => { output.screen = { title, html, step }; };
    const button = (id, text) => `<button id="${id}">${text}</button>`;
    context.SchoolPlanScreen.mount({ plans: null, drafts: {}, written: {} }, show, button, () => {}, () => {});
    output.plans = output.screen;
    context.SchoolPersonalised.mount({ sectionDrafts: {}, sectionAnswers: {} }, { questions: [{ id: 'q', text: 'Synthetic written question', type: 'written' }] }, show, button, () => {}, () => {});
    output.personalised = output.screen;
    delete output.screen;
    return JSON.parse(JSON.stringify(output));
  }
  const after = await render('after'), before = await render('before');
  assert.match(after.plans.html, /data-written="plan_years"/);
  assert.match(after.plans.html, /data-written="plan_where"/);
  assert.doesNotMatch(after.plans.html, /data-written="plan_district"/);
  delete after.plans; delete before.plans;
  // Ticket #54: a written question gains "I'm not sure yet" (and the section heading hint is now only shown with multiple choice).
  assert.match(after.personalised.html, /<button type="button" class="secondary skip-button" data-skip="q"/);
  const tight = html => html.replace(/\s*\n\s*/g, '');
  after.personalised.html = tight(after.personalised.html.replace(/<button type="button" class="secondary skip-button"[\s\S]*?<\/p>(?=<\/div>)/, ''));
  before.personalised.html = tight(before.personalised.html);
  // The last personalised screen now says Continue (the experience questions come before the results).
  after.personalised.html = after.personalised.html.replace('Continue</button></div></form>', 'See my results</button></div></form>');
  // Ticket #54: the results card asks about the result (discovered a Course, recommend this quiz); everything else is unchanged.
  const card = list => list.find(([, html]) => html.includes('id="feedbackCard"'))[1];
  assert.match(card(after.quizMain), /Did you discover a Course you hadn&#39;t thought about\?|Did you discover a Course you hadn't thought about\?/);
  assert.match(card(after.quizMain), /Would you recommend this quiz to a friend\?/);
  assert.doesNotMatch(card(after.quizMain), /learn something new|recommend Skill Compass/);
  for (const side of [after, before]) side.quizMain = side.quizMain.filter(([, html]) => !html.includes('id="feedbackCard"'));
  assert.deepEqual(after, before);
});

test('student page code rejects new literals outside the explicit technical allowlist', () => {
  const { scan, files } = require('../scripts/check-student-text.js');
  for (const file of files) {
    const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    assert.deepEqual(scan(file, source), [], file);
    assert.ok(scan(file, source + (file.endsWith('.html') ? '<p>A new student-facing sentence</p>' : '\nconst label = "A new student-facing sentence";')).length, file);
    assert.ok(scan(file, source + '\nconst label = `<p>New visible copy</p>`;').length, file);
    if (file.endsWith('.html')) assert.ok(scan(file, source + '<script>label.textContent = "New inline copy";</script>').length);
  }
});
