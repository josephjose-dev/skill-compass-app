/* Same-origin school journey; server-owned Personalised section and scoring. */
(function () {
  'use strict';
  const main = document.getElementById('quizMain');
  const escapeHtml = SchoolText.escapeHtml;
  const state = { school: null, grade: null, group: null, maths: null, session: null, key: null, fields: [], questions: [], written: {}, drafts: {}, fieldOther: false, plans: null, districtReasked: false, pendingSection: null, sectionAnswers: {}, sectionDrafts: {}, sectionWritten: {}, reasoned: null, sectionWaited: 0,
    skipped: {}, sectionSkipped: {}, thinking: null, thinkingFor: null, experience: null, reasonRun: null };
  state.strongest = []; state.enjoyed = null; state.subjectWritten = {};
  state.subjects = []; state.subjectDraft = []; state.combination = null; state.streamFit = null;
  // Owner 2026-11-30: one open link with no school code (it is on the owner's resume). Everyone starts under the open
  // code; a school can still type its own code from the welcome screen.
  const OPEN_CODE = '100';
  // Owner 2026-11-19: no quiz time limit. Elapsed time is still measured (stored as a metric, capped there).
  const elapsedMs = () => Math.max(0, Math.floor(performance.now() - (state.quizStart ?? performance.now())));
  function deterministicResult() {
    if (state.finished) return;
    state.deterministic = true; state.reasonRun = null;
    state.pendingSection?.cancel();
    return results();
  }
  function promise() {
    show(SchoolText.t("quiz.promise.title"), `<p>${escapeHtml(SchoolText.t("quiz.promise"))}</p><div class="actions">${button('back', SchoolText.t("action.back"), true)}${button('promiseContinue', SchoolText.t("quiz.continue"))}</div>`);
    document.getElementById('promiseContinue').onclick = grade;
    document.getElementById('back').onclick = welcome;
  }
  // hint: 'other' on screens of pick-up-to-2 questions with an Other answer, 'single' where one answer is picked, 'ratings' on the ratings screen (points at its box); none elsewhere.
  function show(title, html, step, hint) {
    main.removeAttribute('aria-busy');
    main.innerHTML = (step ? `<p class="step">${escapeHtml(step)}</p>` : '') + `<h1>${escapeHtml(title)}</h1>` + (hint ? `<p><strong class="section-written-hint">${SchoolText.t(hint === 'ratings' ? 'written.ratings.hint' : hint === 'single' ? 'written.plans.hint' : 'written.section.hint')}</strong></p>` : '') + html;
    main.focus(); window.scrollTo(0, 0);
  }
  function button(id, text, secondary = false) {
    return `<button type="button" id="${id}"${secondary ? ' class="secondary"' : ''}>${escapeHtml(text)}</button>`;
  }
  function welcome() {
    show(SchoolText.t("quiz.find.a.course.that.fits.you"), `<p class="welcome-copy">${SchoolText.t("quiz.skill.compass.helps.you.find.undergraduate")}</p><section class="landing-steps" aria-labelledby="howItWorks"><h2 id="howItWorks">${SchoolText.t("quiz.how.it.works")}</h2><ol><li><h3>${SchoolText.t("quiz.tell.us.what.you.enjoy")}</h3><p>${SchoolText.t("quiz.choose.your.subject.group.and.rate")}</p></li><li><h3>${SchoolText.t("quiz.explore.your.choices")}</h3><p>${SchoolText.t("quiz.answer.choice.questions.and.write.what")}</p></li><li><h3>${SchoolText.t("quiz.find.courses.to.explore")}</h3><p>${SchoolText.t("quiz.see.your.matches.official.course.links")}</p></li></ol></section><p class="landing-privacy">${SchoolText.t("quiz.we.don.t.ask.for.your")}${SkillCompassAiMode.resolve(globalThis.SkillCompassConfig?.aiMode) === 'ai' ? SchoolText.t("landing.aiPrivacy") : ''}</p><div class="actions">${button('start', SchoolText.t("quiz.start"))}</div><p class="school-code-current">${state.school === OPEN_CODE ? button('changeCode', SchoolText.t("code.have"), true) : `${escapeHtml(SchoolText.t("code.current", { code: state.school || '' }))} ${button('changeCode', SchoolText.t("code.change"), true)}`}</p>`);
    document.getElementById('start').onclick = init;
    // Review CODE-ENTRY finding 2: a mistyped but active code can be changed without reloading.
    // Back from the code form restores the code the student had (a typed school code stays; otherwise the open code).
    document.getElementById('changeCode').onclick = () => { state.previousSchool = state.school; state.school = null; schoolCode(); };
  }
  function grade() {
    show(SchoolText.t("quiz.which.class.are.you.in"), `<div class="options">${button('class11', SchoolText.t("quiz.class.11"))}${button('class12', SchoolText.t("quiz.class.12"))}</div>${button('back', SchoolText.t("action.back"), true)}`, SchoolText.t("quiz.getting.started"));
    for (const value of [11, 12]) document.getElementById('class' + value).onclick = () => { state.grade = value; groups(); };
    document.getElementById('back').onclick = welcome;
  }
  // Popular official combinations (Kerala DHSE prospectus 2026-27), Science first, then Commerce, then Humanities.
  const POPULAR = [['science', ['bio_math', 'cs_math', 'bio']], ['commerce', ['commerce_maths', 'commerce_ca', 'commerce_plain']], ['humanities', ['humanities']]];
  function combinationButton(id) {
    const name = SchoolText.t('quiz.subject.' + id);
    const list = Scoring.SUBJECT_COMBINATIONS[id].map(s => SchoolText.t('subject.' + s)).join(', ') + (id === 'humanities' ? ' ' + SchoolText.t('quiz.subject.similar') : '');
    return `<button type="button" class="combo" data-combination="${id}" aria-label="${escapeHtml(name + '. ' + list)}"><span class="combo-name">${escapeHtml(name)}</span><span class="combo-subjects">${escapeHtml(list)}</span></button>`;
  }
  function groups() {
    const sections = POPULAR.map(([key, ids]) => `<section class="combo-group" aria-labelledby="combo-${key}"><h2 id="combo-${key}">${escapeHtml(SchoolText.t('quiz.subject.section.' + key))}</h2><div class="options">${ids.map(combinationButton).join('')}</div></section>`).join('');
    show(SchoolText.t("quiz.which.subjects.do.you.study"), `${sections}<div class="actions">${button('differentSubjects', SchoolText.t('quiz.subject.different'), true)}</div>${button('back', SchoolText.t("action.back"), true)}`, SchoolText.t("quiz.subject.group"));
    main.querySelectorAll('[data-combination]').forEach(b => { b.onclick = () => {
      beginSubjects(Scoring.SUBJECT_COMBINATIONS[b.dataset.combination]);
    }; });
    document.getElementById('differentSubjects').onclick = tickSubjects;
    document.getElementById('back').onclick = grade;
  }
  function tickSubjects() {
    show(SchoolText.t('quiz.subject.tick.title'), `<p id="subjectHelp">${escapeHtml(SchoolText.t('quiz.subject.tick.help'))}</p><form id="subjectPicker"><fieldset aria-describedby="subjectHelp formError"><legend>${escapeHtml(SchoolText.t('quiz.subject.tick.legend'))}</legend>${Scoring.SUBJECT_IDS.map(id => `<label class="answer"><input type="checkbox" name="subject" value="${id}"${state.subjectDraft.includes(id) || (id === 'english' && !state.subjectDraft.length) ? ' checked' : ''}>${escapeHtml(SchoolText.t('subject.' + id))}</label>`).join('')}</fieldset><p class="error" id="formError" role="alert"></p><div class="actions">${button('back', SchoolText.t('action.back'), true)}<button type="submit">${SchoolText.t('quiz.continue')}</button></div></form>`, SchoolText.t('quiz.subject.group'));
    const form = document.getElementById('subjectPicker');
    form.onchange = () => { state.subjectDraft = new FormData(form).getAll('subject'); };
    form.onsubmit = event => {
      event.preventDefault();
      const subjects = new FormData(form).getAll('subject');
      if (!subjects.length) { document.getElementById('formError').textContent = SchoolText.t('quiz.subject.tick.invalid'); return; }
      beginSubjects(subjects);
    };
    document.getElementById('back').onclick = groups;
  }
  function beginSubjects(subjects) {
    const selection = Scoring.subjectSelection(subjects);
    if (!state.session || JSON.stringify(state.subjects) !== JSON.stringify(selection.subjects)) {
      state.pendingSection?.cancel(); state.pendingSection = null;
      state.session = Scoring.createSession(selection.subjects);
      state.strongest = []; state.enjoyed = null; state.subjectWritten = {};
      state.streamFit = null;
      state.written = {}; state.drafts = {}; state.key = null; state.reasoned = null;
      state.dream = null; state.mattersMost = null;
      state.skipped = {}; state.sectionSkipped = {}; state.thinking = null; state.thinkingFor = null; state.experience = null; state.reasonRun = null;
    }
    state.subjects = selection.subjects;
    state.subjectDraft = selection.subjects.slice();
    state.group = selection.subjectGroup; state.maths = selection.mathsAnswer; state.combination = selection.combinationId;
    strongestSubjects();
  }
  function strongestSubjects() {
    const options = Scoring.subjectOptions(state.subjects);
    show(SchoolText.t("quiz.strongest.title"), `${state.combination === null ? `<p role="status">${escapeHtml(SchoolText.t('quiz.subject.unmatched'))}</p>` : ''}<p>${escapeHtml(SchoolText.t("quiz.strongest.help"))}</p><form id="subjects"><fieldset><legend>${escapeHtml(SchoolText.t("quiz.strongest.label"))}</legend>${options.map(id => `<label class="answer"><input type="checkbox" name="strongest" value="${id}"${state.strongest.includes(id) ? ' checked' : ''}>${escapeHtml(SchoolText.t('subject.' + id))}</label>`).join('')}</fieldset><div class="plan-input"><label for="strongestOther">${escapeHtml(SchoolText.t("quiz.strongest.other"))}</label><input id="strongestOther" type="text" maxlength="300" value="${escapeHtml(state.subjectWritten.strongest_subject || '')}"></div><div class="plan-input"><label for="enjoyedSubject">${escapeHtml(SchoolText.t("quiz.enjoyed.label"))}</label><select id="enjoyedSubject" name="enjoyed"><option value="">${escapeHtml(SchoolText.t("quiz.subject.choose"))}</option>${options.map(id => `<option value="${id}"${state.enjoyed === id ? ' selected' : ''}>${escapeHtml(SchoolText.t('subject.' + id))}</option>`).join('')}</select></div><div class="plan-input"><label for="enjoyedOther">${escapeHtml(SchoolText.t("quiz.enjoyed.other"))}</label><input id="enjoyedOther" type="text" maxlength="300" value="${escapeHtml(state.subjectWritten.enjoyed_subject || '')}"></div><p class="error" id="formError" role="alert"></p><div class="actions">${button('back', SchoolText.t("action.back"), true)}<button type="submit">${SchoolText.t("quiz.continue")}</button></div></form>`, SchoolText.t("quiz.strongest.label"));
    document.getElementById('back').onclick = groups;
    document.getElementById('subjects').onsubmit = event => {
      event.preventDefault();
      const data = new FormData(event.target), strongest = data.getAll('strongest'), enjoyed = data.get('enjoyed') || null;
      const writing = {};
      if (strongest.includes('other')) writing.strongest_subject = document.getElementById('strongestOther').value.trim();
      if (enjoyed === 'other') writing.enjoyed_subject = document.getElementById('enjoyedOther').value.trim();
      if (strongest.length > 2 || (enjoyed !== null && !options.includes(enjoyed)) || Object.values(writing).some(text => !text || text.length > 300)) {
        document.getElementById('formError').textContent = SchoolText.t("quiz.subject.invalid"); return;
      }
      if (JSON.stringify([strongest, enjoyed, writing]) !== JSON.stringify([state.strongest, state.enjoyed, state.subjectWritten])) {
        const previous = state.session.ratings();
        state.session = Scoring.createSession(state.subjects, undefined, { strongestSubjects: strongest, enjoyedSubject: enjoyed, streamFit: state.streamFit });
        for (const [id, value] of Object.entries(previous)) state.session.rate(id, value);
        state.pendingSection?.cancel(); state.pendingSection = null;
        state.key = null; state.reasoned = null;
      }
      state.strongest = strongest; state.enjoyed = enjoyed; state.subjectWritten = writing;
      if (state.combination === null) {
        state.streamFit = 'no';
        if (state.session) state.session.setStreamFit('no');
        activities();
      } else {
        streamFit();
      }
    };
  }
  const STREAM_FIT_OPTIONS = [
    { id: 'yes', labelId: 'quiz.stream_fit.yes.label', descId: 'quiz.stream_fit.yes.desc' },
    { id: 'partly', labelId: 'quiz.stream_fit.partly.label', descId: 'quiz.stream_fit.partly.desc' },
    { id: 'no', labelId: 'quiz.stream_fit.no.label', descId: 'quiz.stream_fit.no.desc' }
  ];
  function streamFitButton(option, selectedId) {
    const name = SchoolText.t(option.labelId);
    const desc = SchoolText.t(option.descId);
    const selected = option.id === selectedId;
    const cls = selected ? 'combo selected' : 'combo';
    return `<button type="button" class="${cls}" data-stream-fit="${escapeHtml(option.id)}" aria-pressed="${selected ? 'true' : 'false'}" aria-label="${escapeHtml(name + '. ' + desc)}"><span class="combo-name">${escapeHtml(name)}</span><span class="combo-subjects">${escapeHtml(desc)}</span></button>`;
  }
  function streamFit() {
    const selectedId = state.streamFit || (state.session ? state.session.streamFit() : null);
    const options = STREAM_FIT_OPTIONS.map(opt => streamFitButton(opt, selectedId)).join('');
    show(SchoolText.t("quiz.stream_fit.title"), `<div class="options">${options}</div>${button('back', SchoolText.t("action.back"), true)}`, SchoolText.t("quiz.stream_fit.step"));
    main.querySelectorAll('[data-stream-fit]').forEach(b => {
      b.onclick = () => {
        state.streamFit = b.dataset.streamFit;
        if (state.session) state.session.setStreamFit(state.streamFit);
        if (state.session && state.session.hasTree && state.session.hasTree() && state.streamFit !== 'no') {
          treeQuestion();
        } else {
          activities();
        }
      };
    });
    document.getElementById('back').onclick = strongestSubjects;
  }
  function answer(name, value, text, checked) {
    return `<label class="answer"><input type="radio" name="${escapeHtml(name)}" value="${escapeHtml(value)}"${checked ? ' checked' : ''}>${escapeHtml(text)}</label>`;
  }
  function activities() {
    show(SchoolText.t("quiz.what.do.you.enjoy.doing"), `<p>${SchoolText.t("quiz.there.are.no.right.or.wrong")}</p><form id="ratings">${state.session.activities().map((id, i) => {
      const activity = CATALOG.activities[id];
      return `<fieldset><legend>${i + 1}. ${escapeHtml(activity.label)}</legend><div class="rating-options">${CATALOG.ACTIVITY_SCALE.map(o => answer(id, o.v, o.label, state.session.ratings()[id] === o.v)).join('')}</div></fieldset>`;
    }).join('')}<fieldset><legend>${SchoolText.t('written.activity.extra')}</legend>${SchoolWritten.textMarkup('activity_extra', state.drafts.activity_extra, escapeHtml, true, true, true)}</fieldset><p class="error" id="formError" role="alert"></p><div class="actions">${button('back', SchoolText.t("action.back"), true)}<button type="submit">${SchoolText.t("quiz.continue")}</button></div></form>`, SchoolText.t("quiz.activity.ratings"), 'ratings');
    SchoolWritten.bind(document.getElementById('ratings'), state.drafts);
    document.getElementById('back').onclick = state.combination === null ? strongestSubjects : streamFit;
    document.getElementById('ratings').onchange = event => { if (state.session.activities().includes(event.target.name)) state.session.rate(event.target.name, Number(event.target.value)); };
    document.getElementById('ratings').onsubmit = event => {
      event.preventDefault();
      const data = new FormData(event.target);
      if (state.session.activities().some(id => !data.has(id))) {
        document.getElementById('formError').textContent = SchoolText.t("quiz.please.choose.an.answer.for.each"); return;
      }
      for (const id of state.session.activities()) state.session.rate(id, Number(data.get(id)));
      state.session.clearAnswers();
      const written = SchoolWritten.read(event.target);
      if (!written) return;
      state.written = written; state.drafts = { activity_extra: state.drafts.activity_extra }; state.fieldOther = false;
      state.skipped = Object.fromEntries(SchoolWritten.skippedIn(event.target).map(id => [id, true]));
      state.pendingSection?.cancel(); state.pendingSection = null;
      state.session.pickField(null);
      if (state.session && state.session.hasTree && state.session.hasTree()) {
        treeQuestion();
      } else {
        const info = state.session.nextQuestions();
        if (info.needsPicker) pickField(info); else { state.session.pickField(null); state.fields = info.fields; choices(); }
      }
    };
  }
  function pickField(info) {
    show(SchoolText.t("quiz.which.field.would.you.like.to"), `<p>${SchoolText.t("quiz.your.answers.point.to.several.fields")}</p><div class="options">${info.pickerOptions.map(f => `<button type="button" data-field="${escapeHtml(f.id)}">${escapeHtml(f.text)}</button>`).join('')}${button('fieldOther', SchoolText.t('written.other.type.your.own.answer'))}</div><form id="fieldWriting" hidden><fieldset><legend>${SchoolText.t('quiz.which.field.would.you.like.to')}</legend>${SchoolWritten.textMarkup('field_pick', state.drafts.field_pick, escapeHtml)}</fieldset><button type="submit">${SchoolText.t('quiz.continue')}</button></form>${button('back', SchoolText.t("action.back"), true)}`, SchoolText.t("quiz.choice.questions"), 'single');
    const form = document.getElementById('fieldWriting');
    SchoolWritten.bind(form, state.drafts);
    document.getElementById('fieldOther').onclick = () => { form.hidden = false; form.querySelector('textarea').focus(); };
    form.onsubmit = async event => {
      event.preventDefault(); const written = SchoolWritten.read(form); if (!written) return;
      Object.assign(state.written, written); state.fieldOther = true; state.session.pickField(null);
      state.fields = []; state.questions = [];
      plans();
    };
    main.querySelectorAll('[data-field]').forEach(b => { b.onclick = () => {
      state.fieldOther = false; delete state.written.field_pick;
      state.session.pickField(b.dataset.field); state.fields = [b.dataset.field]; choices();
    }; });
    document.getElementById('back').onclick = activities;
  }
  function choices() {
    state.questions = state.fields.flatMap(field => state.session.questions(field));
    show(SchoolText.t("quiz.which.sounds.more.like.you"), `<form id="choices">${state.questions.map((q, i) => `<fieldset><legend>${i + 1}. ${escapeHtml(q.question)}</legend>${SchoolWritten.choiceMarkup(q, state.session.answerFor(q.id), escapeHtml)}${SchoolWritten.markup(q.id, state.drafts[q.id], (state.session.answerFor(q.id) || []).includes('other'), escapeHtml)}</fieldset>`).join('')}<p class="error" id="formError" role="alert"></p><div class="actions">${button('back', SchoolText.t("action.back"), true)}<button type="submit">${SchoolText.t("quiz.continue")}</button></div></form>`, SchoolText.t("quiz.choice.questions"), 'other');
    SchoolWritten.bind(document.getElementById('choices'), state.drafts);
    document.getElementById('back').onclick = activities;

    document.getElementById('choices').onsubmit = async event => {
      event.preventDefault(); const data = new FormData(event.target);

      if (state.questions.some(q => !data.has(q.id))) { document.getElementById('formError').textContent = SchoolText.t("quiz.please.choose.an.answer.for.each.2"); return; }
      const written = SchoolWritten.read(event.target);
      if (!written) return;
      state.written = { ...Object.fromEntries(Object.entries(state.written).filter(([id]) => !state.questions.some(q => q.id === id))), ...written };
      for (const q of state.questions) state.session.answer(q.id, data.getAll(q.id));
      plans();
    };
  }
  // The AI reads Written text only. Plans reach it just when a plan answer was written, so a student who
  // typed no plan text sends the same payload as one who skipped the plans screen.
  const writtenAll = () => ({ ...state.written, ...state.subjectWritten });
  function fixedPayload() {
    const planText = Object.keys(state.written).some(id => id.startsWith('plan_'));
    return { grade: state.grade, subject_group: state.group, subjects: state.subjects, maths_answer: state.maths, school_code: state.school, elapsed_ms: elapsedMs(),
      strongest_subjects: state.strongest, enjoyed_subject: state.enjoyed,
      ratings: state.session.ratings(), answers: state.session.answers(), written: writtenAll(),
      field_pick: state.fieldOther ? 'other' : state.session.fieldPick(), ...(planText ? { plans: state.plans } : {}),
      ...(state.dream ? { dream: state.dream } : {}),
      ...(state.mattersMost?.length ? { matters_most: state.mattersMost } : {}),
      ...(state.streamFit ? { stream_fit: state.streamFit } : {}),
      ...(state.session && state.session.hasTree && state.session.hasTree() && state.session.treeAnswers().length ? { tree_answers: state.session.treeAnswers() } : {}) };
  }
  async function prepareSection() {
    const fixed = fixedPayload();
    const snapshot = JSON.stringify({ ...fixed, elapsed_ms: 0 });
    if (state.pendingSection?.quizSnapshot === snapshot) return;
    state.pendingSection?.cancel();
    state.pendingSection = await SchoolSection.prepare(fixed);
    state.pendingSection.quizSnapshot = snapshot;
    state.aiQuestionsAsked = 0;
    state.sectionAnswers = {}; state.sectionDrafts = {}; state.sectionWritten = {}; state.sectionSkipped = {}; state.reasoned = null; state.sectionWaited = 0;
    state.thinking = null; state.thinkingFor = null; state.reasonRun = null;
  }
  function plans() { SchoolPlanScreen.mount(state, show, button,
    () => {
      if (state.session && state.session.hasTree && state.session.hasTree()) {
        const popped = state.session.popTreeAnswer();
        if (popped) { state.written = { ...state.written }; delete state.written[popped.nodeId]; }
        treeQuestion();
      } else {
        state.fieldOther ? pickField(state.session.nextQuestions()) : choices();
      }
    }, dream); }
  function treeQuestion() {
    const q = state.session.nextTreeQuestion();
    if (!q || state.session.treeDone()) {
      finishTree();
      return;
    }
    const count = state.session.treeAnswers().length;
    const isExplore = state.session.streamFit && state.session.streamFit() === 'no';
    const stepLabel = (isExplore ? SchoolText.t("quiz.explore.step") : SchoolText.t("quiz.deep_dive.step")) + ': ' + (count + 1);
    const optionsHtml = q.options.map(opt => `<label class="answer"><input type="radio" name="tree_option" value="${escapeHtml(opt.id)}"><span>${escapeHtml(opt.text)}</span></label>`).join('');
    const otherHtml = `<label class="answer"><input type="radio" name="tree_option" value="other"><span>${escapeHtml(SchoolText.t("written.other.type.your.own.answer"))}</span></label><div class="written-input" id="treeWrittenBox" hidden><label for="tree_written">${escapeHtml(SchoolText.t("written.your.written.answer"))}</label><p id="hint-tree_written">${escapeHtml(SchoolText.t("written.please.leave.out.names.phone.numbers"))}</p><textarea id="tree_written" name="tree_written" rows="3" aria-describedby="hint-tree_written counter-tree_written error-tree_written" disabled></textarea><p id="counter-tree_written" data-counter aria-live="polite" aria-atomic="true">${escapeHtml(SchoolText.t("written.counter", { count: 0, limit: 300 }))}</p><p id="error-tree_written" class="error" role="alert"></p></div>`;

    show(q.text, `<p class="instruction">${SchoolText.t("quiz.there.are.no.right.or.wrong")}</p><form id="treeForm"><fieldset><legend class="visually-hidden">${escapeHtml(q.text)}</legend>${optionsHtml}${otherHtml}</fieldset><p class="error" id="formError" role="alert"></p><div class="actions">${button('back', SchoolText.t("action.back"), true)}<button type="submit">${escapeHtml(SchoolText.t("quiz.continue"))}</button></div></form>`, stepLabel, 'tree');

    const form = document.getElementById('treeForm');
    const writtenBox = document.getElementById('treeWrittenBox');
    const textarea = document.getElementById('tree_written');
    const counter = document.getElementById('counter-tree_written');
    const formError = document.getElementById('formError');

    const updateCounter = () => {
      textarea.value = Array.from(textarea.value).slice(0, 300).join('');
      counter.textContent = SchoolText.t("written.counter", { count: Array.from(textarea.value).length, limit: 300 });
    };
    textarea.oninput = updateCounter;
    textarea.oncompositionend = updateCounter;

    form.querySelectorAll('input[name="tree_option"]').forEach(radio => {
      radio.onchange = () => {
        formError.textContent = '';
        if (radio.value === 'other') {
          writtenBox.hidden = false;
          textarea.disabled = false;
          textarea.focus();
        } else {
          writtenBox.hidden = true;
          textarea.disabled = true;
        }
      };
    });

    document.getElementById('back').onclick = () => {
      if (state.session.treeAnswers().length === 0) {
        if (state.session.streamFit && state.session.streamFit() === 'no') {
          activities();
        } else {
          streamFit();
        }
      } else {
        const popped = state.session.popTreeAnswer();
        if (popped) { state.written = { ...state.written }; delete state.written[popped.nodeId]; }
        treeQuestion();
      }
    };

    form.onsubmit = async event => {
      event.preventDefault();
      const selected = form.querySelector('input[name="tree_option"]:checked');
      if (!selected) {
        formError.textContent = SchoolText.t("quiz.please.choose.an.answer");
        return;
      }
      if (selected.value === 'other') {
        const text = (textarea.value || '').trim();
        if (!text) {
          formError.textContent = SchoolText.t("written.please.type.your.answer.or.choose");
          return;
        }
        state.session.answerTree(q.id, { written: text });
        state.written = { ...state.written, [q.id]: text };
      } else {
        state.session.answerTree(q.id, selected.value);
      }

      if (state.session.treeDone()) {
        await finishTree();
      } else {
        treeQuestion();
      }
    };
  }

  async function finishTree() {
    plans();
  }
  function dream() {
    const value = state.dream || '';
    show(SchoolText.t("quiz.dream.title"), `<form id="dreamForm"><p id="dreamHint">${escapeHtml(SchoolText.t("quiz.dream.hint"))}</p><div class="written-input"><label for="dreamInput">${escapeHtml(SchoolText.t("quiz.dream.title"))}</label><p id="hint-dream">${escapeHtml(SchoolText.t("written.please.leave.out.names.phone.numbers"))}</p><textarea id="dreamInput" rows="4" aria-describedby="dreamHint hint-dream dreamCounter">${escapeHtml(value)}</textarea><p id="dreamCounter" data-counter aria-live="polite" aria-atomic="true">${escapeHtml(SchoolText.t("written.counter", { count: Array.from(value).length, limit: 300 }))}</p></div><div class="actions">${button('back', SchoolText.t("action.back"), true)}${button('skipDream', SchoolText.t("quiz.dream.skip"), true)}<button type="submit" id="continueDream">${escapeHtml(SchoolText.t("quiz.continue"))}</button></div></form>`, SchoolText.t("quiz.tell.us.what.you.enjoy"));
    const form = document.getElementById('dreamForm');
    const textarea = document.getElementById('dreamInput');
    const counter = document.getElementById('dreamCounter');
    const update = () => {
      textarea.value = Array.from(textarea.value).slice(0, 300).join('');
      counter.textContent = SchoolText.t("written.counter", { count: Array.from(textarea.value).length, limit: 300 });
      state.dream = textarea.value;
    };
    textarea.oninput = update;
    textarea.oncompositionend = update;
    document.getElementById('back').onclick = () => {
      update();
      if (!textarea.value.trim()) delete state.dream;
      plans();
    };
    document.getElementById('skipDream').onclick = () => {
      delete state.dream;
      mattersMost();
    };
    form.onsubmit = event => {
      event.preventDefault();
      const trimmed = textarea.value.trim();
      if (trimmed) state.dream = Array.from(trimmed).slice(0, 300).join('');
      else delete state.dream;
      mattersMost();
    };
  }
  function mattersMost() {
    const mattersIds = (typeof SchoolContract !== 'undefined' && SchoolContract.mattersMostIds) || [];
    const MATTERS_OPTIONS = mattersIds.map(id => [id, 'matters.' + id]).concat([['other', 'matters.other']]);
    let picks = [];
    let otherText = '';
    if (Array.isArray(state.mattersMost)) {
      for (const item of state.mattersMost) {
        if (typeof item === 'string') picks.push(item);
        else if (item && typeof item === 'object') {
          picks.push('other');
          otherText = item.other || item.text || '';
        }
      }
    }
    const badgeFor = id => {
      const index = picks.indexOf(id);
      if (index === 0) return ' — ' + SchoolText.t("quiz.matters.first");
      if (index === 1) return ' — ' + SchoolText.t("quiz.matters.second");
      return '';
    };
    const optionsHtml = MATTERS_OPTIONS.map(([id, key]) =>
      `<label class="answer" data-matters="${id}"><input type="checkbox" name="matters" value="${id}"${picks.includes(id) ? ' checked' : ''}><span>${escapeHtml(SchoolText.t(key))}</span><span class="matters-badge">${escapeHtml(badgeFor(id))}</span></label>`
    ).join('');
    const html = `<form id="mattersForm"><p id="mattersHint">${escapeHtml(SchoolText.t("quiz.matters.hint"))}</p><fieldset aria-describedby="mattersHint mattersError"><legend class="visually-hidden">${escapeHtml(SchoolText.t("quiz.matters.title"))}</legend><div class="options">${optionsHtml}</div><div id="mattersStatus" class="visually-hidden" aria-live="polite" aria-atomic="true"></div></fieldset><div id="mattersOtherBox" class="written-input"${picks.includes('other') ? '' : ' hidden'}><label for="mattersOtherInput">${escapeHtml(SchoolText.t("matters.other"))}</label><p id="hint-matters">${escapeHtml(SchoolText.t("written.please.leave.out.names.phone.numbers"))}</p><textarea id="mattersOtherInput" rows="3" aria-describedby="hint-matters mattersOtherCounter"${picks.includes('other') ? '' : ' disabled'}>${escapeHtml(otherText)}</textarea><p id="mattersOtherCounter" data-counter aria-live="polite" aria-atomic="true">${escapeHtml(SchoolText.t("written.counter", { count: Array.from(otherText).length, limit: 300 }))}</p></div><p class="error" id="mattersError" role="alert"></p><div class="actions">${button('back', SchoolText.t("action.back"), true)}${button('skipMatters', SchoolText.t("quiz.matters.skip"), true)}<button type="submit" id="continueMatters">${escapeHtml(SchoolText.t("quiz.continue"))}</button></div></form>`;
    show(SchoolText.t("quiz.matters.title"), html, SchoolText.t("quiz.tell.us.what.you.enjoy"));
    const form = document.getElementById('mattersForm');
    const otherBox = document.getElementById('mattersOtherBox');
    const otherInput = document.getElementById('mattersOtherInput');
    const otherCounter = document.getElementById('mattersOtherCounter');
    const updateBadges = () => {
      for (const [id] of MATTERS_OPTIONS) {
        const label = form.querySelector(`[data-matters="${id}"]`);
        if (label) {
          const badge = label.querySelector('.matters-badge');
          if (badge) badge.textContent = badgeFor(id);
        }
      }
      const status = document.getElementById('mattersStatus');
      if (status) {
        status.textContent = picks.map((id, i) =>
          (i === 0 ? SchoolText.t("quiz.matters.first") : SchoolText.t("quiz.matters.second")) + ': ' +
          (id === 'other' ? SchoolText.t("matters.other") : SchoolText.t('matters.' + id))
        ).join(', ');
      }
      const isOther = picks.includes('other');
      otherBox.hidden = !isOther;
      otherInput.disabled = !isOther;
      if (isOther && document.activeElement !== otherInput && !otherInput.value) {
        otherInput.focus();
      }
    };
    const syncState = () => {
      if (picks.length > 0) {
        state.mattersMost = picks.map(id => id === 'other' ? { other: otherInput.value } : id);
      } else {
        delete state.mattersMost;
      }
    };
    form.querySelectorAll('input[name=matters]').forEach(box => {
      box.onchange = () => {
        document.getElementById('mattersError').textContent = '';
        const id = box.value;
        if (box.checked) {
          if (picks.length >= 2) {
            box.checked = false;
            document.getElementById('mattersError').textContent = SchoolText.t("written.pick.up.to.2.untick.an");
            return;
          }
          picks.push(id);
        } else {
          picks = picks.filter(p => p !== id);
        }
        updateBadges();
        syncState();
      };
    });
    const updateOther = () => {
      otherInput.value = Array.from(otherInput.value).slice(0, 300).join('');
      otherCounter.textContent = SchoolText.t("written.counter", { count: Array.from(otherInput.value).length, limit: 300 });
      syncState();
    };
    otherInput.oninput = updateOther;
    otherInput.oncompositionend = updateOther;
    document.getElementById('back').onclick = () => {
      syncState();
      dream();
    };
    document.getElementById('skipMatters').onclick = () => {
      delete state.mattersMost;
      openSection();
    };
    form.onsubmit = event => {
      event.preventDefault();
      if (picks.includes('other')) {
        const text = otherInput.value.trim();
        if (!text) {
          document.getElementById('mattersError').textContent = SchoolText.t("written.plans.hint");
          otherInput.focus();
          return;
        }
        otherText = Array.from(text).slice(0, 300).join('');
      }
      if (picks.length > 0) {
        state.mattersMost = picks.map(id => id === 'other' ? { other: otherText } : id);
      } else {
        delete state.mattersMost;
      }
      openSection();
    };
  }
  async function openSection() {
    // School run 2026-11-03: the AI section starts only here, after Dream and "matters most". Starting it earlier
    // made a second paid session (and a second daily-quota unit) for every student who then wrote a Dream.
    await prepareSection();
    if (state.finished) return;
    const attempt = state.pendingSection;
    let current = attempt.selected;
    if (!attempt.settled) {
      SchoolPersonalised.loading(show, button, mattersMost);
      const waitStart = performance.now();
      current = await attempt.ready;
      state.sectionWaited += performance.now() - waitStart;
      if (state.finished || !document.getElementById('sectionLoading') || state.pendingSection !== attempt) return;
    }
    if (current?.deterministic) return deterministicResult();
    if (!current) {
      show(SchoolText.t("quiz.your.questions.could.not.be.loaded.2"), `<p>${SchoolText.t("quiz.please.check.the.school.network.with")}</p>${button('retrySection', SchoolText.t("quiz.try.again"))}${button('resultNow', SchoolText.t("quiz.show.result.now"), true)}${button('back', SchoolText.t("action.back"), true)}`);
      document.getElementById('back').onclick = mattersMost;
      document.getElementById('resultNow').onclick = () => { attempt.cancel(); deterministicResult(); };
      document.getElementById('retrySection').onclick = async () => {
        // One new request only: openSection's prepareSection makes it (a fresh attempt here had no snapshot,
        // so prepareSection cancelled it and sent a second, possibly paid, request).
        attempt.cancel();
        state.pendingSection = null;
        await openSection();
      };
      return;
    }
    // Ticket #54: the four Stream thinking questions belong to this attempt's session; the static bank has none.
    if (state.thinkingFor !== attempt) { state.thinkingFor = attempt; state.thinking = current.thinking ? { questions: current.thinking, answers: null } : null; }
    if (current.batch) { showBatch(attempt, current, current.section.questions, current.batch, [], 1); return; }
    SchoolPersonalised.mount(state, current.section, show, button, plans, () => finishSection(attempt, current, 0));
  }
  // One batch of an adaptive or ten-question section. The closing questions join the last screen; if the next
  // batch is missing, empty, late or stopped, the closing questions alone are the last screen.
  // Ticket #54: the next batch is requested the moment this one is submitted. The thinking questions fill the wait,
  // and the short "personalising" screen appears only if the batch is still being written when the student gets there.
  function showBatch(attempt, current, questions, batch, before, seen) {
    if (state.finished) return;
    state.aiQuestionsAsked = batch.asked;
    const last = !batch.more, shown = last ? [...questions, ...current.closing] : questions;
    attempt.selected.section = { id: current.section.id, questions: [...before, ...shown] };
    SchoolPersonalised.mount(state, { id: current.section.id, questions: shown }, show, button, plans, async () => {
      if (!last) {
        const answered = new Set(questions.map(q => q.id));
        const pick = values => Object.fromEntries(Object.entries(values).filter(([id]) => answered.has(id)));
        const slot = { settled: false, value: null };
        slot.promise = SchoolSection.next(current.ai_session_id, pick(state.sectionAnswers), pick(state.sectionWritten), state.sectionWaited, elapsedMs())
          .then(value => { slot.settled = true; slot.value = value; return value; });
        const proceed = async () => {
          if (!slot.settled) {
            SchoolPersonalised.loading(show, button);
            const started = performance.now();
            await slot.promise;
            state.sectionWaited += performance.now() - started;
          }
          if (state.finished || state.pendingSection !== attempt) return;
          const more = slot.value;
          if (more?.deterministic) return deterministicResult();
          if (more) showBatch(attempt, current, more.section.questions, more.batch, [...before, ...questions], seen + 1);
          else showBatch(attempt, current, [], { ...batch, more: false }, [...before, ...questions], seen);
        };
        if (state.thinking && !state.thinking.answers) SchoolThinking.mount(state, show, button, proceed);
        else await proceed();
        return;
      }
      await finishSection(attempt, current, seen);
    }, { later: seen > 1 || before.length > 0, final: last, offset: before.length });
  }
  // All section answers are in. Ask for the note now; the four quiz-experience questions fill the wait.
  async function finishSection(attempt, current, seen) {
    if (state.finished) return;
    if (state.thinking && !state.thinking.answers) { SchoolThinking.mount(state, show, button, () => finishSection(attempt, current, seen)); return; }
    state.reasonRun = null;
    if (current.ai_session_id) {
      const run = state.reasonRun = { settled: false, value: null };
      run.promise = SchoolSection.reason(current.ai_session_id, state.sectionAnswers, state.sectionWritten, seen || undefined, state.thinking?.answers)
        .catch(() => null).then(value => { run.settled = true; run.value = value; return value; });
    }
    SchoolExperience.mount(state, show, button, results);
  }
  // Ticket #54: the deterministic top 3 at once; the AI note and any score changes replace it when they arrive.
  async function results() {
    if (state.finished) return;
    state.finished = true;
    const early = state.session.result().slice(0, 3), run = state.reasonRun;
    show(SchoolReport.title, (run && !run.settled ? `<p id="finalising" role="status">${SchoolText.t("results.finalising")} ${SchoolText.t("results.finalising.detail")}</p>` : '') + SchoolReport.base({ ranking: early }), SchoolText.t("quiz.your.results"));
    // A failed note leaves the deterministic report; nothing about the Courses is lost.
    if (run) state.reasoned = await run.promise; else state.reasoned = null;
    document.getElementById('finalising')?.remove();
    const ranking = state.reasoned?.ranking || early;
    state.key ||= crypto.randomUUID();
    const selected = state.pendingSection?.selected || { section: { questions: [] } };
    const skipped = [...Object.keys(state.skipped), ...Object.keys(state.sectionSkipped)];
    const body = { school_code: state.school, submission_key: state.key, source: 'real', grade: state.grade,
      ai_questions_asked: state.aiQuestionsAsked || 0, elapsed_ms: elapsedMs(),
      stream_group: state.group, subjects: state.subjects, maths_answer: state.maths, strongest_subjects: state.strongest, enjoyed_subject: state.enjoyed, quiz_version: String(CATALOG.QUIZ_VERSION), question_set_id: 'fixed-v2', written: writtenAll(), plans: state.plans,
      answers: (state.session && state.session.hasTree && state.session.hasTree())
        ? (state.session.streamFit && state.session.streamFit() === 'no'
            ? { activities: state.session.ratings(), tie_answers: {} }
            : { activities: {}, tie_answers: {} })
        : { activities: state.session.ratings(), tie_answers: state.session.answers(), field_pick: state.fieldOther ? 'other' : state.session.fieldPick() },
      ...(skipped.length ? { skipped } : {}), ...(Object.keys(state.experience || {}).length ? { quiz_feedback: state.experience } : {}),
      ...(state.dream ? { dream: state.dream } : {}),
      ...(state.mattersMost?.length ? { matters_most: state.mattersMost } : {}),
      ...(state.streamFit ? { stream_fit: state.streamFit } : {}),
      ...(state.session && state.session.hasTree && state.session.hasTree() && state.session.treeAnswers().length ? { tree_answers: state.session.treeAnswers() } : {}) };
    if (state.reasoned) {
      body.ai_session_id = selected.ai_session_id;
      if (state.thinking?.answers) body.thinking_answers = state.thinking.answers;
    } else if (!state.deterministic && !selected.ai_session_id) Object.assign(body, { section: 'client_fallback', section_answers: state.sectionAnswers, section_written: state.sectionWritten });
    // Start the durable write before optional report UI. Fallback adds zero,
    // so the deterministic Courses and template can be shown immediately.
    function renderReport(result) {
      // Never replace the Courses already shown. A malformed acknowledgement
      // cannot introduce unknown catalog IDs or a different ranking.
      const returned = result?.ranking;
      if (returned && (!Array.isArray(returned) || returned.length !== 3 || returned.some((r, i) =>
        !CATALOG.courses[r.id] || !Number.isFinite(r.pct) || r.id !== ranking[i].id || r.pct !== ranking[i].pct))) result = null;
      main.querySelectorAll('.course-result').forEach((article, i) => {
        const c = CATALOG.courses[ranking[i].id];
        const row = ranking[i];
        const filled = row.filledFrom || row.filled_from;
        const filledLabel = filled === 'partly'
          ? `<p class="filled-tag">${escapeHtml(SchoolText.t("report.filled.partly"))}</p>`
          : (filled === 'eligible'
            ? `<p class="filled-tag">${escapeHtml(SchoolText.t("report.filled.eligible"))}</p>`
            : '');
        article.innerHTML = `<h2>${i + 1}. ${escapeHtml(c.name)}</h2><p>${escapeHtml(SchoolText.t("report.match", { score: ranking[i].pct }))}</p>${filledLabel}<p>${escapeHtml(c.blurb || '')}</p>` +
          (typeof CourseOptions === 'undefined' ? '' : CourseOptions(c.id, typeof CourseOptionsData === 'undefined' ? {} : CourseOptionsData));
      });
      // A recovered local save supplies authoritative Courses/note. Rebuild only
      // optional details; neither a render failure nor its retry affects the write.
      main.querySelectorAll('#counsellorNote, #choiceAnswers, #nextSteps, #feedbackCard, .report-actions, #reportDate, #reportError, #howCompare').forEach(node => node.remove());
      // Ticket #55: the server's explanation when it came back, otherwise this browser's own session (no personalised
      // answers). The report ignores either one that does not match the Courses shown.
      let explain = state.reasoned?.explain || null;
      if (!explain) { try { explain = state.session.explain(3); } catch { explain = null; } }
      try { window.SchoolReport.mount({ ranking, ratings: state.session.ratings(), note: result?.note, explain,
        choiceQuestions: [...state.questions, ...(selected.section.questions || [])],
        choiceAnswers: { ...state.session.answers(), ...state.sectionAnswers },
        quotes: result?.pick ? [result.pick] : [] });
        SchoolNearby.mount(main, { ranking, plans: state.plans }); }
      catch {
        const warning = document.createElement('p');
        warning.id = 'reportError'; warning.setAttribute('role', 'status');
        warning.textContent = SchoolText.t("quiz.some.report.details.could.not.be");
        main.append(warning);
      }
    }
    const saving = saveResult(JSON.stringify(body), result => renderReport(state.reasoned || result));
    renderReport(state.reasoned);
    await saving;
  }
  async function saveResult(body, onSaved) {
    document.getElementById('retrySave')?.remove();
    const report = document.getElementById('reportId'), status = document.getElementById('saveStatus');
    report.textContent = SchoolText.t("quiz.saving.your.answers");
    status.textContent = SchoolText.t("quiz.keep.this.screen.open.while.your");
    status.classList.remove('error');
    for (let attempt = 0; attempt < 3; attempt++) {
      let delay = 1000 * (2 ** attempt);
      try {
        const response = await fetch('/.netlify/functions/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body, signal: AbortSignal.timeout(10000) });
        if (!response.ok) {
          if (response.status === 429) {
            const retryAfter = response.headers.get('Retry-After');
            const seconds = retryAfter === null ? NaN : Number(retryAfter);
            const wait = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(retryAfter) - Date.now();
            // Many students on one school IP: back off with jitter so they do not all return together.
            delay = Math.max(delay, SchoolSection.retryDelay(attempt, Number.isFinite(wait) ? wait : 0));
            status.textContent = SchoolText.t("quiz.the.school.network.is.busy.we");
          } else if (response.status < 500) break;
          throw new Error('Save unavailable');
        }
        const saved = await response.json();
        if (!/^[0-9]{4}-[1-9][0-9]{2}$/.test(saved.report_id)) throw new Error('Invalid save acknowledgement');
        document.getElementById('reportId').textContent = saved.report_id;
        document.getElementById('saveStatus').textContent = SchoolText.t("quiz.tell.your.teacher.this.number.if");
        try { onSaved?.(saved); window.SchoolReport?.saved(saved.report_id); } catch { /* Optional report UI cannot turn a durable save into a retry. */ }
        return saved;
      } catch { if (attempt < 2) await new Promise(resolve => setTimeout(resolve, Math.min(delay, 2147483647))); }
    }
    document.getElementById('reportId').textContent = SchoolText.t("quiz.answers.not.saved");
    document.getElementById('saveStatus').textContent = SchoolText.t("quiz.your.answers.could.not.be.saved");
    document.getElementById('saveStatus').classList.add('error');
    status.insertAdjacentHTML('afterend', button('retrySave', SchoolText.t("quiz.try.again")));
    document.getElementById('retrySave').onclick = () => saveResult(body, onSaved);
  }
  function init() {
    state.quizStart ??= performance.now();
    if (state.school) promise(); else schoolCode();
  }
  // Older browsers lack AbortSignal.timeout; fall back to AbortController so the lookup still ends.
  function timeoutSignal(ms) {
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(ms);
    if (typeof AbortController !== 'function') return undefined;
    const controller = new AbortController();
    setTimeout(() => controller.abort(), ms);
    return controller.signal;
  }
  // Optional school code (2026-11-30: the link opens under the open code; this form is reached via "Have a school
  // code?"). The code lives only in this page's memory (never in the link, storage or cookies); a typed code that
  // fails is never replaced by the open code.
  function schoolCode() {
    show(SchoolText.t("code.title"), `<p id="schoolCodeHelp">${escapeHtml(SchoolText.t("code.help"))}</p><form id="schoolCodeForm" class="school-code" novalidate><div class="plan-input"><label for="schoolCode">${escapeHtml(SchoolText.t("code.label"))}</label><input id="schoolCode" type="text" inputmode="numeric" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="10" aria-describedby="schoolCodeHelp schoolCodeError"></div><p class="error" id="schoolCodeError" role="alert" aria-live="assertive"></p><div class="actions"><button type="submit" id="schoolCodeSubmit">${escapeHtml(SchoolText.t("code.submit"))}</button>${button('codeBack', SchoolText.t("action.back"), true)}</div></form>`);
    document.getElementById('codeBack').onclick = () => { state.school = state.previousSchool || OPEN_CODE; welcome(); };
    const input = document.getElementById('schoolCode');
    input.focus();
    document.getElementById('schoolCodeForm').onsubmit = async event => {
      event.preventDefault();
      const submit = document.getElementById('schoolCodeSubmit'), error = document.getElementById('schoolCodeError');
      if (submit.disabled) return;
      const code = String(input.value || '').trim().toUpperCase();
      const refuse = (key = "code.notFound") => {
        submit.disabled = false; submit.textContent = SchoolText.t("code.submit");
        input.setAttribute('aria-invalid', 'true');
        error.textContent = SchoolText.t(key);
        input.focus();
      };
      error.textContent = '';
      if (!SchoolContract.schoolCodePattern.test(code)) { refuse(); return; }
      submit.disabled = true; submit.textContent = SchoolText.t("code.checking");
      // Review CODE-ENTRY finding 1: a connection, rate-limit or server failure is not the code's fault.
      let school;
      try {
        const response = await fetch('/.netlify/functions/school?s=' + encodeURIComponent(code), { signal: timeoutSignal(10000) });
        if (response.status === 429 || response.status >= 500) { refuse("code.network"); return; }
        school = response.ok ? await response.json() : null;
      } catch { refuse("code.network"); return; }
      if (school?.active !== true) { refuse(); return; }
      state.school = code;
      welcome();
    };
  }
  state.school = OPEN_CODE;
  welcome();
}());
