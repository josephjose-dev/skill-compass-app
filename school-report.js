/* Optional feedback. No contact details or promise of a follow-up. */
(function () {
  'use strict';
  let reportId = null;
  const escapeHtml = SchoolText.escapeHtml;
  const select = (id, label, options) => `<label for="${id}">${escapeHtml(label)}</label><select id="${id}" name="${id}"><option value="">${SchoolText.t("report.choose.an.answer")}</option>${options.map(([value, text]) => `<option value="${escapeHtml(value)}">${escapeHtml(text)}</option>`).join('')}</select>`;
  const originalTitle = document.title;
  // The student result and admin reprint share this base copy and Course layout.
  function base({ ranking, reportId = null }) {
    const saving = reportId == null;
    const status = saving
      ? `<p id="saveStatus">${SchoolText.t("quiz.keep.this.screen.open.while.your")}</p>` : '';
    const courses = ranking.map((row, index) => {
      const course = CATALOG.courses[row.id];
      const score = row.pct == null ? '' : `<p>${escapeHtml(SchoolText.t("report.match", { score: row.pct }))}</p>`;
      const filled = row.filledFrom || row.filled_from;
      const filledLabel = filled === 'partly'
        ? `<p class="filled-tag">${escapeHtml(SchoolText.t("report.filled.partly"))}</p>`
        : (filled === 'eligible'
          ? `<p class="filled-tag">${escapeHtml(SchoolText.t("report.filled.eligible"))}</p>`
          : '');
      return `<article class="course-result"><h2>${index + 1}. ${escapeHtml(course.name)}</h2>` +
        score + filledLabel + `<p>${escapeHtml(course.blurb || '')}</p>` +
        (typeof CourseOptions === 'undefined' ? '' : CourseOptions(course.id, typeof CourseOptionsData === 'undefined' ? {} : CourseOptionsData)) + '</article>';
    }).join('');
    return `<p>${SchoolText.t("report.your.answers.point.to.these.courses")}</p>` +
      `<div class="report" role="status" aria-live="polite"><span>${SchoolText.t("report.your.report.id")}</span>` +
      `<strong id="reportId">${escapeHtml(saving ? SchoolText.t("quiz.saving.your.answers") : reportId)}</strong>` +
      status + '</div>' + courses;
  }
  function details(course) {
    const links = CourseLinks(course, ReportData.exams);
    const list = kind => links.filter(l => l.kind === kind).map(l => `<li><a href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(l.label)}</a><span class="full-url">${escapeHtml(l.url)}</span><small>${SchoolText.t("report.verified")}${escapeHtml(l.verifiedOn)}</small></li>`).join('');
    return `<h3>${SchoolText.t("report.entrance.exams.and.admission")}</h3><p>${escapeHtml(course.entrance || SchoolText.t("report.check.the.official.admission.pages.for"))}</p>${links.some(l => l.kind === 'exam') ? `<ul class="sourced-links">${list('exam')}</ul>` : ''}<h3>${SchoolText.t("report.colleges.to.explore")}</h3>${links.some(l => l.kind === 'college') ? `<ul class="sourced-links">${list('college')}</ul>` : `<p>${SchoolText.t("report.no.verified.college.links.are.available")}</p>`}`;
  }
  function mount({ ranking, ratings = {}, note, quotes = [], choiceQuestions = [], choiceAnswers = {}, explain = null }) {
    reportId = null;
    const parse = typeof parseNote === 'function' ? parseNote : (typeof NoteText === 'function' && NoteText.parseNote ? NoteText.parseNote : (x => x));
    const activeNote = parse(note);
    // Ticket #55: each Course's own reasons and a comparison, from Scoring's explain(). Null keeps the older shared line.
    const reasons = explain && typeof SchoolReasons !== 'undefined' ? SchoolReasons.build({ ranking, explain, catalog: CATALOG, questions: choiceQuestions }) : null;
    const items = list => list.map(text => `<li>${escapeHtml(text)}</li>`).join('');
    document.querySelectorAll('.course-result').forEach((article, i) => {
      const course = CATALOG.courses[ranking[i].id];
      const liked = CATALOG.ACTIVITIES.filter(a => ratings[a.id] >= 2 && course.activityW[a.id] > 0).slice(0, 2);
      const why = liked.length ? SchoolText.t("report.whyRatings", { activities: liked.map(a => a.label).join(SchoolText.t("report.and")) }) : SchoolText.t("report.your.activity.ratings.and.choice.answers");
      const own = reasons?.courses[i];
      const quote = own?.wroteQuote ? null : quotes.find(q => q.course_id === course.id)?.quote;
      const body = own?.lines.length
        ? `<ul class="why-list">${items([...own.lines, ...(own.separator ? [own.separator] : [])])}</ul>${own.watch ? `<p class="why-watch">${escapeHtml(own.watch)}</p>` : ''}`
        : `<p>${escapeHtml(why)}</p>`;
      article.insertAdjacentHTML('beforeend', `<h3>${SchoolText.t("report.why.it.fits")}</h3>${body}${quote ? `<p>${SchoolText.t("report.based.on.what.you.wrote")}<q>${escapeHtml(quote)}</q></p>` : ''}${details(course)}`);
    });
    if (reasons) {
      const last = Array.from(document.querySelectorAll('.course-result')).pop();
      last.insertAdjacentHTML('afterend', `<section id="howCompare" aria-labelledby="compareHeading"><h2 id="compareHeading">${SchoolText.t("reasons.compare.title")}</h2><p>${SchoolText.t("reasons.compare.intro")}</p>${reasons.compare.map(pair =>
        `<h3>${escapeHtml(pair.heading)}</h3>${pair.items.length ? `<ul>${items(pair.items)}</ul>` : ''}${pair.held ? `<p>${escapeHtml(pair.held)}</p>` : ''}`).join('')}</section>`);
    }
    function findOptionLabel(id, questions) {
      for (const q of questions) {
        const opt = q.options?.find(o => o.id === id);
        if (opt?.text) return opt.text;
      }
      const activity = CATALOG.ACTIVITIES?.find(a => a.id === id);
      if (activity?.label) return activity.label;
      if (SchoolText.messages && SchoolText.messages['subject.' + id]) {
        return SchoolText.t('subject.' + id);
      }
      if (SchoolText.messages && SchoolText.messages['matters.' + id]) {
        return SchoolText.t('matters.' + id);
      }
      if (typeof QuestionTreesData !== 'undefined' && QuestionTreesData) {
        for (const tree of Object.values(QuestionTreesData)) for (const node of tree.nodes || []) {
          const opt = node.options?.find(o => o.id === id);
          if (opt?.text) return opt.text;
        }
      }
      const course = CATALOG.courses?.[id] || CATALOG.COURSES?.find(c => c.id === id);
      if (course?.name) return course.name;
      return id;
    }
    function renderNote(note, ranking, ratings, choiceQuestions) {
      if (typeof note === 'object' && note && Array.isArray(note.courses)) {
        const coursesHtml = note.courses.map(c => {
          const course = CATALOG.courses[c.course_id];
          const courseName = course?.name || c.course_id;
          const evidenceHtml = Array.isArray(c.evidence) && c.evidence.length
            ? `<ul class="note-evidence">${c.evidence.map(e => {
                if (e.quote) return `<li><q class="note-quote">${escapeHtml(e.quote)}</q></li>`;
                const label = findOptionLabel(e.option_id, choiceQuestions);
                return `<li><span class="note-choice">${escapeHtml(label)}</span></li>`;
              }).join('')}</ul>`
            : '';
          return `<article class="note-course"><h3>${escapeHtml(courseName)}</h3><p class="note-explanation">${escapeHtml(c.explanation)}</p>${evidenceHtml}</article>`;
        }).join('');
        const overallHtml = note.overall ? `<p class="note-overall">${escapeHtml(note.overall)}</p>` : '';
        return `<section id="counsellorNote" aria-labelledby="noteHeading"><h2 id="noteHeading">${SchoolText.t("report.your.counsellor.note")}</h2>${coursesHtml}${overallHtml}</section>`;
      }
      const text = typeof note === 'string' ? note : NoteText(ranking, ratings, CATALOG, ReportData.template);
      return `<section id="counsellorNote" aria-labelledby="noteHeading"><h2 id="noteHeading">${SchoolText.t("report.your.counsellor.note")}</h2><p>${escapeHtml(text)}</p></section>`;
    }
    document.querySelector('.report').insertAdjacentHTML('beforeend', `<p id="reportDate">${SchoolText.t("report.date")}${escapeHtml(new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))}</p>`);
    document.querySelector('.course-result').insertAdjacentHTML('beforebegin', renderNote(activeNote, ranking, ratings, choiceQuestions));
    const answers = choiceQuestions.filter(q => q.options && choiceAnswers[q.id] != null).map(q => {
      const labels = Scoring.choiceIds(choiceAnswers[q.id]).map(id => id === 'other' ? SchoolText.t("report.other.your.written.answer") : q.options.find(o => o.id === id)?.text || id);
      return `<dt>${escapeHtml(q.question || q.text)}</dt><dd><ul>${labels.map(text => `<li>${escapeHtml(text)}</li>`).join('')}</ul></dd>`;
    }).join('');
    if (answers) document.getElementById('quizMain').insertAdjacentHTML('beforeend', `<section id="choiceAnswers" aria-labelledby="choiceAnswersHeading"><h2 id="choiceAnswersHeading">${SchoolText.t("report.your.choice.answers")}</h2><dl>${answers}</dl></section>`);
    document.getElementById('quizMain').insertAdjacentHTML('beforeend', `<section id="nextSteps" aria-labelledby="nextHeading"><h2 id="nextHeading">${SchoolText.t("report.what.to.find.out.next")}</h2><ul><li>${SchoolText.t("report.compare.what.you.would.study.in")}</li><li>${SchoolText.t("report.check.eligibility.entrance.exams.and.application")}</li><li>${SchoolText.t("report.ask.current.students.what.an.ordinary")}</li><li>${SchoolText.t("report.talk.through.your.choices.with.your")}</li></ul></section>`);
    document.getElementById('quizMain').insertAdjacentHTML('beforeend', `<section id="feedbackCard" aria-labelledby="feedbackHeading"><h2 id="feedbackHeading">${SchoolText.t("report.how.was.your.result")}</h2><p>${SchoolText.t("report.feedback.is.optional.you.can.skip")}</p><form id="feedbackForm" novalidate><p id="feedbackError" class="error" role="alert" tabindex="-1"></p>${select('felt_right', SchoolText.t("report.how.right.did.your.result.feel"), [1,2,3,4,5].map(n => [n, n + (n === 1 ? SchoolText.t("report.not.right") : n === 5 ? SchoolText.t("report.very.right") : '')]))}${select('discovered_course', SchoolText.t("report.discovered.a.course"), [['yes',SchoolText.t("report.yes")],['no',SchoolText.t("report.no")],['not_sure',SchoolText.t("report.not.sure")]])}${select('recommend', SchoolText.t("report.would.you.recommend.this.quiz"), Array.from({ length: 11 }, (_, n) => [n, n + (n === 0 ? SchoolText.t("report.not.at.all.likely") : n === 10 ? SchoolText.t("report.very.likely") : '')]))}${select('wanted_course_id', SchoolText.t("report.which.course.did.you.want"), [...CATALOG.COURSES.map(c => [c.id,c.name]), ['other',SchoolText.t("report.other")]])}<div id="otherCourse" hidden><label for="wanted_other">${SchoolText.t("report.other.course")}</label><textarea id="wanted_other" name="wanted_other" rows="2" aria-describedby="otherCount"></textarea><p id="otherCount" class="counter">${SchoolText.t("report.0.300.characters")}</p></div><label for="why">${SchoolText.t("report.why.optional")}</label><textarea id="why" name="why" rows="3" aria-describedby="whyCount"></textarea><p id="whyCount" class="counter">${SchoolText.t("report.0.300.characters")}</p>${select('followup_interest', SchoolText.t("report.if.you.could.keep.chatting.with"), [['yes',SchoolText.t("report.yes")],['maybe',SchoolText.t("report.maybe")],['no',SchoolText.t("report.no")]])}<p>${SchoolText.t("report.this.isn.t.available.yet.your")}</p><button id="sendFeedback" type="submit" disabled>${SchoolText.t("report.send.feedback")}</button></form><p id="feedbackStatus" role="status"></p><button type="button" class="secondary" id="skipFeedback">${SchoolText.t("report.skip.feedback")}</button></section><div class="report-actions"><button id="printReport" type="button" disabled>${SchoolText.t("report.save.print.my.report")}</button><p id="printHelp">${SchoolText.t("report.your.report.will.be.ready.to")}</p></div>`);
    const form = document.getElementById('feedbackForm');
    document.getElementById('wanted_course_id').onchange = event => {
      document.getElementById('otherCourse').hidden = event.target.value !== 'other';
    };
    for (const [id, count] of [['wanted_other', 'otherCount'], ['why', 'whyCount']]) {
      document.getElementById(id).oninput = event => {
        event.target.value = Array.from(event.target.value).slice(0, 300).join('');
        document.getElementById(count).textContent = SchoolText.t("feedback.counter", { count: Array.from(event.target.value).length });
      };
    }
    document.getElementById('skipFeedback').onclick = () => {
      form.hidden = true;
      document.getElementById('feedbackStatus').textContent = SchoolText.t("report.feedback.skipped.you.can.save.your");
      document.getElementById('skipFeedback').hidden = true;
      document.getElementById('printReport').focus();
    };
    form.onsubmit = async event => {
      event.preventDefault();
      if (!reportId) return;
      const data = new FormData(form), error = document.getElementById('feedbackError');
      const missing = ['felt_right', 'discovered_course', 'recommend'].filter(id => !data.get(id));
      error.textContent = '';
      for (const id of ['felt_right', 'discovered_course', 'recommend']) document.getElementById(id).removeAttribute('aria-invalid');
      if (missing.length) {
        error.textContent = SchoolText.t("report.to.send.feedback.choose.answers.for");
        missing.forEach(id => document.getElementById(id).setAttribute('aria-invalid', 'true'));
        error.focus(); return;
      }
      const send = document.getElementById('sendFeedback'), status = document.getElementById('feedbackStatus');
      send.disabled = true; status.textContent = SchoolText.t("report.sending.feedback");
      const body = { report_id: reportId, felt_right: Number(data.get('felt_right')), discovered_course: data.get('discovered_course'), recommend: Number(data.get('recommend')), wanted_course_id: data.get('wanted_course_id'), wanted_other: data.get('wanted_course_id') === 'other' ? data.get('wanted_other') : '', why: data.get('why'), ...(data.get('followup_interest') ? { followup_interest: data.get('followup_interest') } : {}) };
      try {
        const response = await fetch('/.netlify/functions/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000) });
        if (!response.ok || (await response.json()).ok !== true) throw new Error('Feedback unavailable');
        status.textContent = SchoolText.t("report.thank.you.for.your.feedback");
        form.hidden = true; document.getElementById('skipFeedback').hidden = true;
      } catch {
        status.textContent = SchoolText.t("report.feedback.could.not.be.sent.try");
        send.disabled = false;
      }
    };
  }
  function saved(id) {
    if (!/^[0-9]{4}-[1-9][0-9]{2}$/.test(id)) return;
    reportId = id;
    document.getElementById('printReport').disabled = false;
    document.getElementById('printHelp').textContent = SchoolText.t("report.use.your.browser.to.print.or");
    document.getElementById('printReport').onclick = () => {
      document.title = SchoolText.t("report.fileName", { reportId });
      window.print();
    };
    document.getElementById('sendFeedback').disabled = false;
  }
  window.addEventListener('beforeprint', () => { if (reportId) document.title = SchoolText.t("report.fileName", { reportId }); });
  window.addEventListener('afterprint', () => { document.title = originalTitle; });
  window.SchoolReport = { base, title: SchoolText.t("report.courses.to.explore"), mount, saved };
}());
