/**
 * Makes the promo video from the real Store build. Needs ffmpeg.
 *
 *   npm run build:store
 *   node scripts/store/video/render.mjs frames 2.5 9 12   single frames at those seconds, in .output/video
 *   node scripts/store/video/render.mjs video             docs/store/video/better-xtension-promo.mp4 and its thumbnail
 *
 * REUSE=1 uses the last filming (.output/video/film) again. ONLY=13,14 renders just those seconds
 * again, and ONLY=none just the sound and the thumbnail. CHROME_PATH as in the smoke tests.
 */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchPlain, ROOT } from '../session.mjs';
import { capture } from './capture.mjs';
import { sound } from './sound.mjs';

const WORK = path.join(ROOT, '.output/video');
const FILM = path.join(WORK, 'film');
const OUT = path.join(ROOT, 'docs/store/video');
const [FPS, SECONDS] = [30, 30];
/** A frame averages this many moments over half its time (motion blur); more where things fly. */
const samples = (second) => ([7, 8, 9, 10].includes(second) ? 16 : 8);
const [mode = 'video', ...times] = process.argv.slice(2);

const film =
  process.env.REUSE && fs.existsSync(path.join(FILM, 'film.json'))
    ? JSON.parse(fs.readFileSync(path.join(FILM, 'film.json'), 'utf8'))
    : await capture(FILM);

async function open() {
  const browser = await launchPlain({ width: 1920, height: 1080 });
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error('page error:', error));
  page.on('console', (message) => message.type() === 'error' && console.error(message.text()));
  await page.evaluateOnNewDocument(
    (data, url) => Object.assign(window, { FILM: data, FILM_URL: url }),
    film,
    `${pathToFileURL(FILM)}/`,
  );
  await page.goto(String(pathToFileURL(path.join(ROOT, 'scripts/store/video/stage.html'))));
  await page.waitForSelector('#stage[data-ready]', { timeout: 60_000 });
  return { browser, page };
}
const finished = (child) =>
  new Promise((resolve, reject) =>
    child.on('close', (code) => (code ? reject(new Error(`ffmpeg ${code}`)) : resolve())),
  );

/** One second of the video, piped straight into a lossless file. */
async function second(page, index) {
  const SAMPLES = samples(index);
  const child = spawn(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-c:v',
      'png',
      '-framerate',
      `${FPS * SAMPLES}`,
      '-i',
      '-',
      '-vf',
      `format=gbrp,tmix=frames=${SAMPLES},select='eq(mod(n\\,${SAMPLES})\\,${SAMPLES - 1})',setpts=N/${FPS}/TB`,
      '-r',
      `${FPS}`,
      '-c:v',
      'ffv1',
      path.join(WORK, `second-${index}.mkv`),
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  const done = finished(child);
  const session = await page.createCDPSession();
  for (let i = 0; i < FPS * SAMPLES; i++) {
    const time = index + (Math.floor(i / SAMPLES) + (i % SAMPLES) / SAMPLES / 2) / FPS;
    await page.evaluate((t) => window.render(t), time);
    const { data } = await session.send('Page.captureScreenshot', {
      format: 'png',
      optimizeForSpeed: true,
    });
    if (!child.stdin.write(Buffer.from(data, 'base64')))
      await new Promise((resolve) => child.stdin.once('drain', resolve));
  }
  child.stdin.end();
  await done;
  await session.detach();
}

if (mode === 'frames') {
  const { browser, page } = await open();
  for (const time of times) {
    await page.evaluate((t) => window.render(t), Number(time));
    await page.screenshot({ path: path.join(WORK, `frame-${time}.png`) });
  }
  await browser.close();
} else {
  fs.mkdirSync(OUT, { recursive: true });
  const { ONLY } = process.env;
  const todo =
    ONLY === undefined
      ? Array.from({ length: SECONDS }, (_, i) => i)
      : ONLY.split(',')
          .filter((x) => /^\d+$/.test(x))
          .map(Number);
  await Promise.all(
    Array.from({ length: Math.min(todo.length, os.cpus().length) }, async () => {
      const { browser, page } = await open();
      for (let i; (i = todo.shift()) !== undefined;) await second(page, i);
      await browser.close();
    }),
  );
  const { browser, page } = await open();
  const cue = await page.evaluate(() => window.cues());
  await page.setViewport({ width: 1280, height: 720 });
  await page.evaluate(() => window.thumbnail());
  await page.screenshot({ path: path.join(OUT, 'youtube-thumbnail.png') });
  await browser.close();
  fs.writeFileSync(path.join(WORK, 'sound.wav'), sound(cue, SECONDS));
  fs.writeFileSync(
    path.join(WORK, 'list.txt'),
    Array.from({ length: SECONDS }, (_, i) => `file 'second-${i}.mkv'`).join('\n'),
  );
  execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-f',
      'concat',
      '-i',
      path.join(WORK, 'list.txt'),
      '-i',
      path.join(WORK, 'sound.wav'),
      '-vf',
      'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-crf',
      '17',
      '-profile:v',
      'high',
      '-r',
      `${FPS}`,
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-af',
      'loudnorm=I=-15:TP=-1.5:LRA=11',
      '-ar',
      '48000',
      '-c:a',
      'aac',
      '-b:a',
      '256k',
      '-t',
      `${SECONDS}`,
      '-movflags',
      '+faststart',
      path.join(OUT, 'better-xtension-promo.mp4'),
    ],
    { stdio: 'inherit' },
  );
  console.log('Wrote', fs.readdirSync(OUT).join(', '));
}
