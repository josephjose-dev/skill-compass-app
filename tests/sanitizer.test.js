const test = require('node:test');
const assert = require('node:assert');
const scoring = require('../scoring.js');
const CATALOG = require('../catalog.js');

test('PII Sanitizer Suite (Rule W5)', async (t) => {
  const sanitize = scoring.sanitizeStudentInput;

  await t.test('strips Indian 10-digit mobile numbers', () => {
    assert.strictEqual(
      sanitize('My number is 9847012345 please call me'),
      'My number is (contact-removed) please call me'
    );
    assert.strictEqual(
      sanitize('WhatsApp +91 9447123456 anytime'),
      'WhatsApp (contact-removed) anytime'
    );
  });

  await t.test('strips email addresses', () => {
    assert.strictEqual(
      sanitize('Contact me at student123@gmail.com for details'),
      'Contact me at (email-removed) for details'
    );
  });

  await t.test('strips URLs and web links', () => {
    assert.strictEqual(
      sanitize('Visit https://mysite.com/portfolio or www.example.org'),
      'Visit or'
    );
  });

  await t.test('strips HTML/script tags and angle brackets', () => {
    assert.strictEqual(
      sanitize('<script>alert("hack")</script> I like robotics'),
      'scriptalert("hack")/script I like robotics'
    );
  });

  await t.test('caps output at 100 characters', () => {
    const longInput = 'a'.repeat(150);
    const cleaned = sanitize(longInput);
    assert.ok(cleaned.length <= 100);
  });

  await t.test('preserves valid career and activity descriptions', () => {
    const goal = 'I want to build 3D video game characters and AI graphics';
    assert.strictEqual(sanitize(goal), goal);
  });
});

test('Scoring Suite with "Other" Tie-Breaker Option', async (t) => {
  await t.test('allVisibleOptionIds includes _other for each visible question', () => {
    const ids = scoring.allVisibleOptionIds('humanities', CATALOG);
    assert.ok(ids['H1_other'] || ids['C1_other'] || ids['B1_other'] || ids['T1_other'] || Object.keys(ids).some(k => k.endsWith('_other')));
  });

  await t.test('selecting an _other option does not throw and gives clean score', () => {
    const ratings = {
      h_draw: 3, h_film: 3, h_style: 2, h_mind: 2, h_help: 1,
      h_debate: 1, h_news: 1, h_host: 0, h_runbiz: 0, h_accounts: 0
    };
    // Pick the "other" option for creative tie-breakers
    const tieAnswers = {
      C1: 'C1_other',
      C2: 'C2_other'
    };
    const res = scoring.score('humanities', ratings, tieAnswers, 'creative', CATALOG);
    assert.ok(Array.isArray(res) && res.length === 13);
    assert.ok(!isNaN(res[0].pct));
    assert.ok(res[0].pct >= 0 && res[0].pct <= 100);
  });
});
