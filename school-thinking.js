/* Ticket #54: four Stream thinking questions. Zero fixed points: the answers only go to the reason call (ADR-0006). */
(function () {
  'use strict';
  const escapeHtml = SchoolText.escapeHtml;
  // state.thinking = { questions, answers }; done() runs after the student continues. There is no Back: batch 1 is already sent.
  function mount(state, show, button, done) {
    const thinking = state.thinking, drafts = thinking.drafts ||= {}, selected = thinking.selected ||= {};
    show(SchoolText.t("thinking.title"), `<p>${SchoolText.t("thinking.intro")}</p><form id="thinking">${thinking.questions.map((q, i) =>
      `<fieldset><legend>${i + 1}. ${escapeHtml(q.question)}</legend>${SchoolWritten.choiceMarkup(q, selected[q.id], escapeHtml)}${SchoolWritten.markup(q.id, drafts[q.id], (selected[q.id] || []).includes('other'), escapeHtml)}</fieldset>`).join('')}` +
      `<p id="thinkingError" class="error" role="alert"></p><div class="actions"><button type="submit">${SchoolText.t("thinking.continue")}</button></div></form>`,
    SchoolText.t("quiz.personalised.section"), 'other');
    const form = document.getElementById('thinking');
    SchoolWritten.bind(form, drafts);
    form.onsubmit = async event => {
      event.preventDefault();
      Object.assign(selected, SchoolWritten.choices(form, thinking.questions));
      if (thinking.questions.some(q => !selected[q.id]?.length)) { document.getElementById('thinkingError').textContent = SchoolText.t("thinking.please.choose"); return; }
      const words = SchoolWritten.read(form);
      if (!words) return;
      thinking.answers = Object.fromEntries(thinking.questions.map(q => [q.id, selected[q.id].includes('other') ? { picks: selected[q.id], other: words[q.id] } : { picks: selected[q.id] }]));
      const submit = form.querySelector('[type=submit]');
      submit.disabled = true;
      try { await done(); } catch { submit.disabled = false; }
    };
  }
  window.SchoolThinking = { mount };
}());
