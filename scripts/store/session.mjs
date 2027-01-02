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

export const launchPlain = (viewport, flags = []) =>
  puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    pipe: true,
    // Many large layers at once: without the room for them, Chrome leaves pieces out.
    args: [
      '--hide-scrollbars',
      '--font-render-hinting=none',
      '--force-gpu-mem-available-mb=3000',
      ...flags,
      ...SANDBOX,
    ],
    defaultViewport: viewport,
  });

/** The made-up posts' photos and portraits, by the address X's own would have. */
const IMAGES = Object.fromEntries(
  ['photos', 'avatars'].flatMap((folder) =>
    fs.readdirSync(path.join(ROOT, 'demo-site/mock', folder)).map((file) => [
      `/${folder === 'photos' ? 'media' : 'profile_images'}/bx${path.parse(file).name}`,
      {
        type: file.endsWith('.svg') ? 'image/svg+xml' : 'image/jpeg',
        body: fs.readFileSync(path.join(ROOT, 'demo-site/mock', folder, file)),
      },
    ]),
  ),
);

/** Stands in for pbs.twimg.com, which Chrome is told to look for here. */
async function mediaServer(dir) {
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
      const image = IMAGES[request.url.split('?')[0]];
      response.writeHead(image ? 200 : 404, {
        'content-type': image?.type ?? 'text/plain',
        'content-length': image?.body.length ?? 0,
        'access-control-allow-origin': '*',
      });
      response.end(request.method === 'HEAD' ? undefined : image?.body);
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
  const real = (text) =>
    text
      .replace(
        /src="photos\/' \+ name \+ '\.jpg"/,
        `src="https://pbs.twimg.com/media/bx' + name + '?format=jpg&name=medium"`,
      )
      .replace(
        /avatars\/(' \+ p\.face \+ '|\w+)\.svg/g,
        'https://pbs.twimg.com/profile_images/bx$1',
      );
  return {
    '/home': ['text/html', real(html)],
    // Its own looks for the extension's parts would get in the way of the real ones.
    '/timeline.css': [
      'text/css',
      demo('mock/timeline.css')
        .replaceAll("[role='group'] button", "[aria-label='Post actions'] button:not(.bx-control)")
        .replaceAll("[role='group']", "[aria-label='Post actions']")
        .replace(/^\.bx-.*$/gm, ''),
    ],
    '/timeline.js': ['text/javascript', real(js)],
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
  const server = await mediaServer(dir);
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
    const image = url.host === 'pbs.twimg.com' && IMAGES[url.pathname];
    if (image) return request.respond({ status: 200, contentType: image.type, body: image.body });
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
