const test = require("node:test");
const assert = require("node:assert/strict");

const load = () => import("../scripts/check-demand-abroad.mjs");
const claim = () => ({ courseId: "nursing", claim: "Demand for nursing professionals is growing.", publisher: "Ministry of Health and Family Welfare", publisherType: "government", year: 2025, url: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=1", fetchedOn: "2026-10-29", confidence: "medium", notes: "Occupation evidence; no graduate outcome implied." });

test("accepts a sourced Course claim and an explicitly unknown Course claim", async () => {
  const { validateDemandAbroad } = await load();
  assert.deepEqual(validateDemandAbroad([claim(), {courseId: "bca", claim: null, notes: "No directly applicable source verified."}], [], {requiredCourseIds: ["nursing", "bca"]}), []);
});

test("rejects a Course claim exceeding the quoted-word limit", async () => {
  const { validateDemandAbroad } = await load();
  const entry = {...claim(), claim: Array(31).fill("demand").join(" ")};
  assert.ok(validateDemandAbroad([entry], [], {requiredCourseIds: ["nursing"]}).some(x => x.includes("30 words")));
});

test("rejects unverifiable provenance on a Course claim", async () => {
  const { validateDemandAbroad } = await load();
  for (const patch of [
    {year: 2022}, {year: "2025"}, {year: 9999}, {url: ""},
    {url: "https://pib.gov.in.example.com/story"}, {url: "https://example.org/story"},
    {url: "javascript:alert(1)"}, {url: "https://user:secret@www.pib.gov.in/story"},
    {publisherType: "blog"}, {publisherType: "regulator"}, {publisher: ""},
    {fetchedOn: ""}, {fetchedOn: "2026-02-30"}, {confidence: "certain"}, {claim: ""}
  ]) {
    assert.ok(validateDemandAbroad([{...claim(), ...patch}], [], {requiredCourseIds: ["nursing"]}).length, JSON.stringify(patch));
  }
});

test("rejects missing, duplicate and unknown Course records or unexplained unknowns", async () => {
  const { validateDemandAbroad } = await load();
  for (const entries of [[], [claim(), claim()], [{...claim(), courseId: "invented"}], [{courseId: "nursing", claim: null}], [null]]) {
    assert.ok(validateDemandAbroad(entries, [], {requiredCourseIds: ["nursing"]}).length);
  }
  assert.ok(validateDemandAbroad({}, [], {requiredCourseIds: []}).length);
});

const route = () => ({courseId: "nursing", route: "Registration is required. Overseas applicants must meet the regulator requirements.", routeSources: [{title: "Overseas registration", publisher: "Nursing and Midwifery Council", url: "https://www.nmc.org.uk/registration/joining-the-register/register-nurse-midwife/trained-outside-uk/", fetchedOn: "2026-10-29"}], universities: [], caveat: "Individual assessment applies.", confidence: "medium", notes: "Professional registration route only."});
test("accepts a regulator route without institution suggestions and rejects unsupported routes", async () => {
  const { validateDemandAbroad } = await load();
  assert.deepEqual(validateDemandAbroad([claim()], [route()], {requiredCourseIds: ["nursing"]}), []);
  for (const patch of [
    {courseId: "invented"}, {routeSources: []}, {routeSources: [{}]}, {route: ""}, {caveat: ""}, {confidence: "certain"},
    {routeSources: [{...route().routeSources[0], url: "https://example.com/route"}]},
    {universities: Array(4).fill({name: "Example", country: "Germany", url: "https://www.tum.de/", fetchedOn: "2026-10-29", public: true})},
    {universities: [{name: "Example", country: "Germany", url: "https://www.tum.de/", fetchedOn: "2026-10-29", public: false}]},
    {universities: [{name: "Example", country: "Germany", url: "https://example.com/", fetchedOn: "2026-10-29", public: true}]}
  ]) assert.ok(validateDemandAbroad([claim()], [{...route(), ...patch}], {requiredCourseIds: ["nursing"]}).length, JSON.stringify(patch));
  assert.ok(validateDemandAbroad([claim()], [route(), route()], {requiredCourseIds: ["nursing"]}).length);
});

test("rejects excluded promotional and financial content throughout either dataset", async () => {
  const { validateDemandAbroad } = await load();
  const excluded = ["sa\u006cary", "fe\u0065s", "tu\u0069tion", "ra\u006eking", "to\u0070", "be\u0073t", "pa\u0079", "\u20b9", "\u0024100", "EUR \u0031\u0030\u0030"];
  for (const word of excluded) {
    assert.ok(validateDemandAbroad([{...claim(), notes: word}], [], {requiredCourseIds: ["nursing"]}).length, word);
    assert.ok(validateDemandAbroad([claim()], [{...route(), route: word}], {requiredCourseIds: ["nursing"]}).length, word);
    assert.ok(validateDemandAbroad([claim()], [{...route(), universities: [{name: word, country: "Germany", public: true, url: "https://www.tum.de/", fetchedOn: "2026-10-29"}]}], {requiredCourseIds: ["nursing"]}).length, word);
  }
});

test("command line validates the checked-in research datasets", () => {
  const {spawnSync} = require("node:child_process");
  const path = require("node:path");
  const result = spawnSync(process.execPath, [path.join(__dirname, "../scripts/check-demand-abroad.mjs")], {encoding: "utf8"});
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /demand-abroad: OK/u);
});

test("requires every catalog and candidate Course in the research coverage", async () => {
  const {validateDemandAbroad} = await load();
  const demand = require("../data/research/high-demand.draft.json");
  const abroad = require("../data/research/abroad-options.draft.json");
  assert.deepEqual(validateDemandAbroad(demand, abroad), []);
  assert.ok(validateDemandAbroad(demand.filter(x => x.courseId !== "bvsc-ah"), abroad).some(x => x.includes("Missing Course")));
  assert.deepEqual(demand.slice(0, 28).map(x => x.courseId), require("../catalog.js").COURSES.map(x => x.id));
});
