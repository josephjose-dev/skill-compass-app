const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

// The browser proof (mocked location, instrumented requests, logs, storage, saved Response) is tests/e2e-issue-48.js.
// This is the fast guard that runs in every `npm run check`: the code that holds the location cannot reach out.
test('the Nearby colleges page code has no way to send, store or log what it holds', () => {
  for (const file of ['school-nearby.js', 'nearby-colleges.js']) {
    assert.doesNotMatch(read(file), /\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|caches|console|postMessage|Worker|Image|history|cookie)\b|location\.(href|search|hash|assign|replace)/);
  }
});

test('location is requested only inside the tap handler, coarse and never watched', () => {
  const source = read('school-nearby.js');
  assert.equal([...source.matchAll(/getCurrentPosition/g)].length, 1);
  assert.doesNotMatch(source, /watchPosition/);
  assert.match(source, /function locate\(\)[\s\S]*getCurrentPosition/);
  assert.match(source, /nearbyLocate'\)\.onclick = locate/);
  assert.match(source, /enableHighAccuracy: false/);
  assert.doesNotMatch(source.replace(/function locate\(\)[\s\S]*?\n  \}\n/, ''), /navigator/);
});

test('scoring, the saved Response and the feedback body never see the Nearby code', () => {
  for (const file of ['scoring.js', 'catalog.js', 'submission.js', 'school-report.js', 'school-section.js', 'school-contract.js']) {
    assert.doesNotMatch(read(file), /Nearby|KeralaColleges|geolocation/, file);
  }
  const quiz = read('school-quiz.js');
  assert.equal([...quiz.matchAll(/SchoolNearby/g)].length, 1);
  assert.doesNotMatch(quiz, /geolocation|KeralaColleges|memory\.origin/);
});
