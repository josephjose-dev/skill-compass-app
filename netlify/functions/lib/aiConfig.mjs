import AiMode from '../../../ai-mode.js';
// Server-owned environment; client requests cannot activate AI.
export function runtimeAiMode() { return AiMode.resolve(process.env.AI_MODE); }
export const INR_PER_USD = 100;
export const MODEL_ID = 'gemini-3.8-flash';
// Ticket #53: covers the worst case of one generate call: 6,000 input tokens plus the full output allowance below
// (12,000 x $3.75 per 1M + 6,000 x $0.75 per 1M, at INR_PER_USD, is about INR 4.95). Held only while the call runs.
export const GENERATE_RESERVATION_INR = 6;
// Worst case of one reason call: 8,000 input + 8,000 output tokens = INR 3.6 at current prices (tested), rounded up.
export const REASON_RESERVATION_INR = 4;
// Ticket #53: thinking tokens bill and count as output. Six questions (160-character text, four 100-character
// options with weights) plus labels are under about 2,500 tokens; the other ~9,500 are room for thinking at the
// maximum level, so the answer cannot be cut off mid-thought (Google: a hit limit returns truncated output).
export const GENERATE_MAX_OUTPUT_TOKENS = 12000;
// Thinking at the maximum level counts as output. The note (about 100 words) plus adjustments are under about 1,500
// tokens; the other ~6,500 are room for thinking so the note cannot be cut off.
export const REASON_MAX_OUTPUT_TOKENS = 8000;
// The single place that sets how hard the question-writing call thinks. gemini-3.8-flash supports low, medium and
// high; high is the maximum (docs/research/counsellor-questions-2026-10-14.md section 4, ai.google.dev thinking page).
export const THINKING_LEVEL_MAX = 'HIGH';
// Q-029 (probe 2026-10-14): at HIGH, question calls took ~27 s and a third timed out at 30 s; MEDIUM took 17-22 s, all
// valid. MEDIUM uses fewer thinking tokens, so the output ceilings and reservations above stay as they are (headroom).
// Hotfix 2026-11-02 (owner: AI must work for 30 students at once): live probe on the same requests: MEDIUM took 16-43 s
// per question call and timed out at 40 s; LOW took 7-9 s. 30 students at once on LOW: 0 failed calls, slowest 17.6 s.
export const THINKING_LEVEL = 'LOW';
export const GENERATE_THINKING_LEVEL = THINKING_LEVEL;
export const REASON_THINKING_LEVEL = THINKING_LEVEL;
// Note fix 2026-11-02: the reason (note) call's thinking level is set apart from the question calls so the coordinator
// can A/B test it. Server env only (REASON_THINKING_LEVEL = LOW, MEDIUM or HIGH; anything else means LOW). Clients can
// never choose it. Question calls stay at GENERATE_THINKING_LEVEL.
export const REASON_THINKING_LEVELS = Object.freeze(['LOW', 'MEDIUM', 'HIGH']);
export function runtimeReasonThinkingLevel(value = process.env.REASON_THINKING_LEVEL) {
  return REASON_THINKING_LEVELS.includes(value) ? value : REASON_THINKING_LEVEL;
}
// Ticket #53: each model call (generate, continuation and reason, which shares this constant) may take 40 s (owner 2026-10-14; was 30 s).
export const PROVIDER_TIMEOUT_MS = 40000;
// School run 2026-11-03: a hosted burst of 30 students hit the 1 s limit (Netlify functions to Supabase Mumbai)
// and 9 got 503 on the first call. 4 s leaves the model call its budget (it is timed separately).
export const STORAGE_TIMEOUT_MS = 4000;
// Pricing checked 2026-10-10: https://ai.google.dev/gemini-api/docs/pricing
export function usageCost(tokensIn, tokensOut, date = new Date()) {
  if (![tokensIn, tokensOut].every((n) => Number.isSafeInteger(n) && n >= 0)) throw new Error('Invalid usage');
  const doubled = date >= new Date('2027-01-01T00:00:00Z') ? 2 : 1;
  return Math.ceil((tokensIn * 0.75 + tokensOut * 3.75) / 1000000 * INR_PER_USD * doubled * 10000) / 10000;
}

// Explicit filters for minors; unset Gemini 3 filters default off.
// Source: https://ai.google.dev/gemini-api/docs/safety-settings#safety-filtering-per-request
export const SAFETY_SETTINGS = Object.freeze([
  'HARM_CATEGORY_HARASSMENT','HARM_CATEGORY_HATE_SPEECH',
  'HARM_CATEGORY_SEXUALLY_EXPLICIT','HARM_CATEGORY_DANGEROUS_CONTENT'
].map(category=>Object.freeze({category,threshold:'BLOCK_LOW_AND_ABOVE'})));

// Ticket #42/#53: how many AI questions the personalised section asks, chosen by the server only.
//   counsellor  4, then up to 6 follow-ups, then up to 5 only when unsure and under 14 minutes (the default)
//   four        today's old section: one batch of 4
//   adaptive    "4 then up to 6": the model decides after each batch, at most 15 in total
//   ten         "all 10 at once": one batch of 10
// Unknown or missing values mean "counsellor". Clients can never choose the mode.
export const PERSONALISED_MODES = Object.freeze(['counsellor', 'four', 'adaptive', 'ten']);
export function runtimePersonalisedMode(value = process.env.PERSONALISED_QUESTIONS_MODE) {
  return PERSONALISED_MODES.includes(value) ? value : 'counsellor';
}
// Owner 2026-10-26 / HANDOFF-35: at most 15 AI questions, in batches of 4, 6 and 5.
export const MAX_PERSONALISED_QUESTIONS = 15;
export const BATCH3_MAX_ELAPSED_MS = 14 * 60 * 1000;
// Owner 2026-11-19 (school run): no quiz time limit. Students take the time they need; the old 20-minute cut-off
// threw away AI answers already given and served the template result.
export const MAX_QUESTION_BATCHES = 3;
export const LATER_BATCH_MAX_QUESTIONS = 6;
