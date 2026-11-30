const test = require('node:test');
const assert = require('node:assert/strict');
const { validateCollegeDataset } = require('../college-dataset.js');
const courseIds = require('../catalog.js').COURSES.map(course => course.id);
const college = { programmes: ['B.Com. Model I (Finance & Taxation)'], coordPrecision: 'building', name: 'Example College', officialUrl: 'https://example.edu/', officialUrlCheckedOn: '2026-10-13', address: 'Kottayam, Kerala', district: 'Kottayam', lat: 9.5916, lon: 76.5222, courseIds: ['bcom'], source: 'https://www.mgu.ac.in/affiliated-colleges/?id=1', verifiedOn: '2026-10-13' };
const dataset = (...colleges) => ({ attribution: '© OpenStreetMap contributors, ODbL 1.0 https://www.openstreetmap.org/copyright', colleges });

test('accepts a sourced Nearby college and rejects missing provenance', () => {
  assert.deepEqual(validateCollegeDataset(dataset(college), courseIds), []);
  for (const field of ['source', 'verifiedOn']) {
    const invalid = { ...college };
    delete invalid[field];
    assert.ok(validateCollegeDataset(dataset(invalid), courseIds).some(error => error.includes(field)));
  }
});

test('rejects unknown Course ids, empty offerings and duplicate Course ids', () => {
  for (const ids of [['invented'], [], ['bcom', 'bcom']]) {
    assert.ok(validateCollegeDataset(dataset({ ...college, courseIds: ids }), courseIds).some(error => error.includes('courseIds')));
  }
});

test('rejects nonnumeric coordinates and locations outside Kerala, including inside its bounding box', () => {
  for (const [lat, lon] of [[10.99, 76.96], [9.8, 77.3], [12.97, 77.59], ['9.59', 76.52], [NaN, 76.52], [9.59, Infinity]]) {
    assert.ok(validateCollegeDataset(dataset({ ...college, lat, lon }), courseIds).some(error => error.includes('coordinates')));
  }
});

test('rejects duplicate colleges by normalized name and address or official URL', () => {
  for (const duplicate of [{ ...college, name: ' EXAMPLE college ', officialUrl: 'https://another.edu/' }, { ...college, name: 'Another name', officialUrl: 'https://example.edu' }]) {
    assert.ok(validateCollegeDataset(dataset(college, duplicate), courseIds).some(error => error.includes('duplicate')));
  }
});

test('rejects malformed datasets, missing required fields, invalid provenance and missing OSM attribution', () => {
  for (const input of [null, [], { colleges: [] }, dataset(null), dataset({ ...college, name: '' }), dataset({ ...college, officialUrl: 'javascript:alert(1)' }), dataset({ ...college, source: 'unsourced' }), dataset({ ...college, verifiedOn: '2026-02-30' }), dataset({ ...college, district: 'Coimbatore' }), dataset({ ...college, address: '' })]) {
    assert.ok(validateCollegeDataset(input, courseIds).length);
  }
});

test('the complete shipped dataset passes the same validator used by check', () => {
  const shipped = require('../data/kerala-colleges.json');
  assert.deepEqual(validateCollegeDataset(shipped, courseIds), []);
});

test('fundingType is optional and autonomy alone is not a funding category', () => {
  assert.deepEqual(validateCollegeDataset(dataset({ ...college, fundingType: 'Aided' }), courseIds), []);
  assert.ok(validateCollegeDataset(dataset({ ...college, fundingType: 'Autonomous' }), courseIds).some(error => error.includes('fundingType')));
});

test('coordinates require an explicit campus or locality precision', () => {
  for (const coordPrecision of [undefined, 'exact', '', null]) {
    assert.ok(validateCollegeDataset(dataset({ ...college, coordPrecision }), courseIds).some(error => error.includes('coordPrecision')));
  }
  for (const coordPrecision of ['building', 'locality']) {
    assert.deepEqual(validateCollegeDataset(dataset({ ...college, coordPrecision, lat: 9.6311, lon: 76.5254 }), courseIds), []);
  }
});

test('official website can be absent, otherwise it must use HTTPS', () => {
  const first = { ...college, officialUrl: null };
  const second = { ...first, name: 'Another college', address: 'Pala, Kerala' };
  assert.deepEqual(validateCollegeDataset(dataset(first, second), courseIds), []);
  for (const officialUrl of [undefined, '', 'http://example.edu/', 'https://user:secret@example.edu/']) {
    assert.ok(validateCollegeDataset(dataset({ ...college, officialUrl }), courseIds).some(error => error.includes('officialUrl')));
  }
});

test('rejects future verification dates and undeclared college promotion fields', () => {
  assert.ok(validateCollegeDataset(dataset({ ...college, verifiedOn: '2999-01-01' }), courseIds).some(e => e.includes('verifiedOn')));
  for (const extra of [{ isBvm: true }, { featured: true }]) assert.ok(validateCollegeDataset(dataset({ ...college, ...extra }), courseIds).some(e => e.includes('unknown')));
});

test('rejects Programme to Course mapping drift and unknown Programme labels', () => {
  for (const programmes of [[], ['Unverified degree'], ['B.Sc. Nursing']]) {
    assert.ok(validateCollegeDataset(dataset({ ...college, programmes }), courseIds).some(e => e.includes('programmes')));
  }
  assert.deepEqual(validateCollegeDataset(dataset({ ...college, programmes: ['B.Sc. Nursing'], courseIds: ['nursing'] }), courseIds), []);
});

test('a shared institutional website does not merge distinct sourced campuses', () => {
  const nursing = { ...college, officialUrl: 'https://sme.edu.in/', programmes: ['B.Sc. Nursing'], courseIds: ['nursing'] };
  assert.deepEqual(validateCollegeDataset(dataset(nursing, { ...nursing, address: 'Andoor, Pala', source: 'https://www.mgu.ac.in/affiliated-colleges/?id=255' }), courseIds), []);
});

test('mixed funding is permitted when mapped Programmes have different funding', () => {
  assert.deepEqual(validateCollegeDataset(dataset({ ...college, fundingType: 'mixed' }), courseIds), []);
});

test('a non-null official website needs the date it was last checked live', () => {
  const { officialUrlCheckedOn, ...unchecked } = { ...college, officialUrlCheckedOn: '2026-10-13' };
  assert.deepEqual(validateCollegeDataset(dataset({ ...college, officialUrlCheckedOn: '2026-10-13' }), courseIds), []);
  assert.ok(validateCollegeDataset(dataset(unchecked), courseIds).some(e => e.includes('officialUrlCheckedOn')));
  for (const bad of ['2026-02-30', '13/10/2026', '2999-01-01']) {
    assert.ok(validateCollegeDataset(dataset({ ...college, officialUrlCheckedOn: bad }), courseIds).some(e => e.includes('officialUrlCheckedOn')));
  }
  assert.deepEqual(validateCollegeDataset(dataset({ ...college, officialUrl: null, officialUrlCheckedOn: '2026-10-13' }), courseIds), []);
});

test('a locality point on a city centre is rejected unless the record is a confirmed in-town college', () => {
  const centre = { lat: 9.591564, lon: 76.5221599 };
  const village = { ...college, ...centre, coordPrecision: 'locality', name: 'Village College', address: 'Gandhinagar P.O Kottayam' };
  assert.ok(validateCollegeDataset(dataset(village), courseIds).some(e => e.includes('city centre')));
  assert.deepEqual(validateCollegeDataset(dataset({ ...village, coordPrecision: 'building' }), courseIds), []);
  assert.deepEqual(validateCollegeDataset(dataset({ ...village, lat: 9.6311, lon: 76.5254 }), courseIds), []);
  // a college that really is in the town centre may say so by name
  assert.deepEqual(validateCollegeDataset(dataset({ ...village, name: 'BCM College', address: 'Kottayam-Kumily Rd, Kottayam, Kerala 686001' }), courseIds), []);
});
