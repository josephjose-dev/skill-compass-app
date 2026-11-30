import { isTestSchool } from '../../../assets/admin/admin-policy.mjs';
import { Buffer } from 'node:buffer';
import { redact } from './redact.mjs';

// STORE-mode ZIP: fixed member names, CRC32 and central directory; no dependency/scripts.
function zip(files) {
  const local = [], central = []; let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = Buffer.from(text), filename = Buffer.from(name);
    let crc = 0xffffffff;
    for (const byte of data) { crc ^= byte; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0); }
    crc = (crc ^ 0xffffffff) >>> 0;
    const header = Buffer.alloc(30); header.writeUInt32LE(0x04034b50); header.writeUInt16LE(20,4);
    header.writeUInt16LE(0x800,6); header.writeUInt16LE(33,12); header.writeUInt32LE(crc,14);
    header.writeUInt32LE(data.length,18); header.writeUInt32LE(data.length,22); header.writeUInt16LE(filename.length,26);
    const directory = Buffer.alloc(46); directory.writeUInt32LE(0x02014b50); directory.writeUInt16LE(20,4); directory.writeUInt16LE(20,6);
    directory.writeUInt16LE(0x800,8); directory.writeUInt16LE(33,14); directory.writeUInt32LE(crc,16);
    directory.writeUInt32LE(data.length,20); directory.writeUInt32LE(data.length,24); directory.writeUInt16LE(filename.length,28); directory.writeUInt32LE(offset,42);
    local.push(header,filename,data); central.push(directory,filename); offset += header.length + filename.length + data.length;
  }
  const index = Buffer.concat(central), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(Object.keys(files).length,8); end.writeUInt16LE(Object.keys(files).length,10);
  end.writeUInt32LE(index.length,12); end.writeUInt32LE(offset,16);
  return Buffer.concat([...local,index,end]);
}
const escape = (value) => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const accepted = row => row.override?.accepted === true || row.override?.accepted === 'true';
const cell = value => {
  let text = value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  if (typeof value === 'string' && (/^[\s]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text))) text = "'" + text;
  return '"' + text.replaceAll('"','""') + '"';
};

export function createExportBundle({rows, questionSets, filters, adminEmail, exportedAt, spend, schoolNames = []}) {
  const forbidden = /^(?:name|student_?name|school_?name|phone|phone_?number|mobile|email|contact|contacts|session_id|reviewer|dream)$/i;
  const textFields = new Set(['why', 'wanted_other', 'other', 'other_text', 'note', 'reason', 'text', 'counselor_note', 'written']);
  function scrubText(value) {
    let text = value;
    for (const name of schoolNames.filter(Boolean).sort((a,b) => b.length-a.length)) {
      text = text.replace(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi'),'[removed]');
    }
    return redact(text, { preserveLength: true });
  }
  function clean(value, freeText = false, textMap = false) {
    if (Array.isArray(value)) return value.map(item => clean(item, freeText));
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).filter(([key]) => !forbidden.test(key))
        .map(([key, item]) => {
          if (key === 'matters_most' && Array.isArray(item)) {
            return [key, item.filter(x => typeof x === 'string')];
          }
          return [key, clean(item, textMap || textFields.has(key), key === 'written')];
        }));
    }
    return freeText && typeof value === 'string' ? scrubText(value) : value;
  }
  const safe = clean(rows).sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||''))||a.report_id.localeCompare(b.report_id)), sets = clean(questionSets);
  const columns = [...new Set(['report_id','school_code','source',...safe.flatMap(row => Object.keys(row))])].sort();
  const answerColumns = ['answers','written','ai_answers','quiz_feedback'].flatMap(field =>
    [...new Set(safe.flatMap(row => Object.keys(row[field] || {})))].sort().map(key => ({field,key})));
  const prefix = {answers:'answer',written:'written',ai_answers:'ai_answer',quiz_feedback:'quiz_feedback'};
  const headers = [...columns,...answerColumns.map(({field,key}) => `${prefix[field]}:${key}`)];
  const csv = '\ufeff' + [headers.map(cell).join(','), ...safe.map(row => [...columns.map(key => row[key]),...answerColumns.map(({field,key}) => row[field]?.[key])].map(cell).join(','))].join('\r\n') + '\r\n';
  const count = safe.length;
  const stat = (n, value) => n < 10 ? 'fewer than 10' : escape(value);
  const ratings = safe.filter(row => row.feedback?.felt_right != null);
  const average = ratings.length ? ratings.reduce((sum,row) => sum + Number(row.feedback.felt_right),0) / ratings.length : null;
  const light = ratings.length < 10 ? '' : average >= 4 ? 'green' : average >= 3 ? 'amber' : 'red';
  const wanted = new Map(), words = new Map(), schools = new Map();
  for (const row of safe) {
    schools.set(row.school_code,(schools.get(row.school_code)||0)+1);
    if (row.feedback?.wanted_course_id && row.final_top3?.[0]?.id) {
      const key = JSON.stringify([row.feedback.wanted_course_id,row.final_top3[0].id]); wanted.set(key,(wanted.get(key)||0)+1);
    }
    if (row.feedback?.felt_right <= 2) for (const word of new Set((row.feedback?.why || '').toLowerCase().match(/\p{L}{3,}/gu) || [])) {
      if (!['the','and','for','removed','was','with','that','this'].includes(word)) words.set(word,(words.get(word)||0)+1);
    }
  }
  const pairs = [...wanted.entries()], pairedCount = pairs.reduce((sum,[,n])=>sum+n,0);
  const mismatch = pairs.reduce((sum,[key,n])=>{const [a,b]=JSON.parse(key);return sum+(a!==b?n:0);},0);
  const rate = n => count ? (n*100/count).toFixed(1)+'%' : 'No responses';
  const summary = `<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>Batch summary</title><style>body{font:18px system-ui;max-width:900px;margin:40px auto;padding:20px;color:#172b38}table{border-collapse:collapse}td,th{padding:12px;border:1px solid #ccc}.green{color:#176332}.amber{color:#805500}.red{color:#a02020}</style><h1>Batch summary</h1><p>Responses: ${stat(count,count)}</p><p class="${light}">Average felt-right: ${stat(ratings.length,average?.toFixed(2) ?? 'No feedback')}</p><p>Override rate: ${stat(count,rate(safe.filter(accepted).length))}</p><p>AI fallback rate: ${stat(count,rate(safe.filter(row=>row.ai_status?.startsWith('fallback_')).length))}</p><p>Mismatch rate: ${stat(pairedCount,pairedCount ? (100*mismatch/pairedCount).toFixed(1)+'%' : 'No feedback')}</p><p>Batch spend (INR): ${stat(count,safe.reduce((sum,row)=>sum+Math.round(Number(row.cost_inr||0)*10000),0)/10000)}</p><p>Spend versus cap: INR ${escape(spend.total_inr ?? spend.spent_inr ?? 0)} of INR ${escape(spend.cap_inr ?? 3000)}</p><h2>Schools (codes)</h2><table><tr><th>School code</th><th>Responses</th></tr>${[...schools].map(([code,n])=>n<10?'<tr><td>Suppressed group</td><td>fewer than 10</td></tr>':`<tr><td>${escape(code)}</td><td>${n}</td></tr>`).join('')}</table><h2>Wanted versus received</h2><table><tr><th>Wanted</th><th>Received</th><th>Responses</th></tr>${pairs.map(([key,n])=>n<10?'<tr><td colspan="3">fewer than 10</td></tr>':`<tr>${JSON.parse(key).map(v=>`<td>${escape(v)}</td>`).join('')}<td>${n}</td></tr>`).join('')}</table><h2>Common words in dissatisfied feedback</h2><ul>${[...words].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,10).map(([word,n])=>`<li>${n<10?'fewer than 10':escape(word)+' ('+n+')'}</li>`).join('')}</ul></html>`;
  return zip({'responses.jsonl':safe.map(row=>JSON.stringify(row)).join('\n')+(count?'\n':''),'responses.csv':csv,'question_sets.json':JSON.stringify(sets,null,2),'summary.html':summary,'manifest.json':JSON.stringify({filters:clean(filters),row_count:count,question_set_count:sets.length,exported_at:new Date(exportedAt).toISOString(),admin:adminEmail,schema_version:1,testData:safe.some(row=>row.source!=='real'||isTestSchool(row.school_code))},null,2)});
}
