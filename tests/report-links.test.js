const test = require('node:test');
const assert = require('node:assert/strict');
const courseLinks = require('../course-links.js');
const CATALOG = require('../catalog.js');
const exams = require('../data/research/exams-after12.json');

test('report links use only dated HTTPS records and the reviewed entrance aliases', () => {
  const links = courseLinks(CATALOG.courses.med, exams);
  assert.ok(links.some(l => l.kind === 'exam' && l.url === 'https://neet.nta.nic.in/'));
  assert.ok(!links.some(l => l.url.includes('jeemain')));
  for (const course of CATALOG.COURSES) for (const link of courseLinks(course, exams)) {
    assert.equal(new URL(link.url).protocol, 'https:');
    const record = link.kind === 'college' ? course.collegeLinks.find(l => l.url === link.url) : exams.find(e => e.officialUrl === link.url);
    assert.ok(record); assert.ok(record.verifiedOn); assert.equal(link.verifiedOn, record.verifiedOn);
  }
});

test('undated and unsafe college/exam URLs cannot enter the report', () => {
  const course = { id: 'example', entrance: 'NEET', collegeLinks: [
    { name: 'Unsafe', url: 'javascript:alert(1)', verifiedOn: '2026-10-11' },
    { name: 'Undated', url: 'https://example.org/' },
    { name: 'Valid', url: 'https://example.edu/', verifiedOn: '2026-10-11' }
  ] };
  const links = courseLinks(course, [{ id: 'neet-ug', officialUrl: 'https://exam.org/' }, { id: 'neet-ug', officialUrl: 'http://exam.org/', verifiedOn: '2026-10-11' }]);
  assert.deepEqual(links.map(l => l.url), ['https://example.edu/']);
  assert.deepEqual(courseLinks({ id: 'merit', entrance: 'University merit' }, exams), []);
});
