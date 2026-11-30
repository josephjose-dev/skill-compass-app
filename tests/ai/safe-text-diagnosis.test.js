// Issue #34d: safe_text rejections name the sub-rule (code only), and the generate request states the limits.
const test = require('node:test');
const assert = require('node:assert/strict');
const {payload, request, fakeStore, output, spend} = require('./fixtures.js');
const CATALOG = require('../../catalog.js');

async function reject(change) {
  const {createGenerateSectionHandler} = await import('../../netlify/functions/generate-section.mjs');
  const events = [], store = fakeStore();
  const res = await createGenerateSectionHandler({store, mode: 'ai', spend: spend(), log: e => events.push(e),
    gemini: async () => ({output: change(output()), tokensIn: 100, tokensOut: 100})})(request(payload()));
  const row = await store.getAiSession((await res.json()).ai_session_id);
  return {row, diagnosis: events.find(e => e.event === 'invalid_output_diagnosis'), events};
}

const cases = [
  ['too_long', o => {o.questions[0].text = 'Which small school task ' + 'really '.repeat(30) + 'fits you?'; return o;}, /^too_long\(\d+,160\)$/, 'questions[0].text'],
  ['option too_long', o => {o.questions[1].options[2].text = 'Doing the small parts ' + 'again '.repeat(20); return o;}, /^too_long\(\d+,100\)$/, 'questions[1].options[2].text'],
  ['banned word', o => {o.questions[0].text = 'Which College club task would you enjoy?'; return o;}, 'banned_word:college', 'questions[0].text'],
  ['banned word in option', o => {o.questions[2].options[1].text = 'Keep it secretly tidy'; return o;}, 'banned_word:secretly', 'questions[2].options[1].text'],
  ['url', o => {o.questions[0].text = 'Visit www.example.org and pick a task'; return o;}, 'url_or_markup', 'questions[0].text'],
  ['markup', o => {o.questions[0].text = 'Pick <b>one</b> task you enjoy'; return o;}, 'url_or_markup', 'questions[0].text'],
  ['non latin', o => {o.questions[0].text = 'Which task is fun for you: कोड लिखना?'; return o;}, 'non_latin', 'questions[0].text'],
  ['redaction', o => {o.questions[0].text = 'Call 9876543210 about a school task'; return o;}, 'redaction_changed', 'questions[0].text'],
  ['tie overlap', o => {o.questions[0].text = CATALOG.TIEBREAKERS.tech[0].question; return o;}, 'tie_overlap', 'questions[0].text'],
  ['empty', o => {o.questions[0].text = '   '; return o;}, 'empty_or_malformed', 'questions[0].text']
];
for (const [name, change, rule, path] of cases) {
  test(`safe_text rejection names the sub-rule: ${name}`, async () => {
    const {row, diagnosis, events} = await reject(change);
    assert.equal(row.fallback_reason, 'invalid_output');
    assert.equal(diagnosis.check, 'safe_text'); assert.equal(diagnosis.path, path);
    if (rule instanceof RegExp) assert.match(diagnosis.rule, rule); else assert.equal(diagnosis.rule, rule);
    // The code never carries model text: only fixed vocabulary and numbers.
    assert.match(diagnosis.rule, /^(?:too_long\(\d+,\d+\)|banned_word:[a-z]+|url_or_markup|non_latin|redaction_changed|tie_overlap|empty_or_malformed)$/);
    assert.doesNotMatch(JSON.stringify(events), /9876543210|example\.org|कोड/);
  });
}

test('the ledger audit keeps the sub-rule next to the check name', async () => {
  const {createResponseAudit} = await import('../../netlify/functions/lib/gemini.mjs');
  const logged = [], audit = createResponseAudit({phase: 'generate', log: e => logged.push(e)});
  audit.started();
  audit.rejected({diagnosis: {check: 'safe_text', path: 'questions[3].text', rule: 'banned_word:professional'}});
  audit.flush();
  assert.equal(logged[0].validatorRule, 'banned_word:professional');
});

test('every banned word in the prompt rule is exactly the word the validator rejects', async () => {
  const {BANNED_WORDS} = await import('../../netlify/functions/lib/aiPrompt.mjs');
  for (const word of BANNED_WORDS) {
    const {diagnosis} = await reject(o => {o.questions[0].text = `Which ${word} task would you enjoy?`; return o;});
    assert.equal(diagnosis.rule, 'banned_word:' + word.toLowerCase(), word);
  }
});

test('the generate request states the validator limits as its own system part, pinned text untouched', async () => {
  const {createGenerateSectionHandler} = await import('../../netlify/functions/generate-section.mjs');
  let received;
  await createGenerateSectionHandler({store: fakeStore(), mode: 'ai', spend: spend(), log: () => {},
    gemini: async body => {received = body; return {output: output(), tokensIn: 1, tokensOut: 1};}})(request(payload()));
  const parts = received.systemInstruction.parts.map(p => p.text);
  assert.equal(parts.length, 5);
  assert.match(parts[4], /written words outweigh.*ticks/i);
  assert.match(parts[0], /^COUNSELLOR CORE/);
  const rule = parts[2];
  assert.match(rule, /VALIDATOR LIMITS/);
  assert.match(rule, /160 characters/); assert.match(rule, /100 characters/);
  for (const word of ['college', 'university', 'BVM', 'IIT', 'IIM', 'secretly', 'alongside', 'guarantee', 'freelance', 'professional', 'stressful', 'preparation']) assert.ok(rule.includes(word), word);
  assert.match(rule, /links/i); assert.match(rule, /Latin/); assert.match(rule, /phone numbers/); assert.match(rule, /ready-made/);
  // Docs list no maxLength/minLength/pattern for provider schemas, so none may be sent.
  assert.doesNotMatch(JSON.stringify(received.generationConfig.responseJsonSchema), /maxLength|minLength|"pattern"/);
});
