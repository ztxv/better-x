/**
 * Real-Chrome check of the question the Chrome Web Store edition asks first: on a fresh install
 * the welcome page asks, and until the person agrees nothing is added to X and the panel shows the
 * question instead of the library. Agreeing starts an X tab that is already open, without a
 * refresh, and is remembered.
 *
 *   node scripts/smoke/consent.mjs .output/chrome-mv3-store     (CHROME_PATH as in run.mjs)
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { page as fixture } from './fixture.mjs';

const EXT = path.resolve(process.argv[2] ?? '.output/chrome-mv3-store');
const SHOTS = process.env.SHOTS;
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : `: ${detail}`}`);
  if (!ok) failed++;
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const browser = await puppeteer.launch({
  executablePath:
    process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  pipe: true,
  enableExtensions: [EXT],
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'bx-consent-')),
  args: process.getuid?.() === 0 ? ['--no-sandbox'] : [],
  defaultViewport: { width: 1280, height: 900 },
});
const target = await browser.waitForTarget(
  (t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'),
);
const worker = await target.worker();
const id = new URL(target.url()).host;
const welcome = await (
  await browser.waitForTarget((t) => t.url().endsWith('/welcome.html'), { timeout: 10000 })
).page();
const errors = [];
const watch = (page) => page.on('pageerror', (error) => errors.push(String(error)));
watch(welcome);
await welcome.waitForSelector('#ask:not([hidden]) button');
const asked = await welcome.$eval('#ask', (n) => n.innerText);
check(
  'the welcome page says what is handled and where it stays, before the steps',
  /Posts you save[\s\S]*stays in this browser[\s\S]*Agree and start/.test(asked) &&
    (await welcome.$eval('#start', (n) => n.hidden)),
  asked,
);
if (SHOTS) await welcome.screenshot({ path: path.join(SHOTS, 'consent-welcome.png') });

// A theme and a setting already stored: neither may show before the answer.
await worker.evaluate(() =>
  chrome.storage.local.set({
    'bx.settings': {
      version: 8,
      features: { 'cleanup.hideGrok': true },
      xTheme: { active: 'dim' },
    },
  }),
);
const openX = async () => {
  const page = await browser.newPage();
  watch(page);
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    const url = request.url();
    if (url === 'https://x.com/home')
      return request.respond({ status: 200, contentType: 'text/html', body: fixture('dark') });
    if (/^https?:/.test(url)) return request.respond({ status: 204, body: '' });
    return request.continue();
  });
  await page.goto('https://x.com/home');
  await sleep(1200);
  return page;
};
/** What the extension has left on a page: elements, and attributes on `<html>`. */
const traces = (page) =>
  page.evaluate(() => [
    ...[...document.querySelectorAll('.bx-control, [id^="bx-"]:not(#bx-app), [class^="bx-"]')].map(
      (node) => node.outerHTML.slice(0, 120),
    ),
    ...document.documentElement.getAttributeNames().filter((name) => name.startsWith('data-bx')),
  ]);
const x = await openX();
const left = await traces(x);
check('nothing is added to X before the answer', left.length === 0, left.join(' '));

const panel = await browser.newPage();
watch(panel);
await panel.setViewport({ width: 400, height: 800 });
await panel.goto(`chrome-extension://${id}/sidepanel.html`);
await panel.waitForSelector('.consent-agree');
check('the panel asks too, and shows nothing else', !(await panel.$('.section-tabs')));
check(
  'the question fits the panel and the popup',
  await panel.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
);
if (SHOTS) await panel.screenshot({ path: path.join(SHOTS, 'consent-panel.png') });

await panel.click('.consent-agree');
await panel.waitForSelector('.section-tabs', { timeout: 5000 });
check('agreeing opens the panel', true);
await x.bringToFront();
const started = await x
  .waitForFunction(() => document.querySelectorAll('.bx-control').length > 0, { timeout: 8000 })
  .then(() => true)
  .catch(() => false);
check('the open X tab starts without a refresh', started);
check('the theme paints', !!(await x.$('#bx-theme')));
check(
  'the welcome page moves on to the steps',
  await welcome.evaluate(
    () => document.getElementById('ask').hidden && !document.getElementById('start').hidden,
  ),
);
if (SHOTS) {
  await welcome.bringToFront();
  await welcome.screenshot({ path: path.join(SHOTS, 'consent-steps.png') });
}

await panel.bringToFront();
await panel.reload();
await panel.waitForSelector('.section-tabs');
check('the answer is remembered', !(await panel.$('.consent')));
check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
console.log(failed ? `${failed} failed` : 'All passed');
process.exit(failed ? 1 : 0);
