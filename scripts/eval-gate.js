// Layer 1 only: deterministic, offline, with fixed owner-approved thresholds.
const Scoring = require('../scoring.js');
const CATALOG = require('../catalog.js');
const BvmOfferings = require('../bvm-offerings.js');

function membershipCatalog(catalog, inverse = false) {
  const assigned = JSON.parse(JSON.stringify(catalog));
  const members = assigned.COURSES.filter(course => !!BvmOfferings.byCourse[course.id]);
  if (members.length === 0 || members.length === assigned.COURSES.length) {
    throw new Error('BVM membership must be non-empty and exclude at least one Course');
  }
  assigned.COURSES.forEach(course => {
    const isBvm = !!BvmOfferings.byCourse[course.id];
    course.isBvm = inverse ? !isBvm : isBvm;
  });
  // The catalog has both an ordered array and a lookup; keep them consistent.
  assigned.courses = Object.fromEntries(assigned.COURSES.map(course => [course.id, course]));
  return assigned;
}

function flippedCatalog(catalog) {
  return membershipCatalog(catalog, true);
}

// Merge recorded Strongest-subject answers into a persona fixture. The frozen fixture file is never edited;
// "other" text becomes a Written answer only (it boosts nothing in AI-off scoring).
function withStrongest(fixture, recorded) {
  return { ...fixture, strongest_author: recorded.author, personas: fixture.personas.map(persona => {
    const answer = recorded.answers?.[persona.id];
    if (!answer) throw new Error('Missing Strongest-subject answers: ' + persona.id);
    const written = { ...(persona.written || {}) };
    if (answer.strongest_subjects.includes('other')) written.strongest_subject = answer.other_text;
    return { ...persona, strongest_subjects: answer.strongest_subjects, enjoyed_subject: answer.enjoyed_subject, written };
  }) };
}

// The persona fixture records the old five groups. Students now start from a one-tap combination, so the gate
// builds each persona's session from the subjects of the matching shortcut (the same path the quiz uses).
const ONE_TAP = { bio_math: 'bio_math', bio: 'bio', math: 'cs_math', commerce: 'commerce_maths', humanities: 'humanities' };

function replay(persona, catalog, streamFit = 'no') {
  // Optional recorded Strongest-subject answers; absent means the gate behaves exactly as before.
  const combination = ONE_TAP[persona.subject_group];
  if (!combination) throw new Error('No one-tap combination for group: ' + persona.subject_group);
  const session = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS[combination], catalog, { strongestSubjects: persona.strongest_subjects,
    enjoyedSubject: persona.enjoyed_subject, streamFit });
  Object.entries(persona.ratings).forEach(([id, value]) => session.rate(id, value));
  session.pickField(persona.field);
  Object.entries(persona.answers).forEach(([id, ids]) => session.answer(id, ids));
  return session.result().map(course => course.id);
}

function replayPersonas(fixture, catalog = CATALOG, streamFit = 'no') {
  const real = membershipCatalog(catalog);
  const flipped = flippedCatalog(catalog);
  return fixture.personas.map(persona => ({
    id: persona.id, expected: persona.expected_top3.map(course => course.course_id),
    actual: replay(persona, catalog, streamFit), real: replay(persona, real, streamFit), flipped: replay(persona, flipped, streamFit)
  }));
}

async function validatePersonas(fixture) {
  const { fixedContext } = await import('../netlify/functions/lib/fallback.mjs');
  if (!Array.isArray(fixture.personas) || fixture.personas.length !== 15) throw new Error('The gate requires exactly 15 personas');
  for (const persona of fixture.personas) {
    const fixed = fixedContext({grade:persona.grade, subject_group:persona.subject_group,
      ratings:persona.ratings, answers:persona.answers, written:persona.written || {},
      ...(persona.strongest_subjects ? {strongest_subjects:persona.strongest_subjects} : {}),
      ...(persona.enjoyed_subject ? {enjoyed_subject:persona.enjoyed_subject} : {})});
    if (!fixed) throw new Error(`Invalid runtime quiz payload: ${persona.id}`);
  }
}

function gradeRankings(rows) {
  if (rows.length !== 15) throw new Error('The gate requires exactly 15 personas');
  const hits = rows.filter(row => row.actual.slice(0, 3).includes(row.expected[0])).length;
  const concentration = {};
  rows.forEach(row => { concentration[row.actual[0]] = (concentration[row.actual[0]] || 0) + 1; });
  const concentrated = Object.entries(concentration).filter(([, count]) => count > 3);
  const changed = rows.filter(row =>
    (row.real && JSON.stringify(row.actual) !== JSON.stringify(row.real)) ||
    JSON.stringify(row.actual) !== JSON.stringify(row.flipped)
  ).map(row => row.id);
  return { rows, hits, concentration, concentrated, changed,
    passed: hits >= 12 && concentrated.length === 0 && changed.length === 0 };
}

function printGate(result) {
  console.log('Layer 1: AI off; recorded fixed answers only; no provider calls');
  console.log('Hit = first expected Course appears in actual top 3; expected order is preserved.');
  console.log(table(['Persona', 'Expected top 3', 'Actual top 3', 'Hit'], result.rows.map(row => [
    row.id, row.expected.join(','), row.actual.slice(0, 3).join(','),
    row.actual.slice(0, 3).includes(row.expected[0]) ? 'yes' : 'no'
  ])));
  console.log(`Hit rate: ${result.hits >= 12 ? 'PASS' : 'FAIL'} ${result.hits}/15 (minimum 12/15)`);
  console.log(`Concentration: ${result.concentrated.length ? 'FAIL ' + result.concentrated.map(([id, count]) => `${id}=${count}`).join(', ') : 'PASS'} (maximum 3/15 per Course)`);
  console.log(`BVM neutrality: ${result.changed.length ? 'FAIL ' + result.changed.join(', ') : 'PASS'} (full rankings vs baseline: real BVM membership and its inverse)`);
  console.log('\nConcentration counts (every Course ranked #1)');
  console.log(table(['Course', 'Top 1'], Object.entries(result.concentration).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))));
  console.log('\nHelping people (report only; no pass/fail threshold)');
  console.log(table(['Course', 'Top 1', 'Top 3'], ['bsw', 'psych', 'nursing', 'med', 'bpt', 'nutr', 'bpharm', 'civilservices'].map(id => [
    id, result.concentration[id] || 0, result.rows.filter(row => row.actual.slice(0, 3).includes(id)).length
  ])));
  console.log('Teaching    not in catalog; no Teaching Course among the 28.');
  console.log(`Gate: ${result.passed ? 'PASS' : 'FAIL'}`);
  process.exitCode = result.passed ? 0 : 1;
}

function table(headers, rows) {
  const cells = [headers, ...rows].map(row => row.map(String));
  const widths = headers.map((_, i) => Math.max(...cells.map(row => row[i].length)));
  return cells.map(row => row.map((cell, i) => cell.padEnd(widths[i])).join('  ').trimEnd()).join('\n');
}

module.exports = { ONE_TAP, withStrongest, gradeRankings, printGate, replayPersonas, flippedCatalog, membershipCatalog, validatePersonas };

if (require.main === module) (async () => {
  try {
    if (process.argv.length !== 2) {
      const {runCli}=await import('./ai-gate-cli.mjs');
      process.exitCode=await runCli(process.argv.slice(2));return;
    }
    const fixture = require('../tests/ai/persona-strongest-2026-10-13.json') && withStrongest(require('../tests/ai/personas-2026-10-12.json'),
      require('../tests/ai/persona-strongest-2026-10-13.json'));
    console.log(`Expectations: ${fixture.author}; written ${fixture.written}`);
    console.log(`Recorded answers: ${fixture.answers_author}; source ${fixture.answers_source}`);
    console.log(`Strongest subjects: ${fixture.strongest_author}; source tests/ai/persona-strongest-2026-10-13.json`);
    await validatePersonas(fixture);
    console.log('Runtime quiz payload validation: PASS 15/15 (real fixedContext)');
    const resNo = gradeRankings(replayPersonas(fixture, CATALOG, 'no'));
    const resPartly = gradeRankings(replayPersonas(fixture, CATALOG, 'partly'));
    const resYes = gradeRankings(replayPersonas(fixture, CATALOG, 'yes'));
    printGate(resNo);
    console.log('\nStream fit variants (report only; thresholds unchanged):');
    console.log(`Partly: Hit rate ${resPartly.hits >= 12 ? 'PASS' : 'FAIL'} ${resPartly.hits}/15 (minimum 12/15), Concentration ${resPartly.concentrated.length ? 'FAIL' : 'PASS'}, Neutrality ${resPartly.changed.length ? 'FAIL' : 'PASS'}`);
    console.log(`Yes:    Hit rate ${resYes.hits >= 12 ? 'PASS' : 'FAIL'} ${resYes.hits}/15 (minimum 12/15), Concentration ${resYes.concentrated.length ? 'FAIL' : 'PASS'}, Neutrality ${resYes.changed.length ? 'FAIL' : 'PASS'}`);
    console.log('Layers 2–3 skipped: no explicit live or verification flags');
  } catch (error) {
    console.error(`Gate: FAIL ${error.message}`);
    process.exitCode = 1;
  }
})();
