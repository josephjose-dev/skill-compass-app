const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { deflateRawSync } = require('node:zlib');
function zipped(text) {
  const content = deflateRawSync(Buffer.from(text)), name = Buffer.from('function.js');
  const local = Buffer.alloc(30), central = Buffer.alloc(46), end = Buffer.alloc(22);
  local.writeUInt32LE(0x04034b50); local.writeUInt16LE(8, 8); local.writeUInt16LE(name.length, 26);
  central.writeUInt32LE(0x02014b50); central.writeUInt16LE(8, 10); central.writeUInt32LE(content.length, 20); central.writeUInt16LE(name.length, 28);
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(1, 10); end.writeUInt32LE(local.length + name.length + content.length, 16);
  return Buffer.concat([local, name, content, central, name, end]);
}
function fixture(t, text = 'safe function') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'trip-bundle-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'dist')); fs.mkdirSync(path.join(root, 'scratch/trip-functions'), { recursive: true });
  fs.writeFileSync(path.join(root, 'dist/index.html'), 'safe');
  fs.writeFileSync(path.join(root, 'scratch/trip-functions/submit.zip'), zipped(text));
  return root;
}
const credentials = { SUPABASE_URL: 'https://your-project-ref.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'service-fixture-secret', SUPABASE_ANON_KEY: 'anonymous-fixture-key', GEMINI_API_KEY: 'gemini-fixture-secret' };
test('deploy refuses every site except the verified Demo 2.0 ID and requires an explicit AI mode', async () => {
  const { deploymentOptions } = await import('../scripts/deploy-trip.mjs');
  assert.throws(() => deploymentOptions({ site: '11111111-1111-1111-1111-111111111111', aiMode: 'fallback' }), /Demo 2.0/);
  assert.throws(() => deploymentOptions({}), /AI mode/);
  assert.throws(() => deploymentOptions({ aiMode: 'live' }), /AI mode/);
  assert.deepEqual(deploymentOptions({ aiMode: 'fallback' }), { site: '00000000-0000-0000-0000-000000000000', aiMode: 'fallback', command: 'draft' });
  assert.throws(() => deploymentOptions({ aiMode: 'ai', command: 'prod' }), /command/);
});
test('CLI draft uses the supported no-build flags and passes secrets through stdin only', async t => {
  const { netlifyCli, functionEnvironment, DEMO_SITE_ID } = await import('../scripts/deploy-trip.mjs');
  const cliRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'trip-cli-'));
  t.after(() => fs.rmSync(cliRoot, { recursive: true, force: true }));
  fs.mkdirSync(path.join(cliRoot, 'bin'));
  fs.writeFileSync(path.join(cliRoot, 'package.json'), JSON.stringify({ name: 'netlify-cli', version: '27.12.0', type: 'module' }));
  fs.writeFileSync(path.join(cliRoot, 'bin/run.js'), `
    const args = process.argv.slice(2);
    if (args.includes('--context') && args.includes('--no-build')) process.exit(1);
    if (args.includes('--prod') || !args.includes('--secret-env')) process.exit(1);
    console.log(JSON.stringify({ deploy_id: '123456789012345678901234', deploy_url: 'https://123456789012345678901234--skill-compass.netlify.app' }));
  `);
  const root = fixture(t);
  fs.mkdirSync(path.join(root, 'scripts'));
  fs.copyFileSync(path.resolve(__dirname, '../scripts/trip-netlify-worker.mjs'), path.join(root, 'scripts/trip-netlify-worker.mjs'));
  fs.writeFileSync(path.join(root, 'scratch/trip-functions/manifest.json'), JSON.stringify({ functions: [{ name: 'submit', path: path.join(root, 'scratch/trip-functions/submit.zip'), invocationMode: 'stream' }] }));
  const cli = netlifyCli(root, path.join(cliRoot, 'bin/run.js'));
  assert.equal(cli.draft({ site: DEMO_SITE_ID, environment: functionEnvironment(credentials, 'fallback') }).deploy_id, '123456789012345678901234');
});
test('prebuilt streaming Functions retain their manifest metadata when the CLI cache timestamp is refreshed', async t => {
  const { stageFunctionManifest, buildHash } = await import('../scripts/deploy-trip.mjs');
  const root = fixture(t);
  fs.writeFileSync(path.join(root, 'scratch/trip-functions/manifest.json'), JSON.stringify({ timestamp: 1, functions: [{ name: 'submit', path: path.join(root, 'scratch/trip-functions/submit.zip'), invocationMode: 'stream' }] }));
  stageFunctionManifest(root, 1000);
  const before = buildHash(root);
  const cached = JSON.parse(fs.readFileSync(path.join(root, '.netlify/functions/manifest.json'), 'utf8'));
  assert.equal(cached.functions[0].invocationMode, 'stream');
  assert.equal(cached.timestamp, 1000);
  stageFunctionManifest(root, 2000);
  assert.equal(buildHash(root), before, 'cache age is not a deployed Function input');
  cached.functions[0].invocationMode = 'buffered';
  fs.writeFileSync(path.join(root, '.netlify/functions/manifest.json'), JSON.stringify(cached));
  assert.notEqual(buildHash(root), before, 'invocation metadata is a deployed Function input');
});
test('stream-mode packaging changes cached ZIP identity while preserving secret-scan coverage', async t => {
  const { markFunctionBundles, scanBundle } = await import('../scripts/deploy-trip.mjs');
  const root = fixture(t, 'embedded gemini-f prefix'), file = path.join(root, 'scratch/trip-functions/submit.zip');
  const before = fs.readFileSync(file);
  markFunctionBundles(root);
  assert.notDeepEqual(fs.readFileSync(file), before, 'forces upload instead of reusing an incorrectly buffered cached artifact');
  assert.throws(() => scanBundle(root, credentials), /secret scan failed/, 'original compressed entry remains scanned');
});
test('Function packaging includes relative data and runtime modules but excludes every env file', async t => {
  const { functionPackageFiles } = await import('../scripts/deploy-trip.mjs');
  const root = fixture(t);
  for (const dir of ['netlify/functions/lib', 'data/ai', 'local', 'assets/admin']) fs.mkdirSync(path.join(root, dir), { recursive: true });
  fs.writeFileSync(path.join(root, 'netlify/functions/lib/noteTemplate.mjs'), 'module');
  fs.writeFileSync(path.join(root, 'data/ai/note-template.json'), '{}');
  fs.writeFileSync(path.join(root, 'assets/admin/admin-policy.mjs'), 'shared policy');
  fs.writeFileSync(path.join(root, 'local/.env'), 'SECRET=never-package');
  fs.writeFileSync(path.join(root, '.env'), 'SECRET=never-package');
  fs.writeFileSync(path.join(root, 'package-lock.json'), JSON.stringify({ packages: {} }));
  const included = functionPackageFiles(root);
  assert.ok(included.includes('netlify/functions/lib/noteTemplate.mjs'));
  assert.ok(included.includes('data/ai/note-template.json'));
  assert.ok(included.includes('assets/admin/admin-policy.mjs'));
  assert.equal(included.some(file => file.endsWith('.env')), false);
});
test('compressed Function contents cannot hide a key prefix from the bundle scan', async t => {
  const { scanBundle } = await import('../scripts/deploy-trip.mjs');
  const root = fixture(t, 'embedded gemini-f prefix');
  assert.throws(() => scanBundle(root, credentials), /secret scan failed/);
  fs.writeFileSync(path.join(root, 'scratch/trip-functions/submit.zip'), zipped('safe function'));
  assert.equal(scanBundle(root, credentials).keyOrPrefixHits, 0);
});
test('draft uploads only Functions env, preserves published deploy, and rejects a stale receipt', async t => {
  const { draftDeploy, buildHash, DEMO_SITE_ID } = await import('../scripts/deploy-trip.mjs');
  const root = fixture(t), receipt = { passed: true, aiMode: 'fallback', buildHash: buildHash(root) };
  const netlify = {
    async getSite() { return { id: DEMO_SITE_ID, name: 'skill-compass', published_deploy: { id: 'old-published' } }; },
    async draft({ environment }) {
      assert.equal(environment.SUPABASE_ENV, 'DEV'); assert.equal(environment.AI_MODE, 'fallback');
      assert.equal(environment.SUPABASE_DB_PASSWORD, undefined);
      return { deploy_id: '123456789012345678901234', deploy_url: 'https://123456789012345678901234--skill-compass.netlify.app' };
    }
  };
  const result = await draftDeploy({ root, receipt, credentials, aiMode: 'fallback', netlify });
  assert.equal(result.previousPublishedDeployId, 'old-published'); assert.equal(result.publishedUnchanged, true);
  fs.appendFileSync(path.join(root, 'dist/index.html'), 'changed');
  await assert.rejects(draftDeploy({ root, receipt, credentials, aiMode: 'fallback', netlify }), /hash/);
});
test('publish records the current rollback ID before the API can publish', async () => {
  const { publishDraft, DEMO_SITE_ID } = await import('../scripts/deploy-trip.mjs');
  const draft = { siteId: DEMO_SITE_ID, deployId: '123456789012345678901234', buildHash: 'hash', aiMode: 'fallback' };
  const approval = { ...draft, ownerPhoneClickThrough: 'Owner completed phone click-through', coordinatorIssue34: 'STOP', recordedInHandoff: 'handoffs/HANDOFF-28-demo-trip.md' };
  let rollback, current = 'current-at-publish';
  const netlify = { getDeploy: () => ({ site_id: DEMO_SITE_ID, state: 'ready' }),
    getSite: () => ({ id: DEMO_SITE_ID, name: 'skill-compass', published_deploy: { id: current } }),
    publish: id => { assert.equal(rollback, 'current-at-publish'); current = id; } };
  await publishDraft({ draft, approval, netlify, recordRollback: id => { rollback = id; } });
  assert.equal(current, draft.deployId);
});
test('draft orchestration cannot touch Netlify until the exact-build gate and scan pass', async () => {
  const { draftDeploy } = await import('../scripts/deploy-trip.mjs');
  let touched = false;
  await assert.rejects(draftDeploy({ root: '.', receipt: null, credentials: {}, aiMode: 'fallback', netlify: { getSite() { touched = true; } } }), /gate/i);
  assert.equal(touched, false);
});
test('AI draft refuses activation without coordinator issue #34 PASS on the build hash', async t => {
  const { draftDeploy, buildHash } = await import('../scripts/deploy-trip.mjs');
  const root = fixture(t), receipt = { passed: true, aiMode: 'ai', buildHash: buildHash(root) };
  await assert.rejects(draftDeploy({ root, receipt, credentials, aiMode: 'ai', netlify: {} }), /issue #34/);
  await assert.rejects(draftDeploy({ root, receipt, credentials, aiMode: 'ai', aiDecision: { coordinatorIssue34: 'STOP', buildHash: receipt.buildHash }, netlify: {} }), /issue #34/);
});
test('publish requires an owner phone record, a coordinator AI decision and matching draft', async () => {
  const { requirePublishApproval } = await import('../scripts/deploy-trip.mjs');
  const draft = { siteId: '00000000-0000-0000-0000-000000000000', deployId: 'abc123', buildHash: 'hash', aiMode: 'fallback' };
  assert.throws(() => requirePublishApproval(draft, null), /approval/i);
  const approval = { ...draft, ownerPhoneClickThrough: 'Owner completed phone click-through 2026-10-12', coordinatorIssue34: 'STOP', recordedInHandoff: 'handoffs/HANDOFF-28-demo-trip.md' };
  assert.doesNotThrow(() => requirePublishApproval(draft, approval));
  assert.throws(() => requirePublishApproval({ ...draft, aiMode: 'ai' }, approval), /AI|approval/i);
  assert.throws(() => requirePublishApproval(draft, { ...approval, deployId: 'different' }), /approval/i);
  assert.throws(() => requirePublishApproval(draft, { ...approval, ownerPhoneClickThrough: '' }), /approval/i);
});
test('secret scanner rejects full values and eight-character prefixes without reporting either', async () => {
  const { scanBytes, functionEnvironment } = await import('../scripts/deploy-trip.mjs');
  const credentials = { SUPABASE_URL: 'https://your-project-ref.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'service-fixture-secret', SUPABASE_ANON_KEY: 'anonymous-fixture-key', GEMINI_API_KEY: 'gemini-fixture-secret' };
  assert.equal(scanBytes(Buffer.from('clean bundle'), credentials), 0);
  assert.equal(scanBytes(Buffer.from('service-fixture-secret'), credentials), 1);
  assert.equal(scanBytes(Buffer.from('gemini-f only a prefix'), credentials), 1);
  assert.equal(scanBytes(Buffer.from('AIza' + 'fake-leak'), credentials), 1);
  const environment = functionEnvironment(credentials, 'fallback');
  assert.equal(environment.AI_MODE, 'fallback');
  assert.equal(environment.SUPABASE_ENV, 'DEV');
  assert.equal(environment.GEMINI_KEY_TIER, 'college_paid');
  assert.equal(environment.SUPABASE_DB_PASSWORD, undefined);
  assert.throws(() => functionEnvironment({ ...credentials, SUPABASE_URL: 'https://prod.supabase.co' }, 'fallback'), /DEV/);
  assert.throws(() => functionEnvironment({ ...credentials, GEMINI_API_KEY: '' }, 'ai'), /configuration/);
});
test('gate receipt admits only the identical static bundle, Function bundle and gate inputs', async t => {
  const { buildHash, requireGate } = await import('../scripts/deploy-trip.mjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'trip-guard-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const dir of ['dist', 'scratch/trip-functions', 'scripts', 'tests/ai', 'netlify/functions', 'backend/src', 'data']) fs.mkdirSync(path.join(root, dir), { recursive: true });
  fs.writeFileSync(path.join(root, 'dist/index.html'), 'safe');
  fs.writeFileSync(path.join(root, 'scratch/trip-functions/submit.zip'), 'function');
  fs.writeFileSync(path.join(root, 'scripts/eval-gate.js'), 'gate');
  const receipt = { passed: true, aiMode: 'fallback', buildHash: buildHash(root) };
  assert.doesNotThrow(() => requireGate(root, receipt));
  assert.throws(() => requireGate(root, { ...receipt, passed: false }), /gate/i);
  assert.throws(() => requireGate(root, null), /gate/i);
  for (const file of ['dist/index.html', 'scratch/trip-functions/submit.zip', 'scripts/eval-gate.js']) {
    fs.appendFileSync(path.join(root, file), 'changed');
    assert.throws(() => requireGate(root, receipt), /hash/i);
    fs.writeFileSync(path.join(root, file), file.includes('html') ? 'safe' : file.includes('zip') ? 'function' : 'gate');
  }
});

test('fallback deployment has no Gemini key, needs no Gemini key, and disables legacy live mode', async () => {
  const { functionEnvironment } = await import('../scripts/deploy-trip.mjs');
  const { GEMINI_API_KEY, ...withoutKey } = credentials;
  for (const input of [credentials, withoutKey]) {
    const env = functionEnvironment(input, 'fallback');
    assert.equal(Object.hasOwn(env, 'GEMINI_API_KEY'), false);
    assert.equal(env.GEMINI_MODE, 'mock');
    assert.equal(env.ENV, 'PROTOTYPE');
  }
  const live = functionEnvironment(credentials, 'ai');
  assert.equal(live.AI_MODE, 'ai');
  assert.equal(live.GEMINI_API_KEY, credentials.GEMINI_API_KEY);
  assert.equal(live.GEMINI_MODE, 'mock', 'legacy backend never activated');
});

test('draft refuses a prepared landing/runtime mode mismatch before touching Netlify', async t => {
  const { draftDeploy, buildHash } = await import('../scripts/deploy-trip.mjs');
  const root = fixture(t), receipt = { passed: true, aiMode: 'ai', buildHash: buildHash(root) };
  let touched = false;
  await assert.rejects(draftDeploy({ root, receipt, credentials, aiMode: 'fallback', netlify: { getSite() { touched = true; } } }), /mode/i);
  assert.equal(touched, false);
});
test('legacy exec cannot enter the packaged files or staged manifest', async t => {
  const { functionPackageFiles, stageFunctionManifest } = await import('../scripts/deploy-trip.mjs');
  const root = fixture(t);
  fs.mkdirSync(path.join(root, 'netlify/functions'), { recursive: true });
  fs.writeFileSync(path.join(root, 'netlify/functions/exec.mjs'), 'legacy live provider');
  fs.writeFileSync(path.join(root, 'package-lock.json'), JSON.stringify({ packages: {} }));
  assert.equal(functionPackageFiles(root).some(file => file.endsWith('/exec.mjs')), false);
  fs.writeFileSync(path.join(root, 'scratch/trip-functions/exec.zip'), zipped('legacy'));
  fs.writeFileSync(path.join(root, 'scratch/trip-functions/manifest.json'), JSON.stringify({ functions: [{ name: 'exec', path: path.join(root, 'scratch/trip-functions/exec.zip'), invocationMode: 'stream' }] }));
  assert.throws(() => stageFunctionManifest(root), /invalid|legacy/i);
});

test('optional GEMINI_API_KEY_FALLBACK is a scanned secret, passed only when present, never required', async t => {
  const { functionEnvironment, scanBytes, scanBundle, netlifyCli } = await import('../scripts/deploy-trip.mjs');
  const withFallback = { ...credentials, GEMINI_API_KEY_FALLBACK: 'gemini-fallback-fixture' };
  assert.equal(scanBytes(Buffer.from('leaks gemini-fallback-fixture'), withFallback), 1);
  assert.equal(scanBytes(Buffer.from('gemini-fa prefix only'), { ...withFallback, GEMINI_API_KEY: undefined }), 1, 'eight-character prefix of the fallback');
  assert.throws(() => scanBundle(fixture(t, 'embedded gemini-fallback-fixture'), withFallback), /secret scan failed/);
  const live = functionEnvironment(withFallback, 'ai');
  assert.equal(live.GEMINI_API_KEY_FALLBACK, withFallback.GEMINI_API_KEY_FALLBACK);
  assert.equal(Object.hasOwn(functionEnvironment(credentials, 'ai'), 'GEMINI_API_KEY_FALLBACK'), false, 'absent stays absent');
  assert.equal(Object.hasOwn(functionEnvironment({ ...credentials, GEMINI_API_KEY_FALLBACK: '' }, 'ai'), 'GEMINI_API_KEY_FALLBACK'), false);
  assert.equal(Object.hasOwn(functionEnvironment(withFallback, 'fallback'), 'GEMINI_API_KEY_FALLBACK'), false, 'fallback mode ships no Gemini key');
  // Passed to the CLI as --secret-env, never --env.
  const cliRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'trip-cli-fb-'));
  t.after(() => fs.rmSync(cliRoot, { recursive: true, force: true }));
  fs.mkdirSync(path.join(cliRoot, 'bin'));
  fs.writeFileSync(path.join(cliRoot, 'package.json'), JSON.stringify({ name: 'netlify-cli', version: '27.12.0', type: 'module' }));
  fs.writeFileSync(path.join(cliRoot, 'bin/run.js'), `
    const args = process.argv.slice(2);
    const i = args.findIndex(a => a.startsWith('GEMINI_API_KEY_FALLBACK='));
    if (i < 1 || args[i - 1] !== '--secret-env') process.exit(1);
    console.log(JSON.stringify({ deploy_id: '123456789012345678901234', deploy_url: 'https://123456789012345678901234--bvm-skill-compass-demo-2-0.netlify.app' }));
  `);
  const root = fixture(t);
  fs.mkdirSync(path.join(root, 'scripts'));
  fs.copyFileSync(path.resolve(__dirname, '../scripts/trip-netlify-worker.mjs'), path.join(root, 'scripts/trip-netlify-worker.mjs'));
  fs.writeFileSync(path.join(root, 'scratch/trip-functions/manifest.json'), JSON.stringify({ functions: [{ name: 'submit', path: path.join(root, 'scratch/trip-functions/submit.zip'), invocationMode: 'stream' }] }));
  const cli = netlifyCli(root, path.join(cliRoot, 'bin/run.js'));
  assert.equal(cli.draft({ site: '00000000-0000-0000-0000-000000000000', environment: live }).deploy_id, '123456789012345678901234');
});
