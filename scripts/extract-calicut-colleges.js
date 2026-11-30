// Input: page-numbered layout text extracted from the official Calicut PDF.
// Keep seat-code case out of Programme selection: the PDF uses both S and s.
const SEAT_ROW = /^(.+?)\s+([AGS])\s+\d+(?:\s|$)/i;

const SEAT_ONLY = /^([AGS])\s+\d+\s*$/i;

// A line that starts a new Programme row (as opposed to the wrapped tail of the previous label).
const ROW_START = /^((B|M)[. ]|(BA|MA|BSc|MSc|BCA|BBA|BVoc|BACHELOR|MASTER|INTEGRATED)\b)/;

// A numbered college block that yields no seat-coded rows means the layout was not understood.
function assertHasRows(record, pending) {
  if (record && pending) throw new Error(`${record.header}: "${pending}" has no seat code; text layout not recognised`);
  if (record && !record.rowsSeen) throw new Error(`${record.header}: no Programme rows found (page ${record.page}); text layout not recognised`);
}

function extractCalicutColleges(pages) {
  const records = [];
  let current;
  let fundingType;
  let active = false;
  let pending = '';
  for (const { page, text } of pages) {
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (line === 'PALAKKAD DISTRICT') active = true;
      if (line === 'THRISSUR DISTRICT') active = false;
      if (!active) continue;
      if (/Government Arts|Govt.*Arts/.test(line)) fundingType = 'Government';
      if (/^Aided Arts/.test(line)) fundingType = 'Aided';
      if (/Unaided Arts/.test(line)) fundingType = 'Unaided';
      if (/^\d+\s*\.\s*\S/.test(line)) {
        assertHasRows(current, pending);
        current = { id: `calicut-${records.length + 1}`, header: line, page, fundingType, programmes: [], programmeFunding: [], rowsSeen: 0 };
        pending = '';
        records.push(current);
      } else if (current) {
        const match = line.match(SEAT_ROW);
        const seatOnly = line.match(SEAT_ONLY);
        const addProgramme = (label, code) => {
          current.rowsSeen += 1;
          if (/^(B[. ]|BA |BSc|BACHELOR|BCA|BBA)/.test(label)) {
            current.programmes.push(label);
            current.programmeFunding.push(code.toUpperCase() === 'S' ? 'self-financing' : current.fundingType === 'Government' || code.toUpperCase() === 'G' ? 'government' : 'aided');
          }
        };
        const orphan = () => { throw new Error(`${current.header}: "${pending}" has no seat code (page ${page}); text layout not recognised`); };
        if (pending && seatOnly) {
          // A label that wrapped over two or more lines carries its seat code on the last one.
          addProgramme(pending, seatOnly[1]);
          pending = '';
        } else if (match) {
          if (pending && ROW_START.test(match[1].trim())) orphan();
          const label = pending ? pending + ' ' + match[1].trim() : match[1].trim();
          pending = '';
          addProgramme(label, match[2]);
        } else if (pending) {
          if (ROW_START.test(line)) orphan();
          if (line) pending += ' ' + line;
        } else if (/^(B[. ]|BA |BSc|BACHELOR|BCA|BBA)/.test(line) && !/Arts.*Science Colleges|Teacher Education/.test(line)) {
          pending = line;
        } else if (line && !/^(Programme|Financing|Aided\/Self|[MASB][A-Za-z .]*\s{2,})/.test(line) && !current.programmes.length && !/Arts.*Science Colleges|Teacher Education/.test(line)) {
          current.header += ' ' + line;
        }
      }
    }
  }
  assertHasRows(current, pending);
  return records;
}

module.exports = { extractCalicutColleges };
