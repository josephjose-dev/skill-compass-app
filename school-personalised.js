/* Native, labelled controls share the existing Written-answer counter/escaping. */
(function () {
  'use strict';
  const escapeHtml = SchoolText.escapeHtml;
  // options.later: a batch after the first (no Back: its predecessors are already sent); options.final false: more batches may follow.
  function mount(state, section, show, button, back, complete, options = {}) {
    const drafts = state.sectionDrafts, selected = state.sectionAnswers;
    show(SchoolText.t("quiz.a.few.more.questions.for.you"), `<p>${SchoolText.t(options.later ? "personalised.more.intro" : "personalised.choose.what.feels.closest.to.you")}</p><form id="personalised">${section.questions.map((q, i) => {
      const title = `${(options.offset || 0) + i + 1}. ${q.text}`;
      if (q.type === 'choice') return `<fieldset><legend>${escapeHtml(title)}</legend>${SchoolWritten.choiceMarkup(q, selected[q.id], escapeHtml)}${SchoolWritten.markup(q.id, drafts[q.id], (selected[q.id] || []).includes('other'), escapeHtml, true)}</fieldset>`;
      return `<fieldset><legend>${escapeHtml(title)}</legend>${SchoolWritten.textMarkup(q.id, drafts[q.id], escapeHtml, false, true, true)}</fieldset>`;
    }).join('')}<p id="sectionError" class="error" role="alert"></p><div class="actions">${options.later ? '' : button('back', SchoolText.t("action.back"), true)}<button type="submit">${SchoolText.t(options.final === false ? "personalised.next.questions" : "quiz.continue")}</button></div></form>`, SchoolText.t("quiz.personalised.section"), section.questions.some(q => q.type === 'choice') ? 'other' : undefined);
    const form = document.getElementById('personalised');
    SchoolWritten.bind(form, drafts);
    // Earlier batches' answers stay; this form replaces only its own.
    const remember = () => {
      const choices = SchoolWritten.choices(form, section.questions);
      for (const [id, ids] of Object.entries(choices)) choices[id] = SchoolWritten.effectiveChoice(ids, drafts[id]);
      state.sectionAnswers = { ...state.sectionAnswers, ...choices };
    };
    if (!options.later) document.getElementById('back').onclick = () => { remember(); back(); };
    form.onsubmit = async event => {
      event.preventDefault(); remember();
      if (section.questions.some(q => q.type === 'choice' && !state.sectionAnswers[q.id]?.length)) {
        document.getElementById('sectionError').textContent = SchoolText.t("quiz.please.choose.an.answer.for.each.2"); return;
      }
      const written = SchoolWritten.read(form);
      if (!written) return;
      // "I'm not sure yet" boxes: no text anywhere, only the id is kept for the admin count.
      state.sectionSkipped = { ...Object.fromEntries(Object.entries(state.sectionSkipped).filter(([id]) => !section.questions.some(q => q.id === id))),
        ...Object.fromEntries(SchoolWritten.skippedIn(form).map(id => [id, true])) };
      state.sectionWritten = { ...Object.fromEntries(Object.entries(state.sectionWritten).filter(([id]) => !section.questions.some(q => q.id === id))), ...written };
      const submit = form.querySelector('[type=submit]'), backButton = document.getElementById('back');
      submit.disabled = true; if (backButton) backButton.disabled = true;
      document.getElementById('sectionError').textContent = '';
      const status = document.createElement('p'); status.setAttribute('role', 'status');
      // The next screen (thinking questions, or a short wait only if the next batch is still being written) replaces this one.
      if (options.final !== false) { status.textContent = SchoolText.t("quiz.reading.your.answers"); form.append(status); }
      try { await complete(); }
      catch {
        status.remove(); submit.disabled = false; if (backButton) backButton.disabled = false;
        document.getElementById('sectionError').textContent = SchoolText.t("personalised.your.result.could.not.be.prepared");
      }
    };
  }
  // Ticket #53: the calm wait screen while a batch is being written. Same text for every batch; no spinner-only state:
  // a visible sentence in a polite live region, plus quiet placeholder lines that stand still under reduced motion.
  function loading(show, button, back) {
    show(SchoolText.t("personalised.loading.title"), `<div id="sectionLoading" class="personalising" role="status" aria-live="polite"><p>${SchoolText.t("personalised.loading.detail")}</p><div class="personalising-bars" aria-hidden="true"><span></span><span></span><span></span></div></div>${back ? `<div class="actions">${button('back', SchoolText.t("action.back"), true)}</div>` : ''}`, SchoolText.t("quiz.personalised.section"));
    if (back) document.getElementById('back').onclick = back;
  }
  window.SchoolPersonalised = { mount, loading };
}());
