/* Nearby colleges: pure, no I/O, no storage, no network. Browser and Node.
   Given the college dataset, a Course id and where the student is (a point held in memory or a
   district), it returns the colleges that offer the Course, nearest first. It never sees the
   ranking and every college is treated the same: no flag, no special order (P1, ADR-0008). */
(function (root, factory) {
  const module_ = factory();
  if (typeof module === 'object' && module.exports) module.exports = module_;
  else root.NearbyColleges = module_;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const LIMIT_DEFAULT = 3;
  const LIMIT_NEAR_HOME = 8;
  const EARTH_RADIUS_KM = 6371;
  // "Nearby" means within this straight-line distance (HANDOFF-48 4b). Further colleges are not near.
  const RADIUS_KM = 60;

  function haversineKm(a, b) {
    const rad = Math.PI / 180;
    const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2 +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
    return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
  }
  // "About" distances: whole km up close, then steps of 5 km. Never shows false precision.
  function roundedKm(km) {
    return km < 20 ? Math.max(1, Math.round(km)) : Math.round(km / 5) * 5;
  }
  function validPoint(point) {
    return point !== null && typeof point === 'object' && Number.isFinite(point.lat) && Number.isFinite(point.lon) &&
      Math.abs(point.lat) <= 90 && Math.abs(point.lon) <= 180;
  }
  const sameName = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

  // Even-odd ray test on one [lon, lat] ring.
  function inRing(point, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x, y] = ring[i], [px, py] = ring[j];
      if ((y > point.lat) !== (py > point.lat) && point.lon < (px - x) * (point.lat - y) / (py - y) + x) inside = !inside;
    }
    return inside;
  }
  // Review NEARBY-4B finding 1: the page rounds the point to about 1 km and the simplified outline hugs the coast, so
  // seafront points (Fort Kochi, Kozhikode beach) fell just outside. A point within this margin of the outline counts.
  const KERALA_MARGIN_KM = 3;
  // Distance in km from a point to one [lon, lat] segment, on a local flat projection (fine at a few km).
  function segmentKm(point, [x1, y1], [x2, y2]) {
    const kx = 111.32 * Math.cos(point.lat * Math.PI / 180), ky = 110.57;
    const ax = (x1 - point.lon) * kx, ay = (y1 - point.lat) * ky, bx = (x2 - point.lon) * kx, by = (y2 - point.lat) * ky;
    const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
    const u = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
    return Math.hypot(ax + u * dx, ay + u * dy);
  }
  const nearRing = (point, ring) => ring.some((corner, i) => i > 0 && segmentKm(point, ring[i - 1], corner) <= KERALA_MARGIN_KM);
  // GeoJSON MultiPolygon coordinates: inside an outer ring and not in one of its holes (Mahe is a hole), or within
  // KERALA_MARGIN_KM of an outer ring.
  // The outline alone (no margin): what the outline-accuracy test compares.
  const inOutline = (multiPolygon, point) => validPoint(point) &&
    multiPolygon.some(([outer, ...holes]) => inRing(point, outer) && !holes.some(hole => inRing(point, hole)));
  function inKerala(multiPolygon, point) {
    return inOutline(multiPolygon, point) || (validPoint(point) && multiPolygon.some(([outer]) => nearRing(point, outer)));
  }
  const districtsCovered = data => new Set(data.colleges.map(college => String(college.district).trim().toLowerCase())).size;
  function districtsWithoutColleges(data) {
    const covered = new Set(data.colleges.map(college => String(college.district).trim().toLowerCase()));
    return data.districts.map(d => d.name).filter(name => !covered.has(name.trim().toLowerCase()));
  }

  function forCourse(data, { courseId, wellKnown = [], origin = null, district = null, nearHome = false, limit } = {}) {
    const offering = data.colleges.filter(college => college.courseIds.includes(courseId));
    const base = { wellKnown, items: [] };
    if (!offering.length) return { ...base, status: 'not-listed', basis: null };
    let from = null, basis = null;
    if (validPoint(origin)) { from = origin; basis = 'device'; }
    else {
      const centre = district ? data.districts.find(d => sameName(d.name, district)) : null;
      if (centre) { from = centre; basis = 'district'; }
    }
    if (!from) return { ...base, status: 'needs-location', basis: null };
    // The list only covers Kerala: a point outside it gets no list rather than "nearby" colleges hundreds of km off.
    if (Array.isArray(data.boundary) && !inKerala(data.boundary, from)) return { ...base, status: 'outside-kerala', basis };
    const cap = Number.isInteger(limit) && limit > 0 ? limit : nearHome ? LIMIT_NEAR_HOME : LIMIT_DEFAULT;
    const within = offering
      .map(college => ({ college, km: haversineKm(from, college) }))
      .filter(({ km }) => km <= RADIUS_KM);
    if (!within.length) return { ...base, status: 'none-nearby', basis, districtsCovered: districtsCovered(data) };
    const items = within
      .sort((a, b) => a.km - b.km || (a.college.name < b.college.name ? -1 : a.college.name > b.college.name ? 1 : 0))
      .slice(0, cap)
      .map(({ college, km }) => ({
        name: college.name,
        url: college.officialUrl || college.source,
        linkKind: college.officialUrl ? 'official' : 'listing',
        district: college.district,
        verifiedOn: college.verifiedOn,
        distanceKm: roundedKm(km),
        approximate: college.coordPrecision === 'locality'
      }));
    return { ...base, status: 'listed', basis, items };
  }

  return { forCourse, inKerala, inOutline, districtsWithoutColleges, LIMIT_DEFAULT, LIMIT_NEAR_HOME, RADIUS_KM, KERALA_MARGIN_KM };
}));
