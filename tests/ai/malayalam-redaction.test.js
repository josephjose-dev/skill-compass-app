const test = require('node:test');
const assert = require('node:assert/strict');
const { payload, request, fakeStore, output, spend, note } = require('./fixtures.js');

for (const intro of ['njan Arun anu', 'njan arun aan', 'ഞാൻ അരുൺ ആണു', 'ente per arun', 'ente name Arun', 'എന്റെ പേരാണ് അരുൺ', 'ente peru Arun Kumar Nair Pillai', 'njan Arun Kumar Nair Pillai aanu', 'എന്റെ പേര് അരുൺ കുമാർ നായർ പിള്ള', 'my name is Arun Kumar Nair Pillai', 'I am അരുൺ കുമാർ നായർ പിള്ള']) {
  test(`common spelling and four-word introductions remove the whole name: ${intro}`, async () => {
    const { redact } = await import('../../netlify/functions/lib/redact.mjs');
    assert.equal(redact(`${intro}; B.Tech`), '[removed]; B.Tech');
    const { row, id } = await generateWithText(`${intro}; B.Tech`);
    assert.equal(row.written[id], '[removed]; B.Tech');
  });
}

for (const contact of ['arun＠gmail.com', 'അരുൺ＠ഉദാഹരണം.കോം', '98765/43210', '98765,43210', '൯൮൭൬൫/൪൩൨൧൦']) {
  test(`common contact separator is removed: ${contact}`, async () => {
    const { row, id, received } = await generateWithText(`B.Tech; ${contact}`);
    assert.equal(row.written[id], 'B.Tech; [removed]');
    assert.ok(!JSON.stringify(received).includes(contact));
  });
}

test('export redaction handles long contact and name probes within a generous linear-work budget', async t => {
  const { redact } = await import('../../netlify/functions/lib/redact.mjs');
  const probes = [
    ['ente peru ' + 'അ'.repeat(100000), '[removed]'],
    ['ente peru ' + 'a.'.repeat(50000), '[removed]'],
    ['a'.repeat(100000), 'a'.repeat(100000)],
    ['a.'.repeat(30000) + '@', 'a.'.repeat(30000) + '@'],
    ['a.'.repeat(50000) + 'com', '[removed]'],
    ['njan ' + 'അ'.repeat(100000) + ' aanu', '[removed]']
  ];
  for (const [input, expected] of probes) {
    const started = performance.now();
    const result = redact(input, { preserveLength: true });
    const elapsed = performance.now() - started;
    t.diagnostic(`${input.slice(0, 20)} (${input.length} characters): ${elapsed.toFixed(1)} ms`);
    assert.ok(elapsed < 2000, `${input.slice(0, 20)} (${input.length} characters): ${elapsed.toFixed(1)} ms >= 2000 ms`);
    assert.equal(result, expected);
  }
});

for (const intro of ['ente peru Dev Krishna', 'njan Dev Krishna aanu', 'ente peru Ev Kumar', 'njan Media Joseph aanu', 'njan Arun Dev aanu', 'ente peru BCA Krishna', 'njan BCA Krishna aanu', 'ente peru Krishna Dev', 'ente peru Dev Science', 'ente peru Dev Happy Good']) {
  test(`a Course word does not exempt an introduced name: ${intro}`, async () => {
    const { redact } = await import('../../netlify/functions/lib/redact.mjs');
    assert.equal(redact(`${intro}; B.Tech`), '[removed]; B.Tech');
    const { row, id } = await generateWithText(`${intro}; B.Tech`);
    // The handler also has a prior two-part-name scrubber; either removal order
    // is valid, provided neither the given name nor surname reaches the provider.
    assert.ok(row.written[id].includes('[removed]'));
    for (const name of intro.replace(/^(?:ente peru|njan) /, '').replace(/ aanu$/, '').split(' ')) {
      assert.ok(!row.written[id].includes(name));
    }
  });
}

for (const intro of ['my name is അരുൺ കുമാർ', 'name: ശ്രീജിത്ത്', 'naan മീര', 'my name is മീര', 'I am അരുൺ കുമാർ', "I'm മീര കുമാർ"]) {
  test(`English introduction removes the whole Malayalam name: ${intro}`, async () => {
    const { row, id, received } = await generateWithText(`${intro}; B.Tech`);
    assert.equal(row.written[id], '[removed]; B.Tech');
    assert.ok(!JSON.stringify(received).includes(intro.split(' ').at(-1)));
  });
}

async function generateWithText(text) {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const body = payload(), id = Object.keys(body.answers)[0];
  body.answers[id] = 'other'; body.written[id] = text;
  let received;
  const store = fakeStore();
  const response = await createGenerateSectionHandler({ store, mode: 'ai', spend: spend(), log: () => {},
    gemini: async providerBody => {
      received = providerBody;
      const reply = output(); reply.labels[id] = 'genuine';
      return { output: reply, tokensIn: 100, tokensOut: 100 };
    } })(request(body));
  assert.equal(response.status, 200);
  const row = await store.getAiSession((await response.json()).ai_session_id);
  assert.equal(row.source, 'ai');
  assert.ok(received, 'the mocked provider must receive a request');
  const data = JSON.parse(received.contents[0].parts[0].text.match(/<student_text>(.*?)<\/student_text>/s)[1]);
  assert.equal(data.written.find(answer => answer.id === id).text, row.written[id]);
  return { row, id, received, store };
}

for (const intro of ['എൻ്റെ പേര് അരുൺ', 'ഞാന്‍ മീര ആണ്', 'ഞാൻ അരുണ്‍ ആണ്', 'എന്റെ പേര് അരുണ്‍ കുമാർ', 'എന്റെ പേര് ശ്രീ‌കുമാർ', 'എന്‍റെ പേര് മീര', 'എൻറെ പേര് മീര']) {
  test(`alternate Malayalam encodings remove the complete introduction: ${intro}`, async () => {
    const { redact } = await import('../../netlify/functions/lib/redact.mjs');
    for (const encoded of [intro, intro.normalize('NFD')]) {
      const { row, id, received } = await generateWithText(`${encoded}; B.Tech`);
      assert.equal(row.written[id], '[removed]; B.Tech');
      assert.equal(redact(`${encoded}; B.Tech`, { preserveLength: true }), '[removed]; B.Tech');
      assert.ok(!JSON.stringify(received).includes(encoded.split(' ').at(-1)));
    }
  });
}

test('Malayalam digits and mixed phone formats never reach the generation provider', async () => {
  for (const phone of ['൯൮൭൬൫൪൩൨൧൦', '+91 ൯൮൭൬൫-൪൩൨൧൦', '+൯൧-98765 ൪൩൨൧൦', '+91 (൯൮൭൬൫) 43210']) {
    const { row, id, received } = await generateWithText(`എനിക്ക് ഗണിതം ഇഷ്ടമാണ്; ${phone}`);
    assert.equal(row.written[id], 'എനിക്ക് ഗണിതം ഇഷ്ടമാണ്; [removed]');
    assert.ok(!JSON.stringify(received).includes(phone));
  }
});

test('Malayalam-script and mixed-script emails are removed before generation', async () => {
  for (const email of ['അരുൺ@ഉദാഹരണം.കോം', 'അരുൺ.k+quiz@example.com', 'arun@ഉദാഹരണം.com']) {
    const { row, id, received } = await generateWithText(`എനിക്ക് ഗണിതം ഇഷ്ടമാണ്; ${email}`);
    assert.equal(row.written[id], 'എനിക്ക് ഗണിതം ഇഷ്ടമാണ്; [removed]');
    assert.doesNotMatch(JSON.stringify(received), new RegExp(email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
});

test('explicit Malayalam and Manglish name introductions are removed before generation', async () => {
  for (const intro of ['എന്റെ പേര് അരുൺ കുമാർ', 'എന്റെ പേര്: മീര', 'ente peru arun kumar', 'ENTE PERU: Meera', 'എന്റെ പേര്:മീര', 'ente peru:arun']) {
    const { row, id, received } = await generateWithText(`${intro}; എനിക്ക് ഗണിതം ഇഷ്ടമാണ്`);
    assert.equal(row.written[id], '[removed]; എനിക്ക് ഗണിതം ഇഷ്ടമാണ്');
    assert.ok(!JSON.stringify(received).includes(intro));
  }
});

test('Malayalam and Manglish I-am introductions remove names and preserve following interests', async () => {
  for (const intro of ['ഞാൻ അരുൺ കുമാർ ആണ്', 'ഞാൻ മീര ആണ്', 'njan arun kumar aanu', 'NJAN Meera AANU', 'ഞാൻ അരുൺ കെ. ആണ്', 'njan Arun K. aanu']) {
    const { row, id } = await generateWithText(`${intro}; B.Tech പഠിക്കാൻ ഇഷ്ടമാണ്`);
    assert.equal(row.written[id], '[removed]; B.Tech പഠിക്കാൻ ഇഷ്ടമാണ്');
  }
});

test('ordinary Malayalam, Manglish and Course preferences survive redaction', async () => {
  for (const text of [
    'എനിക്ക് ഗണിതം ഇഷ്ടമാണ്; B.Tech, B.Com, B.Sc, M.Tech പഠിക്കാൻ താൽപര്യമുണ്ട്',
    'ഞാൻ വിദ്യാർത്ഥി ആണ്; എനിക്ക് ഗണിതം ഇഷ്ടമാണ്',
    'njan student aanu; enikku coding ishtam',
    'ഞാൻ സന്തോഷവാൻ ആണ്; ഗണിതം പഠിക്കാൻ ഇഷ്ടമാണ്',
    'njan happy aanu; enikku maths ishtam',
    'njan BCA aanu; enikku coding ishtam',
    'ഞാൻ ബി കോം ആണ്; എനിക്ക് ഗണിതം ഇഷ്ടമാണ്',
    'ഞാൻ ചിത്രങ്ങൾ വരയ്ക്കാൻ ഇഷ്ടപ്പെടുന്നു; B.Sc പഠിക്കാൻ താൽപര്യമുണ്ട്',
    'njan friendsinte koode projects cheyyarundu; enikku computers ishtam',
    'എനിക്ക് പുസ്തകങ്ങൾ വായിക്കാനും കഥ എഴുതാനും ഇഷ്ടമാണ്',
    'എന്റെ പേര് മീര എനിക്ക് ഗണിതം ഇഷ്ടമാണ്',
    'ente peru meera enikku coding ishtam'
  ]) {
    const { row, id, received } = await generateWithText(text);
    const expected = text.startsWith('എന്റെ പേര്') ? '[removed] എനിക്ക് ഗണിതം ഇഷ്ടമാണ്' :
      text.startsWith('ente peru') ? '[removed] enikku coding ishtam' : text;
    assert.equal(row.written[id], expected);
    assert.ok(JSON.stringify(received).includes(expected));
  }
});

test('ambiguous short profession statements remain conservatively removed for the pilot', async () => {
  const { redact } = await import('../../netlify/functions/lib/redact.mjs');
  assert.equal(redact('njan doctor aanu'), '[removed]');
  assert.equal(redact('ഞാൻ ഡോക്ടർ ആണ്'), '[removed]');
});

test('the reasoning provider receives only redacted fixed and new Malayalam/Manglish Written answers', async () => {
  const { createReasonHandler } = await import('../../netlify/functions/reason.mjs');
  const { row, id, store } = await generateWithText('എന്റെ പേര് മീര; എനിക്ക് ഗണിതം ഇഷ്ടമാണ്');
  const section_answers = Object.fromEntries(row.questions.questions.filter(q => q.type === 'choice').map(q => [q.id, q.options[0].id]));
  const raw = 'ഞാൻ അരുൺ കുമാർ ആണ്; njan Arun K. aanu; ente peru meera; +91 ൯൮൭൬൫-൪൩൨൧൦; അരുൺ@example.com; എൻ്റെ പേര് അരുണ്‍ കുമാർ; njan Dev Krishna anu; B.Tech പഠിക്കാൻ ഇഷ്ടമാണ്';
  const expected = '[removed]; [removed]; [removed]; [removed]; [removed]; [removed]; [removed]; B.Tech പഠിക്കാൻ ഇഷ്ടമാണ്';
  let received;
  const response = await createReasonHandler({ store, mode: 'ai', spend: spend(), log: () => {},
    gemini: async body => {
      received = body;
      return { output: { labels: { N7: 'genuine' }, adjustments: [], note }, tokensIn: 100, tokensOut: 100 };
    } })(request({ ai_session_id: row.session_id, section_answers, written: { N7: raw } }));
  assert.equal(response.status, 200);
  assert.ok(received, 'the reasoning provider must actually receive a request');
  const data = JSON.parse(received.contents[0].parts[0].text.match(/<student_text>(.*?)<\/student_text>/s)[1]);
  assert.equal(data.written.find(answer => answer.id === id).text, '[removed]; എനിക്ക് ഗണിതം ഇഷ്ടമാണ്');
  assert.equal(data.written.find(answer => answer.id === 'N7').text, expected);
  for (const pii of ['മീര', 'അരുൺ', 'അരുണ്‍', 'Arun', 'meera', 'Dev', 'Krishna', '൯൮൭൬൫', '@example.com']) assert.ok(!JSON.stringify(received).includes(pii), pii);
  const saved = await store.getAiSession(row.session_id);
  assert.equal(saved.reason_source, 'ai');
  assert.equal(saved.written.N7, expected);
});

test('Phase A still rejects Malayalam model questions while accepting Malayalam student text', async () => {
  const { createGenerateSectionHandler } = await import('../../netlify/functions/generate-section.mjs');
  const body = payload(), id = Object.keys(body.answers)[0], store = fakeStore();
  body.answers[id] = 'other'; body.written[id] = 'എനിക്ക് ഗണിതം ഇഷ്ടമാണ്';
  const response = await createGenerateSectionHandler({ store, mode: 'ai', spend: spend(), log: () => {},
    gemini: async () => {
      const reply = output(); reply.questions[0].text = 'എനിക്ക് ഗണിതം ഇഷ്ടമാണ്'; reply.labels[id] = 'genuine';
      return { output: reply, tokensIn: 100, tokensOut: 100 };
    } })(request(body));
  assert.equal(response.status, 200);
  const row = await store.getAiSession((await response.json()).ai_session_id);
  assert.equal(row.source, 'fallback');
  assert.equal(row.fallback_reason, 'invalid_output');
  assert.equal(row.written[id], body.written[id]);
});

test('bare names have no reliable detection cue and are an explicit pilot limitation', async () => {
  const { row, id } = await generateWithText('അരുൺ കുമാർ; arun kumar');
  assert.equal(row.written[id], 'അരുൺ കുമാർ; arun kumar');
});

test('a name followed immediately by a Course interest is removed without losing the interest', async () => {
  for (const text of ['ente peru meera coding ishtam', 'എന്റെ പേര് മീര ഗണിതം ഇഷ്ടം']) {
    const { row, id } = await generateWithText(text);
    assert.equal(row.written[id], text.startsWith('ente') ? '[removed] coding ishtam' : '[removed] ഗണിതം ഇഷ്ടം');
  }
});
