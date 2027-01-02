/**
 * The real Store build in Chrome, on a simulated timeline, for the store images and the video.
 *
 * Chrome loads `.output/chrome-mv3-store` and opens https://x.com/home, which is answered with the
 * demo site's timeline (made-up people and posts). Pictures come from a small server on this
 * computer that stands in for pbs.twimg.com, so saving and downloading really happen and nothing
 * is fetched from X. What is added, hidden, saved or recolored is the extension doing it; the
 * simulated page reads its theme colors from the extension's own theme variables.
 *
 * CHROME_PATH as in the smoke tests. Needs openssl for the local server's certificate.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { closeWelcome } from '../smoke/edition.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const EXT = path.join(ROOT, '.output/chrome-mv3-store');
export const CHROME =
  process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const SANDBOX = process.getuid?.() === 0 ? ['--no-sandbox'] : [];
const demo = (file) => fs.readFileSync(path.join(ROOT, 'demo-site', file), 'utf8');

export const launchPlain = (viewport) =>
  puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    pipe: true,
    // Many large layers at once: without the room for them, Chrome leaves pieces out.
    args: [
      '--hide-scrollbars',
      '--font-render-hinting=none',
      '--force-gpu-mem-available-mb=3000',
      ...SANDBOX,
    ],
    defaultViewport: viewport,
  });

/** The made-up posts' photos, drawn here. */
const PHOTOS = {
  harbor: `<linearGradient id="s" x2="0" y2="1"><stop stop-color="#ffc27a"/><stop offset=".45" stop-color="#f0805f"/><stop offset=".8" stop-color="#7d4d86"/></linearGradient>
    <linearGradient id="w" x2="0" y2="1"><stop stop-color="#8a5485"/><stop offset=".3" stop-color="#3b3d6b"/><stop offset="1" stop-color="#16213f"/></linearGradient>
    <rect width="1600" height="900" fill="url(#s)"/><circle cx="1090" cy="505" r="82" fill="#ffe3a6"/><circle cx="1090" cy="505" r="170" fill="#ffe3a6" opacity=".16"/>
    <path d="M0 520 210 430 390 500 610 400 830 505 1010 470 1600 540V600H0Z" fill="#6b4379" opacity=".75"/><path d="M0 575 300 520 700 570 1200 545 1600 580V640H0Z" fill="#4a3566"/>
    <rect y="592" width="1600" height="308" fill="url(#w)"/>
    <g fill="#ffd79a">${[610, 640, 672, 706, 745, 790, 842].map((y, i) => `<rect x="${1040 - i * 13 + (i % 2) * 18}" y="${y}" width="${100 + i * 15}" height="${5 + i}" rx="4" opacity="${0.85 - i * 0.1}"/>`).join('')}</g>
    <g fill="#14182e"><path d="M250 662h230l-34 52H288Z"/><rect x="352" y="470" width="7" height="194"/><path d="M364 482v160h104Z" fill="#f6ead8"/><path d="M348 505v137h-70Z" fill="#e9d6c0"/><path d="M610 640h120l-18 28h-84Z"/><rect x="664" y="545" width="4" height="96"/><path d="M671 552v78h52Z" fill="#e9d6c0"/></g>`,
  ridge: `<linearGradient id="s" x2="0" y2="1"><stop stop-color="#9fd0e8"/><stop offset="1" stop-color="#f4efe2"/></linearGradient><rect width="1600" height="900" fill="url(#s)"/>
    <circle cx="420" cy="230" r="66" fill="#fffaf0"/><path d="M0 560 260 330 430 470 690 210 980 520 1180 370 1600 600V900H0Z" fill="#86a9b8"/><path d="M690 210 590 310l70 30 40-28 60 34 38-30Z" fill="#fff"/>
    <path d="M0 660 300 540 620 650 960 520 1300 660 1600 580V900H0Z" fill="#4d7b7a"/><path d="M0 780 420 690 900 780 1600 700V900H0Z" fill="#2c5450"/>
    <g fill="#1c3b38">${[90, 170, 235, 330, 1180, 1270, 1345, 1440, 1525].map((x, i) => `<path d="M${x} ${700 + (i % 3) * 22}l46 128h-92Z"/>`).join('')}</g>`,
};
async function drawPhotos() {
  const browser = await launchPlain({ width: 1600, height: 900 });
  const page = await browser.newPage();
  const files = {};
  for (const [name, body] of Object.entries(PHOTOS)) {
    await page.setContent(
      `<style>body{margin:0}svg{display:block}</style><svg width="1600" height="900" viewBox="0 0 1600 900">${body}</svg>`,
    );
    files[name] = Buffer.from(await page.screenshot({ type: 'jpeg', quality: 92 }));
  }
  await browser.close();
  return files;
}

/** Stands in for pbs.twimg.com, which Chrome is told to look for here. */
async function mediaServer(photos, dir) {
  const [key, cert] = ['key.pem', 'cert.pem'].map((name) => path.join(dir, name));
  execFileSync(
    'openssl',
    `req -x509 -newkey rsa:2048 -nodes -keyout ${key} -out ${cert} -days 2 -subj /CN=pbs.twimg.com`.split(
      ' ',
    ),
    { stdio: 'ignore' },
  );
  const server = https.createServer(
    { key: fs.readFileSync(key), cert: fs.readFileSync(cert) },
    (request, response) => {
      const name = /\/media\/bx([a-z]+)/.exec(request.url)?.[1];
      const file = name && photos[name];
      response.writeHead(file ? 200 : 404, {
        'content-type': 'image/jpeg',
        'content-length': file ? file.length : 0,
        'access-control-allow-origin': '*',
      });
      response.end(request.method === 'HEAD' ? undefined : file);
    },
  );
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return server;
}

/** Replaces `part`, and says so if the demo timeline no longer has it. */
function swap(text, part, by) {
  if (part instanceof RegExp ? !part.test(text) : !text.includes(part))
    throw new Error(`The demo timeline changed; not found: ${part}`);
  return text.replace(part, () => by);
}
const photoHtml = (name, alt) =>
  `<div class="media"><a href="/photo/1"><div data-testid="tweetPhoto" class="photo" style="overflow:hidden"><img alt="${alt}" src="https://pbs.twimg.com/media/bx${name}?format=jpg&name=medium" style="display:block;width:100%"></div></a></div>`;

function pageFiles({ aside, style }) {
  let html = swap(demo('mock/timeline.html'), ' data-bx-route="home" data-bx-layout="wide"', '');
  // Dark, as X's Lights out is.
  html = swap(html, '<body>', '<body style="background-color: rgb(0, 0, 0)">')
    .replace(/<link rel="(preconnect|stylesheet)" href="https:[^>]*>/g, '')
    .replace('<script src="../engine/better-x-engine.js"></script>', '')
    .replace('href="timeline.css"', 'href="/timeline.css"')
    .replace('src="timeline.js"', 'src="/timeline.js"')
    .replace(
      '</head>',
      `<style>${aside ? '' : 'aside[data-testid]{display:none!important}'}.dm-drawer{display:none!important}${style}</style></head>`,
    );
  // The demo page draws its own Save buttons; here the extension does.
  let js = swap(demo('mock/timeline.js'), /^.*data-bx-slot="save".*\n/m, '');
  js = swap(js, "closest('.bx-control')", "closest('bx-none')");
  js = swap(
    js,
    /media: '<div class="media" aria-labelledby.*',\n/,
    `media: ${JSON.stringify(photoHtml('harbor', 'A harbor at sunrise'))},\n`,
  );
  js = swap(
    js,
    "  var html = '';",
    `  POSTS.push({
    id: idAt('2026-11-17T07:20:00Z', 8), name: 'Tomas Berg', handle: 'tomasberg', hue: 150,
    html: '<span>Four hours up. The fog cleared for exactly one photo.</span>',
    media: ${JSON.stringify(photoHtml('ridge', 'A mountain ridge above a forest'))},
    counts: ['31', '128', '1.8K', '39K', '260'],
  });
  var html = '';`,
  );
  return {
    '/home': ['text/html', html],
    // Its own looks for the extension's parts would get in the way of the real ones.
    '/timeline.css': [
      'text/css',
      demo('mock/timeline.css')
        .replaceAll("[role='group'] button", "[aria-label='Post actions'] button:not(.bx-control)")
        .replaceAll("[role='group']", "[aria-label='Post actions']")
        .replace(/^\.bx-.*$/gm, ''),
    ],
    '/timeline.js': ['text/javascript', js],
  };
}

/** Opens the timeline and the panel page, and hands back what the scripts drive them with. */
export async function openSession({
  width = 1280,
  height = 800,
  scale = 1,
  aside = true,
  style = '',
} = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bx-store-'));
  const downloads = path.join(dir, 'downloads');
  const photos = await drawPhotos();
  const server = await mediaServer(photos, dir);
  const files = pageFiles({ aside, style });
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    pipe: true,
    enableExtensions: [EXT],
    userDataDir: path.join(dir, 'profile'),
    args: [
      '--hide-scrollbars',
      '--font-render-hinting=none',
      '--no-proxy-server',
      '--ignore-certificate-errors',
      `--host-resolver-rules=MAP pbs.twimg.com 127.0.0.1:${server.address().port}, MAP * ~NOTFOUND`,
      ...SANDBOX,
    ],
    defaultViewport: { width, height, deviceScaleFactor: scale },
  });
  const client = await browser.target().createCDPSession();
  await client.send('Browser.setDownloadBehavior', {
    behavior: 'allow',
    downloadPath: downloads,
    eventsEnabled: true,
  });
  const target = await browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'),
  );
  await closeWelcome(browser, EXT);
  const worker = await target.worker();
  const id = new URL(target.url()).host;
  const newPage = async () => {
    const page = await browser.newPage();
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
    return page;
  };

  const page = await newPage();
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol === 'chrome-extension:') return request.continue();
    // Chrome doesn't let a public page load from this computer, so the page's photos come from here.
    const photo = photos[/^\/media\/bx([a-z]+)/.exec(url.pathname)?.[1]];
    if (photo) return request.respond({ status: 200, contentType: 'image/jpeg', body: photo });
    const file = url.host === 'x.com' && files[url.pathname];
    return file
      ? request.respond({ status: 200, contentType: file[0], body: file[1] })
      : request.respond({ status: 204, body: '' });
  });
  await page.goto('https://x.com/home');
  await page.waitForSelector('.bx-control');

  return {
    page,
    worker,
    newPage,
    downloads,
    settings: async () =>
      (await worker.evaluate(() => chrome.storage.local.get('bx.settings')))['bx.settings'],
    configure: (settings) =>
      worker.evaluate((s) => chrome.storage.local.set({ 'bx.settings': s }), settings),
    /** The extension's own panel page, as Chrome's side panel shows it. */
    panel: async (panelHeight = height) => {
      const panel = await newPage();
      await panel.setViewport({ width: 400, height: panelHeight, deviceScaleFactor: scale });
      await panel.goto(`chrome-extension://${id}/sidepanel.html`);
      await panel.waitForSelector('#library-tab');
      return panel;
    },
    /** Clicks a post's save icon, as a person would. */
    save: async (author, { keepMenu = false } = {}) => {
      await page.bringToFront();
      const control = await page.evaluateHandle(
        (name) =>
          [...document.querySelectorAll('article')]
            .find((a) => a.querySelector('.name').textContent === name)
            .querySelector('.bx-control'),
        author,
      );
      await control.evaluate((node) => node.scrollIntoView({ block: 'center' }));
      await control.click();
      await sleep(600);
      if (!keepMenu) await page.keyboard.press('Escape');
      return control;
    },
    close: async () => {
      await browser.close();
      server.close();
    },
  };
}
