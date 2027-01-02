/**
 * Makes the promo video from the real Store build. Needs ffmpeg.
 *
 *   npm run build:store
 *   node scripts/store/video/render.mjs frames 2.5 9 12   single frames at those seconds, in .output/video
 *   node scripts/store/video/render.mjs video             docs/store/video/better-xtension-promo.mp4 and its thumbnail
 *
 * REUSE=1 uses the last filming (.output/video/film) again. ONLY=13,14 renders just those seconds
 * again, and ONLY=none just the sound and the thumbnail. The song is docs/store/video/music.mp3, or
 * MUSIC=. CHROME_PATH as in the smoke tests.
 */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchPlain, ROOT } from '../session.mjs';
import { capture } from './capture.mjs';
import { music } from './music.mjs';
import { sound } from './sound.mjs';

const WORK = path.join(ROOT, '.output/video');
const FILM = path.join(WORK, 'film');
const OUT = path.join(ROOT, 'docs/store/video');
const SONG = process.env.MUSIC ?? path.join(OUT, 'music.mp3');
const [FPS, SECONDS] = [30, 30];
/** WebGL without a graphics card, and pictures from disk allowed into it. */
const FLAGS = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  '--allow-file-access-from-files',
];
const [mode = 'video', ...times] = process.argv.slice(2);
if (mode === 'video' && !fs.existsSync(SONG)) throw new Error(`No song at ${SONG}. See music.mjs.`);

const film =
  process.env.REUSE && fs.existsSync(path.join(FILM, 'film.json'))
    ? JSON.parse(fs.readFileSync(path.join(FILM, 'film.json'), 'utf8'))
    : await capture(FILM);

async function open() {
  const browser = await launchPlain({ width: 1920, height: 1080 }, FLAGS);
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error('page error:', error));
  page.on('console', (message) => message.type() === 'error' && console.error(message.text()));
  await page.evaluateOnNewDocument(
    (data, url) => Object.assign(window, { FILM: data, FILM_URL: url }),
    film,
    `${pathToFileURL(FILM)}/`,
  );
  await page.goto(String(pathToFileURL(path.join(ROOT, 'scripts/store/video/stage.html'))));
  await page.waitForSelector('body[data-ready]', { timeout: 60_000 });
  return { browser, page };
}
const finished = (child) =>
  new Promise((resolve, reject) =>
    child.on('close', (code) => (code ? reject(new Error(`ffmpeg ${code}`)) : resolve())),
  );

/** One second of the film, piped straight into a lossless file. The studio does its own motion blur. */
async function second(page, index) {
  const args = ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'png', '-framerate', `${FPS}`];
  const file = path.join(WORK, `second-${index}.mkv`);
  const child = spawn('ffmpeg', [...args, '-i', '-', '-pix_fmt', 'gbrp', '-c:v', 'ffv1', file], {
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  const done = finished(child);
  const session = await page.createCDPSession();
  for (let i = 0; i < FPS; i++) {
    await page.evaluate((t) => window.render(t), index + i / FPS);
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
    Array.from({ length: Math.min(todo.length, Math.max(1, os.cpus().length - 1)) }, async () => {
      const { browser, page } = await open();
      for (let i; (i = todo.shift()) !== undefined;) await second(page, i);
      await browser.close();
    }),
  );
  const { browser, page } = await open();
  const cue = await page.evaluate(() => window.cues());
  await page.evaluate(() => window.thumbnail());
  const still = path.join(WORK, 'thumbnail.png');
  await page.screenshot({ path: still });
  await browser.close();
  const small = ['-vf', 'scale=1280:720:flags=lanczos', path.join(OUT, 'youtube-thumbnail.png')];
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', still, ...small], { stdio: 'inherit' });
  fs.writeFileSync(path.join(WORK, 'sound.wav'), sound(cue, SECONDS, music(SONG, SECONDS)));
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
