// Pure note assembly shared by the server and browser. Approved words are supplied as data.
(function (root, factory) {
  const exports = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = exports.noteText;
    module.exports.noteText = exports.noteText;
    module.exports.parseNote = exports.parseNote;
  } else {
    root.NoteText = exports.noteText;
    root.parseNote = exports.parseNote;
  }
}(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  function parseNote(value) {
    if (value && typeof value === 'object' && Array.isArray(value.courses)) {
      return value;
    }
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed.startsWith('{')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (parsed && typeof parsed === 'object' && Array.isArray(parsed.courses)) {
            return parsed;
          }
        } catch (_) {
          return null;
        }
        return null;
      }
      return value;
    }
    return value;
  }

  function noteText(ranking, ratings, catalog, template) {
    const top = ranking.slice(0, 3).map(({ id }) => catalog.COURSES.find((c) => c.id === id));
    if (top.length !== 3 || top.some((c) => !c)) throw new Error('Three catalog Courses required');
    const activities = catalog.ACTIVITIES.map((a, order) => ({ ...a, order, rating: ratings[a.id] || 0 }))
      .filter((a) => a.rating >= 2).sort((a, b) => b.rating - a.rating || a.order - b.order).slice(0, 2);
    const variant = ranking[0].pct - ranking[1].pct <= catalog.SCORING.AMBIGUITY_SPREAD ? template.close : template.clear;
    const values = Object.fromEntries(top.map((c, i) => [`c${i + 1}`, c.abbr]));
    activities.forEach((a, i) => { values[`a${i + 1}`] = `"${a.label}"`; });
    return [variant.opening, activities.length === 2 ? variant.activities : variant.activities_missing,
      variant.body, template.closing].join(' ').replace(/\{(c[123]|a[12])\}/g, (_, key) => values[key]);
  }

  noteText.parseNote = parseNote;

  return { noteText, parseNote };
}));
