const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const CATALOG = require('../catalog.js');
const template = require('../school-text.js').noteTemplate;

for (const gap of [5, 6]) for (const sparse of [false, true]) {
  test(`shared browser/server note: ${gap === 5 ? 'close' : 'clear'}, ${sparse ? 'activities_missing' : 'mixed ratings and catalog-order tie'}`, async () => {
    const noteText = require('../note-text.js');
    const { templateNote } = await import('../netlify/functions/lib/noteTemplate.mjs');
    const ranking = [{ id: 'aiml', pct: 100 }, { id: 'cyber', pct: 100 - gap }, { id: 'bca', pct: 80 }];
    const ratings = sparse ? { code: 1, data: 3, body: 0, care: 1 } : { code: 2, data: 3, body: 3, care: 1 };
    const close = gap === 5;
    const opening = close ? 'Your top three courses were close together: AI & Data Science, Cybersecurity and BCA Software Dev.' : 'Your answers point most clearly to AI & Data Science, with Cybersecurity and BCA Software Dev next.';
    const activities = sparse ? (close ? 'That usually means you have more than one strong direction, and that is a good thing.' : 'Your answers to the situation questions carried the most weight in this result.') : (close ? 'That usually means you have more than one strong direction. Your highest ratings went to "Solving maths problems or finding patterns in numbers and data" and "Learning how the human body and living things work", which link to all three.' : 'You gave your highest ratings to "Solving maths problems or finding patterns in numbers and data" and "Learning how the human body and living things work", and that pattern matched AI & Data Science most closely.');
    const expected = [opening, activities, (close ? template.close : template.clear).body, template.closing].join(' ');
    assert.equal(noteText(ranking, ratings, CATALOG, template), expected);
    assert.equal(templateNote(ranking, ratings).note, expected);
    const browser = vm.createContext({});
    vm.runInContext(fs.readFileSync(require.resolve('../note-text.js'), 'utf8'), browser);
    assert.equal(browser.NoteText(ranking, ratings, CATALOG, template), expected);
  });
}
