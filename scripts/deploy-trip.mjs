export const DEMO_SITE_ID = '00000000-0000-0000-0000-000000000000';
export const DEMO_SITE_NAME = 'skill-compass';
export function requireBrowserAiMode(root, aiMode) {
  const text = fs.readFileSync(path.join(root, 'dist', 'ai-mode-config.js'), 'utf8');
  if (!text.includes(JSON.stringify({ aiMode }))) throw new Error('Built browser AI mode differs from the requested mode');
}
export function deploymentOptions({ site = DEMO_SITE_ID, aiMode, command = 'draft' } = {}) {
  if (site !== DEMO_SITE_ID) throw new Error('Only the verified Demo 2.0 site ID is allowed');
  if (!['ai', 'fallback'].includes(aiMode)) throw new Error('AI mode must be explicitly ai or fallback');
  if (!['prepare', 'draft', 'publish'].includes(command)) throw new Error('Invalid deploy command');
  return { site, aiMode, command };
}
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { inflateRawSync, crc32 } from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { parseEnv } from 'node:util';
import { fileURLToPath } from 'node:url';
function files(root, relative) {
  const target = path.join(root, relative);
  if (!fs.existsSync(target)) return [];
  if (fs.lstatSync(target).isSymbolicLink()) throw new Error('Build inputs must not be symlinks');
  if (fs.statSync(target).isFile()) return [relative];
  return fs.readdirSync(target).sort().flatMap(name => files(root, path.join(relative, name)));
}
const HASH_INPUTS = ['dist', 'scratch/trip-functions', 'netlify', 'backend/src', 'data', 'runtime', 'local/stubs',
  'scripts/eval-gate.js', 'tests/ai/personas-2026-10-12.json', 'tests/ai/persona-answers-2026-10-12.json', 'tests/ai/persona-strongest-2026-10-13.json',
  'ai-mode.js', 'scripts/deploy-trip.mjs', 'scripts/trip-netlify-worker.mjs', 'scripts/build-dist.js', 'catalog.js', 'scoring.js', 'bvm-offerings.js', 'package.json', 'package-lock.json', 'netlify.toml', '.netlify/functions/manifest.json'];
export function buildHash(root) {
  const hash = createHash('sha256');
  for (const file of HASH_INPUTS.flatMap(input => files(root, input)).sort()) {
    let bytes = fs.readFileSync(path.join(root, file));
    if (file.replaceAll('\\', '/') === '.netlify/functions/manifest.json') {
      const { timestamp, ...metadata } = JSON.parse(bytes.toString('utf8'));
      bytes = Buffer.from(JSON.stringify(metadata));
    }
    hash.update(file.replaceAll('\\', '/') + '\0' + bytes.length + '\0'); hash.update(bytes);
  }
  return hash.digest('hex');
}
export function stageFunctionManifest(root, now = Date.now()) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'scratch/trip-functions/manifest.json'), 'utf8'));
  const bundleRoot = fs.realpathSync(path.join(root, 'scratch/trip-functions'));
  if (!Array.isArray(manifest.functions) || !manifest.functions.length) throw new Error('Prepared Function manifest required');
  for (const fn of manifest.functions) {
    if (fn.name === 'exec' || fn.invocationMode !== 'stream' || !/^[a-z][a-z-]*$/.test(fn.name) || fs.realpathSync(fn.path) !== path.join(bundleRoot, fn.name + '.zip')) throw new Error('Prepared Function metadata invalid');
  }
  const destination = path.join(root, '.netlify/functions');
  fs.mkdirSync(destination, { recursive: true });
  if (fs.realpathSync(destination) !== destination) throw new Error('Function cache must remain in this worktree');
  fs.writeFileSync(path.join(destination, 'manifest.json'), JSON.stringify({ ...manifest, timestamp: now }));
}
export function markFunctionBundles(root) {
  // Invocation mode is sent only on Function upload. A non-runtime ZIP marker
  // prevents reuse of an artifact previously uploaded with the wrong mode.
  const name = Buffer.from('__skill_compass_stream_deploy_v1__.json');
  for (const file of files(root, 'scratch/trip-functions').filter(file => file.endsWith('.zip'))) {
    const archive = fs.readFileSync(path.join(root, file));
    if (archive.includes(name)) throw new Error('Function marker already present; rebuild before prepare');
    let end = archive.length - 22;
    while (end >= Math.max(0, archive.length - 65557) && archive.readUInt32LE(end) !== 0x06054b50) end--;
    if (end < Math.max(0, archive.length - 65557)) throw new Error('Invalid Function ZIP');
    const offset = archive.readUInt32LE(end + 16), count = archive.readUInt16LE(end + 10);
    if (count >= 65534 || archive.readUInt32LE(end + 12) === 0xffffffff) throw new Error('ZIP64 unsupported');
    const content = Buffer.from(JSON.stringify({ ticket: 36, invocationMode: 'stream', function: path.basename(file, '.zip') }));
    const local = Buffer.alloc(30), central = Buffer.alloc(46), checksum = crc32(content);
    local.writeUInt32LE(0x04034b50); local.writeUInt16LE(20, 4); local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(content.length, 18); local.writeUInt32LE(content.length, 22); local.writeUInt16LE(name.length, 26);
    central.writeUInt32LE(0x02014b50); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(content.length, 20); central.writeUInt32LE(content.length, 24); central.writeUInt16LE(name.length, 28); central.writeUInt32LE(offset, 42);
    const addedLocal = Buffer.concat([local, name, content]), addedCentral = Buffer.concat([central, name]);
    const ending = Buffer.from(archive.subarray(end));
    ending.writeUInt16LE(count + 1, 8); ending.writeUInt16LE(count + 1, 10);
    ending.writeUInt32LE(end - offset + addedCentral.length, 12); ending.writeUInt32LE(offset + addedLocal.length, 16);
    const marked = Buffer.concat([archive.subarray(0, offset), addedLocal, archive.subarray(offset, end), addedCentral, ending]);
    zipContents(marked); // Fail closed on malformed output before persisting it.
    fs.writeFileSync(path.join(root, file), marked);
  }
}
export function tripFunctionNames(root) {
  return files(root, 'netlify/functions').filter(file => path.dirname(file).replaceAll('\\', '/') === 'netlify/functions' && file.endsWith('.mjs'))
    .map(file => path.basename(file, '.mjs')).filter(name => name !== 'exec').sort();
}
export function functionPackageFiles(root) {
  const inputs = ['netlify/functions', 'runtime', 'backend/src', 'local/stubs', 'assets/admin/admin-policy.mjs', 'data/ai', 'data/stream-thinking-questions.json', 'data/research/exams-after12.json', 'data/research/eligibility-rules.json', 'data/seed-responses.json',
    'ai-mode.js', 'catalog.js', 'bvm-offerings.js', 'scoring.js', 'submission.js', 'course-links.js', 'note-text.js', 'school-text.js', 'school-contract.js', 'school-plans.js', 'question-trees-data.js', 'stream-lists-data.js', 'package.json'];
  const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'));
  for (const [directory, pkg] of Object.entries(lock.packages)) {
    if (directory.startsWith('node_modules/') && !pkg.dev) inputs.push(directory);
  }
  return [...new Set(inputs.flatMap(input => files(root, input)))].filter(file => !/(^|[\\/])\.env(?:\.|$)/.test(file) && path.basename(file) !== 'exec.mjs').map(file => file.replaceAll('\\', '/')).sort();
}
export function requireGate(root, receipt) {
  if (!receipt || receipt.passed !== true) throw new Error('A passed eval:gate receipt is required');
  if (receipt.buildHash !== buildHash(root)) throw new Error('Gate build hash differs; prepare again');
}
const REQUIRED_KEY_NAMES = ['SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_ANON_KEY', 'GEMINI_API_KEY'];
// Optional second prepaid Gemini key (owner decision 2026-11-02): a secret, scanned, never required.
const OPTIONAL_KEY_NAMES = ['GEMINI_API_KEY_FALLBACK'];
const KEY_NAMES = [...REQUIRED_KEY_NAMES, ...OPTIONAL_KEY_NAMES];
export function functionEnvironment(credentials, aiMode) {
  deploymentOptions({ aiMode });
  if (credentials.SUPABASE_URL !== 'https://your-project-ref.supabase.co') throw new Error('Only the pinned DEV Supabase URL is allowed');
  const required = aiMode === 'ai' ? REQUIRED_KEY_NAMES : REQUIRED_KEY_NAMES.filter(key => key !== 'GEMINI_API_KEY');
  if (required.some(key => typeof credentials[key] !== 'string' || credentials[key].length < 8)) throw new Error('Missing required secret configuration');
  const optional = aiMode === 'ai' ? OPTIONAL_KEY_NAMES.filter(key => typeof credentials[key] === 'string' && credentials[key].length >= 8) : [];
  return Object.fromEntries(['SUPABASE_URL', ...required, ...optional].map(key => [key, credentials[key]]).concat([
    ['SUPABASE_ENV', 'DEV'], ['GEMINI_KEY_TIER', 'college_paid'], ['AI_MODE', aiMode], ['GEMINI_MODE', 'mock'], ['ENV', 'PROTOTYPE']
  ]));
}
export function scanBytes(bytes, credentials) {
  const secrets = KEY_NAMES.map(key => credentials[key]).filter(value => typeof value === 'string' && value.length >= 8);
  const needles = [...new Set(secrets.flatMap(value => [value, value.slice(0, 8)]))];
  return Number(needles.some(value => bytes.includes(Buffer.from(value))) || /AIza[\w-]|sb_secret_[\w-]/.test(bytes.toString('utf8')));
}
function zipContents(bytes) {
  // Scan compressed Function entries as well as raw bytes; never extract paths to disk.
  const entries = [];
  let end = bytes.length - 22;
  while (end >= Math.max(0, bytes.length - 65557) && bytes.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < Math.max(0, bytes.length - 65557)) throw new Error('Invalid Function archive');
  let offset = bytes.readUInt32LE(end + 16);
  const count = bytes.readUInt16LE(end + 10);
  for (let index = 0; index < count; index++) {
    if (bytes.readUInt32LE(offset) !== 0x02014b50) throw new Error('Invalid Function archive entry');
    const method = bytes.readUInt16LE(offset + 10), size = bytes.readUInt32LE(offset + 20);
    const local = bytes.readUInt32LE(offset + 42);
    const start = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
    const compressed = bytes.subarray(start, start + size);
    if (![0, 8].includes(method)) throw new Error('Unsupported Function archive compression');
    entries.push(method === 8 ? inflateRawSync(compressed, { maxOutputLength: 100 * 1024 * 1024 }) : compressed);
    offset += 46 + bytes.readUInt16LE(offset + 28) + bytes.readUInt16LE(offset + 30) + bytes.readUInt16LE(offset + 32);
  }
  return entries;
}
export function scanBundle(root, credentials) {
  const bundleFiles = ['dist', 'scratch/trip-functions'].flatMap(input => files(root, input));
  if (!bundleFiles.some(file => file.startsWith('dist')) || !bundleFiles.some(file => file.endsWith('.zip'))) throw new Error('Both built bundles are required');
  let hits = 0;
  for (const file of bundleFiles) {
    const bytes = fs.readFileSync(path.join(root, file));
    hits += scanBytes(bytes, credentials);
    if (file.endsWith('.zip')) for (const content of zipContents(bytes)) hits += scanBytes(content, credentials);
  }
  if (hits) throw new Error('Bundle secret scan failed; values and paths withheld');
  return { files: bundleFiles.length, keyOrPrefixHits: 0 };
}
function validateSite(site) {
  if (site.id !== DEMO_SITE_ID || site.name !== DEMO_SITE_NAME || !site.published_deploy?.id) throw new Error('Demo 2.0 identity or published rollback ID unavailable');
  return site.published_deploy.id;
}
export async function draftDeploy({ root, receipt, credentials, aiMode, aiDecision, site = DEMO_SITE_ID, netlify }) {
  deploymentOptions({ site, aiMode });
  requireGate(root, receipt);
  if (receipt.aiMode !== aiMode) throw new Error('Prepared AI mode differs; prepare again');
  if (aiMode === 'ai' && (!aiDecision || aiDecision.coordinatorIssue34 !== 'PASS' || aiDecision.buildHash !== receipt.buildHash)) throw new Error('AI draft requires coordinator issue #34 PASS on this build');
  const environment = functionEnvironment(credentials, aiMode);
  const scan = scanBundle(root, credentials);
  const previousPublishedDeployId = validateSite(await netlify.getSite(site));
  requireGate(root, receipt);
  const result = await netlify.draft({ site, environment });
  requireGate(root, receipt);
  const current = validateSite(await netlify.getSite(site));
  if (current !== previousPublishedDeployId) throw new Error('Published deploy changed during draft; stop');
  if (!/^[a-f0-9]{24}$/.test(result.deploy_id) || new URL(result.deploy_url).hostname !== `${result.deploy_id}--${DEMO_SITE_NAME}.netlify.app`) throw new Error('Unexpected draft deploy identity');
  return { siteId: site, deployId: result.deploy_id, url: result.deploy_url, buildHash: receipt.buildHash,
    aiMode, previousPublishedDeployId, publishedUnchanged: true, scan, createdAt: new Date().toISOString() };
}
export function requirePublishApproval(draft, approval) {
  if (!approval || ['siteId', 'deployId', 'buildHash', 'aiMode'].some(key => approval[key] !== draft[key]) ||
    typeof approval.ownerPhoneClickThrough !== 'string' || approval.ownerPhoneClickThrough.trim().length < 10 ||
    !['PASS', 'STOP'].includes(approval.coordinatorIssue34) || approval.recordedInHandoff !== 'handoffs/HANDOFF-28-demo-trip.md') throw new Error('Matching owner phone and coordinator approval record required');
  if (draft.aiMode === 'ai' && approval.coordinatorIssue34 !== 'PASS') throw new Error('AI requires issue #34 PASS');
}
export async function publishDraft({ draft, approval, netlify, recordRollback }) {
  deploymentOptions({ site: draft.siteId, aiMode: draft.aiMode, command: 'publish' });
  requirePublishApproval(draft, approval);
  const deploy = await netlify.getDeploy(draft.deployId);
  if (deploy.site_id !== DEMO_SITE_ID || deploy.state !== 'ready') throw new Error('Approved draft is not ready on Demo 2.0');
  const rollback = validateSite(await netlify.getSite(DEMO_SITE_ID));
  await recordRollback(rollback);
  await netlify.publish(draft.deployId);
  if (validateSite(await netlify.getSite(DEMO_SITE_ID)) !== draft.deployId) throw new Error('Publish verification failed; use recorded rollback');
}
function runNode(root, script, aiMode) {
  const result = spawnSync(process.execPath, [script], { cwd: root, env: { ...process.env, AI_MODE: aiMode }, encoding: 'utf8', timeout: 180000, maxBuffer: 16 * 1024 * 1024 });
  if (result.status !== 0) throw new Error('Offline build/gate failed; no deployment attempted');
  return result.stdout;
}
export function netlifyCli(root, cli) {
  const entry = fs.realpathSync(cli);
  const pkg = JSON.parse(fs.readFileSync(path.resolve(entry, '../../package.json'), 'utf8'));
  if (pkg.name !== 'netlify-cli' || pkg.version !== '27.12.0' || path.basename(entry) !== 'run.js') throw new Error('Reviewed Netlify CLI 27.12.0 entrypoint required');
  function invoke(args, json = true, mode = 'cli') {
    const result = spawnSync(process.execPath, [path.join(root, 'scripts/trip-netlify-worker.mjs')], {
      cwd: root, input: JSON.stringify({ cli: entry, args, mode, root, includedFiles: mode === 'build' ? functionPackageFiles(root) : undefined, functionNames: mode === 'build' ? tripFunctionNames(root) : undefined }), encoding: 'utf8', timeout: 240000, maxBuffer: 32 * 1024 * 1024,
      env: { ...process.env, NETLIFY_SITE_ID: DEMO_SITE_ID, NETLIFY_CLI_TELEMETRY_DISABLED: '1', NO_UPDATE_NOTIFIER: '1' }
    });
    // Never emit CLI stdout/stderr or thrown provider text: both may contain credentials.
    if (result.status !== 0) throw new Error('Netlify command failed; raw output withheld');
    if (!json) return;
    try { return JSON.parse(result.stdout); } catch { throw new Error('Netlify returned unexpected output; withheld'); }
  }
  return {
    build: () => invoke([], false, 'build'),
    getSite: site => invoke(['api', 'getSite', '--data', JSON.stringify({ site_id: site })]),
    getDeploy: id => invoke(['api', 'getDeploy', '--data', JSON.stringify({ deploy_id: id })]),
    draft: ({ site, environment }) => {
      // The CLI only reads invocation metadata from .netlify/functions/manifest.json,
      // and ignores cache entries older than two minutes. Refresh age, not bundle bytes.
      stageFunctionManifest(root);
      return invoke(['deploy', '--site', site, '--no-build', '--dir', 'dist', '--functions', 'scratch/trip-functions',
      '--json', '--message', 'HANDOFF-28 issue-36 ' + environment.AI_MODE + ' draft',
      ...Object.entries(environment).flatMap(([key, value]) => [KEY_NAMES.includes(key) ? '--secret-env' : '--env', `${key}=${value}`])]);
    },
    publish: id => invoke(['api', 'restoreSiteDeploy', '--data', JSON.stringify({ site_id: DEMO_SITE_ID, deploy_id: id })])
  };
}
function readJson(file) { return JSON.parse(fs.readFileSync(file, 'utf8')); }
function saveJson(file, value) { fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n'); }
function argumentsFrom(args) {
  const command = args.shift() || 'draft';
  const values = { command };
  const names = { '--site': 'site', '--ai-mode': 'aiMode', '--env-file': 'envFile', '--cli': 'cli', '--approval': 'approval' };
  while (args.length) {
    const name = names[args.shift()];
    if (!name || values[name] || !args[0] || args[0].startsWith('--')) throw new Error('Unknown, duplicate or missing argument');
    values[name] = args.shift();
  }
  return values;
}
export async function main(args = process.argv.slice(2)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const options = argumentsFrom([...args]);
  const { command, aiMode, site } = deploymentOptions(options);
  if (!options.envFile || !path.isAbsolute(options.envFile) || !options.cli) throw new Error('Explicit absolute --env-file and --cli required');
  const credentials = parseEnv(fs.readFileSync(options.envFile, 'utf8'));
  functionEnvironment(credentials, aiMode);
  const netlify = netlifyCli(root, options.cli);
  const scratch = path.join(root, 'scratch');
  fs.mkdirSync(scratch, { recursive: true });
  const receiptFile = path.join(scratch, 'trip-gate.json'), draftFile = path.join(scratch, 'trip-draft.json');
  if (command === 'prepare') {
    const bundle = path.join(scratch, 'trip-functions'), owner = path.join(scratch, 'trip-functions.owner');
    for (const relative of ['scratch', 'dist', 'scratch/trip-functions']) {
      if (fs.existsSync(path.join(root, relative)) && fs.realpathSync(path.join(root, relative)) !== path.join(root, relative)) throw new Error('Build directory must stay in this worktree');
    }
    if (fs.existsSync(bundle)) {
      if (!fs.existsSync(owner) || fs.readFileSync(owner, 'utf8') !== DEMO_SITE_ID) throw new Error('Function bundle ownership unproven');
      fs.rmSync(bundle, { recursive: true });
    }
    fs.writeFileSync(owner, DEMO_SITE_ID);
    runNode(root, 'scripts/build-dist.js', aiMode);
    netlify.build();
    // 2026-10-14 incident: an AI-on deploy shipped a fallback browser (dist/ai-mode-config.js). The cause is not proven;
    // another build of dist without AI_MODE (a test run or deploy-demo.mjs) is likely. Rebuild with the requested mode
    // here and refuse any bundle whose browser mode differs. See handoffs/reviews/fix-deploy-aimode.md.
    runNode(root, 'scripts/build-dist.js', aiMode);
    requireBrowserAiMode(root, aiMode);
    markFunctionBundles(root);
    stageFunctionManifest(root);
    const before = buildHash(root);
    // Run the literal npm command without secrets in its environment.
    const gate = spawnSync('npm', ['run', 'eval:gate'], { cwd: root, shell: true, encoding: 'utf8', timeout: 180000 });
    if (gate.status !== 0 || !/Gate: PASS/.test(gate.stdout) || before !== buildHash(root)) throw new Error('eval:gate failed or build changed');
    const scan = scanBundle(root, credentials);
    saveJson(receiptFile, { passed: true, aiMode, buildHash: before, scan, createdAt: new Date().toISOString() });
    fs.writeFileSync(path.join(root, 'handoffs/evidence/HANDOFF-28-issue-36-gate.txt'), gate.stdout + '\nBuild SHA-256: ' + before + '\nSecret scan: zero key/prefix hits\n');
    console.log('Prepared: eval:gate PASS; exact-build receipt saved; bundle scan zero hits.');
  } else if (command === 'draft') {
    const aiDecision = options.approval && readJson(options.approval);
    const result = await draftDeploy({ root, receipt: readJson(receiptFile), credentials, aiMode, aiDecision, site, netlify });
    saveJson(draftFile, result);
    saveJson(path.join(root, 'handoffs/evidence/HANDOFF-28-issue-36-deploy.txt'), result);
    console.log(JSON.stringify(result));
  } else {
    const draft = readJson(draftFile), approval = options.approval && readJson(options.approval);
    requirePublishApproval(draft, approval);
    const handoff = fs.readFileSync(path.join(root, approval.recordedInHandoff), 'utf8');
    if (!handoff.includes(approval.ownerPhoneClickThrough) || typeof approval.coordinatorRecord !== 'string' || approval.coordinatorRecord.length < 10 || !handoff.includes(approval.coordinatorRecord)) throw new Error('Phone and coordinator records must already be in HANDOFF-28');
    if (aiMode !== draft.aiMode) throw new Error('AI mode differs from approved draft');
    requireGate(root, readJson(receiptFile));
    scanBundle(root, credentials);
    const smoke = readJson(path.join(root, 'handoffs/evidence/HANDOFF-28-issue-36-smoke.txt'));
    if (smoke.passed !== true || smoke.url !== draft.url || smoke.buildHash !== draft.buildHash) throw new Error('Matching successful hosted smoke required');
    await publishDraft({ draft, approval, netlify, recordRollback: rollback => {
    fs.appendFileSync(path.join(root, 'INVENTORY.md'), `\n## HANDOFF-28 publish rollback\n- Demo 2.0 (${DEMO_SITE_ID}), DEMO, OWNER: PERSONAL — MIGRATE. Previous published deploy: ${rollback}.\n- Restore: netlify api restoreSiteDeploy --data '{"site_id":"${DEMO_SITE_ID}","deploy_id":"${rollback}"}'\n`);
    saveJson(path.join(root, 'handoffs/evidence/HANDOFF-28-issue-36-rollback.txt'), { siteId: DEMO_SITE_ID, previousPublishedDeployId: rollback, nextDeployId: draft.deployId });
    } });
    console.log('Approved draft published; rollback recorded in INVENTORY.md.');
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(() => { console.error('Guarded deploy refused or failed; no raw provider/secret output emitted. See operator checks.'); process.exitCode = 1; });
}
