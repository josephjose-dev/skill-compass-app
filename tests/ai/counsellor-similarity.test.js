// Ticket #53 slice 2: when is a new question a near-duplicate of an earlier one? The threshold is tested with
// real-looking pairs from the Class 11-12 world, not with synthetic strings.
const test = require('node:test');
const assert = require('node:assert/strict');

const rewordings = [
  ['Which part of the school fest would you enjoy working on most?', 'What would you most enjoy working on at the school fest?'],
  ["Your friend's phone is slow. What do you try first?", "A friend's phone keeps running slow. What would you try first?"],
  ['Tell us about a time you fixed something on your phone.', 'Describe a time when you fixed something on your phone.'],
  ['Do you prefer working alone or in a team on a class project?', 'In a class project, would you rather work in a team or alone?'],
  ['What made you lose track of time in the practical class?', 'In the practical class, what made you lose track of time?']
];
const different = [
  ['Tell us about a time you fixed something on your phone.', 'Tell us about a time you helped a friend with a school project.'],
  ['Which part of the school fest would you enjoy working on most?', 'Who do you quietly admire for how they handled the crowd at the fest?'],
  ['You said you enjoy editing videos for the fest. Which part made you lose track of time?', 'Think of a practical that went well. What did you do that others in your group did not?'],
  ['At a school fest, which small task would you enjoy?', 'Your class is planning the school fest and the money is short. What would you enjoy working on?'],
  ['You said you do not want biology. Is it the subject, the years of study, or what others expect?', 'Which subject do you open first when you sit down to study at home?'],
  ['If two paths gave the same marks, what would make one feel worth the early mornings?', 'In your last group project, did you enjoy planning it, doing your part, or presenting it?']
];

test('a reworded earlier question is a near-duplicate (overlap at or above 0.6)', async () => {
  const { overlap, isNearDuplicate, OVERLAP_THRESHOLD } = await import('../../netlify/functions/lib/similarity.mjs');
  assert.equal(OVERLAP_THRESHOLD, 0.6);
  for (const [a, b] of rewordings) {
    assert.ok(overlap(a, b) >= 0.6, `${overlap(a, b).toFixed(2)} for "${a}" / "${b}"`);
    assert.equal(isNearDuplicate(a, b), true);
    assert.equal(isNearDuplicate(b, a), true);
  }
});

test('a different question in the same school world is not a near-duplicate', async () => {
  const { overlap, isNearDuplicate } = await import('../../netlify/functions/lib/similarity.mjs');
  for (const [a, b] of different) {
    assert.ok(overlap(a, b) < 0.6, `${overlap(a, b).toFixed(2)} for "${a}" / "${b}"`);
    assert.equal(isNearDuplicate(a, b), false);
  }
});

test('the same words in a different case, punctuation or plural form are the same question', async () => {
  const { isNearDuplicate } = await import('../../netlify/functions/lib/similarity.mjs');
  assert.equal(isNearDuplicate('Which PRACTICAL did you enjoy most?', 'which practicals did you enjoy most'), true);
});
