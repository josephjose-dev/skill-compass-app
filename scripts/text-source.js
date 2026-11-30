// Conservative source scanner for the student page. It handles quoted strings,
// comments and nested template expressions; it is not a JavaScript AST parser.
function tokens(source) {
  const result = [];
  let i = 0;
  function code(stop) {
    let depth = 0;
    while (i < source.length) {
      const c = source[i];
      if (stop && c === '}' && depth === 0) { i++; return; }
      if (source.startsWith('//', i)) { i = source.indexOf('\n', i); if (i < 0) i = source.length; continue; }
      if (source.startsWith('/*', i)) { const end = source.indexOf('*/', i + 2); i = end < 0 ? source.length : end + 2; continue; }
      if (c === '"' || c === "'") {
        const start = i++, quote = c;
        while (i < source.length && source[i] !== quote) { if (source[i] === '\\') i++; i++; }
        i++; result.push({ start, end: i, kind: 'string', raw: source.slice(start, i) }); continue;
      }
      if (c === '`') {
        i++; let start = i;
        while (i < source.length) {
          if (source[i] === '\\') { i += 2; continue; }
          if (source[i] === '`' || source.startsWith('${', i)) {
            result.push({ start, end: i, kind: 'template', raw: source.slice(start, i) });
            if (source[i] === '`') { i++; break; }
            i += 2; code(true); start = i; continue;
          }
          i++;
        }
        continue;
      }
      if (c === '{') depth++;
      if (c === '}') depth--;
      i++;
    }
  }
  code(false); return result;
}
module.exports = { tokens };
