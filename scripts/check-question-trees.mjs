import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import catalog from "../catalog.js";

export const combinations = {
  bio_math: { group: "bio_math", maths: true }, cs_math: { group: "math", maths: true },
  pc_cs: { group: "math", maths: false }, bio: { group: "bio", maths: false },
  commerce_maths: { group: "commerce", maths: true }, commerce_ca: { group: "commerce", maths: false },
  commerce_plain: { group: "commerce", maths: false }, humanities: { group: "humanities", maths: false },
  humanities_maths: { group: "humanities", maths: true }
};

export function validateQuestionTrees(data, { requireCoverage = true, requireCourseCoverage = true } = {}) {
  const errors = [];
  const trees = data?.trees;
  if (!Array.isArray(trees) || !trees.length) return ["trees must be a nonempty array"];
  const dimensions = new Set(["work_style", "interest", "values", "strength", "doubt", "admired_model", "lived_experience"]);
  const banned = /\b(college|university|bvm|iit|iim|fees|salary)\b/i;
  const treeKeys = new Set();
  for (const tree of trees) {
    const fail = message => errors.push(`${tree.combination}/${tree.route}: ${message}`);
    const key = `${tree.combination}/${tree.route}`;
    if (treeKeys.has(key)) fail("duplicate tree");
    treeKeys.add(key);
    const subject = combinations[tree.combination];
    if (!subject) fail("unknown combination");
    if (!["deep_dive", "explore"].includes(tree.route)) fail("unknown route");
    if (tree.status !== undefined && tree.status !== "complete") fail("only complete trees are accepted");
    if (!Array.isArray(tree.nodes)) { fail("nodes must be an array"); continue; }
    const byId = new Map(tree.nodes.map(node => [node.id, node]));
    if (byId.size !== tree.nodes.length) fail("duplicate node id");
    for (const node of tree.nodes) {
      if (typeof node.id !== "string" || !node.id) fail("node id is required");
      if (node.combination !== tree.combination || node.route !== tree.route) fail(`${node.id}: combination/route mismatch`);
      if (!dimensions.has(node.dimension)) fail(`${node.id}: unknown dimension`);
      if (!["both", "kerala", "cbse"].includes(node.board)) fail(`${node.id}: unknown board`);
      if (node.allowsWritten !== true) fail(`${node.id}: allowsWritten must be true`);
      if (typeof node.why !== "string" || !node.why.trim()) fail(`${node.id}: why is required`);
      if (typeof node.text !== "string" || !node.text.trim() || node.text.trim().split(/\s+/).length > 30) fail(`${node.id}: question must contain 1 to 30 words`);
      if (banned.test(node.text)) fail(`${node.id}: banned word`);
      if (!Object.hasOwn(node, "notSureNext") || (node.notSureNext !== null && typeof node.notSureNext !== "string")) fail(`${node.id}: invalid notSureNext`);
      if (!Array.isArray(node.options) || node.options.length < 3 || node.options.length > 4) fail(`${node.id}: need 3 or 4 options`);
      const optionsWithoutEvidence = (node.options || []).filter(option => !Object.values(option.evidence || {}).some(weight => Number.isInteger(weight) && weight > 0));
      if (optionsWithoutEvidence.length === node.options?.length) fail(`${node.id}: question has no Course evidence`);
      if (optionsWithoutEvidence.length > 1) fail(`${node.id}: at most one option without Course evidence`);
      for (const option of optionsWithoutEvidence) if (typeof option.next !== "string" || !byId.has(option.next)) fail(`${node.id}: option without Course evidence must have a next node`);
      const optionIds = new Set();
      for (const option of node.options || []) {
        if (typeof option.id !== "string" || !option.id || optionIds.has(option.id)) fail(`${node.id}: invalid/duplicate option id`);
        optionIds.add(option.id);
        if (typeof option.text !== "string" || !option.text.trim() || option.text.length > 100) fail(`${node.id}: option must contain 1 to 100 characters`);
        if (banned.test(option.text)) fail(`${node.id}: banned word`);
        if (!Object.hasOwn(option, "next") || (option.next !== null && typeof option.next !== "string")) fail(`${node.id}: invalid next`);
        if (!option.evidence || typeof option.evidence !== "object" || Array.isArray(option.evidence)) { fail(`${node.id}: evidence must be an object`); continue; }
        if (Object.keys(option.evidence).length > 2) fail(`${node.id}: at most 2 Courses per option`);
        for (const [id, weight] of Object.entries(option.evidence)) {
          const course = catalog.COURSES.find(course => course.id === id);
          if (!course) fail(`${node.id}: unknown Course ${id}`);
          else if (!subject || !course.eligibleGroups.includes(subject.group) || (course.requiresMaths && !subject.maths)) fail(`${node.id}: ineligible Course ${id}`);
          if (!Number.isInteger(weight) || weight < 0 || weight > 3) fail(`${node.id}: invalid weight for ${id}`);
        }
      }
    }
    const reached = new Set();
    function walk(id, path = []) {
      if (id === null) {
        if (path.length < 5 || path.length > 8) fail(`path length ${path.length}: ${path.join(" -> ")}`);
        return;
      }
      if (path.includes(id)) { fail(`cycle at ${id}`); return; }
      const node = byId.get(id);
      if (!node) { fail(`missing next node ${id}`); return; }
      if (path.some(previous => byId.get(previous).dimension === node.dimension)) fail(`${id}: same dimension on one path`);
      reached.add(id);
      for (const option of node.options || []) walk(option.next, [...path, id]);
      walk(node.notSureNext, [...path, id]);
    }
    walk(tree.root);
    for (const node of tree.nodes) if (!reached.has(node.id)) fail(`unreachable node ${node.id}`);
    const reachedCourses = new Set([...reached].flatMap(id => (byId.get(id).options || []).flatMap(option =>
      Object.entries(option.evidence || {}).filter(([, weight]) => Number.isInteger(weight) && weight > 0).map(([course]) => course))));
    if (requireCourseCoverage && tree.route === "deep_dive") {
      const lists = data.courseCoverage?.deepDive?.[tree.combination];
      if (!Array.isArray(lists?.yes) || !Array.isArray(lists?.partly)) fail("missing pinned Yes/Partly lists");
      else for (const id of new Set([...lists.yes, ...lists.partly])) {
        const course = catalog.COURSES.find(course => course.id === id);
        if (!course) fail(`unknown required Course ${id}`);
        else if (!subject || !course.eligibleGroups.includes(subject.group) || (course.requiresMaths && !subject.maths)) fail(`ineligible required Course ${id}`);
        if (!reachedCourses.has(id)) fail(`Yes/Partly Course ${id} unreachable from Deep-dive`);
      }
    }
    if (requireCourseCoverage && subject && tree.route === "explore") {
      for (const course of catalog.COURSES.filter(course => course.eligibleGroups.includes(subject.group) && (!course.requiresMaths || subject.maths))) {
        if (!reachedCourses.has(course.id)) fail(`eligible Course ${course.id} unreachable from Explore`);
      }
    }
  }
  if (requireCoverage) for (const combination of Object.keys(combinations)) {
    for (const route of ["deep_dive", "explore"]) if (!treeKeys.has(`${combination}/${route}`)) errors.push(`coverage: missing ${combination}/${route}`);
  }
  return [...new Set(errors)];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv[2] || fileURLToPath(new URL("../data/research/question-trees.draft.json", import.meta.url));
  try {
    const data = JSON.parse(readFileSync(file, "utf8"));
    const errors = validateQuestionTrees(data);
    if (errors.length) { console.error(errors.join("\n")); process.exitCode = 1; }
    else console.log(`question trees: ${data.trees.length} trees, ${data.trees.reduce((sum, tree) => sum + tree.nodes.length, 0)} nodes; all paths valid`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
