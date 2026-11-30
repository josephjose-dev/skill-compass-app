/* Fixed-choice Written answers. Text stays data; no scoring or provider calls. */
(function () {
  'use strict';
  const limit = SchoolContract.writtenAnswerLimit;
  // Ticket #54: boxes the student answered "I'm not sure yet" (written questions only; never an Other box).
  // A skipped box sends nothing anywhere; the id alone is saved so the admin can count it.
  const marked = new Set();
  const skipMarkup = (id, escape) => `<button type="button" class="secondary skip-button" data-skip="${escape(id)}" aria-pressed="${marked.has(id)}" aria-describedby="skipnote-${escape(id)}">${SchoolText.t('written.skip')}</button><p id="skipnote-${escape(id)}" class="skip-note" role="status" aria-live="polite">${marked.has(id) ? SchoolText.t('written.skipped.note') : ''}</p>`;
  function textMarkup(id, value, escape, optional = false, selected = true, skippable = false) {
    return `<div class="written-input"${selected ? '' : ' hidden'}>
      <label for="written-${escape(id)}">${SchoolText.t(optional ? 'written.optional' : 'written.your.written.answer')}</label>
      <p id="hint-${escape(id)}">${SchoolText.t('written.please.leave.out.names.phone.numbers')}</p>
      <textarea id="written-${escape(id)}" data-written="${escape(id)}"${optional ? ' data-optional' : ''} rows="3" aria-describedby="hint-${escape(id)} counter-${escape(id)} error-${escape(id)}"${selected ? '' : ' disabled'}>${escape(value || '')}</textarea>
      <p id="counter-${escape(id)}" data-counter aria-live="polite" aria-atomic="true">${SchoolText.t('written.counter', { count: Array.from(value || '').length, limit })}</p>
      <p id="error-${escape(id)}" class="error" role="alert"></p>${skippable ? skipMarkup(id, escape) : ''}</div>`;
  }
  function markup(id, value, selected, escape, persistent = false) {
    return `<label class="answer"><input type="checkbox" name="${escape(id)}" value="other" aria-describedby="pick-hint-${escape(id)}"${selected ? ' checked' : ''}>${SchoolText.t(persistent ? 'personalised.write.own' : "written.other.type.your.own.answer")}</label>
      <div class="written-input"${persistent ? ' data-free-choice' : ''}${selected || persistent ? '' : ' hidden'}>
        <label for="written-${escape(id)}">${SchoolText.t("written.your.written.answer")}</label>
        <p id="hint-${escape(id)}">${SchoolText.t("written.please.leave.out.names.phone.numbers")}</p>
        <textarea id="written-${escape(id)}" data-written="${escape(id)}"${persistent ? ' data-optional' : ''} rows="3" aria-describedby="hint-${escape(id)} counter-${escape(id)} error-${escape(id)}"${selected || persistent ? '' : ' disabled'}>${escape(value || '')}</textarea>
        <p id="counter-${escape(id)}" data-counter aria-live="polite" aria-atomic="true">${SchoolText.t("written.counter", { count: Array.from(value || '').length, limit })}</p>
        <p id="error-${escape(id)}" class="error" role="alert"></p>
      </div>`;
  }
  function bind(form, drafts) {
    bindSkips(form, drafts);
    for (const field of form.querySelectorAll('fieldset')) {
      const boxes = [...field.querySelectorAll('input[type=checkbox]')];
      for (const box of boxes) box.onchange = () => {
        const hint = field.querySelector('[data-pick-hint]');
        if (boxes.filter(input => input.checked).length > 2) {
          box.checked = false;
          hint.textContent = SchoolText.t("written.pick.up.to.2.untick.an");
          return;
        }
        hint.textContent = SchoolText.t("written.pick.up.to.2");
        const input = field.querySelector('[data-written]');
        if (!input) return;
        const selected = input.closest('.written-input').hasAttribute('data-free-choice') || boxes.some(input => input.value === 'other' && input.checked);
        input.closest('.written-input').hidden = !selected;
        input.disabled = !selected;
        if (box.value === 'other' && selected) input.focus();
      };
    }
    for (const input of form.querySelectorAll('[data-written]')) {
      const id = input.dataset.written, field = input.closest('fieldset, .plan-input');
      const update = () => {
        if (input.value && marked.delete(id)) setSkip(form, id, false);
        input.value = Array.from(input.value).slice(0, limit).join('');
        drafts[id] = input.value;
        field.querySelector('[data-counter]').textContent = SchoolText.t("written.counter", { count: Array.from(input.value).length, limit });
        document.getElementById('error-' + id).textContent = '';
        input.removeAttribute('aria-invalid');
      };
      input.oninput = event => { if (!event.isComposing) update(); };
      input.oncompositionend = update;
      for (const radio of field.querySelectorAll('input[type=radio]')) radio.onchange = () => {
        const selected = radio.value === 'other';
        input.closest('.written-input').hidden = !selected;
        input.disabled = !selected;
        if (selected) input.focus();
      };
    }
  }
  // Reflect the skip state on the button and its spoken note.
  function setSkip(form, id, on) {
    const button = form.querySelector(`[data-skip="${id}"]`), note = document.getElementById('skipnote-' + id);
    if (!button) return;
    button.setAttribute('aria-pressed', String(on));
    note.textContent = on ? SchoolText.t('written.skipped.note') : '';
  }
  function bindSkips(form, drafts) {
    for (const button of form.querySelectorAll('[data-skip]')) {
      const id = button.dataset.skip, input = form.querySelector(`[data-written="${id}"]`);
      button.onclick = () => {
        if (marked.has(id)) { marked.delete(id); setSkip(form, id, false); input.focus(); return; }
        input.value = ''; drafts[id] = '';
        input.closest('.written-input').querySelector('[data-counter]').textContent = SchoolText.t("written.counter", { count: 0, limit });
        document.getElementById('error-' + id).textContent = ''; input.removeAttribute('aria-invalid');
        marked.add(id); setSkip(form, id, true);
      };
    }
  }
  // IDs of this form's boxes the student skipped.
  const skippedIn = form => [...form.querySelectorAll('[data-skip]')].map(button => button.dataset.skip).filter(id => marked.has(id));
  function choiceMarkup(question, value, escape) {
    const ids = value == null ? [] : Scoring.choiceIds(value);
    return `<p id="pick-hint-${escape(question.id)}" data-pick-hint role="status">${SchoolText.t("written.pick.up.to.2")}</p>` +
      question.options.map(o => `<label class="answer"><input type="checkbox" name="${escape(question.id)}" value="${escape(o.id)}" aria-describedby="pick-hint-${escape(question.id)}"${ids.includes(o.id) ? ' checked' : ''}>${escape(o.text)}</label>`).join('');
  }
  function choices(form, questions) {
    const data = new FormData(form);
    return Object.fromEntries(questions.filter(q => q.type !== 'written').map(q => [q.id, data.getAll(q.id)]));
  }
  // An "Or write your own" tick with no text is not an answer; typing alone (no tick) still counts as the own answer.
  function effectiveChoice(ids, text) {
    const typed = Boolean(text && String(text).trim());
    const picks = ids.filter(id => id !== 'other' || typed);
    return !picks.length && typed ? ['other'] : picks;
  }
  function read(form) {
    const written = {};
    for (const input of form.querySelectorAll('[data-written]:not(:disabled)')) {
      if (!input.value.trim()) {
        if (input.hasAttribute('data-optional') || marked.has(input.dataset.written)) continue;
        document.getElementById('error-' + input.dataset.written).textContent = SchoolText.t("written.please.type.your.answer.or.choose");
        input.setAttribute('aria-invalid', 'true'); input.focus(); return null;
      }
      written[input.dataset.written] = Array.from(input.value).slice(0, limit).join('');
    }
    return written;
  }
  window.SchoolWritten = { effectiveChoice, markup, textMarkup, bind, read, choiceMarkup, choices, skippedIn };
}());
