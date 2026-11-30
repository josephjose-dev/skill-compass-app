// The slice of the Kerala college dataset the student page needs, and nothing else.
// Research fields (programme lists, geocoding notes, check dates) stay in data/. Pure; used by build-dist.
const dataset = require('../data/kerala-colleges.json');
const centroids = require('../data/kerala-district-centroids.json');
const keralaBoundary = require('../data/kerala-boundary.json').geometry.coordinates;
const COLLEGE_FIELDS = ['name', 'officialUrl', 'district', 'lat', 'lon', 'coordPrecision', 'courseIds', 'source', 'verifiedOn'];
// The full OSM boundary is ~380 KB. Simplified to about 200 m it is small enough for a phone and only
// differs from the full one right at the border (tests/nearby-near.test.js checks that).
const SIMPLIFY_DEGREES = 0.002;

// Douglas-Peucker on one closed [lon, lat] ring, iterative so long rings cannot overflow the stack.
function simplifyRing(ring, tolerance) {
  const keep = new Uint8Array(ring.length);
  keep[0] = keep[ring.length - 1] = 1;
  const stack = [[0, ring.length - 1]];
  while (stack.length) {
    const [first, last] = stack.pop();
    const [ax, ay] = ring[first], [bx, by] = ring[last];
    const length = Math.hypot(bx - ax, by - ay);
    let worst = -1, index = -1;
    for (let i = first + 1; i < last; i++) {
      const [x, y] = ring[i];
      const distance = length ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length : Math.hypot(x - ax, y - ay);
      if (distance > worst) { worst = distance; index = i; }
    }
    if (worst > tolerance) { keep[index] = 1; stack.push([first, index], [index, last]); }
  }
  const round = value => Math.round(value * 1e4) / 1e4;
  const kept = ring.filter((_, i) => keep[i]).map(([x, y]) => [round(x), round(y)]);
  return kept.length >= 4 ? kept : ring.map(([x, y]) => [round(x), round(y)]);
}
const simplifiedBoundary = () => keralaBoundary.map(polygon => polygon.map(ring => simplifyRing(ring, SIMPLIFY_DEGREES)));

function publicCollegeData() {
  return {
    attribution: dataset.attribution,
    colleges: dataset.colleges.map(college => Object.fromEntries(COLLEGE_FIELDS.map(key => [key, college[key]]))),
    districts: centroids.districts.map(({ name, lat, lon, source, verifiedOn }) => ({ name, lat, lon, source, verifiedOn })),
    // Kerala outline, used on the device only to tell "outside Kerala" (HANDOFF-48 4b, ADR-0008).
    boundary: simplifiedBoundary()
  };
}
module.exports = { publicCollegeData };
