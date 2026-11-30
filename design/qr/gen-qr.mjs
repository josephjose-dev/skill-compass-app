// Builds the Skill Compass school-demo QR poster (SVG inside HTML) and renders it to PNG.
// Usage:
//   node gen-qr.mjs                       -> writes skill-compass-qr.html and skill-compass-qr.png here
//   node gen-qr.mjs --nologo <out.png>    -> verification only: same QR without the centre logo
// No network access: every asset is read from disk and embedded.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = 'C:/Users/HP/Desktop/UNI/projects/compass-merge';
const HERE = dirname(fileURLToPath(import.meta.url));
const URL_TARGET = 'https://bvm-skill-compass-demo-2-0.netlify.app';
const TEXT = 'Scan to find the course that fits you';
const NAVY = '#172b38';
const PAGE_W = 1080;
const PAGE_H = 1350;
const QUIET = 4;          // quiet zone in modules
const QR_TARGET_PX = 780; // approximate rendered QR width incl. quiet zone
const LOGO_FRACTION = 0.18; // white square side as a fraction of QR width (must stay <= 0.20)

const args = process.argv.slice(2);
const noLogo = args.includes('--nologo');
const nologoOut = noLogo ? args[args.indexOf('--nologo') + 1] : null;

// ---- 1. QR matrix from the vendored library -------------------------------
const { default: qrcode } = await import(pathToFileURL(`${REPO}/assets/admin/qrcode-2.0.4.mjs`).href);
const qr = qrcode(0, 'H'); // 0 = smallest version that fits; H = ~30% codeword recovery
qr.addData(URL_TARGET, 'Byte');
qr.make();
const N = qr.getModuleCount();
const version = (N - 17) / 4;
const T = N + QUIET * 2;           // total modules incl. quiet zone
const modulePx = Math.floor(QR_TARGET_PX / T);
const qrPx = modulePx * T;

let d = '';
for (let r = 0; r < N; r++) {
  let c = 0;
  while (c < N) {
    if (qr.isDark(r, c)) {
      let run = 1;
      while (c + run < N && qr.isDark(r, c + run)) run++;
      d += `M${c + QUIET} ${r + QUIET}h${run}v1h-${run}z`;
      c += run;
    } else c++;
  }
}

// ---- 2. Centre logo on a white rounded square -----------------------------
const logoBytes = readFileSync(`${REPO}/assets/brand/bvm-logo.png`);
const logoW0 = logoBytes.readUInt32BE(16);
const logoH0 = logoBytes.readUInt32BE(20);
const logoB64 = logoBytes.toString('base64');
const sqModules = Math.round((LOGO_FRACTION * T)); // square side in modules
const sqPx = sqModules * modulePx;
const sqStart = (T - sqModules) / 2;               // module units, centred
const logoBoxW = sqModules * 0.78;                 // logo width in module units
const logoBoxH = logoBoxW * (logoH0 / logoW0);
const logoX = T / 2 - logoBoxW / 2;
const logoY = T / 2 - logoBoxH / 2;
const overlay = noLogo ? '' : `
    <rect x="${sqStart}" y="${sqStart}" width="${sqModules}" height="${sqModules}" rx="${(sqModules * 0.18).toFixed(3)}" fill="#ffffff"/>
    <image href="data:image/png;base64,${logoB64}" x="${logoX.toFixed(3)}" y="${logoY.toFixed(3)}" width="${logoBoxW.toFixed(3)}" height="${logoBoxH.toFixed(3)}" preserveAspectRatio="xMidYMid meet"/>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${T} ${T}" width="${qrPx}" height="${qrPx}" role="img" aria-label="QR code linking to ${URL_TARGET}">
    <rect x="0" y="0" width="${T}" height="${T}" fill="#ffffff"/>
    <path d="${d}" fill="#000000" shape-rendering="crispEdges"/>${overlay}
  </svg>`;

// ---- 3. Jost font (embedded) ----------------------------------------------
const fontB64 = readFileSync(`${REPO}/assets/fonts/jost-var.woff2`).toString('base64');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${PAGE_W}">
<title>Skill Compass QR</title>
<style>
  @font-face {
    font-family: "Jost";
    src: url(data:font/woff2;base64,${fontB64}) format("woff2");
    font-weight: 100 900;
    font-style: normal;
    font-display: block;
  }
  html, body { margin: 0; padding: 0; background: #ffffff; }
  body {
    width: ${PAGE_W}px;
    height: ${PAGE_H}px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    font-family: "Jost", system-ui, sans-serif;
    color: ${NAVY};
  }
  svg { display: block; }
  p {
    margin: 56px 0 0;
    width: 880px;
    text-align: center;
    font-size: 64px;
    font-weight: 500;
    line-height: 1.2;
    text-wrap: balance;
    color: ${NAVY};
  }
</style>
</head>
<body>
  ${svg}
  <p>${TEXT}</p>
</body>
</html>
`;

const htmlPath = noLogo ? join(dirname(nologoOut), 'nologo-verify.html') : join(HERE, 'skill-compass-qr.html');
const pngPath = noLogo ? nologoOut : join(HERE, 'skill-compass-qr.png');
writeFileSync(htmlPath, html, 'utf8');

// ---- 4. Render to PNG with Playwright (local install only) ----------------
const { chromium } = await import(pathToFileURL(`${REPO}/node_modules/playwright/index.mjs`).href);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: PAGE_W, height: PAGE_H }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const fontOk = await page.evaluate(() => document.fonts.check('64px "Jost"'));
  await page.screenshot({ path: pngPath, clip: { x: 0, y: 0, width: PAGE_W, height: PAGE_H } });
  console.log(JSON.stringify({ url: URL_TARGET, ecc: 'H', version, modules: N, totalModulesWithQuietZone: T, modulePx, qrPx, logoSquarePx: sqPx, logoSquareFractionOfQrWidth: +(sqModules / T).toFixed(3), jostLoaded: fontOk, pngPath, htmlPath }, null, 2));
} finally {
  await browser.close();
}
