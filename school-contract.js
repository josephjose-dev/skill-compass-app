// Shared by the same-origin browser and server handlers.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SchoolContract = factory();
}(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  var MATTERS_MOST_IDS = Object.freeze([
    'work_i_enjoy',
    'good_pay',
    'steady_job',
    'helping_people',
    'close_to_home',
    'working_abroad',
    'being_creative',
    'respect_from_others'
  ]);
  function validateMattersMost(items, maxTextLen) {
    var limit = Number.isInteger(maxTextLen) ? maxTextLen : 4000;
    if (!Array.isArray(items) || items.length > 2) return false;
    var seen = new Set();
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (typeof item === 'string') {
        if (!MATTERS_MOST_IDS.includes(item) || seen.has(item)) return false;
        seen.add(item);
      } else if (item && typeof item === 'object' && !Array.isArray(item)) {
        if ('id' in item || Object.keys(item).some(function (k) { return k !== 'other'; })) return false;
        var text = item.other;
        if (typeof text !== 'string' || Array.from(text).length > limit || text.indexOf('\0') !== -1 || (typeof text.isWellFormed === 'function' && !text.isWellFormed()) || seen.has('other')) return false;
        seen.add('other');
      } else {
        return false;
      }
    }
    return true;
  }
  return Object.freeze({
    uuidPattern: /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i,
    schoolCodePattern: /^[1-9][0-9]{2}$/,
    writtenAnswerLimit: 300,
    mattersMostIds: MATTERS_MOST_IDS,
    validateMattersMost: validateMattersMost
  });
}));
