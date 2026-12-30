/**
 * Makes the Chrome Web Store images in docs/store/images from the real Store build.
 *
 *   npm run build:store && node scripts/store/screenshots.mjs
 *
 * Chrome loads `.output/chrome-mv3-store` and opens https://x.com/home, which is answered with the
 * demo site's simulated timeline (made-up people and posts; nothing is fetched from X). What the
 * pictures show added or hidden is the extension doing it, and so are the theme colors, which the
 * simulated page reads from the extension's own theme variables. The mock's right column is left out
 * to make room for the panel. Sizes are the Store's: 1280 x 800 screenshots and a 440 x 280 promo
 * tile. CHROME_PATH as in the smoke tests.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const EXT = path.join(ROOT, '.output/chrome-mv3-store');
const OUT = path.join(ROOT, 'docs/store/images');
const CHROME =
  process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const { name } = JSON.parse(fs.readFileSync(path.join(EXT, 'manifest.json'), 'utf8'));
const demo = (file) => fs.readFileSync(path.join(ROOT, 'demo-site', file), 'utf8');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
fs.mkdirSync(OUT, { recursive: true });

/** The demo page draws its own Save buttons and applies its own looks: the extension does here. */
function without(text, part) {
  if (!text.includes(part)) throw new Error(`The demo timeline changed; not found: ${part}`);
  return text.replace(part, '');
}
const slot = /^.*data-bx-slot="save".*\n/m;
if (!slot.test(demo('mock/timeline.js'))) throw new Error('The demo timeline has no save slot.');
const files = {
  '/home': [
    'text/html',
    without(demo('mock/timeline.html'), ' data-bx-route="home" data-bx-layout="wide"')
      // Dark as X's Lights out is, and as wide as Chrome's own side panel would leave it.
      .replace('<body>', '<body style="background-color: rgb(0, 0, 0); padding-right: 400px">')
      .replace(/<link rel="(preconnect|stylesheet)" href="https:[^>]*>/g, '')
      .replace('</head>', '<style>aside[data-testid] { display: none !important }</style></head>')
      .replace('<script src="../engine/better-x-engine.js"></script>', '')
      .replace('href="timeline.css"', 'href="/timeline.css"')
      .replace('src="timeline.js"', 'src="/timeline.js"'),
  ],
  '/timeline.css': ['text/css', demo('mock/timeline.css')],
  '/timeline.js': [
    'text/javascript',
    demo('mock/timeline.js')
      .replace(slot, '')
      .replace("closest('.bx-control')", "closest('bx-none')"),
  ],
};

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  pipe: true,
  enableExtensions: [EXT],
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'bx-shots-')),
  args: ['--hide-scrollbars', ...(process.getuid?.() === 0 ? ['--no-sandbox'] : [])],
  defaultViewport: { width: 1280, height: 800 },
});
try {
  const target = await browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'),
  );
  const worker = await target.worker();
  const extension = new URL(target.url()).host;
  const configure = (settings) =>
    worker.evaluate((s) => chrome.storage.local.set({ 'bx.settings': s }), settings);

  const page = await browser.newPage();
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol === 'chrome-extension:') return request.continue();
    const file = url.host === 'x.com' && files[url.pathname];
    return file
      ? request.respond({ status: 200, contentType: file[0], body: file[1] })
      : request.respond({ status: 204, body: '' });
  });
  await page.goto('https://x.com/home');
  await page.waitForSelector('.bx-control');

  // Save four posts the way a person does.
  for (const index of [0, 2, 4, 6]) {
    const control = (await page.$$('article .bx-control'))[index];
    await control.evaluate((node) => node.scrollIntoView({ block: 'center' }));
    await control.click();
    await sleep(500);
    await page.keyboard.press('Escape');
  }
  await page.evaluate(() => scrollTo(0, 0));

  // The panel page, framed on X as the overlay does it.
  const panelFrame = async () => {
    for (let i = 0; i < 50; i++) {
      const frame = page.frames().find((f) => f.url().includes(`${extension}/sidepanel.html`));
      if (frame && (await frame.$('#library-tab'))) return frame;
      await sleep(100);
    }
    throw new Error('The overlay did not open.');
  };
  const show = async (tab) => {
    const frame = await panelFrame();
    await frame.click(`#${tab}-tab`);
    await frame.evaluate(() => document.activeElement?.blur());
    await page.mouse.move(5, 795);
    await sleep(700);
    return frame;
  };
  const shoot = (file) => page.screenshot({ path: path.join(OUT, file) });

  const preset = { features: {}, values: {} };
  await configure({ theme: 'dark', ...preset });
  await sleep(300);
  await worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    await chrome.tabs.sendMessage(tab.id, { type: 'bx.toggleOverlay' });
  });

  await show('library');
  await shoot('1-library.png');

  const customize = await show('customize');
  await customize.evaluate(() => {
    const clean = [...document.querySelectorAll('button')].find((b) => /^Clean/.test(b.innerText));
    clean.click();
  });
  await show('customize');
  await shoot('2-customize.png');

  const stored = async () =>
    (await worker.evaluate(() => chrome.storage.local.get('bx.settings')))['bx.settings'];
  for (const [file, theme] of [
    ['3-themes.png', 'dracula'],
    ['4-themes-forest.png', 'forest'],
  ]) {
    const now = await stored();
    await configure({ ...now, xTheme: { ...now.xTheme, active: theme, matchPanel: true } });
    await show('themes');
    await shoot(file);
  }

  const tile = await browser.newPage();
  await tile.setViewport({ width: 440, height: 280 });
  const icon = fs.readFileSync(path.join(EXT, 'icons/icon-128.png')).toString('base64');
  await tile.setContent(`<style>
    body { margin: 0; height: 280px; display: grid; place-content: center; justify-items: center;
      gap: 14px; background: #0f1419; color: #fff; text-align: center;
      font: 500 17px/1.35 Inter, "Segoe UI", "Liberation Sans", Arial, sans-serif; }
    img { width: 84px; height: 84px; }
    b { font-size: 36px; letter-spacing: -0.02em; line-height: 1; }
    span { color: #aab4bd; }
  </style><img src="data:image/png;base64,${icon}"><b>${name}</b>
  <span>Customize and organize your X</span>`);
  await tile.screenshot({ path: path.join(OUT, 'promo-440x280.png') });
  console.log(`Wrote ${fs.readdirSync(OUT).join(', ')} for "${name}"`);
} finally {
  await browser.close();
}
