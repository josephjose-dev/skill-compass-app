'use strict';
// 2026-10-14 incident: netlify build re-ran build-dist.js without AI_MODE and shipped a fallback browser to an AI-on deploy.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

test('the deploy guard refuses a bundle whose browser AI mode differs from the requested one', async () => {
  const { requireBrowserAiMode } = await import('../scripts/deploy-trip.mjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aimode-'));
  fs.mkdirSync(path.join(root, 'dist'));
  const write = (mode) => fs.writeFileSync(path.join(root, 'dist', 'ai-mode-config.js'), 'globalThis.SkillCompassConfig = ' + JSON.stringify({ aiMode: mode }) + ';\n');
  write('fallback');
  assert.throws(() => requireBrowserAiMode(root, 'ai'), /Built browser AI mode differs/);
  write('ai');
  assert.doesNotThrow(() => requireBrowserAiMode(root, 'ai'));
  assert.throws(() => requireBrowserAiMode(root, 'fallback'), /differs/);
  fs.rmSync(root, { recursive: true, force: true });
});
