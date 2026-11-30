const test = require('node:test');
const assert = require('node:assert/strict');

test('Calicut extraction preserves lowercase self-financing rows and their funding', () => {
  const { extractCalicutColleges } = require('../scripts/extract-calicut-colleges.js');
  const pages = [{ page: 73, text: `PALAKKAD DISTRICT
Unaided Arts and Science Colleges
1. Ideal Arts & Science College, Cherpulassery
B.Sc COMPUTER SCIENCE     s 24
B.Sc PSYCHOLOGY           s 36
B.Com FINANCE HONOURS (Additional batch)     s 40
2. Another College, Palakkad
B.Com Finance             s 40
BA ECONOMICS              A 24
MA ECONOMICS              S 20` }];
  const records = extractCalicutColleges(pages);
  assert.deepEqual(records[0].programmes, ['B.Sc COMPUTER SCIENCE', 'B.Sc PSYCHOLOGY', 'B.Com FINANCE HONOURS (Additional batch)']);
  assert.deepEqual(records[0].programmeFunding, ['self-financing', 'self-financing', 'self-financing']);
  assert.deepEqual(records[1].programmes, ['B.Com Finance', 'BA ECONOMICS']);
  assert.deepEqual(records[1].programmeFunding, ['self-financing', 'aided']);
});

test('subsidised rows at a Government college retain Government funding', () => {
  const { extractCalicutColleges } = require('../scripts/extract-calicut-colleges.js');
  const records = extractCalicutColleges([{ page: 64, text: `PALAKKAD DISTRICT
Government Arts and Science Colleges
1. Govt. College, Chittur
BA ECONOMICS              A 40` }]);
  assert.deepEqual(records[0].programmeFunding, ['government']);
});

test('plain single-space PDF text (as pypdf emits it) yields the same programmes', () => {
  const { extractCalicutColleges } = require('../scripts/extract-calicut-colleges.js');
  const records = extractCalicutColleges([{ page: 73, text: `PALAKKAD DISTRICT
Unaided Arts and Science Colleges
1. Ideal Arts & Science College, Cherpulassery
B.Sc PSYCHOLOGY s 36
BA ECONOMICS A 24` }]);
  assert.deepEqual(records[0].programmes, ['B.Sc PSYCHOLOGY', 'BA ECONOMICS']);
});

test('a Programme label that wraps onto a second line keeps its seat code and is not dropped', () => {
  const { extractCalicutColleges } = require('../scripts/extract-calicut-colleges.js');
  const records = extractCalicutColleges([{ page: 71, text: `PALAKKAD DISTRICT
Unaided Arts and Science Colleges
1. Bharatheeya Vidya Nikethan Arts & Science College
BACHELOR OF COMPUTER APPLICATION
HONOURS S 24
BBA (FINANCE) s 40
BA ENGLISH LANGUAGE & LITERATURE
HONOURS S 24` }]);
  assert.deepEqual(records[0].programmes, ['BACHELOR OF COMPUTER APPLICATION HONOURS', 'BBA (FINANCE)', 'BA ENGLISH LANGUAGE & LITERATURE HONOURS']);
  assert.deepEqual(records[0].programmeFunding, ['self-financing', 'self-financing', 'self-financing']);
});

test('a numbered college block with no Programme rows at all fails loudly', () => {
  const { extractCalicutColleges } = require('../scripts/extract-calicut-colleges.js');
  assert.throws(() => extractCalicutColleges([{ page: 73, text: `PALAKKAD DISTRICT
1. Ideal Arts & Science College
unreadable layout
2. Other College
B.Com Finance s 40` }]), /no Programme rows/);
});

test('a label with no seat code anywhere (detached columns) fails loudly instead of being dropped', () => {
  const { extractCalicutColleges } = require('../scripts/extract-calicut-colleges.js');
  assert.throws(() => extractCalicutColleges([{ page: 68, text: `PALAKKAD DISTRICT
1. Mercy College
B.Com FINANCE                       S     40
B.Sc BIOTECHNOLOGY
B.Sc BOTANY                         S     30` }]), /seat code/);
});

test('a label wrapped over three lines with the seat code alone on the last line is kept whole', () => {
  const { extractCalicutColleges } = require('../scripts/extract-calicut-colleges.js');
  const records = extractCalicutColleges([{ page: 70, text: `PALAKKAD DISTRICT
2. Ahalia School of Commerce and Mathematics
BACHELOR OF BUSINESS ADMINISTRATION S 30
BA JOURNALISM AND MASS COMMUNICATION
HONOURS
S 40` }]);
  assert.deepEqual(records[0].programmes, ['BACHELOR OF BUSINESS ADMINISTRATION', 'BA JOURNALISM AND MASS COMMUNICATION HONOURS']);
});
