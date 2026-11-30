// Local rendered landing seam in both deployment modes; no live calls.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
async function run() {
  const server = http.createServer((req, res) => {
    const file = path.join(root, 'dist', req.url === '/' ? 'index.html' : req.url);
    if (!file.startsWith(path.join(root, 'dist') + path.sep) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' })[path.extname(file)] || 'application/octet-stream');
    res.end(fs.readFileSync(file));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  let external = 0, errors = 0;
  try {
    for (const aiMode of ['fallback', 'ai']) {
      execFileSync(process.execPath, ['scripts/build-dist.js'], { cwd: root, env: { ...process.env, AI_MODE: aiMode }, stdio: 'ignore' });
      for (const width of [390, 1280]) {
        const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
        page.on('pageerror', () => errors++);
        await page.route('**/*', route => { if (new URL(route.request().url()).origin === origin) return route.continue(); external++; return route.abort(); });
        await page.goto(origin);
        await page.getByRole('heading', { name: 'How it works', exact: true }).waitFor();
        const start = page.getByRole('button', { name: 'Start', exact: true });
        assert.equal(await start.count(), 1);
        const text = await page.locator('.landing-privacy').innerText();
        assert.equal(text.includes('An AI helps write your questions and your note.'), aiMode === 'ai');
        assert.doesNotMatch(await page.locator('main').innerText(), /demo/i);
        assert.equal(await start.evaluate(el => !!(document.querySelector('.landing-privacy').compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)), true);
        assert.equal(await start.evaluate(el => getComputedStyle(el).position), 'static');
        const box = await start.boundingBox(); assert.ok(box.width >= 44 && box.height >= 44);
        await page.keyboard.press('Tab');
        assert.equal(await start.evaluate(el => el === document.activeElement), true);
        assert.equal(await start.evaluate(el => getComputedStyle(el).outlineStyle), 'solid');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.addScriptTag({ path: path.join(root, 'tests/axe.min.js') });
        assert.deepEqual(await page.evaluate(async () => (await axe.run()).violations), []);
        await page.screenshot({ path: path.join(root, 'handoffs/evidence/HANDOFF-28-issue-36-fix-landing-' + aiMode + '-' + width + '.png'), fullPage: true });
        console.log(aiMode + ' ' + width + ': one bottom Start; keyboard/focus/44px; correct disclosure; axe 0');
        await page.close();
      }
    }
    assert.equal(external, 0); assert.equal(errors, 0);
    console.log('PASS: third-party requests 0; browser errors 0; both prepared modes render correctly.');
  } finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
