const test = require("node:test");
const BANNED = /(?<![\p{L}\p{N}])(?:pay|pays|salary|salaries|earn|earns|earning|earnings|stipend|package|packages|LPA|Rs|rupees?|fees?|tuition|cost|costs|rankings?|ranks?|INR|USD|EUR|GBP|lakhs?|crores?)(?![\p{L}\p{N}])|[₹$€£]|\d\s*%/iu;
const assert = require("node:assert/strict");
const { build } = require("../scripts/gen-course-options.js");
const catalog = require("../catalog.js");
const demand = require("../data/research/high-demand.draft.json");
const abroad = require("../data/research/abroad-options.draft.json");

test("shipped Course options retain dated provenance and exclude candidates and unknowns", () => {
  const data = build(catalog, demand, abroad);
  assert.ok(data.bpt.demand.source.quote.includes("physiotherapy"));
  assert.equal(data.bpt.abroad.sources.length, 2);
  assert.equal(data.bpt.abroad.verifiedOn, "2026-10-29");
  assert.equal(data.bca, undefined);
  assert.equal(data["bsc-radiology-imaging"], undefined);
  for (const entry of Object.values(data)) for (const item of Object.values(entry)) {
    assert.ok(item.source.url.startsWith("https://"));
    assert.match(item.verifiedOn, /^\d{4}-\d{2}-\d{2}$/);
  }
  assert.throws(() => build(catalog, [{ ...demand[0], fetchedOn: null }], []), /verifiedOn/);
  assert.throws(() => build(catalog, [{ ...demand[0], publisher: null }], []), /source/);
  assert.throws(() => build(catalog, [], [{ ...abroad[0], routeSources: [{ url: "javascript:alert(1)" }] }]), /source/);
  // A claim for a shipped Course with no URL, or an abroad row with no sources, fails the build.
  assert.throws(() => build(catalog, [{ courseId: "bpt", claim: "Claim", url: null }], []), /URL/);
  assert.throws(() => build(catalog, [], [{ ...abroad[0], routeSources: [] }]), /routeSources/);
  assert.throws(() => build(catalog, [], [{ ...abroad[0], routeSources: undefined }]), /routeSources/);
  // Unknown (non-catalog) Courses are still ignored.
  assert.deepEqual(build(catalog, [{ courseId: "nope", claim: "Unknown", url: null }], []), {});
});

const fs = require("node:fs");
const vm = require("node:vm");
function report(data) {
  const context = { URL, CATALOG: catalog, SchoolText: require("../school-text.js"),
    CourseOptionsData: data, document: { title: "Report" }, window: { addEventListener() {} } };
  vm.createContext(context);
  for (const file of ["course-options.js", "school-report.js"]) vm.runInContext(fs.readFileSync(require("node:path").join(__dirname, "..", file), "utf8"), context);
  return ranking => context.window.SchoolReport.base({ ranking, reportId: "0001-101" });
}
test("result cards show sourced demand and Abroad options only on the matching Course", () => {
  const render = report(build(catalog, demand, abroad));
  const html = render([{ id: "bpt" }]);
  assert.match(html, /High demand/);
  assert.match(html, /Abroad options/);
  assert.match(html, /Options to look into, not recommendations\./);
  assert.match(html, /Source: Ministry of Health and Family Welfare, Government of India, checked 29 October 2026/);
  assert.match(html, /target="_blank" rel="noopener noreferrer"/);
  assert.match(html, /Indian BPT award does not establish automatic acceptance/);
  assert.doesNotMatch(render([{ id: "bca" }]), /High demand|Abroad options/);
  assert.doesNotMatch(report({ bpt: { demand: {}, abroad: {} } })([{ id: "bpt" }]), /High demand|Abroad options/);
});


test("Course options escape text and attributes and reject unsafe links", () => {
  const data = build(catalog, demand, abroad);
  const bad = `<img src=x onerror="alert(1)">`;
  data.bpt.abroad.route = bad;
  data.bpt.abroad.caveat = bad;
  data.bpt.abroad.source.publisher = bad;
  data.bpt.abroad.source.url = 'https://example.org/?q="><script>alert(1)</script>';
  data.bpt.demand.source.publisher = bad;
  const html = report(data)([{ id: "bpt" }]);
  assert.doesNotMatch(html, /<img|<script|href="[^"]*"><script/);
  assert.match(html, /&lt;img/);
  data.bpt.abroad.source.url = "javascript:alert(1)";
  assert.doesNotMatch(report(data)([{ id: "bpt" }]), /Abroad options/);
});

test("shipped options and their rendered text contain no pay, fee, ranking or money figures", () => {
  const data = require("../course-options-data.js");
  const banned = BANNED;
  for (const word of ["pay", "salary", "earn", "stipend", "package", "LPA", "Rs", "rupee", "₹", "fee", "tuition", "cost", "ranking", "rank"]) {
    assert.match(`about the ${word} here`, banned, word);
    assert.match(`${word.toUpperCase()}.`, banned, word);
  }
  assert.doesNotMatch("payroll operate rankle", banned);
  assert.doesNotMatch(JSON.stringify(data), banned);
  const render = report(data);
  for (const course of catalog.COURSES) {
    // Existing Course copy is outside this ticket; scan only the new displayed blocks.
    const html = render([{ id: course.id }]);
    const blocks = html.match(/<(?:details|section)\b[\s\S]*?<\/(?:details|section)>/g) || [];
    assert.doesNotMatch(blocks.join(""), banned);
  }
});

test("all persona rankings stay identical to the pre-label baseline after rendering", () => {
  const gate = require("../scripts/eval-gate.js");
  const fixture = gate.withStrongest(require("./ai/personas-2026-10-12.json"), require("./ai/persona-strongest-2026-10-13.json"));
  const before = require("./fixtures/course-options-rankings-before.json");
  const render = report(require("../course-options-data.js"));
  for (const row of before) render(row.actual.slice(0, 3).map(id => ({ id })));
  assert.deepEqual(gate.replayPersonas(fixture).map(({ id, actual }) => ({ id, actual })), before);
});

test("demand disclosure shows the claim, an https link and a plain scope line, with no numbers", () => {
  const html = report(build(catalog, demand, abroad))([{ id: "bpt" }]);
  const block = html.match(/<details class="course-demand">[\s\S]*?<\/details>/)[0];
  assert.ok(block.includes(escapeText(demand.find(r => r.courseId === "bpt").claim)));
  assert.match(block, /href="https:\/\/[^"]+" target="_blank" rel="noopener noreferrer"/);
  assert.match(block, /This is about demand for skills in this area\. It is not a promise of a job\./);
});
function escapeText(text) { return require("../school-text.js").escapeHtml(text); }

test("a printed report never carries High demand without its source", () => {
  const html = report(build(catalog, demand, abroad))([{ id: "bpt" }]);
  const print = html.match(/<div class="course-demand-print">[\s\S]*?<\/div>/)[0];
  assert.match(print, /High demand/);
  assert.match(print, /Source: /);
  assert.match(print, /https:\/\//);
  const css = fs.readFileSync(require("node:path").join(__dirname, "..", "school-quiz.css"), "utf8");
  const printCss = css.slice(css.indexOf("@media print"), css.indexOf("/* Quiet"));
  assert.match(printCss, /\.course-demand-print\s*\{[^}]*display:\s*block/);
  assert.match(printCss, /\.course-demand\s*\{[^}]*display:\s*none/);
  assert.match(css.slice(0, css.indexOf("@media print")), /\.course-demand-print\s*\{[^}]*display:\s*none/);
});

test("every Abroad source is shown", () => {
  const html = report(build(catalog, demand, abroad))([{ id: "bpt" }]);
  const data = build(catalog, demand, abroad);
  const section = html.match(/<section class="course-abroad">[\s\S]*?<\/section>/)[0];
  for (const s of data.bpt.abroad.sources) assert.ok(section.includes(escapeText(s.url)), s.url);
  assert.equal((section.match(/<a /g) || []).length, data.bpt.abroad.sources.length);
});
