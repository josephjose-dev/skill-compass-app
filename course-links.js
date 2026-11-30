// Shared pure resolver; server and local browser build supply the same exam data.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CourseLinks = factory();
}(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  // Course associations come from the catalog's entrance text; these aliases resolve
  // its existing abbreviations to the IDs in the verified exam research data.
  const aliases = { 'neet-ug': /\bNEET(?:-UG)?\b/i, 'cuet-ug': /\bCUET\b/i,
   'jee-main': /\bJEE Main\b/i, 'jee-advanced': /\bJEE Advanced\b/i,
   'jee-paper-2': /\bJEE Paper 2\b/i, 'clat': /\bCLAT\b/i, 'nata': /\bNATA\b/i,
   'ipmat-indore': /\bIPMAT\b/i, 'ipmat-rohtak': /\bIPMAT\b/i,
   'nid-dat': /\bNID DAT\b/i, 'uceed': /\bUCEED\b/i, 'nift': /\bNIFT\b/i,
   'nchm-jee': /\bNCHMCT JEE\b/i, 'imu-cet': /\bIMU-CET\b/i,
   'iiser-iat': /\bIISER Aptitude Test\b/i, 'isi-admission': /\bISI Admission Test\b/i,
   'keam': /\bKEAM\b/i, 'klee-five-year': /\bKLEE\b/i, 'cusat-cat': /\bCUSAT CAT\b/i,
   'lbs-nursing-paramedical': /\bLBS Kerala\b/i, 'mgu-cap': /\bMG University (?:Centralized Allotment|CAP)\b/i };

  function verified(url, date) {
    try { return new URL(url).protocol === 'https:' && Boolean(date); } catch { return false; }
  }
  return function courseLinks(course, exams) {
    const links = (course.collegeLinks || []).filter(l => verified(l.url, l.verifiedOn))
      .map(l => ({ course_id: course.id, label: l.name, url: l.url, verifiedOn: l.verifiedOn, kind: 'college' }));
    for (const exam of exams) {
      if (!verified(exam.officialUrl, exam.verifiedOn) || !aliases[exam.id]?.test(course.entrance || '')) continue;
      if (!links.some(l => l.url === exam.officialUrl)) links.push({ course_id: course.id, label: exam.name, url: exam.officialUrl, verifiedOn: exam.verifiedOn, kind: 'exam' });
    }
    return links;
  };
}));
