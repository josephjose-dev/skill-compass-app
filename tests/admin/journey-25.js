// Issue #25 browser acceptance against the real page and API.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const CATALOG = require('../../catalog.js');
const hostile = '<img src=x onerror=alert(1)>';
const sid = '11111111-1111-4111-8111-111111111111';
const fullSession = {
  session_id:sid, source:'ai', fallback_reason:null, prompt_version:'fixture-v1',
  questions:{mcq:[{id:'N1',question:hostile,options:[{id:'a',text:'Build a small tool'}]}],
    written:[{id:'W1',question:'Describe what you made '+hostile}]},
  section_answers:{N1:'a'}, written:{W1:hostile, 'fixed-1':hostile},
  labels:{W1:'injection', 'fixed-1':'genuine'}, extra_courses:[{course_id:'bca',quote:hostile}],
  adjustments:[{course_id:'bca',answer_id:'W1',delta:0,quote:hostile}],
  pick:{course_id:'bca',quote:hostile}, model:'fixture-model', tokens_in:100,tokens_out:30,
  generate_latency_ms:120,cost_inr:0.05, reason_source:'fallback',reason_fallback_reason:'timeout',
  reason_model:'fixture-model',reason_latency_ms:250,reason_tokens_in:80,reason_tokens_out:0,
  reason_cost_inr:0.02
};
function seed(rows,store) {
  Object.assign(rows[0],{
    grade:12,stream_group:'commerce', question_set_id:'fixture-fixed', quiz_version:'2',
    catalog_version:CATALOG.version, answers:{activities:{a1:3,a2:2},
      tie_answers:{'fixed-1':'other'},field_pick:'business'},written:{'fixed-1':hostile},
    det_ranking:[{id:'bcom',pct:90},{id:'bba',pct:85},{id:'bca',pct:70}],
    final_top3:[{id:'bca',pct:92},{id:'bcom',pct:88},{id:'bba',pct:80}],
    ai_note:'Stored counsellor note '+hostile, ai_questions:fullSession.questions,
    ai_answers:fullSession.section_answers, feedback:{felt_right:4,wanted_course_id:'bba',
      why:hostile,wanted_other:hostile,followup_interest:'yes'},
    plans:{years:'3',where:'near_home',district:'kottayam'},review:{note:hostile}
  });
  Object.assign(rows[1],{grade:11,stream_group:'humanities',
    feedback:{felt_right:2,wanted_course_id:'bcom',followup_interest:'maybe'}});
  rows.push({report_id:'0001-102',source:'real',school_code:'102',grade:12,
    stream_group:'humanities',created_at:'2026-10-10T10:00:00Z',
    final_top3:[{id:'ba_eng',pct:65}],feedback:{felt_right:1,wanted_course_id:'ba_eng'}});
  store.getJourney = async id => rows.find(row=>row.report_id===id)||null;
  store.getQuestionSet = async()=>({id:'fixture-fixed',items:[
    {id:'fixed-1',question:'Fixed question '+hostile,options:[{id:'other',text:'Other'}]}]});
  store.getAiSession = async()=>fullSession;
  store.getAiSessions = async()=>[fullSession];
  store.getAiPicks = async()=>[fullSession];
}
async function list(page,rows,audit,evidence) {
  await page.getByRole('button',{name:'Responses',exact:true}).click();
  await page.getByRole('heading',{name:'Responses',exact:true}).waitFor();
  assert.equal(await page.locator('#nav-responses').getAttribute('aria-current'),'page');
  const ids = async()=>page.locator('#response-rows button').allTextContents();
  assert.deepEqual(await ids(),['0001-101','0000-101','0001-102']);
  const cases = [
    ['School','101',['0001-101','0000-101']],
    ['Grade','11',['0001-101']],
    ['Subject group','commerce',['0000-101']],
    ['Felt right','2',['0001-101','0001-102']],
    ['AI pick present','true',['0000-101']],
    ['Honesty flag','true',['0000-101']],
    ['Honesty flag','false',['0001-101','0001-102']],
    ['Wanted Course differs','true',['0000-101']],
    ['Wanted Course differs','false',['0001-101','0001-102']],
    ['From date','2026-10-11',['0001-101','0000-101']],
    ['To date','2026-10-10',['0001-102']]
  ];
  for (const [label,value,expected] of cases) {
    await page.getByRole('button',{name:'Reset filters',exact:true}).click();
    await page.waitForFunction(()=>document.getElementById('responses-status').textContent==='3 Responses · Page 1 of 1');
    const control = page.getByLabel(label,{exact:true});
    if (['School','From date','To date'].includes(label)) await control.fill(value);
    else await control.selectOption(value);
    await page.getByRole('button',{name:'Apply filters',exact:true}).click();
    await page.waitForFunction(()=>document.getElementById('responses').getAttribute('aria-busy')!=='true');
    assert.deepEqual(await ids(),expected,label);
    assert.equal(audit.at(-1).action,'list');
  }
  await page.getByRole('button',{name:'Reset filters',exact:true}).click();
  await page.waitForFunction(()=>document.getElementById('responses-status').textContent==='3 Responses · Page 1 of 1');
  await page.screenshot({path:evidence+'responses.png',fullPage:true});
  console.log('PASS #25 list: every filter narrows through real handler; only real Schools by default.');
}
async function detail(page, rows, audit, evidence) {
  await page.getByLabel('Grade',{exact:true}).selectOption('11');
  await page.getByRole('button',{name:'Apply filters',exact:true}).click();
  await page.waitForFunction(()=>document.getElementById('responses').getAttribute('aria-busy')!=='true');
  assert.equal(await page.locator('#responses-status').textContent(),'1 Responses · Page 1 of 1');
  await page.getByLabel('Report ID',{exact:true}).fill('0000-101');
  await page.getByRole('button',{name:'Open Report ID',exact:true}).click();
  await page.getByRole('heading',{name:'Response 0000-101',exact:true}).waitFor();
  const sections = ['Answers','Written answers','About your plans','Personalised section',
    'Honesty labels','Deterministic ranking','Final ranking','AI pick and quote',
    'Counsellor note','AI audit','Feedback','Review'];
  for (const name of sections) await page.getByRole('heading',{name,exact:true}).waitFor();
  const content = await page.locator('#journey').textContent();
  assert.match(content,/Fixed question <img src=x onerror=alert\(1\)>/);
  assert.match(content,/District.*kottayam/);
  assert.match(content,/Generation.*Modelfixture-model.*Cost \(INR\)0.05.*Latency \(ms\)120.*Input tokens100.*Output tokens30/s);
  assert.match(content,/Reasoning.*timeout.*Cost \(INR\)0.02.*Latency \(ms\)250.*Input tokens80.*Output tokens0/s);
  assert.match(content,/injection/);
  for (const selector of ['#journey-written','#journey-personalised','#journey-pick',
    '#journey-adjustments','#journey-note','#journey-feedback','#journey-review']) {
    assert.ok((await page.locator(selector).textContent()).includes(hostile),selector);
  }
  assert.equal(await page.locator('#journey img, #journey script, #journey [onerror]').count(),0);
  assert.equal(audit.at(-1).action,'detail');
  assert.equal(audit.at(-1).detail.report_id,'0000-101');
  assert.equal(audit.at(-1).detail.status,200);
  await page.screenshot({path:evidence+'detail.png',fullPage:true});
  console.log('PASS #25 detail: Report ID ignores list filters, all journey sections, stored AI call usage, escaped prose and handler audit.');
}
async function print(page, rows, audit, evidence) {
  // S4: one public base builder supplies both saving and saved report variants.
  const base = await page.evaluate(() => {
    const ranking = [{id:'bca'},{id:'bcom',pct:null},{id:'bba',pct:0}];
    return {
      saving: SchoolReport.base({ranking}),
      saved: SchoolReport.base({ranking,reportId:'saved <img src=x onerror=alert(1)>'}),
      title: SchoolReport.title
    };
  });
  assert.equal(base.title,'Courses to explore');
  assert.ok(base.saving.includes('id="saveStatus"'));
  assert.ok(base.saving.includes('Saving your answers…'));
  assert.ok(!base.saved.includes('id="saveStatus"'));
  assert.ok(base.saved.includes('saved &lt;img src=x onerror=alert(1)&gt;'));
  assert.doesNotMatch(base.saved,/undefined%|null%|<img/);
  assert.equal((base.saved.match(/Match score:/g)||[]).length,1);
  assert.ok(base.saved.includes('Match score: 0%'));
  await page.evaluate(() => { window.print = () => { window.printCalls = (window.printCalls || 0)+1; }; });
  await page.getByRole('button',{name:'Print report',exact:true}).click();
  assert.equal(await page.evaluate(()=>window.printCalls),1);
  assert.equal(await page.title(),'SkillCompass-0000-101');
  await page.emulateMedia({media:'print'});
  const report = page.locator('#admin-report');
  assert.equal(await report.isVisible(),true);
  assert.equal(await page.locator('#journey').isVisible(),false);
  assert.equal(await page.locator('#admin-nav').isVisible(),false);
  assert.equal(await page.getByRole('button',{name:'Print report',exact:true}).isVisible(),false);
  assert.equal(await report.locator('h1').textContent(),'Courses to explore');
  assert.equal(await report.locator('.course-result').count(),3);
  const headings = await report.locator('h2,h3').allTextContents();
  assert.deepEqual(headings,[
    'Your counsellor note',
    '1. '+CATALOG.courses.bca.name, 'Why it fits', 'Entrance exams and admission', 'Colleges to explore',
    '2. '+CATALOG.courses.bcom.name, 'Why it fits', 'Entrance exams and admission', 'Colleges to explore',
    '3. '+CATALOG.courses.bba.name, 'Why it fits', 'Entrance exams and admission', 'Colleges to explore',
    'What to find out next'
  ]);
  assert.ok((await report.textContent()).includes('Stored counsellor note '+hostile));
  assert.ok((await report.textContent()).includes('Based on what you wrote: '+hostile));
  assert.equal(await report.locator('img,script,[onerror]').count(),0);
  assert.equal(await report.locator('#reportDate').textContent(),'Date: 11 October 2026');
  assert.equal(await report.locator('#catalog-drift').count(),0,'matching catalog needs no drift note');
  const links = require('../../course-links.js');
  const exams = require('../../data/research/exams-after12.json');
  for (const [i,id] of ['bca','bcom','bba'].entries()) {
    const sourced = links(CATALOG.courses[id],exams);
    const urls = [...sourced.filter(link=>link.kind==='exam'),
      ...sourced.filter(link=>link.kind==='college')].map(link=>link.url);
    assert.deepEqual(await report.locator('.course-result').nth(i).locator('.full-url').allTextContents(),urls);
    assert.deepEqual(await report.locator('.course-result').nth(i).locator('a').evaluateAll(a=>a.map(a=>a.href)),urls);
  }
  assert.match(await report.textContent(),/Built by BVM Holy Cross College/);
  assert.equal(await report.locator('#feedbackCard, .report-actions').count(),0);
  await page.pdf({path:evidence+'report.pdf',format:'A4',printBackground:true});
  await page.screenshot({path:evidence+'print.png',fullPage:true});
  await page.emulateMedia({media:'screen'});
  await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
  assert.equal(await page.title(),'Skill Compass · Admin');
  // S2: a reprint must disclose catalog drift as escaped text in print media.
  const originalVersion = rows[0].catalog_version;
  rows[0].catalog_version = 'old-' + hostile;
  await page.getByRole('button',{name:'Back to Responses',exact:true}).click();
  await page.getByLabel('Report ID',{exact:true}).fill('0000-101');
  await page.getByRole('button',{name:'Open Report ID',exact:true}).click();
  await page.getByRole('heading',{name:'Response 0000-101',exact:true}).waitFor();
  await page.getByRole('button',{name:'Print report',exact:true}).click();
  await page.emulateMedia({media:'print'});
  const drift = page.locator('#catalog-drift');
  assert.equal(await drift.isVisible(),true);
  assert.equal(await drift.textContent(),
    `Course details reflect the current catalog (version ${CATALOG.version}); the student's original used version old-${hostile}.`);
  assert.equal(await drift.locator('img,script,[onerror]').count(),0);
  await page.pdf({path:evidence+'drift-report.pdf',format:'A4',printBackground:true});
  await page.emulateMedia({media:'screen'});
  rows[0].catalog_version = originalVersion;
  // S3: absent/null scores are omitted; a real zero remains a visible score.
  const originalRanking = rows[0].final_top3;
  rows[0].final_top3 = [{id:'bca'},{id:'bcom',pct:null},{id:'bba',pct:0}];
  await page.getByRole('button',{name:'Back to Responses',exact:true}).click();
  await page.getByLabel('Report ID',{exact:true}).fill('0000-101');
  await page.getByRole('button',{name:'Open Report ID',exact:true}).click();
  await page.getByRole('heading',{name:'Response 0000-101',exact:true}).waitFor();
  await page.getByRole('button',{name:'Print report',exact:true}).click();
  await page.emulateMedia({media:'print'});
  for (const index of [0,1]) {
    const content = await report.locator('.course-result').nth(index).textContent();
    assert.ok(!content.includes('Match score:'),'no invented score for missing pct');
  }
  assert.ok((await report.locator('.course-result').nth(2).textContent()).includes('Match score: 0%'));
  assert.doesNotMatch(await report.textContent(),/undefined%|null%/);
  await page.emulateMedia({media:'screen'});
  rows[0].final_top3 = originalRanking;
  // Print uses UTC like the list, even in a timezone past midnight.
  const originalDate = rows[0].created_at;
  rows[0].created_at = '2026-10-11T23:30:00Z';
  await page.getByRole('button',{name:'Back to Responses',exact:true}).click();
  await page.getByLabel('Report ID',{exact:true}).fill('0000-101');
  await page.getByRole('button',{name:'Open Report ID',exact:true}).click();
  await page.getByRole('heading',{name:'Response 0000-101',exact:true}).waitFor();
  await page.getByRole('button',{name:'Print report',exact:true}).click();
  assert.equal(await report.locator('#reportDate').textContent(),'Date: 11 October 2026');
  rows[0].created_at = originalDate;
  // A historic row has no recorded audit. Never fabricate zeros from other usage.
  await page.getByRole('button',{name:'Back to Responses',exact:true}).click();
  await page.waitForFunction(()=>document.getElementById('responses').getAttribute('aria-busy')!=='true');
  await page.getByLabel('Report ID',{exact:true}).fill('0001-102');
  await page.getByRole('button',{name:'Open Report ID',exact:true}).click();
  await page.getByRole('heading',{name:'Response 0001-102',exact:true}).waitFor();
  assert.match(await page.locator('#journey-audit').textContent(),/Input tokensNot recorded/);
  assert.match(await page.locator('#journey-audit').textContent(),/Cost \(INR\)Not recorded/);
  console.log('PASS #25 print: shared #20 renderer, matching sections/sourced full URLs, stored note/quote/date, escaped text, Report ID title and saved PDF; absent audit stays Not recorded.');
}
async function regressions(page, rows, audit, evidence) {
  const axeResults = [];
  async function accessibility(name) {
    const result = await page.evaluate(async()=> (await window.axe.run()).violations);
    axeResults.push({name,violations:result});
    assert.deepEqual(result,[],name+' accessibility');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflow');
  }
  await page.addScriptTag({url:new URL('/tests/axe.min.js',page.url()).href});
  await accessibility('detail-desktop');
  await page.setViewportSize({width:390,height:844});
  await accessibility('detail-mobile');
  await page.screenshot({path:evidence+'detail-mobile.png',fullPage:true});
  await page.getByRole('button',{name:'Back to Responses',exact:true}).click();
  await page.getByRole('button',{name:'Reset filters',exact:true}).click();
  await page.waitForFunction(()=>document.getElementById('responses-status').textContent.startsWith('3 Responses'));
  await accessibility('responses-mobile');
  await page.screenshot({path:evidence+'responses-mobile.png',fullPage:true});
  // Empty list; missing detail clears old data and disables printing.
  await page.getByLabel('School',{exact:true}).fill('888');
  await page.getByRole('button',{name:'Apply filters',exact:true}).click();
  await page.getByText('No Responses match these filters.',{exact:true}).waitFor();
  assert.equal(await page.locator('#response-rows button').count(),0);
  await page.getByRole('button',{name:'Reset filters',exact:true}).click();
  await page.getByLabel('Report ID',{exact:true}).fill('missing');
  await page.getByRole('button',{name:'Open Report ID',exact:true}).click();
  await page.getByText('Response not found in this data view. Check the Report ID or Include test data.',{exact:true}).waitFor();
  assert.equal(await page.locator('#journey').textContent(),'');
  assert.equal(await page.getByRole('button',{name:'Print report',exact:true}).isDisabled(),true);
  // Test data policy applies to both direct search and list, including legacy real labels.
  await page.getByRole('button',{name:'Back to Responses',exact:true}).click();
  await page.getByLabel('Report ID',{exact:true}).fill('0001-900');
  await page.getByRole('button',{name:'Open Report ID',exact:true}).click();
  await page.getByText('Response not found in this data view. Check the Report ID or Include test data.',{exact:true}).waitFor();
  await page.getByLabel('Include test data',{exact:true}).check();
  await page.getByRole('heading',{name:'Responses',exact:true}).waitFor();
  await page.waitForFunction(()=>document.getElementById('responses-status').textContent.startsWith('6 Responses'));
  for (const id of ['0001-900','0001-999','0001-TEST-AAA']) {
    await page.locator('#response-rows').getByRole('button',{name:id,exact:true}).click();
    await page.getByRole('heading',{name:'Response '+id,exact:true}).waitFor();
    assert.equal(await page.getByText('TEST DATA',{exact:true}).isVisible(),true);
    await page.getByRole('button',{name:'Back to Responses',exact:true}).click();
  }
  await page.getByLabel('Include test data',{exact:true}).uncheck();
  await page.waitForFunction(()=>document.getElementById('responses-status').textContent.startsWith('3 Responses'));
  assert.equal(await page.getByText('TEST DATA',{exact:true}).isVisible(),false);
  // District and object keys are also hostile data.
  rows[0].plans.district = hostile;
  await page.getByLabel('Report ID',{exact:true}).fill('0000-101');
  await page.getByRole('button',{name:'Open Report ID',exact:true}).click();
  await page.getByRole('heading',{name:'Response 0000-101',exact:true}).waitFor();
  assert.ok((await page.locator('#journey-plans').textContent()).includes(hostile));
  assert.equal(await page.locator('#journey-plans img').count(),0);
  await accessibility('full-detail-mobile');
  rows[0].plans.district = 'kottayam';
  await page.getByRole('button',{name:'Back to Responses',exact:true}).click();
  // Pagination goes through the same audited handler, retaining filters.
  const more = Array.from({length:51},(_,i)=>({...rows[2], report_id:`P-${i}-900`,
    school_code:'103',source:'real',grade:12,created_at:'2026-10-09T10:00:00Z'}));
  rows.push(...more);
  await page.getByRole('button',{name:'Apply filters',exact:true}).click();
  await page.waitForFunction(()=>document.getElementById('responses-status').textContent.startsWith('54 Responses'));
  assert.equal(await page.locator('#response-rows button').count(),50);
  await page.getByRole('button',{name:'Next page',exact:true}).click();
  await page.waitForFunction(()=>document.getElementById('responses-status').textContent.endsWith('Page 2 of 2'));
  assert.equal(await page.locator('#response-rows button').count(),4);
  assert.equal(await page.getByRole('button',{name:'Next page',exact:true}).isDisabled(),true);
  await page.getByRole('button',{name:'Previous page',exact:true}).click();
  await page.waitForFunction(()=>document.getElementById('responses-status').textContent.endsWith('Page 1 of 2'));
  rows.splice(-51);
  await page.getByRole('button',{name:'Reset filters',exact:true}).click();
  await page.waitForFunction(()=>document.getElementById('responses-status').textContent.startsWith('3 Responses'));
  await page.setViewportSize({width:1440,height:960});
  await accessibility('responses-desktop');
  fs.writeFileSync(evidence+'axe.json',JSON.stringify(axeResults,null,2));
  await page.setViewportSize({width:1440,height:960});
  console.log('PASS #25 regressions: all 900/999/TEST- data hidden by default, explicit banner, missing/empty views, hostile district, pagination and five axe audits at desktop/390px.');
}
async function failures(page, store, evidence) {
  const listJourneys = store.listJourneys, getJourney = store.getJourney;
  store.listJourneys = async()=>{throw new Error('private fixture outage');};
  await page.getByRole('button',{name:'Apply filters',exact:true}).click();
  await page.getByText('Responses could not be loaded. Try Apply filters.',{exact:true}).waitFor();
  assert.equal(await page.locator('#response-rows button').count(),0);
  assert.equal(await page.getByRole('button',{name:'Next page',exact:true}).isDisabled(),true);
  store.listJourneys = listJourneys;
  await page.getByRole('button',{name:'Apply filters',exact:true}).click();
  await page.waitForFunction(()=>document.getElementById('responses-status').textContent.startsWith('3 Responses'));
  store.getJourney = async()=>{throw new Error('private fixture outage');};
  await page.getByLabel('Report ID',{exact:true}).fill('0000-101');
  await page.getByRole('button',{name:'Open Report ID',exact:true}).click();
  await page.getByText('Response could not be loaded. Go back and try again.',{exact:true}).waitFor();
  assert.equal(await page.locator('#journey').textContent(),'');
  assert.equal(await page.getByRole('button',{name:'Print report',exact:true}).isDisabled(),true);
  store.getJourney = getJourney;
  await page.getByRole('button',{name:'Back to Responses',exact:true}).click();
  await page.getByLabel('Report ID',{exact:true}).fill('0001-102');
  await page.getByRole('button',{name:'Open Report ID',exact:true}).click();
  await page.getByRole('heading',{name:'Response 0001-102',exact:true}).waitFor();
  const printCalls = await page.evaluate(()=>window.printCalls);
  await page.getByRole('button',{name:'Print report',exact:true}).click();
  await page.getByText('Report could not be built from this stored Response. Go back and try another Report ID.',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.printCalls),printCalls,'incomplete reports never print');
  assert.equal(await page.locator('#quizMain').textContent(),'');
  assert.doesNotMatch(await page.locator('#detail-status').textContent(),/private/);
  console.log('PASS #25 failures: handler outages clear stale data, recover on retry, and incomplete historical reports never print.');
}
module.exports = {seed,list,detail,print,regressions,failures,hostile,fullSession};
