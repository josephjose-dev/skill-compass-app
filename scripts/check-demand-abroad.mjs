import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const catalogIds = require("../catalog.js").COURSES.map(course => course.id);
const candidateIds = require("../data/research/courses-new.json").map(course => course.id);
const knownIds = new Set([...catalogIds, ...candidateIds]);
const text = value => typeof value === "string" && value.trim().length > 0;
const confidence = value => ["high", "medium", "low"].includes(value);
const date = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/u.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value && value <= new Date().toISOString().slice(0, 10);
const under = (host, domain) => host === domain || host.endsWith(`.${domain}`);
function hostOf(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port ? url.hostname : "";
  } catch { return ""; }
}
function allowedPublisher(entry) {
  const host = hostOf(entry.url);
  const domains = {
    government: ["gov.in", "nic.in"],
    regulator: ["nmc.org.in", "indiannursingcouncil.org", "pci.nic.in", "aicte-india.org", "ugc.gov.in", "icar.gov.in", "icai.org"],
    industry_body: ["weforum.org", "nasscom.in", "nasscom.org", "wheebox.com"]
  };
  return (domains[entry.publisherType] || []).some(domain => under(host, domain));
}

export function validateDemandAbroad(demand, abroad, {requiredCourseIds = [...catalogIds, ...candidateIds]} = {}) {
  const errors = [];
  if (!Array.isArray(demand) || !Array.isArray(abroad)) return ["Both datasets must be arrays"];
  const seen = new Set();
  for (const entry of demand) {
    if (!entry || typeof entry !== "object") { errors.push("Invalid demand record"); continue; }
    if (!knownIds.has(entry.courseId)) errors.push("Unknown Course ID");
    if (seen.has(entry.courseId)) errors.push("Duplicate Course ID");
    seen.add(entry.courseId);
    if (entry.claim === null) {
      if (!text(entry.notes)) errors.push("Unknown claim needs a reason");
      continue;
    }
    if (!text(entry.claim)) errors.push(`${entry.courseId}: nonempty claim required`);
    else if (entry.claim.trim().split(/\s+/u).length > 30) errors.push(`${entry.courseId}: claim exceeds 30 words`);
    if (!Number.isInteger(entry.year) || entry.year < 2023 || entry.year > new Date().getUTCFullYear()) errors.push(`${entry.courseId}: invalid claim year`);
    if (!allowedPublisher(entry) || !text(entry.publisher)) errors.push(`${entry.courseId}: official publisher and URL required`);
    if (!date(entry.fetchedOn)) errors.push(`${entry.courseId}: valid fetchedOn required`);
    if (!confidence(entry.confidence)) errors.push(`${entry.courseId}: invalid confidence`);
  }
  for (const dataset of [demand, abroad]) {
    if (excludedContent.test(JSON.stringify(dataset))) errors.push("Excluded content in dataset");
  }
  validateRoutes(abroad, errors);
  for (const id of requiredCourseIds) {
    if (!seen.has(id)) errors.push("Missing Course: " + id);
  }
  return errors;
}


function officialRoute(value) {
  const host = hostOf(value);
  return ["gov.in", "nic.in", "gov.uk", "nmc.org.uk", "gmc-uk.org", "hcpc-uk.org", "daad.de", "arbeitsagentur.de", "make-it-in-germany.com", "nmc.org.in", "norkaroots.org"].some(domain => under(host, domain));
}
function officialUniversity(value) {
  return ["tum.de", "rwth-aachen.de", "uni-stuttgart.de"].some(domain => under(hostOf(value), domain));
}
function validateRoutes(abroad, errors) {
  const seen = new Set();
  for (const entry of abroad) {
    if (!entry || typeof entry !== "object") { errors.push("Invalid abroad record"); continue; }
    if (!knownIds.has(entry.courseId)) errors.push("Unknown abroad Course ID");
    if (seen.has(entry.courseId)) errors.push("Duplicate abroad Course ID");
    seen.add(entry.courseId);
    if (!text(entry.route) || !text(entry.caveat) || !confidence(entry.confidence)) errors.push("Incomplete route");
    if (!Array.isArray(entry.routeSources) || !entry.routeSources.length) errors.push("Official route source required");
    else for (const source of entry.routeSources) {
      if (!source || !text(source.title) || !text(source.publisher) || !date(source.fetchedOn) || !officialRoute(source.url)) errors.push("Invalid official route source");
    }
    if (!Array.isArray(entry.universities) || entry.universities.length > 3) errors.push("At most three public institutions");
    else for (const university of entry.universities) {
      if (!university || university.public !== true || !text(university.name) || !text(university.country) || !date(university.fetchedOn) || !officialUniversity(university.url)) errors.push("Verified public institution required");
    }
  }
}


// Escaped tokens keep disallowed wording out of authored research prose.
const excludedContent = /\b(?:sa\u006car(?:y|ies)|fe\u0065s?|tu\u0069tion|ra\u006eking(?:s)?|to\u0070|be\u0073t|pa\u0079(?:s|ment)?|wa\u0067es?|remuneration|compensation)\b|[\u20b9$\u20ac\u00a3]|\b(?:INR|USD|EUR|GBP|Rs\.?)\s*\d/iu;
import fs from "node:fs";
import { pathToFileURL } from "node:url";

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const demand = JSON.parse(fs.readFileSync(new URL("../data/research/high-demand.draft.json", import.meta.url), "utf8"));
    const abroad = JSON.parse(fs.readFileSync(new URL("../data/research/abroad-options.draft.json", import.meta.url), "utf8"));
    const errors = validateDemandAbroad(demand, abroad);
    if (errors.length) {
      console.error(errors.join("\n"));
      process.exitCode = 1;
    } else console.log(`demand-abroad: OK (${demand.length} demand records; ${abroad.length} abroad routes)`);
  } catch (error) {
    console.error(`demand-abroad: ${error.message}`);
    process.exitCode = 1;
  }
}
