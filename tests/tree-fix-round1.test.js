// tests/tree-fix-round1.test.js
// Tests for Ticket #70 fix round 1 (HIGH-1, MEDIUM-2, LOW-4)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Scoring = require('../scoring.js');
const CATALOG = require('../catalog.js');
const { build } = require('../scripts/gen-question-trees.js');
const { sectionSession, scoreSection, fixedContext } = require('../netlify/functions/lib/fallback.mjs');
const { createSubmitHandler } = require('../netlify/functions/submit.mjs');
const { createMemoryStore } = require('../netlify/functions/lib/db.mjs');
const { fakeStore } = require('./ai/fixtures.js');

// Concrete hard-coded Explore journey where early stop depends on activity ratings
const SEED8_COMBO = 'humanities_maths';
const SEED8_GROUP = 'humanities';
const SEED8_SUBJECTS = Scoring.SUBJECT_COMBINATIONS[SEED8_COMBO];
const SEED8_RATINGS = {
  h_draw: 0, h_film: 1, h_style: 2, h_mind: 3, h_help: 0,
  h_debate: 1, h_news: 2, h_host: 3, h_runbiz: 0, h_accounts: 1
};
const SEED8_TREE_ANSWERS = [
  { nodeId: 'humanities_maths_e_root', optionId: 'humanities_maths_e_roota' },
  { nodeId: 'humanities_maths_e_branch0_work_style', optionId: 'humanities_maths_e_branch0_work_stylec' },
  { nodeId: 'humanities_maths_e_branch0_values', optionId: 'humanities_maths_e_branch0_valuesc' },
  { nodeId: 'humanities_maths_e_branch0_strength', optionId: 'humanities_maths_e_branch0_strengthc' },
  { nodeId: 'humanities_maths_e_branch0_doubt', optionId: 'humanities_maths_e_branch0_doubtc' },
  { nodeId: 'humanities_maths_e_branch0_lived_experience', optionId: 'humanities_maths_e_branch0_lived_experiencec' }
];

test('HIGH-1: hard-coded Explore path where early stop depends on ratings scores cleanly in scoreSection without throw', () => {
  // Client session: rate activities first, then walk tree to 6 answers
  const clientSession = Scoring.createSession(SEED8_SUBJECTS, CATALOG, { streamFit: 'no' });
  for (const [id, val] of Object.entries(SEED8_RATINGS)) clientSession.rate(id, val);
  for (const ans of SEED8_TREE_ANSWERS) clientSession.answerTree(ans.nodeId, ans.optionId);
  assert.equal(clientSession.treeDone(), true);
  const clientRanking = clientSession.result().map(({ id, pct }) => ({ id, pct }));

  const row = {
    stream_group: SEED8_GROUP,
    source: 'ai',
    fixed_context: {
      subjects: SEED8_SUBJECTS,
      maths_answer: 'yes',
      stream_fit: 'no',
      ratings: SEED8_RATINGS,
      tree_answers: SEED8_TREE_ANSWERS
    },
    questions: { questions: [] }
  };

  // scoreSection must succeed and match client ranking
  const serverRanking = scoreSection(row, {}, [], CATALOG);
  assert.deepEqual(serverRanking, clientRanking);
});

test('HIGH-1: hard-coded Explore path submits successfully with ai_session_id (returns 201, not 409)', async () => {
  const store = { ...createMemoryStore(), ...fakeStore() };
  await store.putSchool({ code: '101', active: true });
  const submit = createSubmitHandler({ store });
  const aiSessionId = 'a0000000-0000-4000-8000-000000000001';

  const fixed = fixedContext({
    school_code: '101',
    grade: 12,
    subject_group: SEED8_GROUP,
    subjects: SEED8_SUBJECTS,
    stream_fit: 'no',
    ratings: SEED8_RATINGS,
    tree_answers: SEED8_TREE_ANSWERS
  });

  const aiSession = {
    session_id: aiSessionId,
    school_code: '101',
    grade: 12,
    stream_group: SEED8_GROUP,
    status: 'reasoned',
    source: 'ai',
    fixed_context: fixed.context,
    questions: { questions: [] },
    section_answers: {}
  };
  await store.insertAiSession(aiSession);

  const payload = {
    submission_key: 'a0000000-0000-4000-8000-000000000002',
    school_code: '101',
    grade: 12,
    source: 'real',
    quiz_version: '3',
    question_set_id: 'fixed-v2',
    stream_group: SEED8_GROUP,
    subjects: SEED8_SUBJECTS,
    maths_answer: 'yes',
    stream_fit: 'no',
    answers: { activities: SEED8_RATINGS, tie_answers: {} },
    tree_answers: SEED8_TREE_ANSWERS,
    ai_session_id: aiSessionId
  };

  const bodyRaw = JSON.stringify(payload);
  const req = new Request('http://localhost/.netlify/functions/submit', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(bodyRaw)) },
    body: bodyRaw
  });
  const res = await submit(req);
  assert.equal(res.status, 201, `Expected status 201, got ${res.status}`);
});

test('HIGH-1: seeded random test over 300 Explore journeys across all 9 combos: no throw, client == server', () => {
  const combos = [
    'bio_math', 'cs_math', 'pc_cs', 'bio',
    'commerce_maths', 'commerce_ca', 'commerce_plain',
    'humanities', 'humanities_maths'
  ];

  for (let seed = 0; seed < 300; seed++) {
    const combo = combos[seed % combos.length];
    const subjects = Scoring.SUBJECT_COMBINATIONS[combo];
    const client = Scoring.createSession(subjects, CATALOG, { streamFit: 'no' });
    const actIds = client.activities();
    const ratings = {};
    for (let i = 0; i < actIds.length; i++) {
      ratings[actIds[i]] = ((seed * 31 + i * 17) % 4);
      client.rate(actIds[i], ratings[actIds[i]]);
    }
    const treeAnswers = [];
    while (!client.treeDone()) {
      const q = client.nextTreeQuestion();
      if (!q) break;
      const optIdx = (seed + treeAnswers.length * 3) % q.options.length;
      const opt = q.options[optIdx].id;
      client.answerTree(q.id, opt);
      treeAnswers.push({ nodeId: q.id, optionId: opt });
    }

    const row = {
      stream_group: client.subjectGroup,
      source: 'ai',
      fixed_context: {
        subjects,
        maths_answer: client.mathsAnswer,
        stream_fit: 'no',
        ratings,
        tree_answers: treeAnswers
      },
      questions: { questions: [] }
    };

    const serverRanking = scoreSection(row, {}, [], CATALOG);
    const clientRanking = client.result().map(({ id, pct }) => ({ id, pct }));
    assert.deepEqual(serverRanking, clientRanking, `Mismatch at seed ${seed} combo ${combo}`);
  }
});

test('MEDIUM-2: submit with tree_answers and stream_fit "no" returns 409 if submitted ratings mismatch ai.fixed_context.ratings', async () => {
  const store = { ...createMemoryStore(), ...fakeStore() };
  await store.putSchool({ code: '101', active: true });
  const submit = createSubmitHandler({ store });
  const aiSessionId = 'a0000000-0000-4000-8000-000000000003';

  const initialRatings = { m_code: 3, m_security: 2, m_machines: 1, m_maths: 0, m_travel: 1, m_design: 2, m_chem: 0, m_money: 1, m_runbiz: 2, m_people: 3 };
  const s = Scoring.createSession(Scoring.SUBJECT_COMBINATIONS.cs_math, CATALOG, { streamFit: 'no' });
  for (const [id, val] of Object.entries(initialRatings)) s.rate(id, val);
  const treeAnswers = [];
  while (!s.treeDone()) {
    const q = s.nextTreeQuestion();
    if (!q) break;
    s.answerTree(q.id, q.options[0].id);
    treeAnswers.push({ nodeId: q.id, optionId: q.options[0].id });
  }

  const initialPayload = {
    school_code: '101',
    grade: 12,
    subject_group: 'math',
    subjects: Scoring.SUBJECT_COMBINATIONS.cs_math,
    stream_fit: 'no',
    ratings: initialRatings,
    tree_answers: treeAnswers
  };

  const fixed = fixedContext(initialPayload);
  const aiSession = {
    session_id: aiSessionId,
    school_code: '101',
    grade: 12,
    stream_group: 'math',
    status: 'reasoned',
    source: 'ai',
    fixed_context: fixed.context,
    questions: { questions: [] },
    section_answers: {}
  };
  await store.insertAiSession(aiSession);

  // Mismatched ratings submitted by client (tweaking m_travel from 1 to 2 preserves tree path)
  const mismatchedRatings = { ...initialRatings, m_travel: 2 };
  const payload = {
    submission_key: 'a0000000-0000-4000-8000-000000000004',
    school_code: '101',
    grade: 12,
    source: 'real',
    quiz_version: '3',
    question_set_id: 'fixed-v2',
    stream_group: 'math',
    subjects: Scoring.SUBJECT_COMBINATIONS.cs_math,
    maths_answer: 'yes',
    stream_fit: 'no',
    answers: { activities: mismatchedRatings, tie_answers: {} },
    tree_answers: treeAnswers,
    ai_session_id: aiSessionId
  };

  const bodyRaw = JSON.stringify(payload);
  const req = new Request('http://localhost/.netlify/functions/submit', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(bodyRaw)) },
    body: bodyRaw
  });
  const res = await submit(req);
  assert.equal(res.status, 409, `Expected status 409 for mismatched ratings on Explore route, got ${res.status}`);
  const jsonBody = await res.json();
  assert.equal(jsonBody.error, 'Session does not match this quiz');
});

test('LOW-4: gen-question-trees build throws on duplicate node ID across all shipped trees', () => {
  const draft = JSON.parse(JSON.stringify(require('../data/research/question-trees.draft.json')));
  // Inject duplicate node ID
  const dupId = 'duplicate_node_test_id';
  draft.trees[0].nodes[0].id = dupId;
  draft.trees[1].nodes[0].id = dupId;
  assert.throws(
    () => build(CATALOG, draft),
    /Duplicate node ID across trees/
  );
});

test('LOW-4: gen-question-trees build throws on duplicate option ID across all shipped trees', () => {
  const draft = JSON.parse(JSON.stringify(require('../data/research/question-trees.draft.json')));
  // Inject duplicate option ID
  const dupId = 'duplicate_opt_test_id';
  draft.trees[0].nodes[0].options[0].id = dupId;
  draft.trees[1].nodes[0].options[0].id = dupId;
  assert.throws(
    () => build(CATALOG, draft),
    /Duplicate option ID across trees/
  );
});
