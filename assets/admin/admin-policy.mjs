// Shared public policy: submit, admin, export and the browser use this definition.
export const ADMIN_SESSION_MS = 8 * 60 * 60 * 1000;

export function isTestSchool(code) {
  const value = String(code);
  return /^9\d{2}$/.test(value) || value.startsWith('TEST-');
}

// Ticket #42: how many personalised questions a student was asked. The two closing questions (N0 "which
// sounds most like you" and N8 "has anyone suggested a course") are added to every section and not counted.
// Null when the stored section is missing, so "not recorded" is never shown as zero.
export function personalisedCount(section) {
  if (!section || !Array.isArray(section.questions)) return null;
  return section.questions.filter((q) => q && q.id !== 'N0' && q.id !== 'N8').length;
}
