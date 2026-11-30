const test = require('node:test');
const assert = require('node:assert/strict');
const Nearby = require('../nearby-colleges.js');

// 0.1 degree of latitude is 11.12 km on a 6371 km sphere (independent of the module's formula).
const at = (name, dLat, extra = {}) => ({ name, officialUrl: 'https://' + name.toLowerCase().replace(/\W/g, '') + '.example/', source: 'https://uni.example/' + name.replace(/\W/g, ''),
  district: 'Kottayam', verifiedOn: '2026-10-13', lat: 9 + dLat, lon: 76.5, coordPrecision: 'building', courseIds: ['bca'], ...extra });
const data = (...colleges) => ({ colleges, districts: [{ name: 'Kottayam', lat: 9, lon: 76.5 }, { name: 'Idukki', lat: 9.4, lon: 76.5 }] });
const home = { lat: 9, lon: 76.5 };

test('lists colleges offering the Course nearest first with a rounded straight-line distance', () => {
  const result = Nearby.forCourse(data(at('Far', 0.4), at('Near', 0.05), at('Mid', 0.2), at('Other course', 0.01, { courseIds: ['bcom'] })),
    { courseId: 'bca', origin: home, limit: 10 });
  assert.equal(result.status, 'listed');
  assert.deepEqual(result.items.map(i => [i.name, i.distanceKm]), [['Near', 6], ['Mid', 20], ['Far', 45]]);
});

test('"near my home" shows more colleges than the everyday nearest few, nearest first either way', () => {
  const many = data(...Array.from({ length: 10 }, (_, i) => at('College ' + String.fromCharCode(74 - i), 0.02 * (10 - i))));
  const everyday = Nearby.forCourse(many, { courseId: 'bca', origin: home });
  const nearHome = Nearby.forCourse(many, { courseId: 'bca', origin: home, nearHome: true });
  assert.equal(everyday.items.length, 3);
  assert.ok(nearHome.items.length > everyday.items.length);
  assert.deepEqual(nearHome.items.slice(0, 3), everyday.items);
  const km = nearHome.items.map(i => i.distanceKm);
  assert.deepEqual(km, [...km].sort((a, b) => a - b));
  assert.equal(nearHome.items[0].name, 'College A');
});

test('a district stands in for the device when no point is available, measured from the district centre', () => {
  const result = Nearby.forCourse(data(at('Near Idukki', 0.4), at('Near Kottayam', 0.1)), { courseId: 'bca', district: 'idukki' });
  assert.equal(result.basis, 'district');
  assert.deepEqual(result.items.map(i => i.name), ['Near Idukki', 'Near Kottayam']);
  assert.deepEqual(result.items.map(i => i.distanceKm), [1, 35]);
  const both = Nearby.forCourse(data(at('Near Idukki', 0.4), at('Near Kottayam', 0.1)), { courseId: 'bca', district: 'Idukki', origin: home });
  assert.equal(both.basis, 'device');
  assert.equal(both.items[0].name, 'Near Kottayam');
});

test('without a usable point or a known district it asks for location instead of guessing', () => {
  for (const input of [{}, { district: 'Narnia' }, { district: 'prefer_not' }, { origin: { lat: NaN, lon: 76 } }, { origin: { lat: 95, lon: 76 } }, { origin: 'here' }]) {
    const result = Nearby.forCourse(data(at('A', 0.1)), { courseId: 'bca', ...input });
    assert.equal(result.status, 'needs-location');
    assert.deepEqual(result.items, []);
  }
});

test('a Course with no Kerala record is "not listed" whatever the location, and never guessed', () => {
  const result = Nearby.forCourse(data(at('A', 0.1)), { courseId: 'law', origin: home, wellKnown: [{ label: 'x' }] });
  assert.equal(result.status, 'not-listed');
  assert.deepEqual(result.items, []);
  assert.equal(Nearby.forCourse(data(at('A', 0.1)), { courseId: 'law' }).status, 'not-listed');
});

test('the well-known list is handed back unchanged in every state', () => {
  const wellKnown = [{ label: 'IIT Madras', url: 'https://www.iitm.ac.in/' }, { label: 'NIT Calicut', url: 'https://nitc.ac.in/' }];
  for (const [courseId, input] of [['bca', { origin: home }], ['bca', {}], ['law', { origin: home }]]) {
    const result = Nearby.forCourse(data(at('A', 0.1)), { courseId, wellKnown, ...input });
    assert.deepEqual(result.wellKnown, [{ label: 'IIT Madras', url: 'https://www.iitm.ac.in/' }, { label: 'NIT Calicut', url: 'https://nitc.ac.in/' }]);
  }
});

test('links go to the official site, or to the sourced university listing when there is none; locality points are marked approximate', () => {
  const result = Nearby.forCourse(data(at('Has site', 0.1), at('No site', 0.2, { officialUrl: null, coordPrecision: 'locality' })), { courseId: 'bca', origin: home });
  const [site, listing] = result.items;
  assert.deepEqual([site.url, site.linkKind, site.approximate, site.verifiedOn], ['https://hassite.example/', 'official', false, '2026-10-13']);
  assert.deepEqual([listing.url, listing.linkKind, listing.approximate], ['https://uni.example/Nosite', 'listing', true]);
});

test('BVM is just another college: no flag, same shape, never reordered, shown only when it offers the Course', () => {
  const bvm = at('Bishop Vayalil Memorial Holy Cross College', 0.4);
  const result = Nearby.forCourse(data(at('A', 0.05), at('B', 0.1), bvm, at('C', 0.2)), { courseId: 'bca', origin: home, limit: 10 });
  assert.deepEqual(result.items.map(i => i.name), ['A', 'B', 'C', 'Bishop Vayalil Memorial Holy Cross College']);
  assert.deepEqual(Object.keys(result.items[3]), Object.keys(result.items[0]));
  assert.doesNotMatch(JSON.stringify(Object.keys(result)) + JSON.stringify(Object.keys(result.items[3])), /bvm|bishop|spotlight|featured|isBvm/i);
  const nearest = Nearby.forCourse(data(at('Bishop Vayalil Memorial Holy Cross College', 0.01), at('A', 0.3)), { courseId: 'bca', origin: home });
  assert.equal(nearest.items[0].name, 'Bishop Vayalil Memorial Holy Cross College');
  const noOffering = Nearby.forCourse(data(at('Bishop Vayalil Memorial Holy Cross College', 0.01, { courseIds: ['bcom'] }), at('A', 0.3)), { courseId: 'bca', origin: home });
  assert.deepEqual(noOffering.items.map(i => i.name), ['A']);
});

test('equal distances break ties by name so the order is stable', () => {
  const result = Nearby.forCourse(data(at('Zed', 0.1), at('Abe', 0.1)), { courseId: 'bca', origin: home });
  assert.deepEqual(result.items.map(i => i.name), ['Abe', 'Zed']);
});

// HANDOFF-48 item 4b: "nearby" must be honestly near, and Kerala-only for now.
const square = [[[[76, 8.5], [77, 8.5], [77, 9.9], [76, 9.9], [76, 8.5]], [[76.9, 9.8], [76.95, 9.8], [76.95, 9.85], [76.9, 9.85], [76.9, 9.8]]]];
const bounded = (...colleges) => ({ ...data(...colleges), boundary: square });

test('only colleges within RADIUS_KM (60 km) of the student are listed, on every list length', () => {
  assert.equal(Nearby.RADIUS_KM, 60);
  const colleges = [at('In 56 km', 0.5), at('Out 67 km', 0.6), at('Near', 0.1)];
  for (const nearHome of [false, true]) {
    const result = Nearby.forCourse(data(...colleges), { courseId: 'bca', origin: home, nearHome, limit: nearHome ? undefined : 10 });
    assert.deepEqual(result.items.map(i => i.name), ['Near', 'In 56 km']);
  }
  const byDistrict = Nearby.forCourse(data(...colleges), { courseId: 'bca', district: 'Kottayam', limit: 10 });
  assert.deepEqual(byDistrict.items.map(i => i.name), ['Near', 'In 56 km']);
});

test('when no college for the Course is within 60 km it says so, with how many districts the list covers', () => {
  const result = Nearby.forCourse(data(at('Far', 0.7), at('Further', 1, { district: 'Idukki' }), at('Other course', 0.01, { courseIds: ['bcom'], district: 'Ernakulam' })),
    { courseId: 'bca', origin: home });
  assert.equal(result.status, 'none-nearby');
  assert.deepEqual(result.items, []);
  assert.equal(result.districtsCovered, 3);
});

test('a device point outside the Kerala boundary (or in a hole such as Mahe) gets the Kerala-only state and no list', () => {
  for (const origin of [{ lat: 9, lon: 77.5 }, { lat: 9.82, lon: 76.92 }, { lat: 28.61, lon: 77.21 }]) {
    const result = Nearby.forCourse(bounded(at('A', 0.1)), { courseId: 'bca', origin });
    assert.equal(result.status, 'outside-kerala', JSON.stringify(origin));
    assert.deepEqual(result.items, []);
  }
  assert.equal(Nearby.forCourse(bounded(at('A', 0.1)), { courseId: 'bca', origin: home }).status, 'listed');
  assert.ok(Nearby.inKerala(square, home));
  assert.ok(!Nearby.inKerala(square, { lat: 9.82, lon: 76.92 }));
});

test('districtsWithoutColleges names the picker districts that have no listed college, in table order', () => {
  assert.deepEqual(Nearby.districtsWithoutColleges(data(at('A', 0.1))), ['Idukki']);
  assert.deepEqual(Nearby.districtsWithoutColleges(data(at('A', 0.1), at('B', 0.1, { district: 'idukki' }))), []);
});

test('the module reads nothing but its inputs: no network, storage or logging in its source', () => {
  const source = require('node:fs').readFileSync(require.resolve('../nearby-colleges.js'), 'utf8');
  assert.doesNotMatch(source, /\b(fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|console|navigator|document|window)\b/);
});
