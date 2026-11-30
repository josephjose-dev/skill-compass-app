/* About your plans is separate from scoring and the results/feedback screen. */
(function () {
  'use strict';
  const labels = { years: SchoolText.t("plan-screen.how.many.years.of.study.after"),
    where: SchoolText.t("plan-screen.where.would.you.like.to.study"), district: SchoolText.t("plan-screen.which.district.do.you.live.in") };
  function mount(state, show, button, back, complete) {
    function render(reask = false) {
      const keys = reask ? ['district'] : Object.keys(SchoolPlans.options);
      const inputs = keys.map(key => `<div class="plan-input"><label for="plan-${key}">${labels[key]}</label>
        <select id="plan-${key}" name="${key}" required><option value="">${SchoolText.t("report.choose.an.answer")}</option>${SchoolPlans.options[key].map(([id, label]) =>
          `<option value="${id}"${state.plans?.[key] === id ? ' selected' : ''}>${label}</option>`).join('')}</select>${key === 'district' ? '' : SchoolWritten.textMarkup('plan_' + key, state.drafts['plan_' + key], SchoolText.escapeHtml, false, state.plans?.[key] === 'other')}</div>`).join('');
      show(SchoolText.t("plan-screen.about.your.plans"), `<p>${reask ? SchoolText.t("plan-screen.to.find.colleges.near.you.in") : SchoolText.t("plan-screen.it.is.okay.if.you.are")}</p>
        <form id="plans">${inputs}<p class="error" id="planError" role="alert"></p><div class="actions">${button('back', SchoolText.t("action.back"), true)}<button type="submit">${reask ? SchoolText.t("quiz.continue") : SchoolText.t("plan-screen.see.my.results")}</button></div></form>`, SchoolText.t("plan-screen.about.your.plans"), reask ? undefined : 'single');
      const form = document.getElementById('plans');
      SchoolWritten.bind(form, state.drafts);
      for (const key of keys.filter(key => key !== 'district')) document.getElementById('plan-' + key).onchange = event => {
        const input = form.querySelector('[data-written=plan_' + key + ']');
        const selected = event.target.value === 'other';
        input.disabled = !selected; input.closest('.written-input').hidden = !selected;
        if (selected) input.focus();
      };
      const remember = () => { state.plans = { ...state.plans, ...Object.fromEntries(keys.map(key => [key, form.elements[key].value])) }; };
      document.getElementById('back').onclick = () => { remember(); if (reask) render(); else back(); };
      form.onsubmit = async event => {
        event.preventDefault(); remember();
        if (!SchoolPlans.valid(state.plans)) { document.getElementById('planError').textContent = SchoolText.t("quiz.please.choose.an.answer.for.each.2"); return; }
        const written = SchoolWritten.read(form);
        if (!written) return;
        if (!reask) {
          delete state.written.plan_years; delete state.written.plan_where;
          Object.assign(state.written, written);
        }
        if (!state.districtReasked && state.plans.where === 'near_home' && state.plans.district === 'prefer_not') {
          state.districtReasked = true; render(true); return;
        }
        const submit = form.querySelector('[type=submit]');
        submit.disabled = true; document.getElementById('back').disabled = true;
        try { await complete(); }
        catch {
          submit.disabled = false; document.getElementById('back').disabled = false;
          document.getElementById('planError').textContent = SchoolText.t('quiz.your.questions.could.not.be.loaded.2');
        }
      };
    }
    render();
  }
  window.SchoolPlanScreen = { mount };
}());
