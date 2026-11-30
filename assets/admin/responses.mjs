// Read-only Responses views. All stored values enter the DOM as text.
import { personalisedCount } from './admin-policy.mjs';
const $ = (id) => document.getElementById(id);
const show = (id, visible) => { $(id).hidden = !visible; };
export function setTestDataBanner(includeTest, hasTestData = false) {
  show('test-banner', includeTest || hasTestData === true);
}
const valueText = (value) => value == null || value === '' ? 'Not recorded' : String(value);
function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = valueText(text);
  return node;
}
// Recursive text-only definitions also cover legacy stored shapes without losing fields.
const fieldLabels = {
  activities: 'Activity ratings', tie_answers: 'Tie-breaker answers', field_pick: 'Field pick',
  years: 'Years of study', where: 'Where to study', district: 'District',
  source: 'Source', fallback_reason: 'Fallback reason', model: 'Model',
  tokens_in: 'Input tokens', tokens_out: 'Output tokens', latency_ms: 'Latency (ms)',
  cost_inr: 'Cost (INR)', prompt_version: 'Prompt version', generate: 'Generation', reason: 'Reasoning',
  felt_right: 'Felt right', wanted_course_id: 'Wanted Course', wanted_other: 'Other Course',
  why: 'Why', followup_interest: 'AI guide interest', learned_new: 'Learned something new',
  recommend: 'Would recommend', discovered_course: 'Discovered a Course', personal: 'Questions felt personal', easy_to_understand: 'Easy to understand',
  say_what_you_think: 'Could say what they think', length: 'How the length felt', course_id: 'Course', quote: 'Quote', section_answers: 'Answers'
};
function textData(parent, data) {
  if (data == null || typeof data !== 'object') {
    parent.append(element('p', data));
    return;
  }
  if (Array.isArray(data)) {
    if (!data.length) parent.append(element('p','Not recorded'));
    else {
      const list = element('ol');
      for (const value of data) { const li = element('li'); textData(li,value); list.append(li); }
      parent.append(list);
    }
    return;
  }
  const dl = element('dl');
  if (!Object.keys(data).length) parent.append(element('p','Not recorded'));
  for (const [key,value] of Object.entries(data)) {
    const dd = element('dd');
    textData(dd,value);
    dl.append(element('dt',Object.hasOwn(fieldLabels,key) ? fieldLabels[key] : key),dd);
  }
  parent.append(dl);
}
// Stored counsellor notes are JSON text; show Course by Course, then the overall reading, as plain text.
export function readableNote(value, parse, name = id => id) {
  const note = parse(value);
  if (!note || typeof note !== 'object' || !Array.isArray(note.courses)) return note ?? null;
  return [...note.courses.map(c => name(c.course_id) + ': ' + c.explanation), note.overall].join('\n\n');
}
function block(id, title, data) {
  const section = element('section');
  section.id = 'journey-' + id;
  section.append(element('h2',title));
  textData(section,data);
  $('journey').append(section);
}
function courseName(id) {
  const courses = globalThis.CATALOG?.courses;
  return courses && Object.hasOwn(courses,id) ? courses[id].name : id;
}
function groupName(id) {
  return globalThis.CATALOG?.SUBJECT_GROUPS.find(group => group.id === id)?.label ?? id;
}
const subjectLabel = id => id.charAt(0).toUpperCase() + id.slice(1).replaceAll('_', ' ');
// Strongest subjects are anonymous Response data; old rows have none recorded.
export function subjectFields(row) {
  const list = row.strongest_subjects;
  return {
    'Strongest subjects': list == null ? 'Not recorded' : list.length ? list.map(subjectLabel).join(', ') : 'None chosen',
    'Enjoyed subject': row.enjoyed_subject ? subjectLabel(row.enjoyed_subject) : 'Not recorded'
  };
}
function rankingData(ranking) {
  return ranking?.map((row,index) => ({
    Rank: index+1, Course: courseName(row.id),
    'Match score': row.pct == null ? null : row.pct + '%'
  })) ?? null;
}
export function createResponses({request, run}) {
  let view = 'overview', page = 1, total = 0, pageSize = 50, version = 0;
  let filters = new URLSearchParams(), journey = null;
  const originalTitle = document.title;
  const source = () => $('test-data').checked ? 'all' : 'real';
  function syncControls() {
    $('previous-page').disabled = page <= 1;
    $('next-page').disabled = page * pageSize >= total;
    $('admin-print').disabled = !journey;
  }
  function clearReport() {
    $('quizMain').replaceChildren();
    show('admin-report',false);
    document.title = originalTitle;
  }
  function switchView(next) {
    clearReport();
    view = next;
    for (const [id, name] of [['overview','overview'],['responses','list'],['response-detail','detail']])
      show(id, name === next);
    const selected = next === 'overview' ? 'nav-overview' : 'nav-responses';
    for (const id of ['nav-overview','nav-responses']) {
      if (id === selected) $(id).setAttribute('aria-current','page');
      else $(id).removeAttribute('aria-current');
    }
  }
  function reset() {
    clearReport();
    version++;
    journey = null;
    view = 'overview';
    page = 1;
    total = 0;
    filters = new URLSearchParams();
    $('response-filters').reset();
    $('report-search').reset();
    for (const id of ['response-rows','journey']) $(id).replaceChildren();
    for (const id of ['responses-status','detail-status','detail-title']) $(id).textContent = '';
    for (const id of ['responses','response-detail']) show(id, false);
    syncControls();
  }
  async function loadList(nextPage = 1) {
    const current = ++version;
    journey = null;
    switchView('list');
    $('journey').replaceChildren();
    $('response-rows').replaceChildren();
    $('responses').setAttribute('aria-busy','true');
    $('responses-status').textContent = 'Loading Responses…';
    try {
      const params = new URLSearchParams(filters);
      params.set('op','list'); params.set('source', source()); params.set('page',nextPage);
      const body = await request(params);
      if (!body || current !== version) return;
      page = body.page; total = body.total; pageSize = body.pageSize;
      for (const row of body.rows) {
        const tr = element('tr'), cell = element('td'), button = element('button',row.report_id);
        button.type = 'button'; button.className = 'row-link';
        button.addEventListener('click', () => run(() => loadDetail(row.report_id)));
        cell.append(button); tr.append(cell);
        for (const value of [row.school_code, row.created_at, row.grade, groupName(row.stream_group),
          courseName(row.final_top3?.[0]?.id), row.feedback?.felt_right]) tr.append(element('td',value));
        $('response-rows').append(tr);
      }
      $('responses-status').textContent = total
        ? `${total} Responses · Page ${page} of ${Math.ceil(total / pageSize)}`
        : 'No Responses match these filters.';
      setTestDataBanner($('test-data').checked, body.testData);
      $('message').textContent = '';
    } catch (error) {
      if (current !== version) return;
      if (error.message === 'refused') throw error;
      total = 0;
      $('responses-status').textContent = 'Responses could not be loaded. Try Apply filters.';
      $('message').textContent = '';
    } finally {
      $('responses').removeAttribute('aria-busy');
      syncControls();
    }
  }
  async function loadDetail(id) {
    const current = ++version;
    journey = null;
    switchView('detail');
    $('journey').replaceChildren();
    $('detail-title').textContent = 'Response';
    $('detail-status').textContent = 'Loading Response…';
    $('response-detail').setAttribute('aria-busy','true');
    syncControls();
    try {
      // Report ID lookup is independent of list filters, but keeps the test-data policy.
      const body = await request(new URLSearchParams({op:'detail',report_id:id,source:source()}));
      if (!body || current !== version) return;
      journey = body.row;
      const row = journey, ai = row.ai_session;
      $('detail-title').textContent = 'Response ' + row.report_id;
      block('record','Response record', {
        'Report ID': row.report_id, School: row.school_code, Grade: row.grade,
        'Subject group': groupName(row.stream_group), 'Maths answer': row.maths_answer ?? 'Not recorded', ...subjectFields(row),
        'Personalised questions asked': ai?.personalised_count ?? personalisedCount(row.ai_questions),
        'Boxes skipped': Array.isArray(row.skipped_boxes) ? row.skipped_boxes.length : 'Not recorded', Date: row.created_at, Source: row.source,
        'Quiz version': row.quiz_version, 'Catalog version': row.catalog_version,
        'Question set': row.question_set_id
      });
      block('answers','Answers', {answers:row.answers, 'Stored question set':body.question_set});
      block('written','Written answers', row.written);
      block('plans','About your plans', row.plans);
      block('thinking','Stream thinking answers', row.thinking_answers);
      block('skipped','Boxes marked "not sure yet"', row.skipped_boxes);
      block('personalised','Personalised section', {
        Questions: ai?.questions ?? row.ai_questions, section_answers: ai?.section_answers ?? row.ai_answers,
        'Written answers': ai?.written
      });
      block('honesty','Honesty labels', ai?.labels ?? row.honesty);
      block('deterministic','Deterministic ranking', rankingData(row.det_ranking));
      block('final','Final ranking', rankingData(row.final_top3));
      block('pick','AI pick and quote', ai?.pick);
      block('adjustments','AI adjustments', ai?.adjustments);
      block('extra','Extra Course evidence', ai?.extra_courses);
      block('note','Counsellor note', readableNote(row.ai_note, globalThis.parseNote || globalThis.NoteText?.parseNote || (x => x), courseName));
      const missing = {source:null,fallback_reason:null,model:null,tokens_in:null,
        tokens_out:null,latency_ms:null,cost_inr:null};
      block('audit','AI audit', {prompt_version:ai?.prompt_version,
        generate:ai?.generate ?? missing, reason:ai?.reason ?? missing});
      block('quiz','Quiz experience (before the result)', row.quiz_feedback);
      block('feedback','Feedback', row.feedback);
      block('review','Review', row.review);
      setTestDataBanner($('test-data').checked, body.testData);
      $('detail-status').textContent = '';
      $('message').textContent = '';
      $('detail-title').focus();
    } catch (error) {
      if (current !== version) return;
      if (error.message === 'refused') throw error;
      journey = null;
      $('journey').replaceChildren();
      $('detail-status').textContent = error.message === 'not_found'
        ? 'Response not found in this data view. Check the Report ID or Include test data.'
        : 'Response could not be loaded. Go back and try again.';
      $('message').textContent = '';
    } finally {
      $('response-detail').removeAttribute('aria-busy');
      syncControls();
    }
  }
  function printReport() {
    if (!journey) return;
    clearReport();
    try {
      const ranking = journey.final_top3;
      const catalog = globalThis.CATALOG;
      if (!Array.isArray(ranking) || ranking.length !== 3 ||
          ranking.some(row => !Object.hasOwn(catalog.courses,row.id)))
        throw new Error('Report unavailable');
      const escape = globalThis.SchoolText.escapeHtml;
      const main = $('quizMain');
      main.innerHTML = `<h1>${escape(globalThis.SchoolReport.title)}</h1>` +
        globalThis.SchoolReport.base({ranking, reportId:journey.report_id});
      const session = globalThis.Scoring.createSession(journey.stream_group, undefined, { mathsAnswer: journey.maths_answer,
        strongestSubjects: journey.strongest_subjects ?? undefined, enjoyedSubject: journey.enjoyed_subject ?? undefined });
      for (const [id, rating] of Object.entries(journey.answers?.activities ?? {})) session.rate(id, rating);
      session.pickField(journey.answers?.field_pick);
      // Ticket #55: the same per-Course reasons as the student's page, from the stored fixed answers. The report ignores
      // them when they do not match the stored Courses (for example after personalised answers moved the order).
      let explain = null;
      try {
        for (const [id, option] of Object.entries(journey.answers?.tie_answers ?? {})) session.answer(id, option);
        explain = session.explain(3);
      } catch { explain = null; }
      const fields = session.fieldPick() ? [session.fieldPick()] : session.nextQuestions().fields;
      const parse = globalThis.parseNote || globalThis.NoteText?.parseNote || (x => x);
      globalThis.SchoolReport.mount({ranking, explain, ratings:journey.answers?.activities ?? {},
        choiceQuestions: [...fields.flatMap(field => session.questions(field)),
          ...(journey.ai_questions?.questions || journey.ai_session?.questions?.questions || [])],
        choiceAnswers: { ...journey.answers?.tie_answers, ...(journey.ai_answers || journey.ai_session?.section_answers || {}) },
        note: parse(journey.ai_note), quotes:journey.ai_session?.pick ? [journey.ai_session.pick] : []});
      // Reprints are read-only. Feedback is already shown in the admin journey.
      main.querySelector('#feedbackCard')?.remove();
      main.querySelector('.report-actions')?.remove();
      const date = new Date(journey.created_at);
      if (!Number.isFinite(date.getTime())) throw new Error('Report date unavailable');
      main.querySelector('#reportDate').textContent = 'Date: ' + date.toLocaleDateString('en-GB', {
        day:'numeric', month:'long', year:'numeric', timeZone:'UTC'
      });
      if (journey.catalog_version != null && journey.catalog_version !== catalog.version) {
        const note = element('p',
          `Course details reflect the current catalog (version ${catalog.version}); ` +
          `the student's original used version ${journey.catalog_version}.`);
        note.id = 'catalog-drift';
        main.querySelector('.report').append(note);
      }
      show('admin-report',true);
      document.title = 'SkillCompass-' + journey.report_id;
      window.print();
    } catch {
      clearReport();
      $('detail-status').textContent = 'Report could not be built from this stored Response. Go back and try another Report ID.';
    }
  }
  $('admin-print').addEventListener('click', printReport);
  window.addEventListener('afterprint', () => { document.title = originalTitle; });
  $('nav-responses').addEventListener('click', () => run(async () => {
    await loadList(1); $('responses-title').focus();
  }));
  $('response-filters').addEventListener('submit', event => {
    event.preventDefault();
    filters = new URLSearchParams();
    for (const [key,value] of new FormData(event.target)) if (value) filters.set(key,value.trim());
    run(() => loadList(1));
  });
  $('reset-filters').addEventListener('click', () => {
    $('response-filters').reset(); filters = new URLSearchParams(); run(() => loadList(1));
  });
  $('previous-page').addEventListener('click', () => run(() => loadList(page-1)));
  $('next-page').addEventListener('click', () => run(() => loadList(page+1)));
  $('report-search').addEventListener('submit', event => {
    event.preventDefault(); run(() => loadDetail($('search-report').value.trim()));
  });
  $('back-responses').addEventListener('click', () => run(async () => {
    await loadList(page); $('responses-title').focus();
  }));
  return {reset, loadList, syncControls, active: () => view !== 'overview',
    overview: () => { version++; journey = null; switchView('overview'); }};
}
