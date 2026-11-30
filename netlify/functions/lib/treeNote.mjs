// HANDOFF-42 (#79): the student's tree choices and tree written answers, read only from the server's stored,
// validated fixed_context.tree_answers (never the client body). Labels are the shipped option text.
import Trees from '../../../question-trees-data.js';
import { cleanStudentText } from './fallback.mjs';

const nodeIndex = new Map();
for (const tree of Object.values(Trees)) for (const node of tree.nodes || []) nodeIndex.set(node.id, node);

export const treeNodeText = (nodeId) => nodeIndex.get(nodeId)?.text;

// One { node_id, option_id, label, evidence } per chosen option that really belongs to its node in the shipped trees.
export function treeChoices(fixedContext = {}) {
  const answers = Array.isArray(fixedContext?.tree_answers) ? fixedContext.tree_answers : [];
  const out = [];
  for (const a of answers) {
    if (!a || typeof a.nodeId !== 'string' || typeof a.optionId !== 'string') continue;
    const option = nodeIndex.get(a.nodeId)?.options?.find((o) => o.id === a.optionId);
    if (option && !out.some((c) => c.option_id === option.id)) out.push({ node_id: a.nodeId, option_id: option.id, label: option.text, evidence: option.evidence || {} });
  }
  return out;
}

// Tree written answers, cleaned like any other Written answer (redaction, school name, 300 characters).
export function treeWritten(fixedContext = {}, schoolName) {
  const answers = Array.isArray(fixedContext?.tree_answers) ? fixedContext.tree_answers : [];
  const out = {};
  for (const a of answers) {
    if (!a || typeof a.written !== 'string' || !nodeIndex.has(a.nodeId)) continue;
    const text = cleanStudentText(a.written, schoolName).slice(0, 300);
    if (text.trim()) out[a.nodeId] = text;
  }
  return out;
}
