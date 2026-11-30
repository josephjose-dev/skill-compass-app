/* Same-origin section requests. Selection rules and weights stay on the server. */
(function () {
  'use strict';
  // Ticket #53: the server gives each model call up to 40 s; the browser waits 6 s longer for storage and the network (as the 12 s call had 8 s).
  const REQUEST_TIMEOUT_MS = 10000, CALL_DEADLINE_MS = 46000, GENERATION_DEADLINE_MS = CALL_DEADLINE_MS, REASON_DEADLINE_MS = CALL_DEADLINE_MS;
  const CHOICE_COUNT = 4, WRITTEN_COUNT = 2, REASON_BUSY_RETRIES = 15;
  // HANDOFF-35: three call budgets for the whole section. Owner 2026-11-19: no quiz time limit.
  const SECTION_BUDGET_MS = 3 * CALL_DEADLINE_MS, MIN_BATCH_BUDGET_MS = 3000, MAX_AI_QUESTIONS = 15, MAX_BATCHES = 3;
  const uuid = SchoolContract.uuidPattern;
  // batched: the server sent a batch of an adaptive or ten-question section, so the size is a range, not 4 + 2.
  function sectionText(section, batched = false, minimum = 0) {
    if (!section || !Array.isArray(section.questions) || (batched ? section.questions.length > MAX_AI_QUESTIONS + 2 || section.questions.length < minimum : section.questions.length !== CHOICE_COUNT + WRITTEN_COUNT)) throw new Error('Invalid section');
    const ids = new Set();
    const questions = section.questions.map(q => {
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(q.id) || ids.has(q.id) || typeof q.text !== 'string' || !['choice', 'written'].includes(q.type)) throw new Error('Invalid question');
      ids.add(q.id);
      const item = { id: q.id, text: q.text, type: q.type };
      if (q.type === 'choice') {
        const options = new Set();
        if (!Array.isArray(q.options) || q.options.length < 2) throw new Error('Invalid options');
        item.options = q.options.map(o => {
          if (!/^[A-Za-z0-9_-]{1,40}$/.test(o.id) || options.has(o.id) || o.id === 'other' || typeof o.text !== 'string') throw new Error('Invalid option');
          options.add(o.id); return { id: o.id, text: o.text };
        });
      }
      return item;
    });
    if (!batched && (questions.filter(q => q.type === 'choice').length !== CHOICE_COUNT || questions.filter(q => q.type === 'written').length !== WRITTEN_COUNT)) throw new Error('Invalid section size');
    return { id: 'personalised', questions };
  }
  // Ticket #54: the four Stream thinking questions travel with the first section. A malformed list is simply not shown.
  function thinkingText(list) {
    try {
      if (!Array.isArray(list) || list.length !== 4) return null;
      const ids = new Set();
      return list.map(q => {
        if (!/^[A-Za-z0-9_-]{1,40}$/.test(q.id) || ids.has(q.id) || typeof q.question !== 'string' || !Array.isArray(q.options) || q.options.length < 2 || q.options.length > 6) throw new Error('Invalid');
        ids.add(q.id);
        const options = new Set();
        return { id: q.id, question: q.question, options: q.options.map(o => {
          if (!/^[A-Za-z0-9_-]{1,40}$/.test(o.id) || o.id === 'other' || options.has(o.id) || typeof o.text !== 'string') throw new Error('Invalid');
          options.add(o.id); return { id: o.id, text: o.text };
        }) };
      });
    } catch { return null; }
  }
  function batchInfo(batch) {
    if (!batch || !Number.isInteger(batch.index) || batch.index < 1 || batch.index > MAX_BATCHES || typeof batch.more !== 'boolean' ||
        !Number.isInteger(batch.asked) || batch.asked < 0 || batch.asked > MAX_AI_QUESTIONS) throw new Error('Invalid batch');
    return { index: batch.index, more: batch.more, asked: batch.asked };
  }
  async function post(endpoint, body, signal) {
    const response = await fetch('/.netlify/functions/' + endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal
    });
    if (!response.ok) {
      const error = new Error('Request unavailable');
      error.status = response.status;
      // The next batch of this section is still being written; the same request may be repeated shortly.
      const reply = response.status === 409 || response.status === 503 ? await response.json().catch(() => null) : null;
      error.busy = response.status === 409 && reply?.error === 'Session busy';
      // Only a 503 the server marks retryable (raised before any quota, spend or model call) may be repeated.
      error.retryable = response.status === 503 && reply?.retryable === true;
      const header = response.headers.get('Retry-After');
      error.retryMs = header === null ? 0 : Number.isFinite(Number(header)) ? Number(header) * 1000 : Date.parse(header) - Date.now();
      throw error;
    }
    return response.json();
  }
  // Owner requirement (2026-10-31): a class on one school Wi-Fi shares one IP, so a 429 must not silently take the AI
  // away from one student. Delay = max(Retry-After, 0.5 s doubling) plus random jitter up to the same again.
  function retryDelay(attempt, retryAfterMs = 0, random = Math.random) {
    const base = 500 * 2 ** attempt, floor = Number.isFinite(retryAfterMs) ? Math.max(retryAfterMs, 0) : 0;
    return Math.min(Math.max(floor, base) + random() * base, 2147483647);
  }
  const RATE_RETRIES = 3, MIN_ATTEMPT_MS = 2000;
  // Repeat only a 429, and only while the retry still fits inside this call's own time budget.
  // retryStatuses: the first batch also repeats a 503 the server marked retryable (raised before anything is spent);
  // later calls only a 429.
  async function postPatient(endpoint, body, signal, budgetMs, retryStatuses = [429]) {
    const until = Date.now() + budgetMs;
    for (let attempt = 0; ; attempt++) {
      // Every attempt tells the server how much of the wait is really left, so it skips a model call that could not be used.
      try { return await post(endpoint, { ...body, wait_budget_ms: Math.max(0, Math.min(92000, Math.floor(until - Date.now()))) }, signal); }
      catch (error) {
        if (!retryStatuses.includes(error.status) || (error.status === 503 && !error.retryable) || attempt >= RATE_RETRIES) throw error;
        // Wait for the server's Retry-After, but never past the budget: keep MIN_ATTEMPT_MS for the retried request itself.
        const room = until - Date.now() - MIN_ATTEMPT_MS;
        if (signal?.aborted || (error.retryMs || 0) > room || room <= 0) throw error;
        const wait = Math.min(retryDelay(attempt, error.retryMs), room);
        await new Promise(done => setTimeout(done, wait));
        if (signal?.aborted) throw error;
      }
    }
  }
  async function prepare(body) {
    const controller = new AbortController();
    const attempt = { snapshot: JSON.stringify(body), selected: null, settled: false, cancelled: false };
    let resolve, timer;
    attempt.ready = new Promise(done => { resolve = done; });
    const finish = value => {
      if (attempt.settled || attempt.cancelled) return;
      attempt.settled = true; attempt.selected = value; clearTimeout(timer); resolve(value);
    };
    // The server's own deterministic answer (quota, cap, AI off) goes straight to the deterministic result.
    // Owner 2026-11-19: a failed or timed-out first batch settles as null, so the student sees "Try again"
    // instead of the template. There is no Fallback-bank request.
    const budget = GENERATION_DEADLINE_MS;
    const generated = postPatient('generate-section', body, controller.signal, budget, [429, 503]);
    const fallback = () => ({ deterministic: true, section: { id: 'personalised', questions: [] } });
    timer = setTimeout(() => { finish(null); controller.abort(); }, budget);
    generated.then(data => {
      if (data.deterministic === true) return finish(fallback());
      if (!uuid.test(data.ai_session_id || '')) throw new Error('Invalid session');
      if (!data.batch) return finish({ ai_session_id: data.ai_session_id, section: sectionText(data.section), thinking: thinkingText(data.thinking) });
      // Adaptive or ten-question section: the closing questions come once, with the first batch.
      finish({ ai_session_id: data.ai_session_id, section: sectionText(data.section, true, 1), batch: batchInfo(data.batch), thinking: thinkingText(data.thinking),
        closing: sectionText({ questions: data.closing }, true, 2).questions });
    }).catch(() => finish(null));
    attempt.cancel = () => { attempt.cancelled = true; clearTimeout(timer); controller.abort(); resolve(null); };
    return attempt;
  }
  // The next batch, within what is left of the section's single wait budget. Never throws. Owner 2026-11-19: a
  // failed, late or skipped batch returns null, so the section closes with the batches already answered and the
  // AI note is still written from them. Only the server's own deterministic answer (cap, safety) ends the AI.
  async function next(ai_session_id, section_answers, written, waitedMs, elapsedMs = 0) {
    const fallback = { deterministic: true, section: { id: 'personalised', questions: [] } };
    const budget = Math.min(SECTION_BUDGET_MS - waitedMs, CALL_DEADLINE_MS);
    if (budget < MIN_BATCH_BUDGET_MS) return null;
    try {
      const data = await postPatient('generate-section', { ai_session_id, section_answers, written, elapsed_ms: Math.floor(elapsedMs), wait_budget_ms: Math.floor(budget) }, AbortSignal.timeout(budget), budget);
      if (data.deterministic === true) return fallback;
      const section = sectionText(data.section, true, 0);
      if (data.ai_session_id !== ai_session_id || !section.questions.length) return null;
      return { section, batch: batchInfo(data.batch) };
    } catch { return null; }
  }
  // Ticket #55: keep the server's per-Course explanation only if it is well formed and in the order shown.
  // Only the fields the report reads are copied; anything else the server sends is dropped.
  const PART_KINDS = ['activity', 'choice', 'written', 'subject'];
  function explainOf(list, ranking) {
    try {
      if (!Array.isArray(list) || list.length < ranking.length) return null;
      return ranking.map((row, i) => {
        const entry = list[i];
        if (!entry || entry.id !== row.id || !Array.isArray(entry.parts) || entry.parts.length > 80) throw new Error('Invalid explain');
        return { id: entry.id, parts: entry.parts.map(part => {
          if (!part || !PART_KINDS.includes(part.kind) || typeof part.id !== 'string' || !Number.isFinite(part.points) || !Number.isFinite(part.gap)) throw new Error('Invalid explain');
          const keep = { kind: part.kind, id: part.id, points: part.points, gap: part.gap };
          if (Number.isFinite(part.rating)) keep.rating = part.rating;
          if (Number.isFinite(part.weight)) keep.weight = part.weight;
          if (part.origin === 'fixed' || part.origin === 'personalised') keep.origin = part.origin;
          if (Array.isArray(part.optionIds)) keep.optionIds = part.optionIds.filter(id => typeof id === 'string').slice(0, 2);
          if (Array.isArray(part.subjects)) keep.subjects = part.subjects.filter(id => typeof id === 'string').slice(0, 2);
          if (typeof part.quote === 'string') keep.quote = Array.from(part.quote).slice(0, SchoolContract.writtenAnswerLimit).join('');
          return keep;
        }) };
      });
    } catch { return null; }
  }
  async function reason(ai_session_id, section_answers, written, batchesSeen, thinking) {
    const request = { ai_session_id, section_answers, written, ...(batchesSeen ? { batches_seen: batchesSeen } : {}), ...(thinking ? { thinking } : {}) };
    let result;
    // A batch the student never saw may still be finishing (the server gives one call up to 40 s, and the browser may
    // have given up on it); wait for it, up to 15 x 3 s, rather than lose their answers.
    for (let attempt = 0; ; attempt++) {
      try { result = await postPatient('reason', request, AbortSignal.timeout(REASON_DEADLINE_MS), REASON_DEADLINE_MS); break; }
      catch (error) { if (!error.busy || attempt >= REASON_BUSY_RETRIES) throw error; await new Promise(done => setTimeout(done, 3000)); }
    }
    const ranking = result.ranking?.slice(0, 3);
    const validNote = typeof result.note === 'string' || (typeof result.note === 'object' && result.note && Array.isArray(result.note.courses) && typeof result.note.overall === 'string');
    if (ranking?.length !== 3 || new Set(ranking.map(r => r.id)).size !== 3 || ranking.some(r => !CATALOG.courses[r.id] || !Number.isFinite(r.pct)) || !validNote) throw new Error('Invalid result');
    const pick = result.pick && ranking.some(r => r.id === result.pick.course_id) && typeof result.pick.quote === 'string'
      ? { course_id: result.pick.course_id, quote: Array.from(result.pick.quote).slice(0, SchoolContract.writtenAnswerLimit).join('') } : null;
    // Retain only the student result, never diagnostic/source/label fields.
    return { ranking, note: result.note, pick, links: result.links, explain: explainOf(result.explain, ranking) };
  }
  window.SchoolSection = { prepare, next, reason, retryDelay };
}());
