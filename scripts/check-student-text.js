// Guard for authored copy, not a general JS/HTML parser. All literal tokens in
// student JS must be a Text ID or an explicitly reviewed technical literal.
// Template fragments are allowlisted markup/punctuation only. This catches new
// strings (including lowercase/single-word copy) and text embedded in markup.
// Limits: computed strings, reuse of an allowed technical token as visible copy,
// server/model/student data and CSS generated content need
// human review. Never allowlist UI copy to make this pass: add a Text ID instead.
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { tokens } = require('./text-source.js');
const Text = require('../school-text.js');
const allowlist = require('../tests/fixtures/student-text-allowlist.json');
function discoverFiles(root = path.join(__dirname, '..')) {
  const files = new Set(['index.html', 'catalog.js', 'note-text.js', 'course-links.js']);
  for (const file of fs.readdirSync(root)) {
    if (/^school-.*\.js$/.test(file)) files.add(file);
  }
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  for (const match of html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)) {
    files.add(match[1].replace(/^\.\//, ''));
  }
  // The authored Text catalog is the copy source. report-data.js is generated
  // from that catalog and verified exam records by build-dist.js, not authored.
  files.delete('school-text.js');
  files.delete('report-data.js');
  // college-data.js is generated data (college names and coordinates from the sourced dataset), not authored copy.
  files.delete('college-data.js');
  // Course options are generated from approved sourced drafts; course-options.test.js checks their text/provenance.
  files.delete('course-options-data.js');
  // Stream lists are generated from approved research draft; stream-lists-data.test.js checks them.
  files.delete('stream-lists-data.js');
  // Question trees are generated from approved research draft; question-trees-data.test.js checks them.
  files.delete('question-trees-data.js');
  return [...files].sort();
}
const files = discoverFiles();
function scan(file, source) {
  if (!Object.hasOwn(allowlist, file)) return [file + ' is not listed in student-text-allowlist.json; add an empty array and review its literals'];
  const permitted = new Set(allowlist[file]);
  const errors = [];
  if (file.endsWith('.html')) {
    for (const script of source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)) {
      for (const token of tokens(script[1])) {
        if (!permitted.has(token.raw)) errors.push('Inline script literal: ' + token.raw);
      }
    }
    const body = source.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '').replace(/<!--[^]*?-->/g, '');
    if (/>[^<>]*[A-Za-z][^<>]*</.test(body)) errors.push('Hard-coded HTML text');
    for (const match of body.matchAll(/\s(?:alt|title|placeholder|aria-label)="([^"]+)"/g)) errors.push(match[0]);
    for (const match of body.matchAll(/data-text(?:-alt|-content)?="([^"]+)"/g)) {
      if (!Object.hasOwn(Text.messages, match[1])) errors.push('Unknown message: ' + match[1]);
    }
    return errors;
  }
  for (const token of tokens(source)) {
    if (token.kind === 'string') {
      let value;
      try { value = vm.runInNewContext(token.raw); } catch { errors.push(token.raw); continue; }
      if (Object.hasOwn(Text.messages, value)) continue;
    }
    if (!permitted.has(token.raw)) errors.push(token.raw);
  }
  return errors;
}
module.exports = { scan, files, discoverFiles };
