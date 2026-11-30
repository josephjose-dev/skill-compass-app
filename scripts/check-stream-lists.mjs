import fs from "node:fs";
import catalog from "../catalog.js";

// Research-only seam: node scripts/check-stream-lists.mjs [draft.json | --stdin].
const combinations = {
  bio_math: ["bio_math", true], cs_math: ["math", true], pc_cs: ["math", false],
  bio: ["bio", false], commerce_maths: ["commerce", true],
  commerce_ca: ["commerce", false], commerce_plain: ["commerce", false],
  humanities: ["humanities", false], humanities_maths: ["humanities", true]
};
const subjects = {
  bio_math: ["physics", "chemistry", "biology", "maths"],
  cs_math: ["physics", "chemistry", "maths", "computer_science"],
  pc_cs: ["physics", "chemistry", "computer_science"], bio: ["physics", "chemistry", "biology"],
  commerce_maths: ["accountancy", "business_studies", "economics", "maths"],
  commerce_ca: ["accountancy", "business_studies", "economics", "computer_applications"],
  commerce_plain: ["accountancy", "business_studies", "economics"],
  humanities: ["history", "political_science", "economics", "sociology", "psychology"],
  humanities_maths: ["history", "political_science", "economics", "sociology", "psychology", "maths"]
};
// Current catalog eligibility wins for active lists; Q-027 differences are proposals only.
const pendingChanges = {
  pc_cs: ["bca", "cyber", "stats", "fintech", "bpharm"], bio: ["cyber"],
  commerce_ca: ["bca", "stats", "fintech"], commerce_plain: ["bca", "stats", "fintech"],
  humanities_maths: ["aiml", "barch", "coreeng", "puresci", "marine"]
};
let draft;
try {
  draft = JSON.parse(fs.readFileSync(process.argv[2] === "--stdin" ? 0 : (process.argv[2] || new URL("../data/research/stream-lists.draft.json", import.meta.url)), "utf8"));
} catch (error) {
  console.error(`invalid draft: ${error.message}`);
  process.exit(1);
}
const errors = [];
const groups = Array.isArray(draft?.groups) ? draft.groups : [];
for (const id of Object.keys(combinations)) {
  if (!groups.some(group => group?.id === id)) errors.push(`missing combination: ${id}`);
}
const seen = new Set();
for (const group of groups) {
  if (seen.has(group?.id)) errors.push(`duplicate combination: ${group?.id}`);
  seen.add(group?.id);
  const mapping = combinations[group?.id];
  if (!mapping) { errors.push(`unknown combination: ${group?.id}`); continue; }
  if (typeof group.label !== "string" || !group.label.trim()) errors.push(`${group.id}: label required`);
  if (!Array.isArray(group.subjects) || JSON.stringify([...group.subjects].sort()) !== JSON.stringify([...subjects[group.id]].sort())) {
    errors.push(`subjects do not match ${group.id}`);
  }
  if (!Array.isArray(group.yes) || !group.yes.length) errors.push(`${group.id}: Yes must not be empty`);
  for (const list of ["yes", "partly", "pendingEligibility"]) {
    if (!Array.isArray(group[list])) { errors.push(`${group.id}: ${list} must be an array`); continue; }
    const listed = new Set();
    for (const entry of group[list]) {
      if (listed.has(entry?.courseId)) errors.push(`duplicate Course in ${group.id}/${list}: ${entry?.courseId}`);
      listed.add(entry?.courseId);
      const course = catalog.COURSES.find(course => course.id === entry?.courseId);
      if (!course) { errors.push(`unknown Course: ${entry?.courseId}`); continue; }
      if (entry.source === null) {
        if (typeof entry.notes !== "string" || !entry.notes.trim()) errors.push(`${group.id}/${course.id}: null source needs a reason in notes`);
        if (entry.fetchedOn !== null) errors.push(`${group.id}/${course.id}: null source needs null fetchedOn`);
      } else {
        if (typeof entry.source !== "string" || !/^https:\/\//.test(entry.source)) errors.push(`${group.id}/${course.id}: source must be HTTPS or null`);
        if (typeof entry.fetchedOn !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(entry.fetchedOn)) errors.push(`${group.id}/${course.id}: source needs fetchedOn date`);
      }
      if (list === "pendingEligibility") {
        if (!(pendingChanges[group.id] || []).includes(course.id)) errors.push(`unsupported pendingEligibility: ${group.id}/${course.id}`);
        if (typeof entry.note !== "string" || !entry.note.trim()) errors.push(`${group.id}/${course.id}: pending note required`);
        continue;
      }
      if ((pendingChanges[group.id] || []).includes(course.id)) errors.push(`${group.id}/${course.id}: must be pendingEligibility`);
      if (!course.eligibleGroups.includes(mapping[0]) || (course.requiresMaths === true && !mapping[1])) {
        errors.push(`not open to ${group.id}: ${course.id}`);
      }
      if (typeof entry.reason !== "string" || !entry.reason.trim()) errors.push(`${group.id}/${course.id}: reason required`);
      if (list === "yes" && ["cs_math", "pc_cs"].includes(group.id) && course.id === "bba") errors.push(`BBA forbidden in ${group.id} Yes`);
    }
  }
  const pending = Array.isArray(group.pendingEligibility) ? group.pendingEligibility : [];
  const yes = Array.isArray(group.yes) ? group.yes : [];
  const partly = Array.isArray(group.partly) ? group.partly : [];
  for (const id of pendingChanges[group.id] || []) {
    if (!pending.some(entry => entry?.courseId === id)) errors.push(`missing pendingEligibility: ${group.id}/${id}`);
  }
  for (const entry of yes) {
    if (!partly.some(item => item?.courseId === entry?.courseId)) errors.push(`${group.id}: Yes must be a subset of Partly`);
  }
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("stream lists: 9 combinations valid");
