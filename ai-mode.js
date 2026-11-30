// Shared server/build/browser switch. Missing or unknown values fail closed.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SkillCompassAiMode = factory();
}(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  return { resolve: value => value === 'ai' ? 'ai' : 'fallback' };
}));
