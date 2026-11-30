const test = require('node:test');
const assert = require('node:assert/strict');
const { validateDistrictCentroids } = require('../college-dataset.js');
const centroids = require('../data/kerala-district-centroids.json');
const KERALA_DISTRICTS = ['Thiruvananthapuram', 'Kollam', 'Pathanamthitta', 'Alappuzha', 'Kottayam', 'Idukki', 'Ernakulam', 'Thrissur', 'Palakkad', 'Malappuram', 'Kozhikode', 'Wayanad', 'Kannur', 'Kasaragod'];

test('the district centre table covers Kerala\'s 14 districts, each sourced, dated and inside Kerala', () => {
  assert.deepEqual(validateDistrictCentroids(centroids), []);
  assert.deepEqual(centroids.districts.map(d => d.name).sort(), [...KERALA_DISTRICTS].sort());
});

test('the centre table validator rejects a missing source or date, a point outside Kerala, a missing district and missing attribution', () => {
  const district = centroids.districts[0];
  const withFirst = changed => ({ ...centroids, districts: [changed, ...centroids.districts.slice(1)] });
  for (const bad of [{ ...district, source: undefined }, { ...district, verifiedOn: '2026-02-30' }, { ...district, lat: 12.97, lon: 77.59 }, { ...district, name: 'Narnia' }, { ...district, lat: '8.5' }]) {
    assert.ok(validateDistrictCentroids(withFirst(bad)).length, JSON.stringify(bad));
  }
  assert.ok(validateDistrictCentroids({ ...centroids, districts: centroids.districts.slice(1) }).length);
  assert.ok(validateDistrictCentroids({ ...centroids, attribution: 'none' }).length);
});
