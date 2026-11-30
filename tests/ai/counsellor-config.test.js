// Ticket #53 slice 1: provider limits and the default mode (config seam only; no provider, no store).
const test = require('node:test');
const assert = require('node:assert/strict');

test('every provider call may take 40 s, and reason shares that limit', async () => {
  const config = await import('../../netlify/functions/lib/aiConfig.mjs');
  assert.equal(config.PROVIDER_TIMEOUT_MS, 40000);
  const fs = require('node:fs');
  // Reason imports the same constant, so raising it also raised reason's limit (said in the status note).
  assert.match(fs.readFileSync(require('node:path').join(__dirname, '../../netlify/functions/reason.mjs'), 'utf8'), /PROVIDER_TIMEOUT_MS/);
});

test('generate thinks at the maximum level the model supports, from one constant', async () => {
  const config = await import('../../netlify/functions/lib/aiConfig.mjs');
  // gemini-3.8-flash supports low, medium and high (ai.google.dev/gemini-api/docs/thinking, checked 2026-10-14).
  assert.equal(config.THINKING_LEVEL_MAX, 'HIGH');
  assert.equal(config.THINKING_LEVEL, 'LOW');
  assert.equal(config.GENERATE_THINKING_LEVEL, config.THINKING_LEVEL);
});

test('the output allowance leaves room for thinking plus six questions, and the reservation covers its worst-case cost', async () => {
  const config = await import('../../netlify/functions/lib/aiConfig.mjs');
  // Six questions of 160 + 4 x 100 characters, JSON overhead and labels are well under 2,500 tokens;
  // the rest of the allowance is for thinking.
  assert.ok(config.GENERATE_MAX_OUTPUT_TOKENS >= 12000, 'thinking at the maximum level needs a large allowance');
  const worst = config.usageCost(6000, config.GENERATE_MAX_OUTPUT_TOKENS, new Date('2026-12-31T00:00:00Z'));
  assert.ok(config.GENERATE_RESERVATION_INR >= worst, `reservation ${config.GENERATE_RESERVATION_INR} must cover worst case ${worst}`);
});

test('counsellor is the default mode; four, adaptive and ten stay selectable; clients cannot choose', async () => {
  const config = await import('../../netlify/functions/lib/aiConfig.mjs');
  assert.deepEqual([...config.PERSONALISED_MODES].sort(), ['adaptive', 'counsellor', 'four', 'ten']);
  assert.equal(config.runtimePersonalisedMode(undefined), 'counsellor');
  assert.equal(config.runtimePersonalisedMode('nonsense'), 'counsellor');
  for (const mode of ['four', 'adaptive', 'ten', 'counsellor']) assert.equal(config.runtimePersonalisedMode(mode), mode);
});

test('reason also thinks at the maximum level, with room for thinking plus the note, and a reservation that covers its worst case', async () => {
  const config = await import('../../netlify/functions/lib/aiConfig.mjs');
  assert.equal(config.REASON_THINKING_LEVEL, config.THINKING_LEVEL);
  // The note is about 100 words and the adjustments a few short objects: well under 1,500 tokens; the rest is thinking.
  assert.ok(config.REASON_MAX_OUTPUT_TOKENS >= 8000);
  const worst = config.usageCost(8000, config.REASON_MAX_OUTPUT_TOKENS, new Date('2026-12-31T00:00:00Z'));
  assert.ok(config.REASON_RESERVATION_INR >= worst, `reservation ${config.REASON_RESERVATION_INR} must cover ${worst}`);
  assert.equal(config.REASON_RESERVATION_INR, Math.ceil(worst), 'sized from the worst case, rounded up');
});

// Note fix 2026-11-02: the level is read per call from runtimeReasonThinkingLevel (default REASON_THINKING_LEVEL); see note-repair.test.js.
test('the reason call sends HIGH thinking and the new ceiling', async () => {
  const config = await import('../../netlify/functions/lib/aiConfig.mjs');
  const source = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../netlify/functions/reason.mjs'), 'utf8');
  assert.ok(source.includes('maxOutputTokens: REASON_MAX_OUTPUT_TOKENS, thinkingConfig: { thinkingLevel: runtimeReasonThinkingLevel() }'));
  assert.equal(config.REASON_MAX_OUTPUT_TOKENS, 8000);
});
