// Shared made-up providers and stores. Importing this file registers no tests.
const Scoring = require('../../scoring.js');

// Ticket #53 made "counsellor" the default personalised mode. The older single-call tests describe the "four"
// path, so they select it here; a test that wants another mode passes questionMode to the handler.
process.env.PERSONALISED_QUESTIONS_MODE = 'four';

const request = (body) => new Request('http://localhost/generate-section', {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
});
function payload(group = 'math') {
  const session = Scoring.createSession(group);
  const ratings = Object.fromEntries(session.activities().map((id) => [id, 2]));
  for (const [id, value] of Object.entries(ratings)) session.rate(id, value);
  const info = session.nextQuestions();
  const field = info.needsPicker ? info.pickerOptions[0].id : null;
  session.pickField(field);
  const answers = {};
  for (const f of field ? [field] : info.fields) {
    for (const q of session.questions(f)) answers[q.id] = q.options[0].id;
  }
  return { grade: 12, subject_group: group, ratings, answers, written: {}, school_code: '100' };
}
const { assertKnownColumns } = require('../helpers/migration-columns.js');

function fakeStore() {
  const rows = new Map();
  return {
    async consumeSubmitLimit() { return true; },
    async getSchool() { return { name: 'Synthetic School', active: true }; },
    async consumeSchoolAiQuota() { return true; },
    async insertAiSession(row) {
      assertKnownColumns('ai_sessions', row);
      rows.set(row.session_id, structuredClone(row));
    },
    async getAiSession(id) { return structuredClone(rows.get(id) || null); },
    async claimAiSession(id, claim) {
      const row = rows.get(id);
      if (!row || row.status !== 'generated') return false;
      row.status = claim; return true;
    },
    async releaseAiSession(id, claim) {
      const row = rows.get(id);
      if (!row || row.status !== claim) return false;
      row.status = 'generated'; return true;
    },
    async completeAiSession(id, patch, claim = 'generated') {
      assertKnownColumns('ai_sessions', patch);
      const row = rows.get(id);
      if (!row || row.status !== claim) return false;
      const stored = structuredClone(patch);
      if (stored && typeof stored.note === 'object' && stored.note !== null) {
        stored.note = JSON.stringify(stored.note);
      }
      rows.set(id, { ...row, ...stored });
      return true;
    },
    async updateAiSession(id, patch) {
      assertKnownColumns('ai_sessions', patch);
      rows.set(id, { ...rows.get(id), ...structuredClone(patch) });
    },
    async submitAiSession(id) {
      const row = rows.get(id);
      if (!row || row.status !== 'reasoned') return false;
      row.status = 'submitted'; return true;
    }
  };
}

function output(){return {questions:[
 {id:'N1',type:'choice',text:'At a school fest, which small task would you enjoy?',options:[{id:'N1a',text:'Making a scoreboard for the teams',w:{vfx:3}},{id:'N1b',text:'Finding patterns in the match scores',w:{bcom:3}},{id:'N1c',text:'Checking a strange message on your phone',w:{bba:3}}]},
 {id:'N2',type:'choice',text:'Your friend wants help with a phone game. What do you try?',options:[{id:'N2a',text:'Change one setting and test it again',w:{vfx:3}},{id:'N2b',text:'Write down when the game stops',w:{bcom:2}},{id:'N2c',text:'Check which apps have access',w:{bba:3}}]},
 {id:'N3',type:'choice',text:'Which part of a class project would keep you interested?',options:[{id:'N3a',text:'Trying the small parts until they work',w:{vfx:3}},{id:'N3b',text:'Looking for a pattern in the results',w:{bcom:3}},{id:'N3c',text:'Checking whether the sources can be trusted',w:{bba:3}}]},
 {id:'N7',type:'written',text:'Tell us about a time you fixed something on your phone.'}],labels:{},extra_courses:[]};}
function spend(){const settlements=[];return {settlements,async reserve(){return true;},async reconcile(e,a){settlements.push([e,a]);}};}


// Execute the complete legacy application script with inert DOM/network seams.
// No function-body extraction: assertions exercise renderDossier's real sinks.
function legacyAdminPage() {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  const html = fs.readFileSync(path.join(__dirname, '../../local/admin.html'), 'utf8');
  const elements = new Map();
  const document = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, { innerHTML: '', textContent: '', style: {},
        addEventListener() {}, classList: { add() {}, remove() {}, toggle() {} } });
      return elements.get(id);
    }
  };
  // Initial dashboard reads remain pending; no network or background timer runs.
  const page = vm.createContext({ document, fetch: () => new Promise(() => {}) });
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter((match) => !/\bsrc\s*=/.test(match[1]));
  if (!scripts.length) throw new Error('Legacy admin application script missing');
  for (const [, , script] of scripts) vm.runInContext(script, page, { filename: 'local/admin.html' });
  return { page, elements };
}



const note = 'You enjoyed building apps and testing small changes until they worked. Your words "I built an app" show that trying things for yourself matters to you. These courses give you different ways to use that interest and learn more. Find out what students make during a normal week, and ask which tasks they find hard. More than one direction can fit you while you keep exploring.';
async function attempt({ fixed = payload(), written = { N7: 'I built an app and enjoyed testing it.' }, output, mutate, select, mode = 'ai', money, provider } = {}) {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  const store = fakeStore();
  const generated = await (await createGenerateSectionHandler({ store })(request(fixed))).json();
  await store.updateAiSession(generated.ai_session_id, { source: 'ai' });
  if (mutate) await mutate(store, generated.ai_session_id);
  const row = await store.getAiSession(generated.ai_session_id);
  const section_answers = select ? select(row.questions) : Object.fromEntries(row.questions.questions.filter(q => q.type === 'choice').map(q => [q.id, 'other']));
  const settlements = [];
  const spend = money || { async reserve() { return true; }, async reconcile(e, a) { settlements.push([e, a]); } };
  const events = []; let received;
  const response = await createReasonHandler({ store, mode, spend, log: e => events.push(e), gemini: provider || (async p => {
    received = p;
    return { output: output || { labels: { N7: 'genuine' }, adjustments: [{ answer_id: 'N7', course_id: 'law', delta: 6, quote: 'I built an app', others_wish: false }], note }, tokensIn: 1000, tokensOut: 500 };
  }) })(request({ ai_session_id: row.session_id, section_answers, written }));
  return { response, result: await response.json(), saved: await store.getAiSession(row.session_id), row, section_answers, store, received, settlements, events };
}


// Note fix 2026-11-02: a reason note that passes every server check with no written answers (no quotes), for fakes whose
// test is not about the note. A note that fails a check now gets one repair call, which would change their call counts.
const plainNote = 'You can explore several courses while learning what kinds of tasks you enjoy most. Think about the projects you tried at home and the parts you kept returning to with friends. Compare what students learn in each course and ask about the tasks they practise during a normal week. Your own experience can help you choose what to try next without needing to decide everything today.';
module.exports = { payload, request, fakeStore, output, spend, legacyAdminPage, attempt, note, plainNote };
