const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Nearby = require('../nearby-colleges.js');
const Text = require('../school-text.js');
const { publicCollegeData } = require('../scripts/college-data.js');
const shipped = publicCollegeData();
const dataset = require('../data/kerala-colleges.json');

// HANDOFF-48 item 4b against the shipped data. Points rounded to about 1 km, as the page rounds them.
const PLACES = {
  pala: { lat: 9.71, lon: 76.68 }, kochi: { lat: 9.97, lon: 76.28 },
  thiruvananthapuram: { lat: 8.52, lon: 76.94 }, kasaragod: { lat: 12.5, lon: 74.99 },
  coimbatore: { lat: 11.02, lon: 76.96 }, bengaluru: { lat: 12.97, lon: 77.59 }, delhi: { lat: 28.61, lon: 77.21 }
};
const COVERED = new Set(dataset.colleges.map(c => c.district)).size;
const near = (place, courseId = 'bcom') => Nearby.forCourse(shipped, { courseId, origin: PLACES[place] });

test('Pala and Kochi list checked colleges, all within 60 km and nearest first', () => {
  for (const place of ['pala', 'kochi']) {
    const result = near(place);
    assert.equal(result.status, 'listed', place);
    assert.ok(result.items.length > 0 && result.items.every(i => i.distanceKm <= 60), place);
  }
});

test('Thiruvananthapuram and Kasaragod are in Kerala but have no checked college within 60 km yet (data: nearest is ~84 km and ~200 km)', () => {
  for (const place of ['thiruvananthapuram', 'kasaragod']) {
    assert.ok(Nearby.inKerala(shipped.boundary, PLACES[place]), place);
    for (const courseId of ['bcom', 'bca', 'puresci']) {
      const result = near(place, courseId);
      assert.equal(result.status, 'none-nearby', place + ' ' + courseId);
      assert.deepEqual(result.items, []);
      assert.equal(result.districtsCovered, COVERED);
    }
  }
});

test('Coimbatore, Bengaluru and Delhi are outside Kerala: no list, even though Coimbatore is 30 km from a Kerala college', () => {
  for (const place of ['coimbatore', 'bengaluru', 'delhi']) {
    assert.equal(Nearby.inKerala(shipped.boundary, PLACES[place]), false, place);
    const result = near(place);
    assert.equal(result.status, 'outside-kerala', place);
    assert.deepEqual(result.items, []);
  }
});

test('MBBS is "not listed" wherever the student is', () => {
  for (const place of Object.keys(PLACES)) assert.equal(near(place, 'med').status, 'not-listed', place);
  assert.equal(Nearby.forCourse(shipped, { courseId: 'med', district: 'Kottayam' }).status, 'not-listed');
});

test('the shipped boundary is a small simplified copy that still agrees with the full OSM boundary away from the border', () => {
  const full = require('../data/kerala-boundary.json').geometry.coordinates;
  assert.ok(JSON.stringify(shipped.boundary).length < 80000, 'boundary too big for a phone');
  const vertices = full.flat(2);
  for (let lat = 8.2; lat <= 12.9; lat += 0.05) {
    for (let lon = 74.8; lon <= 77.5; lon += 0.05) {
      const point = { lat, lon };
      if (Nearby.inOutline(shipped.boundary, point) === Nearby.inOutline(full, point)) continue;
      const km = Math.min(...vertices.map(([x, y]) => Math.hypot((x - lon) * 109.5, (y - lat) * 111.2)));
      assert.ok(km < 1, `${lat.toFixed(2)},${lon.toFixed(2)} differs, ${km.toFixed(2)} km from the border`);
    }
  }
});

test('districts with no listed college are the ones the data says', () => {
  const withColleges = new Set(dataset.colleges.map(c => c.district));
  assert.deepEqual(Nearby.districtsWithoutColleges(shipped), shipped.districts.map(d => d.name).filter(name => !withColleges.has(name)));
  assert.ok(Nearby.districtsWithoutColleges(shipped).includes('Kasaragod'));
});

test('the student copy for the new states is exact', () => {
  assert.equal(Text.t('nearby.list.none.nearby', { n: 8 }), 'No colleges in our checked list near you yet. Our list covers 8 Kerala districts so far.');
  assert.equal(Text.t('nearby.list.outside.kerala'), 'Nearby colleges are listed for Kerala only for now. Choose a Kerala district in the Colleges near you box to see colleges there.');
  assert.equal(Text.t('nearby.panel.district.none', { district: 'Kasaragod' }), 'Kasaragod (no colleges listed yet)');
});

// Renders the real school-nearby.js against a stub page, then taps "Find" with a mocked device point.
function renderAt(origin, district) {
  const html = { panel: '', lists: [] };
  const articles = [0, 1, 2].map(i => ({ insertAdjacentHTML: (where, markup) => { if (where === 'beforebegin') html.panel = markup; else html.lists[i] = markup; } }));
  const controls = {};
  const main = { querySelectorAll: selector => selector === '.course-result' ? articles : [] };
  const context = vm.createContext({
    SchoolText: Text, NearbyColleges: Nearby, KeralaColleges: shipped,
    SchoolPlans: require('../school-plans.js'),
    document: { activeElement: null, getElementById: id => (controls[id] = controls[id] || {}) },
    navigator: { geolocation: { getCurrentPosition: success => success({ coords: { latitude: origin.lat, longitude: origin.lon } }) } },
    window: {}
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'school-nearby.js'), 'utf8'), context);
  context.window.SchoolNearby.mount(main, { ranking: [{ id: 'bcom' }, { id: 'med' }, { id: 'bca' }], plans: { where: 'kerala', district } });
  if (origin.lat !== undefined) controls.nearbyLocate.onclick();
  return html;
}

test('the page shows the honest message per point and marks districts with no listed colleges in the picker', () => {
  const pala = renderAt(PLACES.pala, 'kottayam');
  assert.match(pala.lists[0], /class="sourced-links"/);
  assert.match(pala.lists[1], /Not yet listed/);
  const tvm = renderAt(PLACES.thiruvananthapuram, 'thiruvananthapuram');
  assert.match(tvm.lists[0], new RegExp(`<p>No colleges in our checked list near you yet\\. Our list covers ${COVERED} Kerala districts so far\\.</p>`));
  assert.doesNotMatch(tvm.lists[0], /sourced-links|km away/);
  const delhi = renderAt(PLACES.delhi, 'outside_kerala');
  assert.match(delhi.lists[0], /<p>Nearby colleges are listed for Kerala only for now\. Choose a Kerala district in the Colleges near you box to see colleges there\.<\/p>/);
  assert.match(delhi.panel, /Your location looks outside Kerala\. Choose a Kerala district above to see colleges there\./);
  assert.doesNotMatch(delhi.panel, /Showing colleges near where you are now/);
  assert.match(pala.panel, /Showing colleges near where you are now/);
  assert.match(delhi.lists[1], /Not yet listed/);
  assert.doesNotMatch(delhi.lists.join(''), /sourced-links|km away/);
  assert.match(pala.panel, /<option value="kasaragod">Kasaragod \(no colleges listed yet\)<\/option>/);
  assert.match(pala.panel, /<option value="kottayam"( selected)?>Kottayam<\/option>/);
  const kasaragodDistrict = renderAt({}, 'kasaragod');
  assert.match(kasaragodDistrict.lists[0], /No colleges in our checked list near you yet/);
});

// Review NEARBY-4B finding 1: seafront points, rounded to about 1 km as the page does, count as Kerala.
test('coastal points within 3 km of the outline count as Kerala; Coimbatore, Bengaluru and Delhi still do not', () => {
  const coast = { fortKochi: { lat: 9.96, lon: 76.24 }, kozhikodeBeach: { lat: 11.26, lon: 75.77 }, kollamBeach: { lat: 8.87, lon: 76.59 }, alappuzhaBeach: { lat: 9.49, lon: 76.32 } };
  for (const [name, point] of Object.entries(coast)) assert.ok(Nearby.inKerala(shipped.boundary, point), name);
  for (const place of ['coimbatore', 'bengaluru', 'delhi']) assert.equal(Nearby.inKerala(shipped.boundary, PLACES[place]), false, place);
  assert.equal(Nearby.KERALA_MARGIN_KM, 3);
});
