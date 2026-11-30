const test = require('node:test');
const assert = require('node:assert/strict');
const catalog = require('../catalog.js');

test('every Course has sourced, official college links with no duplicate names', () => {
  const excluded = /(?:shiksha|collegedunia|careers360|getmyuni|college(?:batch|dekho|dunia)|admission(?:s)?24|niche|wikipedia|quora|facebook|instagram|bvm|holycross)/i;
  for (const course of catalog.COURSES) {
    assert.ok(Array.isArray(course.collegeLinks), `${course.id}: collegeLinks array`);
    const names = new Set();
    for (const link of course.collegeLinks) {
      for (const field of ['name', 'url', 'source', 'verifiedOn']) {
        assert.equal(typeof link[field], 'string', `${course.id}: ${field}`);
        assert.ok(link[field].trim(), `${course.id}: nonempty ${field}`);
      }
      assert.ok(course.colleges.includes(link.name), `${course.id}: existing college name`);
      assert.ok(!names.has(link.name), `${course.id}: duplicate ${link.name}`);
      names.add(link.name);
      assert.ok(!/BVM|Holy Cross/i.test(link.name), 'BVM links belong to Offerings');
      for (const field of ['url', 'source']) {
        const url = new URL(link[field]);
        assert.equal(url.protocol, 'https:');
        assert.ok(!url.username && !url.password, 'no URL credentials');
        assert.ok(!excluded.test(url.hostname), `${course.id}: excluded domain`);
      }
      assert.equal(link.verifiedOn, '2026-10-09', 'verification date from HANDOFF-17 run');
    }
  }
  assert.ok(catalog.COURSES.some(course => course.collegeLinks.length), 'verified coverage is nonempty');
});

test('link checker deduplicates destinations and sources, and reports failures honestly', async () => {
  const { collectUrls, checkUrl } = require('../scripts/check-college-links.js');
  const courses = [{ collegeLinks: [{ url: 'https://college.edu/', source: 'https://college.edu/about' }] },
    { collegeLinks: [{ url: 'https://college.edu/', source: 'https://college.edu/' }] }];
  assert.deepEqual(collectUrls(courses), ['https://college.edu/', 'https://college.edu/about']);
  const response = (status, url = 'https://college.edu/') => async () => ({
    status, ok: status >= 200 && status < 300, url,
    headers: new Headers({ 'content-type': 'text/html' }), body: { cancel: async () => {} }
  });
  assert.equal((await checkUrl('https://college.edu/', response(200))).ok, true);
  assert.equal((await checkUrl('https://college.edu/', response(404))).ok, false);
  assert.equal((await checkUrl('https://college.edu/', response(403))).ok, false);
  assert.equal((await checkUrl('https://college.edu/', response(200, 'http://college.edu/'))).ok, false);
  const failure = await checkUrl('https://college.edu/', async () => { throw new Error('timeout'); });
  assert.equal(failure.ok, false);
  assert.match(failure.logLine, /timeout/);
});

// Existing college names from handoff base 8e3444c must remain in the same order.
const originalCollegeNames = {
  "aiml": [
    "IIT Madras / IIT Hyderabad",
    "NIT Calicut",
    "Model Engineering College (MEC Kochi)"
  ],
  "cyber": [
    "National Forensic Sciences University (NFSU)",
    "Amrita Vishwa Vidyapeetham",
    "CUSAT Kochi"
  ],
  "bca": [
    "Christ University (Bangalore)",
    "Loyola College (Chennai)",
    "St. Joseph's University (Bangalore)"
  ],
  "vfx": [
    "National Institute of Design (NID)",
    "Whistling Woods (Mumbai)",
    "Srishti Institute (Bangalore)"
  ],
  "vc": [
    "Loyola College (Chennai)",
    "St. Xavier's (Mumbai)",
    "Madras Christian College (MCC)"
  ],
  "bba": [
    "IIM Indore (IPM)",
    "Shaheed Sukhdev College (SSCBS Delhi)",
    "Christ University"
  ],
  "bcom": [
    "SRCC (Delhi)",
    "St. Joseph's (Bangalore)",
    "Sacred Heart College (Thevara, Kochi)"
  ],
  "bsw": [
    "Tata Institute of Social Sciences (TISS)",
    "Rajagiri College of Social Sciences (Kochi)",
    "Madras School of Social Work"
  ],
  "nutr": [
    "Mount Carmel College (Bangalore)",
    "SNDT Women's University (Mumbai)",
    "Christian Medical College (CMC Vellore)"
  ],
  "bpharm": [
    "NIPER (National)",
    "Govt Medical College Kottayam (Pharmacy Dept)",
    "Manipal College of Pharmaceutical Sciences (MCOPS)",
    "Jamia Hamdard (Delhi)"
  ],
  "barch": [
    "School of Planning & Architecture (SPA New Delhi)",
    "College of Engineering Trivandrum (CET)",
    "CEPT University (Ahmedabad)",
    "NIT Calicut"
  ],
  "nursing": [
    "Christian Medical College (CMC Vellore)",
    "Govt College of Nursing (Kottayam / Trivandrum)",
    "AIIMS New Delhi",
    "St. John's National Academy (Bangalore)"
  ],
  "bpt": [
    "Manipal College of Health Professions (MCHP)",
    "Govt Medical College (Trivandrum)",
    "Sri Ramachandra (Chennai)",
    "KMC Mangalore"
  ],
  "bhm": [
    "Institute of Hotel Management (IHM Pusa Delhi)",
    "IHM Kovalam (Trivandrum)",
    "Welcomgroup Graduate School (WGSHA Manipal)",
    "IHM Mumbai"
  ],
  "coreeng": [
    "IIT Madras / IIT Bombay",
    "NIT Calicut",
    "College of Engineering Trivandrum (CET)",
    "Government Engineering College Thrissur (GEC)"
  ],
  "med": [
    "AIIMS New Delhi",
    "Christian Medical College (CMC Vellore)",
    "Govt Medical College Kottayam",
    "JIPMER Puducherry"
  ],
  "law": [
    "National Law School of India (NLSIU Bangalore)",
    "NUALS (Kochi)",
    "ILS Law College (Pune)",
    "Govt Law College (GLC Ernakulam)"
  ],
  "uiux": [
    "National Institute of Design (NID Ahmedabad)",
    "IDC School of Design (IIT Bombay)",
    "Srishti Manipal (Bangalore)",
    "MIT Institute of Design (Pune)"
  ],
  "psych": [
    "Christ University (Bangalore)",
    "St. Teresa's College (Ernakulam)",
    "Fergusson College (Pune)",
    "NIMHANS (for post-grad clinical)"
  ],
  "biotech": [
    "St. Xavier's College (Mumbai)",
    "Loyola College (Chennai)",
    "CUSAT Kochi",
    "Fergusson College (Pune)"
  ],
  "puresci": [
    "Indian Institute of Science (IISc Bangalore)",
    "IISER Thiruvananthapuram",
    "St. Stephen's College (Delhi)",
    "Loyola College (Chennai)"
  ],
  "stats": [
    "Indian Statistical Institute (ISI Kolkata/Bangalore)",
    "Hindu College (Delhi)",
    "Madras Christian College (MCC)",
    "St. Xavier's (Mumbai)"
  ],
  "marine": [
    "Indian Maritime University (IMU Kochi / Chennai)",
    "Tolani Maritime Institute (Pune)",
    "Anglo-Eastern Maritime Academy"
  ],
  "aviation": [
    "UPES (Dehradun)",
    "Indian Institute of Logistics (Chennai)",
    "National Institute of Aviation (Kochi)",
    "Amity Aviation Academy"
  ],
  "fashion": [
    "National Institute of Fashion Technology (NIFT Kannur / Delhi)",
    "Pearl Academy (Mumbai)",
    "Srishti (Bangalore)"
  ],
  "fintech": [
    "St. Joseph's (Bangalore)",
    "Christ University",
    "Loyola College (Chennai)"
  ],
  "civilservices": [
    "St. Stephen's College (Delhi)",
    "Loyola College (Chennai)",
    "Madras Christian College (MCC)",
    "Hindu College (Delhi)"
  ],
  "sports": [
    "International Institute of Sports Management (IISM Mumbai)",
    "National Sports University (Imphal)",
    "Symbiosis (Pune)"
  ]
};

test("college-link enrichment preserves all existing college names and their order", () => {
  assert.equal(catalog.COURSES.length, 28);
  for (const course of catalog.COURSES) assert.deepEqual(course.colleges, originalCollegeNames[course.id]);
});
