/**
 * Makes the Chrome Web Store images in docs/store/images from the real Store build.
 *
 *   npm run build:store && node scripts/store/screenshots.mjs
 *
 * The pictures inside them are photographed by video/capture.mjs: the real extension on a simulated
 * timeline, where everyone but the developer is made up. Sizes are the Store's: five 1280 x 800
 * screenshots, a 440 x 280 small tile and a 1400 x 560 marquee tile. REUSE=1 uses the last
 * photographs again.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { EXT, launchPlain, ROOT } from './session.mjs';
import { capture } from './video/capture.mjs';

const FILM = path.join(ROOT, '.output/store-images');
const OUT = path.join(ROOT, 'docs/store/images');
const cached = path.join(FILM, 'film.json');
const film =
  process.env.REUSE && fs.existsSync(cached)
    ? JSON.parse(fs.readFileSync(cached, 'utf8'))
    : await capture(FILM);
const { name } = JSON.parse(fs.readFileSync(path.join(EXT, 'manifest.json'), 'utf8'));
const [first, second] = name.split(' ');

const [INK, PAPER, BLUE] = ['#0b0f14', '#dfe7ee', '#1d9bf0'];
const theme = (id) => film.themes.find((one) => one.id === id);
const url = (file) => String(pathToFileURL(path.join(FILM, file)));
const sheetOf = (id) => film.sheets.find((sheet) => sheet.id === id).file;

/** A picture as a card with a little thickness, `w` wide, cut to `crop` (in the picture's pixels). */
function card(
  shot,
  { x, y, w, h, crop = { x: 0, y: 0, width: shot.w }, edge = '#1c2127', style = '', inside = '' },
) {
  const k = w / crop.width;
  const deep = Array.from({ length: 9 }, (_, i) => `0 ${i + 1}px 0 ${edge}`).join(',');
  return `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;border-radius:18px;box-shadow:${deep},0 34px 60px rgba(0,0,0,.28);${style}">
    <div style="position:absolute;inset:0;border-radius:18px;overflow:hidden"><img src="${url(shot.file)}" style="position:absolute;left:${-crop.x * k}px;top:${-crop.y * k}px;width:${shot.w * k}px"></div>${inside}</div>`;
}
const words = (html, { x, y, size, color = INK, style = '' }) =>
  `<div class="big" style="left:${x}px;top:${y}px;font-size:${size}px;color:${color};${style}">${html}</div>`;
const small = (html, { x, y, size = 25, color = INK, style = '' }) =>
  `<div class="small" style="left:${x}px;top:${y}px;font-size:${size}px;color:${color};${style}">${html}</div>`;
const mark = (size, color) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" style="display:block;overflow:visible"><g stroke="${color}" stroke-width="1.8" stroke-linejoin="round" fill="none"><path d="M13 21.740a2 2 0 0 1-2 0L2.500 16.870a1 1 0 0 1 0-1.740L11 10.260a2 2 0 0 1 2 0l8.500 4.870a1 1 0 0 1 0 1.740Z"/><path fill="${color}" d="M13 13.740a2 2 0 0 1-2 0L2.500 8.870a1 1 0 0 1 0-1.740L11 2.260a2 2 0 0 1 2 0l8.500 4.870a1 1 0 0 1 0 1.740Z"/></g></svg>`;
/** Pages in several themes, stacked and seen from above, as in the video. */
function stack(ids, { x, y, w, gap }) {
  const h = (w * 800) / 1130;
  return `<div style="position:absolute;left:${x}px;top:${y}px;perspective:4000px"><div style="transform-style:preserve-3d;transform:rotateX(56deg) rotateZ(42deg)">${ids
    .map((id, i) => {
      const edge = theme(id)?.raised ?? '#1c2127';
      const deep = Array.from({ length: 7 }, (_, n) => `${n + 1}px ${n + 1}px 0 ${edge}`).join(',');
      return `<img src="${url(sheetOf(id))}" style="position:absolute;left:${-w / 2}px;top:${-h / 2}px;width:${w}px;height:${h}px;border-radius:16px;box-shadow:${deep};transform:translateZ(${i * gap}px)">`;
    })
    .join('')}</div></div>`;
}

const PAGE = { w: 1130, h: 800 };
/** The middle and right columns, which is where most of the junk is. */
const HALF = { x: 0, y: 0, width: 1130 };
const k = 588 / HALF.width;
const tags = Object.entries(film.junk)
  .map(([text, box]) => {
    const [left, top] = [(box.x - HALF.x) * k, (box.y - HALF.y) * k];
    return `<div style="position:absolute;left:${left - 3}px;top:${top - 2}px;width:${box.width * k + 6}px;height:${Math.min(box.height * k, 420 - top) + 4}px;border:3px solid #ff4d5e;border-radius:9px"></div>
      <div class="tag" style="${text === 'Ad' || text === 'Upsell' ? `left:${left + box.width * k - (text === 'Ad' ? 42 : 76)}px;top:${top - 12}px` : `left:${left + (text === 'Who to follow' ? 26 : 70)}px;top:${top - (text === 'Who to follow' ? 16 : -1)}px`}">${text}</div>`;
  })
  .join('');

const slices = ['dim', 'nord', 'dracula', 'gruvbox', 'solarized', 'forest', 'ember'];
const themed = slices
  .map((id, i) => {
    const [from, to, lean] = [(i / slices.length) * 1110, ((i + 1) / slices.length) * 1110, 60];
    const left = i ? [from + lean, from - lean] : [-9, -9];
    const right = i < slices.length - 1 ? [to + lean, to - lean] : [1200, 1200];
    return `<img src="${url(sheetOf(id))}" style="position:absolute;left:0;top:0;width:1110px;clip-path:polygon(${left[0]}px 0,${right[0]}px 0,${right[1]}px 100%,${left[1]}px 100%)">`;
  })
  .join('');

const images = {
  '1-make-x-yours': [
    1280,
    800,
    BLUE,
    words('Make X yours.', { x: 56, y: 40, size: 118, color: '#fff' }) +
      small('Hide what you don’t use. Recolor the rest. Keep the posts you like.', {
        x: 62,
        y: 172,
        color: '#fff',
        size: 28,
      }) +
      card({ ...PAGE, file: sheetOf('off') }, { x: 56, y: 248, w: 860, h: 640 }) +
      card(film.customize, { x: 842, y: 214, w: 382, h: 660, style: 'transform:rotate(1.5deg)' }),
  ],
  '2-clean-in-one-click': [
    1280,
    800,
    PAPER,
    words('One click. Junk gone.', { x: 56, y: 40, size: 108 }) +
      small('<b>Clean</b> hides ads, Grok, upsells and suggested accounts. Undo any time.', {
        x: 60,
        y: 164,
        size: 27,
      }) +
      small('<b>Before</b>', { x: 44, y: 236, size: 27 }) +
      small('<b>After</b>', { x: 658, y: 236, size: 27, color: '#0b6fb5' }) +
      card({ ...film.before }, { x: 40, y: 286, w: 588, h: 416, crop: HALF, inside: tags }) +
      card({ ...PAGE, file: sheetOf('off') }, { x: 652, y: 286, w: 588, h: 416, crop: HALF }) +
      small('A simulated timeline. Posts, people and ads are for demonstration.', {
        x: 44,
        y: 744,
        size: 18,
        color: '#4d5b68',
      }),
  ],
  '3-twelve-themes': [
    1280,
    800,
    theme('gruvbox').accent,
    words('Twelve themes.', { x: 56, y: 40, size: 118 }) +
      small('From Dim to Ember. Or pick your own colors.', { x: 62, y: 172, size: 28 }) +
      `<div style="position:absolute;left:85px;top:276px;width:1110px;height:700px;border-radius:20px;overflow:hidden;box-shadow:0 30px 60px rgba(0,0,0,.3)">${themed}</div>` +
      slices
        .map(
          (id, i) =>
            `<div class="chip" style="left:${85 + ((i + 0.5) / slices.length) * 1110 + 48 - (i === slices.length - 1 ? 14 : 0) - (i === 0 ? 8 : 0)}px;background:${theme(id).accent};color:${theme(id).bg}">${theme(id).title.replace(' Dark', '')}</div>`,
        )
        .join(''),
  ],
  '4-save-and-find': [
    1280,
    800,
    theme('ember').accent,
    words('Save it.<br>Actually<br>find it again.', { x: 56, y: 52, size: 104 }) +
      small(
        'Your own library, with search, collections,<br>tags and private notes. It stays in your browser.',
        { x: 60, y: 392, size: 27 },
      ) +
      card(
        film.pieces.saved.find((one) => one.name === 'nullboy'),
        { x: 56, y: 556, w: 690, h: 142, edge: '#33231d', style: 'transform:rotate(-2deg)' },
      ) +
      card(film.library.at(-1), {
        x: 806,
        y: 46,
        w: 418,
        h: 820,
        edge: '#33231d',
        style: 'transform:rotate(1.2deg)',
      }),
  ],
  '5-download-media': [
    1280,
    800,
    INK,
    words('Download<br>the photo,<br>GIF or video.', { x: 56, y: 76, size: 88, color: '#fff' }) +
      small('At the best quality available.<br>Nothing downloads unless you click.', {
        x: 60,
        y: 372,
        size: 26,
        color: '#a9b7c4',
      }) +
      `<div style="position:absolute;left:60px;top:512px">${['No account', 'No ads', 'No tracking'].map((text) => `<div class="fact">${mark(34, BLUE)}<span>${text}</span></div>`).join('')}</div>` +
      card(film['photo-saved'], {
        x: 596,
        y: 142,
        w: 728,
        h: 515,
        edge: '#33231d',
        style: 'transform:rotate(-2.5deg)',
      }),
  ],
  'promo-440x280': [
    440,
    280,
    BLUE,
    `<div style="position:absolute;left:28px;top:30px">${mark(62, '#fff')}</div>` +
      words(`${first}<br><span style="font-weight:400">${second}</span>`, {
        x: 26,
        y: 130,
        size: 57,
        color: '#fff',
        style: 'line-height:.9',
      }) +
      stack(['off', 'nord', 'gruvbox', 'forest', 'ember'], { x: 336, y: 166, w: 158, gap: 16 }),
  ],
  'marquee-1400x560': [
    1400,
    560,
    BLUE,
    `<div style="position:absolute;left:72px;top:64px;display:flex;align-items:center;gap:20px">${mark(62, '#fff')}<div class="big" style="position:static;font-size:52px;color:#fff">${first} <span style="font-weight:400">${second}</span></div></div>` +
      words('Your X,<br>your way.', { x: 66, y: 182, size: 156, color: '#fff' }) +
      stack(['off', 'dim', 'nord', 'dracula', 'gruvbox', 'solarized', 'forest', 'ember'], {
        x: 1040,
        y: 372,
        w: 480,
        gap: 32,
      }),
  ],
};

fs.mkdirSync(OUT, { recursive: true });
const browser = await launchPlain({ width: 1280, height: 800 });
try {
  const page = await browser.newPage();
  const html = path.join(FILM, 'image.html');
  const font = pathToFileURL(path.join(ROOT, 'scripts/store/video/font/bricolage-grotesque.woff2'));
  for (const [file, [width, height, floor, body]] of Object.entries(images)) {
    await page.setViewport({ width, height });
    fs.writeFileSync(
      html,
      `<!doctype html><meta charset="utf-8"><style>
      @font-face { font-family: Bricolage; src: url(${font}); font-weight: 200 800; }
      body { margin: 0; width: ${width}px; height: ${height}px; overflow: hidden; position: relative; background: ${floor}; font-family: Bricolage; }
      .big { position: absolute; font-weight: 800; letter-spacing: -.045em; line-height: .96; white-space: nowrap; }
      .small { position: absolute; font-weight: 500; letter-spacing: -.012em; line-height: 1.32; white-space: nowrap; }
      .tag { position: absolute; padding: 2px 9px 4px; border-radius: 7px; background: #ff4d5e; color: #fff; font-weight: 700; font-size: 17px; white-space: nowrap; }
      .chip { position: absolute; top: 254px; transform: translateX(-50%); padding: 7px 16px 9px; border-radius: 12px; font-weight: 700; font-size: 21px; white-space: nowrap; box-shadow: 0 6px 18px rgba(0,0,0,.4); }
      .fact { display: flex; align-items: center; gap: 16px; margin-bottom: 18px; color: #fff; font-size: 32px; font-weight: 700; letter-spacing: -.02em; }
      </style>${body}`,
    );
    await page.goto(String(pathToFileURL(html)));
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((image) => image.decode()));
    });
    await page.screenshot({ path: path.join(OUT, `${file}.png`) });
  }
  console.log(`Wrote ${Object.keys(images).join(', ')} for "${name}"`);
} finally {
  await browser.close();
}
