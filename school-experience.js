/* Ticket #54: four tick-only questions about the quiz itself. Optional, never sent to the AI. */
(function () {
  'use strict';
  const escapeHtml = SchoolText.escapeHtml;
  const questions = [
    ['personal', 'experience.personal.q', [['very', 'experience.personal.very'], ['somewhat', 'experience.personal.somewhat'], ['not_really', 'experience.personal.not_really']], null],
    ['easy_to_understand', 'experience.easy.q', [['yes', 'experience.easy.yes'], ['mostly', 'experience.easy.mostly'], ['confusing', 'experience.easy.confusing']], null],
    ['say_what_you_think', 'experience.say.q', [['yes', 'experience.say.yes'], ['mostly', 'experience.say.mostly'], ['not_really', 'experience.say.not_really']], 'experience.say.help'],
    ['length', 'experience.length.q', [['too_long', 'experience.length.too_long'], ['just_right', 'experience.length.just_right'], ['too_short', 'experience.length.too_short']], null]
  ];
  // state.experience holds only the answered questions. done() runs after Skip or the continue button.
  function mount(state, show, button, done) {
    show(SchoolText.t("experience.title"), `<p>${SchoolText.t("experience.intro")}</p><form id="experience">${questions.map(([key, text, options, help]) =>
      `<fieldset><legend>${escapeHtml(SchoolText.t(text))}</legend>${help ? `<p>${escapeHtml(SchoolText.t(help))}</p>` : ''}${[...options, ['not_sure', 'experience.not_sure']].map(([id, label]) =>
        `<label class="answer"><input type="radio" name="${key}" value="${id}"${state.experience?.[key] === id ? ' checked' : ''}>${escapeHtml(SchoolText.t(label))}</label>`).join('')}</fieldset>`).join('')}` +
      `<div class="actions">${button('skipExperience', SchoolText.t("experience.skip"), true)}<button type="submit">${SchoolText.t("experience.continue")}</button></div></form>`);
    const form = document.getElementById('experience');
    const proceed = async answers => {
      state.experience = answers;
      for (const control of form.querySelectorAll('button')) control.disabled = true;
      try { await done(); } catch { for (const control of form.querySelectorAll('button')) control.disabled = false; }
    };
    document.getElementById('skipExperience').onclick = () => proceed({});
    form.onsubmit = event => { event.preventDefault(); proceed(Object.fromEntries(new FormData(form).entries())); };
  }
  window.SchoolExperience = { mount };
}());
