// scripts/doctor.js — prints what an agent session should be able to rely on in this repo.
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const rows = [];
const add = (ok, what, hint) => rows.push({ ok, what, hint });
const exists = (p) => fs.existsSync(path.join(root, p));
const sh = (cmd) => { try { return execSync(cmd, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (e) { return ''; } };

add(Number(process.versions.node.split('.')[0]) >= 22, `Node ${process.versions.node}`, 'Node 22 or newer is needed for node:sqlite');
add(sh('git config core.hooksPath') === '.githooks', 'pre-push hook enabled', 'run: npm install (the prepare script sets core.hooksPath)');
add(exists('.codex/config.toml'), 'Codex project config (.codex/config.toml)', 'restore it; Codex defaults to Sol medium from here');
add(exists('.claude/settings.json') && exists('.claude/agents/compass-coordinator.md'), 'Claude project config and agents', 'restore .claude/settings.json and .claude/agents/');
add(exists('GLOSSARY.md') && exists('docs/SKILL-ROUTING.md'), 'GLOSSARY.md and docs/SKILL-ROUTING.md', 'both are required by the routine');

const skillsDir = path.join(root, '.claude', 'skills');
const auto = [];
for (const n of fs.readdirSync(skillsDir)) {
  const f = path.join(skillsDir, n, 'SKILL.md');
  if (n.startsWith('_') || !fs.existsSync(f)) continue;
  const front = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n').split('\n---')[0];
  if (!/^disable-model-invocation:\s*true\s*$/m.test(front)) auto.push(n);
}
add(true, `auto-loaded skills (${auto.length}): ${auto.join(', ')}`, '');
add(exists('../BVM/knowledge/bvm-college.json'), 'BVM knowledge base (../BVM/knowledge/bvm-college.json)',
  'optional: Compass runs from data/bvm-college.snapshot.json; needed only for npm run sync:kb');

// The primary working tree is the first entry of `git worktree list`. If this session is
// inside it while `main` lives in another worktree, commits here would miss the real main.
const norm = (p) => path.resolve(p).split(path.sep).join('/').toLowerCase();
const trees = [];
for (const line of sh('git worktree list --porcelain').split(String.fromCharCode(10))) {
  const text = line.trim();
  if (text.startsWith('worktree ')) trees.push({ dir: text.slice('worktree '.length), branch: null });
  else if (text.startsWith('branch refs/heads/') && trees.length) trees[trees.length - 1].branch = text.slice('branch refs/heads/'.length);
}
const primary = trees[0];
const mainTree = trees.find((t) => t.branch === 'main');
const inStalePrimary = primary && mainTree && norm(primary.dir) === norm(root) && norm(mainTree.dir) !== norm(root);
add(!inStalePrimary, 'this folder is where main lives (or a ticket worktree)',
  `stale checkout: real main is ${mainTree && mainTree.dir}. Work, commit and push there, not here.`);

const dirty = sh('git status --porcelain -- CLAUDE.md AGENTS.md');
add(!dirty, 'CLAUDE.md and AGENTS.md have no uncommitted edits', 'another session may be editing them; commit or coordinate before pushing');

let bad = 0;
for (const r of rows) {
  console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.what}${r.ok || !r.hint ? '' : '\n       -> ' + r.hint}`);
  if (!r.ok && !/optional/.test(r.hint)) bad++;
}
console.log('\nStart each session by reading AGENTS.md or CLAUDE.md, then the handoff and its "Skills to run".');
process.exit(bad ? 1 : 0);
