/* Ticket #55: plain-words reasons for each top Course and how they compare. Pure: Scoring's explain()
   data in, text out. It never changes a ranking, never reaches the network and never names a college. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./school-text.js'));
  else root.SchoolReasons = factory(root.SchoolText);
}(typeof globalThis === 'object' ? globalThis : this, function (Text) {
  'use strict';
  const t = Text.t;
  const EPSILON = 1e-9, QUOTE_LIMIT = 90;
  const key = part => part.kind + ':' + part.id;
  const valid = part => part && typeof part.kind === 'string' && Number.isFinite(part.points) && Number.isFinite(part.gap);

  function build({ ranking, explain, catalog, questions = [] }) {
    if (!Array.isArray(ranking) || !Array.isArray(explain) || ranking.length < 2 || explain.length < ranking.length ||
        ranking.some((row, i) => !explain[i] || explain[i].id !== row.id || !catalog.courses[row.id] ||
          !Array.isArray(explain[i].parts) || !explain[i].parts.every(valid))) return null;
    // The parts add up to the raw score, so the total is read from them and no separate score has to be trusted.
    const rows = explain.slice(0, ranking.length).map(row => ({ ...row, rawScore: row.parts.reduce((total, part) => total + part.points, 0) }));
    const nameOf = id => catalog.courses[id].abbr || catalog.courses[id].name;
    const scale = value => catalog.ACTIVITY_SCALE.find(option => option.v === value)?.label;
    const activityOf = part => catalog.activities[part.id]?.label;
    const questionOf = id => questions.find(q => q.id === id);
    const quoteOf = text => {
      const letters = Array.from(String(text));
      return letters.length > QUOTE_LIMIT ? t('reasons.more', { text: letters.slice(0, QUOTE_LIMIT).join('').trim() }) : String(text);
    };
    // The student's own pick, in the option's words; null when the question is not on the page.
    function choiceOf(part) {
      const q = questionOf(part.id);
      const picked = q && (part.optionIds || []).map(id => q.options?.find(o => o.id === id)?.text).filter(Boolean);
      return picked && picked.length ? { question: q.question || q.text, choice: picked.join(t('reasons.and')) } : null;
    }
    function subjectsOf(part) {
      const names = (part.subjects || []).map(id => Object.hasOwn(Text.messages, 'subject.' + id) ? t('subject.' + id) : null);
      return names.length && names.every(Boolean) ? names.join(t('reasons.and')) : null;
    }
    const mattersLot = part => part.weight >= 3;
    // Why this part helped this Course (null when it cannot be said honestly or in the student's words).
    function why(part, course) {
      if (part.kind === 'activity') {
        if (!(part.rating >= 2) || !activityOf(part) || !scale(part.rating)) return null;
        return t(mattersLot(part) ? 'reasons.activity.big' : 'reasons.activity.some', { activity: activityOf(part), rating: scale(part.rating), course });
      }
      if (part.kind === 'choice') {
        const picked = choiceOf(part);
        if (!picked) return null;
        return part.origin === 'personalised' ? t('reasons.choice.personalised', { ...picked, course }) : t('reasons.choice.fixed', { choice: picked.choice, course });
      }
      if (part.kind === 'written') return part.quote ? t('reasons.written', { quote: quoteOf(part.quote), course }) : null;
      if (part.kind === 'subject') { const subjects = subjectsOf(part); return subjects ? t('reasons.subject', { subjects, course }) : null; }
      if (part.kind === 'tree') { const choice = treeChoices(part.picks); return choice ? t('reasons.choice.fixed', { choice, course }) : null; }
      return null;
    }
    // The student's own deep-dive picks (their option words), strongest first; text is escaped where it is shown.
    function treeChoices(picks) {
      const words = (Array.isArray(picks) ? picks : []).filter(p => p && typeof p.choice === 'string' && p.choice && p.points > 0).slice(0, 2).map(p => p.choice);
      return words.length ? words.join(t('reasons.and')) : null;
    }
    // Why the part puts `ahead` in front of `behind`.
    function lead(part, ahead, behind, other) {
      if (part.kind === 'tree') {
        const theirs = new Map(((other && other.picks) || []).map(p => [p.nodeId, p.points]));
        const choice = treeChoices((part.picks || []).filter(p => p.points > (theirs.get(p.nodeId) || 0)).sort((x, y) => (y.points - (theirs.get(y.nodeId) || 0)) - (x.points - (theirs.get(x.nodeId) || 0))));
        return choice ? t('reasons.lead.choice', { choice, ahead, behind }) : null;
      }
      if (part.kind === 'activity') return part.rating >= 1 && activityOf(part) && scale(part.rating)
        ? t('reasons.lead.activity', { activity: activityOf(part), rating: scale(part.rating), ahead, behind }) : null;
      if (part.kind === 'choice') {
        const picked = choiceOf(part);
        if (!picked) return null;
        return part.origin === 'personalised' ? t('reasons.lead.choice.personalised', { ...picked, ahead, behind }) : t('reasons.lead.choice', { choice: picked.choice, ahead, behind });
      }
      if (part.kind === 'written') return part.quote ? t('reasons.lead.written', { quote: quoteOf(part.quote), ahead, behind }) : null;
      if (part.kind === 'subject') { const subjects = subjectsOf(part); return subjects ? t('reasons.lead.subject', { subjects, ahead, behind }) : null; }
      return null;
    }
    // A part the student rated low (or answered against) that still matters for this Course.
    function leansOnLow(part) {
      return part.kind === 'activity' && part.gap > EPSILON && ((part.rating === 0 && part.weight >= 2) || (part.rating === 1 && part.weight >= 3));
    }
    function watch(row, course) {
      const part = row.parts.filter(leansOnLow).sort((a, b) => b.gap - a.gap)[0];
      return part && activityOf(part) && scale(part.rating)
        ? t(mattersLot(part) ? 'reasons.watch.big' : 'reasons.watch.some', { activity: activityOf(part), rating: scale(part.rating), course }) : null;
    }
    function topParts(row, course) {
      const sorted = row.parts.filter(p => p.points > EPSILON).sort((a, b) => b.points - a.points)
        .map(part => ({ part, text: why(part, course) })).filter(item => item.text);
      const picked = sorted.filter((item, i) => i < 2 || item.part.points >= 0.3 * sorted[0].part.points).slice(0, 3);
      // The owner wants the answer that lifted a Course named. A personalised answer that earned a fair share keeps a place.
      const lifted = sorted.find(item => item.part.origin === 'personalised');
      if (lifted && !picked.includes(lifted) && lifted.part.points >= 0.25 * sorted[0].part.points &&
          !picked.some(item => item.part.origin === 'personalised')) picked.splice(picked.length < 3 ? picked.length : 2, picked.length < 3 ? 0 : 1, lifted);
      return picked;
    }
    const courses = rows.map((row, i) => {
      const course = nameOf(row.id), top = topParts(row, course);
      return { id: row.id, name: course, lines: top.map(item => item.text), keys: top.map(item => key(item.part)),
        wroteQuote: top.some(item => item.part.kind === 'written'), watch: watch(row, course), separator: null };
    });
    // Genuinely identical contributors are rare; when it happens say what, if anything, separates the two.
    courses.forEach((course, i) => {
      const twin = courses.slice(0, i).find(other => other.keys.length && other.keys.join() === course.keys.join());
      if (!twin) return;
      const a = rows[i], b = rows[courses.indexOf(twin)];
      const diffs = [...a.parts, ...b.parts].map(p => key(p)).filter((k, n, all) => all.indexOf(k) === n).map(k => {
        const pa = a.parts.find(p => key(p) === k), pb = b.parts.find(p => key(p) === k);
        return { k, delta: (pa?.points || 0) - (pb?.points || 0), pa, pb };
      }).filter(d => Math.abs(d.delta) > EPSILON).sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));
      const best = diffs.find(d => (d.delta > 0 ? lead(d.pa, course.name, twin.name) : lead(d.pb, twin.name, course.name)));
      course.separator = best
        ? t('reasons.separator', { course: course.name, other: twin.name, detail: best.delta > 0 ? lead(best.pa, course.name, twin.name) : lead(best.pb, twin.name, course.name) })
        : t('reasons.separator.none', { course: course.name, other: twin.name });
    });
    const compare = rows.slice(1).map(behind => {
      const ahead = rows[0], a = nameOf(ahead.id), b = nameOf(behind.id);
      const deltas = ahead.parts.map(part => ({ part, other: behind.parts.find(p => key(p) === key(part)), delta: part.points - (behind.parts.find(p => key(p) === key(part))?.points || 0) }))
        .filter(d => d.delta > EPSILON).sort((x, y) => y.delta - x.delta)
        .map(d => ({ ...d, text: lead(d.part, a, b, d.other) })).filter(d => d.text);
      const items = deltas.filter((d, i) => i < 1 || d.delta >= 0.25 * deltas[0].delta).slice(0, 2).map(d => d.text);
      const held = (() => {
        const low = behind.parts.filter(leansOnLow).sort((x, y) => y.gap - x.gap)[0];
        if (low && activityOf(low) && scale(low.rating)) return t(mattersLot(low) ? 'reasons.held.activity.big' : 'reasons.held.activity.some', { activity: activityOf(low), rating: scale(low.rating), course: b });
        const against = behind.parts.filter(p => p.kind === 'choice' && p.points <= EPSILON && p.gap > EPSILON && choiceOf(p)).sort((x, y) => y.gap - x.gap)[0];
        return against ? t('reasons.held.choice', { choice: choiceOf(against).choice, course: b }) : null;
      })();
      const level = Math.abs(ahead.rawScore - behind.rawScore) < EPSILON;
      return level ? { ahead: ahead.id, behind: behind.id, level: true, heading: t('reasons.compare.level', { a, b }), items: [], held: null }
        : { ahead: ahead.id, behind: behind.id, level: false, heading: t('reasons.compare.ahead', { a, b }), items, held };
    });
    return { courses, compare };
  }
  return { build };
}));
