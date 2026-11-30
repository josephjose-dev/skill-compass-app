// Pure dataset validation; no network requests or student-location handling.
const boundary = require('./data/kerala-boundary.json').geometry;
const mappingText = require('node:fs').readFileSync(require('node:path').join(__dirname, 'data/kerala-programme-mapping.md'), 'utf8');
const programmeMapping = new Map();
for (const row of mappingText.matchAll(/^\| (.+?) \| (`[^`]+`|—) \|/gm)) {
  const id = row[2] === '—' ? null : row[2].slice(1, -1);
  if (programmeMapping.has(row[1]) && programmeMapping.get(row[1]) !== id) throw new Error(`Conflicting Programme mapping: ${row[1]}`);
  programmeMapping.set(row[1], id);
}

// Centres of the district towns (OSM place nodes, Kottayam from the node the first import wrongly reused).
// A "locality" point this close to one means a village address fell back to its town: the point is wrong by km.
const CITY_CENTRES = [
  ['Thiruvananthapuram', 8.4882267, 76.947551], ['Kollam', 8.8870533, 76.5906696], ['Pathanamthitta', 9.2655337, 76.7871514],
  ['Alappuzha', 9.4981, 76.3388], ['Kottayam', 9.591564, 76.5221599], ['Kochi', 9.9679032, 76.2444378], ['Thrissur', 10.5276, 76.2144],
  ['Palakkad', 10.7681928, 76.6521319], ['Malappuram', 11.0428925, 76.0807838], ['Kozhikode', 11.2450558, 75.7754716],
  ['Kalpetta', 11.610278, 76.08281], ['Kannur', 11.8763836, 75.3737973], ['Kasaragod', 12.5035577, 74.9907022]
];
// Colleges whose own address is the town itself, so a town-centre point is the honest locality.
const IN_TOWN_CENTRE = new Set(['BCM College|Kottayam-Kumily Rd, Kottayam, Kerala 686001']);
const CENTRE_RADIUS_KM = 1;

function distanceKm(lat1, lon1, lat2, lon2) {
  const rad = Math.PI / 180;
  const a = Math.sin((lat2 - lat1) * rad / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin((lon2 - lon1) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

function inRing(lat, lon, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x, y] = ring[i];
    const [previousX, previousY] = ring[j];
    if ((y > lat) !== (previousY > lat) && lon < (previousX - x) * (lat - y) / (previousY - y) + x) inside = !inside;
  }
  return inside;
}

function validateCollegeDataset(dataset, courseIds) {
  const errors = [];
  if (!dataset || !Array.isArray(dataset.colleges) || !dataset.colleges.length) return ['colleges: nonempty array required'];
  if (typeof dataset.attribution !== 'string' || !/OpenStreetMap/.test(dataset.attribution) || !/ODbL/.test(dataset.attribution) || !/https?:\/\/(www\.)?(openstreetmap\.org|osm\.org)\/copyright/.test(dataset.attribution)) errors.push('attribution: OSM contributors, ODbL and copyright link required');
  const knownIds = new Set(courseIds);
  const districts = new Set(['Thiruvananthapuram', 'Kollam', 'Pathanamthitta', 'Alappuzha', 'Kottayam', 'Idukki', 'Ernakulam', 'Thrissur', 'Palakkad', 'Malappuram', 'Kozhikode', 'Wayanad', 'Kannur', 'Kasaragod']);
  const isUrl = value => { try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) && !!url.hostname && !url.username && !url.password; } catch { return false; } };
  const names = new Set();
  const urls = new Set();
  const allowedKeys = new Set(['name', 'officialUrl', 'address', 'district', 'lat', 'lon', 'coordPrecision', 'courseIds', 'source', 'verifiedOn', 'fundingType', 'programmes', 'geocoding', 'programmesAsOf', 'officialUrlCheckedOn']);
  const normalize = value => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
  dataset.colleges.forEach((college, index) => {
    if (!college || typeof college !== 'object' || Array.isArray(college)) { errors.push(`colleges[${index}]: object required`); return; }
    for (const key of Object.keys(college)) if (!allowedKeys.has(key)) errors.push(`colleges[${index}].${key}: unknown field`);
    const name = normalize(college.name) + '|' + normalize(college.address);
    // Separate campuses can share a parent institution's website (e.g. nursing institutes).
    const url = normalize(college.officialUrl).replace(/\/$/, '') + '|' + normalize(college.source);
    if (names.has(name) || (college.officialUrl !== null && urls.has(url))) errors.push(`colleges[${index}]: duplicate college`);
    names.add(name);
    if (college.officialUrl !== null) urls.add(url);
    for (const field of ['name', 'address', 'district', 'source', 'verifiedOn']) {
      if (typeof college[field] !== 'string' || !college[field].trim()) errors.push(`colleges[${index}].${field}: required`);
    }
    if (!isUrl(college.source)) errors.push(`colleges[${index}].source: HTTP(S) URL required`);
    if (college.officialUrl !== null && (!isUrl(college.officialUrl) || new URL(college.officialUrl).protocol !== 'https:')) errors.push(`colleges[${index}].officialUrl: null or HTTPS URL required`);
    const today = new Date().toISOString().slice(0, 10);
    const checked = college.officialUrlCheckedOn;
    if (checked === undefined ? college.officialUrl !== null : (!/^\d{4}-\d{2}-\d{2}$/.test(checked) || !Number.isFinite(Date.parse(checked)) || new Date(checked).toISOString().slice(0, 10) !== checked || checked > today)) errors.push(`colleges[${index}].officialUrlCheckedOn: past ISO date required when officialUrl is set`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(college.verifiedOn || '') || !Number.isFinite(Date.parse(college.verifiedOn)) || new Date(college.verifiedOn).toISOString().slice(0, 10) !== college.verifiedOn) errors.push(`colleges[${index}].verifiedOn: ISO calendar date required`);
    else if (college.verifiedOn > new Date().toISOString().slice(0, 10)) errors.push(`colleges[${index}].verifiedOn: future date forbidden`);
    if (!districts.has(college.district)) errors.push(`colleges[${index}].district: Kerala district required`);
    if (!['building', 'locality'].includes(college.coordPrecision)) errors.push(`colleges[${index}].coordPrecision: building or locality required`);
    if (college.fundingType !== undefined && !['government', 'aided', 'unaided', 'self financing', 'self-financing', 'mixed'].includes(normalize(college.fundingType))) errors.push(`colleges[${index}].fundingType: known funding category required when supplied`);
    if (!Array.isArray(college.courseIds) || !college.courseIds.length || college.courseIds.some(id => !knownIds.has(id)) || new Set(college.courseIds).size !== college.courseIds.length) errors.push(`colleges[${index}].courseIds: nonempty unique catalog ids required`);
    if (!Array.isArray(college.programmes) || !college.programmes.length || college.programmes.some(name => !programmeMapping.has(name))) errors.push(`colleges[${index}].programmes: nonempty documented Programme labels required`);
    else {
      const mappedIds = [...new Set(college.programmes.map(name => programmeMapping.get(name)).filter(Boolean))].sort();
      if (!Array.isArray(college.courseIds) || JSON.stringify(mappedIds) !== JSON.stringify([...college.courseIds].sort())) errors.push(`colleges[${index}].programmes: Course ids disagree with mapping table`);
    }
    if (!Number.isFinite(college.lat) || !Number.isFinite(college.lon) || !boundary.coordinates.some(polygon => inRing(college.lat, college.lon, polygon[0]) && !polygon.slice(1).some(hole => inRing(college.lat, college.lon, hole)))) errors.push(`colleges[${index}].coordinates: must be inside Kerala`);
    if (college.coordPrecision === 'locality' && Number.isFinite(college.lat) && Number.isFinite(college.lon) && !IN_TOWN_CENTRE.has(college.name + '|' + college.address)) {
      const near = CITY_CENTRES.find(([, lat, lon]) => distanceKm(college.lat, college.lon, lat, lon) < CENTRE_RADIUS_KM);
      if (near) errors.push(`colleges[${index}].coordinates: locality point is on the ${near[0]} city centre; use the village the address names`);
    }
  });
  return errors;
}

const KERALA_DISTRICTS = ['Thiruvananthapuram', 'Kollam', 'Pathanamthitta', 'Alappuzha', 'Kottayam', 'Idukki', 'Ernakulam', 'Thrissur', 'Palakkad', 'Malappuram', 'Kozhikode', 'Wayanad', 'Kannur', 'Kasaragod'];

// The district-centre table behind the "pick your district" fallback: one sourced, dated point per district.
function validateDistrictCentroids(table) {
  const errors = [];
  if (!table || !Array.isArray(table.districts)) return ['districts: array required'];
  if (typeof table.attribution !== 'string' || !/OpenStreetMap/.test(table.attribution) || !/ODbL/.test(table.attribution)) errors.push('attribution: OSM contributors and ODbL required');
  const seen = table.districts.map(d => d && d.name);
  for (const name of KERALA_DISTRICTS) if (!seen.includes(name)) errors.push(`districts: ${name} missing`);
  if (new Set(seen).size !== seen.length) errors.push('districts: duplicate district');
  const today = new Date().toISOString().slice(0, 10);
  table.districts.forEach((d, index) => {
    if (!d || typeof d !== 'object') { errors.push(`districts[${index}]: object required`); return; }
    if (!KERALA_DISTRICTS.includes(d.name)) errors.push(`districts[${index}].name: Kerala district required`);
    try { const url = new URL(d.source); if (url.protocol !== 'https:') throw new Error(); } catch { errors.push(`districts[${index}].source: HTTPS URL required`); }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.verifiedOn || '') || new Date(d.verifiedOn).toISOString().slice(0, 10) !== d.verifiedOn || d.verifiedOn > today) errors.push(`districts[${index}].verifiedOn: past ISO calendar date required`);
    if (!Number.isFinite(d.lat) || !Number.isFinite(d.lon) || !boundary.coordinates.some(polygon => inRing(d.lat, d.lon, polygon[0]) && !polygon.slice(1).some(hole => inRing(d.lat, d.lon, hole)))) errors.push(`districts[${index}].coordinates: must be inside Kerala`);
  });
  return errors;
}

module.exports = { validateCollegeDataset, validateDistrictCentroids };
