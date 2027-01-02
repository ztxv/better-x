/**
 * The film as one function of time: render(t) draws the frame at t seconds.
 *
 * It reads as one sentence. Your X. No ads, no upsells, no strangers, no Grok: just posts. In your
 * colors. With the good ones kept. Each part is one shot, and a shot is a function of its own
 * progress that says where the camera, the slabs and the lights are; studio.js photographs it.
 *
 * window.FILM is what the real extension showed (capture.mjs); nothing here redraws its interface.
 */
/* global FILM, FILM_URL, Studio */
const { V, M, linear } = Studio;
const clamp = (x) => Math.min(1, Math.max(0, x));
const seg = (t, from, to) => clamp((t - from) / (to - from));
const mix = (a, b, p) => (Array.isArray(a) ? a.map((x, i) => mix(x, b[i], p)) : a + (b - a) * p);
const soft = (p) => p * p * p * (p * (6 * p - 15) + 10);
const out = (p) => 1 - (1 - p) ** 4;
const inn = (p) => p ** 3;
/** A camera move that never quite starts or stops, so cuts land on motion. */
const glide = (p) => mix(p, soft(p), 0.62);

const BEAT = 0.6; // 100 beats a minute
/** When things happen, in beats. sound.mjs reads this too. */
const CUE = {
  rim: 0,
  on: 4,
  title: 8,
  junk: [10, 11.25, 12.5, 13.75],
  posts: 15,
  color: 18,
  wipe: Array.from({ length: 12 }, (_, i) => 18.5 + i * 0.45),
  apart: 24.25,
  shut: 29.25,
  save: 30,
  saved: 31,
  download: 32.75,
  library: 34,
  type: [35, 35.25, 35.5, 35.75, 36, 36.25],
  facts: [40, 41.25, 42.5],
  icon: 44,
  name: 45,
  line: 46,
  end: 50,
};
const BLUE = '#1d9bf0';
const GLOW = { graphite: '#9fb0c0', solarized: '#2aa198', rosepine: '#ebbcba' };
const ORDER = [
  'graphite',
  'dim',
  'midnight',
  'tokyo',
  'nord',
  'solarized',
  'forest',
  'mocha',
  'rosepine',
  'dracula',
  'gruvbox',
  'ember',
];

let camera; // the studio
const art = {}; // textures, by file name
const shape = {};
const accent = {};

/* ------------------------------------------------------------------ words */
const lines = [];
/** A line whose words come into focus one after another. Times are in beats. */
function say(text, from, to, { top, left, size = 150, kind = '', step = 0.13 } = {}) {
  const el = document.createElement('div');
  el.className = `line ${left === undefined ? 'center' : ''} ${kind}`;
  el.style.cssText = `top:${top}px;${left === undefined ? '' : `left:${left}px;`}font-size:${size}px`;
  el.innerHTML = text
    .split('|')
    .map((row) =>
      row
        .split(' ')
        .map((word) => `<span>${word}</span>`)
        .join('<span> </span>'),
    )
    .join('<br>');
  document.getElementById('words').append(el);
  const words = [...el.querySelectorAll('span')].filter((span) => span.textContent.trim());
  lines.push((beat) => {
    const shown = beat >= from && beat < to;
    el.style.display = shown ? 'block' : 'none';
    if (!shown) return;
    const leave = soft(seg(beat, to - 0.4, to));
    el.style.transform = `scale(${1 + 0.012 * seg(beat, from, to)})`;
    words.forEach((word, i) => {
      const p = out(seg(beat, from + i * step, from + i * step + 1.1));
      word.style.opacity = clamp(p * 1.15) * (1 - leave);
      word.style.filter = p < 0.995 || leave ? `blur(${(1 - p) * 16 + leave * 10}px)` : '';
      word.style.transform = `translateY(${(1 - p) * 0.28 - leave * 0.06}em)`;
    });
  });
}

/* ------------------------------------------------------------------ the set */
const SCREEN = { w: 11.3, h: 7.06 };
const CROP = [0, 0, 1, 706 / 800];
const FLOOR = { y: -SCREEN.h / 2 - 0.19, blur: 0.05 };
const row = {};
const load = (file) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(file));
    image.src = file.startsWith('data:') ? file : FILM_URL + file;
  });
function canvasOf(w, h, draw) {
  const el = document.createElement('canvas');
  [el.width, el.height] = [w, h];
  draw(el.getContext('2d'));
  return el;
}
const glyph = (body) =>
  load(
    `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 24 24">${body}</svg>`)}`,
  );

async function setup() {
  camera = Studio.studio(document.getElementById('film'));
  const keep = async (key, file) => (art[key] = camera.texture(await load(file)));
  const big = { off: 1, ember: 1 };
  await Promise.all([
    keep('before', FILM.before.file),
    ...FILM.sheets.map(async ({ id, file }) => {
      const image = await load(file);
      // The stack shows each sheet small; only the two seen close up need every pixel.
      art[id] = camera.texture(
        big[id]
          ? image
          : canvasOf(2260, 1600, (g) => {
              g.imageSmoothingQuality = 'high';
              g.drawImage(image, 0, 0, 2260, 1600);
            }),
      );
    }),
    ...FILM.library.map(({ file }, i) => keep(`library${i}`, file)),
    keep('saved', FILM['photo-saved'].file),
    keep('downloaded', FILM['photo-downloaded'].file),
  ]);
  for (const { id, accent: color } of FILM.themes) accent[id] = linear(GLOW[id] ?? color);
  accent.off = linear(BLUE);

  shape.display = camera.makeSlab({ ...SCREEN, radius: 0.2, bezel: 0.09, deep: 0.2, bevel: 0.07 });
  shape.sheet = camera.makeSlab({ ...SCREEN, radius: 0.24, bezel: 0, deep: 0.05, bevel: 0.022 });
  shape.panel = camera.makeSlab({ w: 4, h: 8, radius: 0.3, bezel: 0, deep: 0.1, bevel: 0.04 });

  // The feed, top to bottom. "Who to follow" is four pieces of page and one thing to lose.
  const piece = Object.fromEntries(FILM.pieces.before.map((one) => [one.name, one]));
  const module = ['Who to follow', 'River Chen', 'Noor Haddad', 'Show more'];
  const feed = [
    ['Lena Fischer'],
    ['Priya Raman'],
    ['Nimbus Notes', 0],
    ['Mika Sato'],
    ['Get verified', 1],
    ['Ada Okafor'],
    [module, 2],
    ['Sam Reyes'],
    ['Jordan Vale', 3],
    ['Tomas Berg'],
    ['Priya Raman'],
  ];
  row.list = [];
  let y = 0;
  for (const [names, junk = -1] of feed) {
    const parts = [names].flat().map((name) => piece[name]);
    const h = parts.reduce((sum, part) => sum + part.h, 0);
    const images = await Promise.all(parts.map((part) => load(part.file)));
    const source = canvasOf(1794, Math.round(h * 3), (g) => {
      let top = 0;
      images.forEach((image, i) => {
        g.drawImage(image, 0, Math.round(top * 3), 1794, Math.round(parts[i].h * 3));
        top += parts[i].h;
      });
    });
    const H = h / 100;
    row.list.push({
      junk,
      h: H,
      y: y - H / 2,
      tex: camera.texture(source),
      shape: camera.makeSlab({ w: 5.98, h: H, radius: 0.17, deep: 0.09, bevel: 0.03 }),
    });
    y -= H + 0.16;
  }
  const ada = piece['Ada Okafor'];
  row.ada = {
    h: ada.h / 100,
    save: [(ada.save.x - 299) / 100, (ada.h / 2 - ada.save.y) / 100],
    shape: row.list[5].shape,
    tex: row.list[5].tex,
  };
  const button = FILM['photo-saved'].button;
  row.ada.button = [(button.x - 299) / 100, (ada.h / 2 - button.y) / 100];

  shape.icon = camera.makeSlab({ w: 3.3, h: 3.3, radius: 0.78, bezel: 0, deep: 0.42, bevel: 0.1 });
  art.icon = camera.texture(
    canvasOf(1024, 1024, (g) => {
      const fill = g.createLinearGradient(260, 0, 760, 1024);
      fill.addColorStop(0, '#47b6ff');
      fill.addColorStop(0.78, '#0c74d8');
      g.fillStyle = fill;
      g.fillRect(0, 0, 1024, 1024);
    }),
  );
  art.top = camera.texture(
    await glyph(
      '<path fill="#fff" d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/>',
    ),
    true,
  );
  art.base = camera.texture(
    await glyph(
      '<path fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="m6.08 9.500-3.500 1.600a1 1 0 0 0 0 1.810l8.600 3.910a2 2 0 0 0 1.650 0l8.580-3.900a1 1 0 0 0 0-1.830l-3.500-1.590"/>',
    ),
    true,
  );

  say('Your X.', 8.1, 10, { top: 78, size: 170 });
  ['No ads.', 'No upsells.', 'No strangers.', 'No Grok.'].forEach((text, i) =>
    say(text, CUE.junk[i] + 0.05, CUE.junk[i] + 1.3, { top: 462, left: 130, size: 134 }),
  );
  say('Just posts.', 15.15, 18, { top: 452, left: 130, size: 164 });
  say('In your colors.', 18.3, 23.9, { top: 62 });
  say('Twelve themes.', 24.9, 29.5, { top: 62 });
  say('Save it.', 30.3, 32.4, { top: 452, left: 130 });
  say('Keep the photo.', 32.6, 34, { top: 452, left: 130, size: 120 });
  say('And actually|find it again.', 36.9, 39.9, { top: 392, left: 130, size: 140 });
  ['No account.', 'No tracking.', 'Free.'].forEach((text, i) =>
    say(text, CUE.facts[i], CUE.facts[i] + 1.3, { top: 448, size: 176 }),
  );
  say('Better Xtension', 45, 50.5, { top: 690, size: 132, step: 0.2 });
  say('Your X, your way.', 46, 50.5, { top: 852, size: 50, kind: 'small' });
  say('An independent project, not affiliated with X Corp.', 46.6, 50.5, {
    top: 1004,
    size: 22,
    kind: 'small',
    step: 0.02,
  });
}

/* ------------------------------------------------------------------ light */
const behind = (color, strength, at = [0, 0, -0.5], grow = 1) => ({
  model: M.place(at),
  size: [13 * grow, 10 * grow],
  color: V.mul(color, strength),
  box: [5.3, 3.1, 0.6, 1.25 * grow],
});
const onFloor = (color, strength) => ({
  model: M.place([0, FLOOR.y - 0.02, 0.6], [-90, 0, 0]),
  size: [14, 7],
  color: V.mul(color, strength),
  box: [4.6, 0.2, 0.1, 1.3],
});

/* ------------------------------------------------------------------ the shots, in beats */
const SHOTS = [
  // Only the edge of something, and a light passing over it.
  {
    from: 0,
    to: 4,
    exposures: 32,
    scene(b) {
      const p = glide(seg(b, 0, 4));
      const look = mix([4.3, 3.25, 0], [1.1, 3.45, 0], p);
      return {
        camera: {
          eye: V.add(look, mix([3.4, 1.5, 4.2], [1.6, 1.9, 4.6], p)),
          look,
          lens: 0.16,
          fov: 26,
        },
        sweep: mix(-2.6, 2.4, p),
        key: 1.5 * soft(seg(b, 0, 1.4)),
        tint: V.add([0.25, 0.25, 0.25], V.mul(accent.off, 0.9)),
        slabs: [
          {
            shape: shape.display,
            model: M.place([0, 0, 0]),
            tex: art.before,
            crop: CROP,
            bright: 0.9 * inn(seg(b, 2.7, 4)) ** 1.5,
            gloss: 1.2,
          },
        ],
        glows: [behind(accent.off, 0.05 * soft(seg(b, 1.5, 4)))],
      };
    },
  },
  // Close over the lit page, coming to rest on the ad.
  {
    from: 4,
    to: 8,
    exposures: 40,
    scene(b) {
      const p = glide(seg(b, 4, 8.3));
      const look = mix([-3.7, 2.1, 0], [-1.3, -0.15, 0], p);
      return {
        camera: {
          eye: V.add(look, mix([-2.3, -2.1, 5.2], [2.1, -1.5, 5.6], p)),
          look,
          lens: 0.24,
          fov: 27,
          up: [mix(0.16, -0.08, p), 1, 0],
        },
        sweep: mix(-1.6, 1.4, p),
        key: 0.8,
        tint: V.add([0.2, 0.2, 0.2], accent.off),
        slabs: [
          {
            shape: shape.display,
            model: M.place([0, 0, 0]),
            tex: art.before,
            crop: CROP,
            bright: 1.02,
          },
        ],
      };
    },
  },
  // The whole thing, standing on a black floor.
  {
    from: 8,
    to: 10,
    exposures: 24,
    scene(b) {
      const p = out(seg(b, 7.8, 10.6));
      return {
        camera: {
          eye: mix([2.6, 0.2, 15], [0.6, 1.3, 25.5], p),
          look: mix([0, -0.3, 0], [0, 1.05, 0], p),
          fov: 26,
          lens: 0.1,
        },
        sweep: mix(-1.4, 1.1, p),
        tint: V.add([0.3, 0.3, 0.3], accent.off),
        floor: FLOOR,
        slabs: [
          {
            shape: shape.display,
            model: M.place([0, 0, 0], [0, mix(-14, -3, p), 0]),
            tex: art.before,
            crop: CROP,
          },
        ],
        glows: [behind(accent.off, 0.3), onFloor(accent.off, 0.1)],
      };
    },
  },
  // The feed in slabs. What does not belong comes forward, goes dark and drops out.
  {
    from: 10,
    to: 18,
    exposures: 36,
    scene(b) {
      const k = Math.min(3, Math.max(0, CUE.junk.filter((at) => b >= at + 0.25).length - 1));
      const gone = [0, 1, 2, 3].map((i) => soft(seg(b, CUE.junk[i] + 0.55, CUE.junk[i] + 1.4)));
      let closed = 0;
      const rows = row.list.map((one) => {
        const at = one.y + closed;
        if (one.junk >= 0) closed += (one.h + 0.16) * gone[one.junk];
        return { ...one, at };
      });
      const where = (i) => rows.find((one) => one.junk === i).at;
      const turn = k < 3 ? gone[k] : 0;
      let y = k < 3 ? mix(where(k), where(k + 1), turn) : where(3);
      const calm = soft(seg(b, 14.55, 16));
      const middle = rows
        .filter((one) => one.junk < 0)
        .reduce((sum, one, _, all) => sum + one.at / all.length, 0);
      y = mix(y, middle + 0.5, calm);
      const drift = seg(b, 10, 18);
      const look = [mix(-3.3, -3.35, calm), y, 0];
      return {
        camera: {
          eye: V.add(
            look,
            mix(
              mix([-4.6, 1.5, 14.6], [-3.4, 0.9, 15], drift),
              [-2.9, 0.5, 16.4 - drift * 1.2],
              calm,
            ),
          ),
          look,
          fov: 26,
          lens: mix(0.2, 0.1, calm),
          focus: [0, y, mix(0.9, 0, calm)],
        },
        sweep: mix(-1.8, 1.8, seg(b, 10, 18)),
        key: 0.8,
        tint: V.add([0.3, 0.3, 0.3], accent.off),
        slabs: rows
          .map((one) => {
            if (one.junk < 0) {
              const hush = mix(0.36, 1, calm);
              return {
                shape: one.shape,
                model: M.place([0, one.at, 0]),
                tex: one.tex,
                bright: hush * soft(seg(b, 9.7, 10.4)),
                gloss: 0.7,
              };
            }
            const start = CUE.junk[one.junk];
            const rise = out(seg(b, start, start + 0.55));
            const fall = inn(seg(b, start + 0.6, start + 1.35));
            if (fall >= 1) return null;
            return {
              shape: one.shape,
              model: M.place(
                [fall * 1.6 - rise * 0.2, one.at - fall * 2.6, rise * 1.15 - fall * 13],
                [-fall * 48, rise * -5 + fall * 20, fall * 9],
              ),
              tex: one.tex,
              bright: mix(0.3, 1.1, rise) * (1 - soft(seg(b, start + 0.62, start + 1.1))),
              gloss: 1,
            };
          })
          .filter(Boolean),
      };
    },
  },
  // One display, twelve colors, each washing over it with its light.
  {
    from: 18,
    to: 24.25,
    exposures: 20,
    scene(b) {
      const p = glide(seg(b, 18, 24.4));
      const n = CUE.wipe.filter((at) => b >= at).length;
      const names = ['off', ...ORDER];
      const now = n ? soft(seg(b, CUE.wipe[n - 1], CUE.wipe[n - 1] + 0.42)) : 1;
      const [a, z] = n ? [names[n - 1], names[n]] : ['off', 'off'];
      const color = mix(accent[a], accent[z], now);
      const settle = soft(seg(b, 23.2, 24.25));
      return {
        camera: {
          eye: mix([-8.5, 0.7, 21.5], [5.2, 2.1, 23.2], p),
          look: [0, 1.15, 0],
          fov: 27,
          lens: 0.12,
        },
        sweep: mix(1.9, -1.7, p),
        tint: V.add([0.12, 0.12, 0.12], V.mul(color, 1.2)),
        floor: FLOOR,
        slabs: [
          {
            shape: shape.display,
            model: M.place([0, 0, 0], [0, mix(6, 2, settle), 0]),
            tex: art[a],
            next: art[z],
            crop: CROP,
            gloss: 0.55,
            wipe: [mix(-0.25, 1.25, now), 0.13, n && now < 1 ? 0.5 : 0],
          },
        ],
        glows: [behind(color, 0.46), onFloor(color, 0.14)],
      };
    },
  },
  // It was twelve sheets all along.
  {
    from: 24.25,
    to: 30,
    exposures: 24,
    scene(b) {
      const lay = soft(seg(b, 24.25, 25.9));
      const open = soft(seg(b, 24.7, 26.9)) * (1 - inn(seg(b, 29.05, 29.75)));
      const p = seg(b, 24.25, 30);
      const rush = inn(seg(b, 29.1, 30));
      const base = M.place(
        [0, mix(0, -0.75, lay), 0],
        [mix(0, -60, lay), mix(2, 0, lay), mix(0, 38 + p * 16, lay)],
        mix(1, 0.66, lay),
      );
      const names = ORDER;
      const middle = (names.length - 1) / 2;
      const at = (i) =>
        M.mul(
          base,
          M.place([0, 0, (i - mix(names.length - 1, middle, open)) * mix(0.055, 0.7, open)]),
        );
      return {
        camera: {
          eye: mix(mix([5.2, 2.1, 23.2], [0, 2.4, 25.4], lay), [0, 1.6, 15], rush),
          look: mix([0, 1.15, 0], [0, 0.75, 0], lay),
          fov: 27,
          lens: mix(0.12, 0.3, lay),
        },
        sweep: mix(-1.7, 1.9, p),
        key: 0.9,
        tint: V.add([0.2, 0.2, 0.2], accent.ember),
        exposure: 1 - soft(seg(b, 29.4, 30)),
        slabs: names.map((id, i) => ({
          shape: shape.sheet,
          model: at(i),
          tex: art[id],
          crop: CROP,
          edgeColor: accent[id],
          edge: 1.5 * open + 0.1,
          gloss: mix(0.55, 0.22, lay),
          bright: i === names.length - 1 ? 1 : 0.9,
        })),
        glows: names.map((id, i) => ({
          front: true,
          model: M.mul(at(i), M.place([0, 0, -0.03])),
          size: [SCREEN.w / 2 + 1.7, SCREEN.h / 2 + 1.7],
          color: V.mul(accent[id], 0.17 * open),
          box: [SCREEN.w / 2, SCREEN.h / 2, 0.24, 0.34],
        })),
      };
    },
  },
  // One press under a post, then its photo.
  {
    from: 30,
    to: 34,
    exposures: 36,
    scene(b) {
      const { save, button } = row.ada;
      const pull = soft(seg(b, 31.35, 32.9));
      const p = seg(b, 30, 34);
      const close = V.add([...save, 0], [-1.05, 0.55, 0]);
      const wide = [-3.3, 0.1, 0];
      const look = mix(close, wide, pull);
      const hit = seg(b, CUE.saved, CUE.saved + 1.2);
      const got = seg(b, CUE.download, CUE.download + 1.1);
      const press = (at) => Math.sin(Math.PI * seg(b, at - 0.14, at + 0.3));
      const ring = (q, at) => [...at, 0.14 + out(q) * 1.1, q > 0 && q < 1 ? 0.75 * (1 - q) ** 2 : 0];
      const before = b < CUE.saved;
      return {
        camera: {
          eye: V.add(
            look,
            mix(
              mix([2.5, -1.7, 4.6], [1.9, -1.3, 4.4], seg(b, 30, 31.4)),
              mix([-4.2, 1, 12.6], [-3.1, 0.7, 12.2], p),
              pull,
            ),
          ),
          look,
          fov: 26,
          lens: mix(0.2, 0.16, pull),
          focus: mix([...save, 0], [0.5, 0, 0], pull),
        },
        sweep: mix(-1.3, 1.6, p),
        key: 0.9,
        tint: V.add([0.2, 0.2, 0.2], accent.ember),
        exposure: soft(seg(b, 30, 30.5)),
        slabs: [
          {
            shape: row.ada.shape,
            model: M.place([0, 0, -0.16 * press(CUE.saved) - 0.1 * press(CUE.download)]),
            tex: before ? row.ada.tex : art.saved,
            next: art.downloaded,
            wipe: b >= CUE.download + 0.1 ? [2, 0.1, 0] : [-1, 0.1, 0],
            pulse: b < CUE.download ? ring(hit, save) : ring(got, button),
            pulseColor: V.mul(accent.off, 1.6),
          },
        ],
        glows: [
          {
            model: M.place([0, 0, -0.5]),
            size: [7, 6],
            color: V.mul(accent.ember, 0.28 * out(hit)),
            box: [2.8, 1.9, 0.5, 0.9],
          },
        ],
      };
    },
  },
  // The library, found by typing.
  {
    from: 34,
    to: 40,
    exposures: 32,
    scene(b) {
      const typed = CUE.type.filter((at) => b >= at).length;
      const pull = soft(seg(b, 36.1, 38));
      const p = seg(b, 34, 40);
      const look = mix([-0.35, 2.5, 0], [-3, 0.1, 0], pull);
      return {
        camera: {
          eye: V.add(
            look,
            mix(
              mix([-2.6, 1.3, 5.6], [-1.2, 0.8, 5.2], seg(b, 34, 36.6)),
              mix([-5, 0.9, 18.2], [-3.2, 0.5, 17.2], p),
              pull,
            ),
          ),
          look,
          fov: 26,
          lens: mix(0.2, 0.14, pull),
          focus: mix([0, 2.55, 0], [0, 0, 0], pull),
        },
        sweep: mix(-1.6, 1.5, p),
        key: 0.55,
        tint: V.add([0.15, 0.15, 0.15], accent.ember),
        exposure: 1 - soft(seg(b, 39.5, 40)),
        floor: { y: -4.06, blur: 0.05 },
        slabs: [
          {
            shape: shape.panel,
            model: M.place([0, 0, 0], [0, mix(-9, 3, soft(p)), 0]),
            tex: art[`library${typed}`],
            edgeColor: accent.ember,
            edge: 0.05,
          },
        ],
        glows: [
          {
            model: M.place([0, 0, -0.5]),
            size: [8, 8],
            color: V.mul(accent.ember, 0.26 * pull + 0.1),
            box: [1.8, 3.8, 0.5, 0.95],
          },
        ],
      };
    },
  },
  // Three facts on black.
  {
    from: 40,
    to: 43.9,
    exposures: 1,
    scene: () => ({ camera: { eye: [0, 0, 10], look: [0, 0, 0] }, slabs: [] }),
  },
  // Two layers settle into the icon.
  {
    from: 43.9,
    to: 60,
    exposures: 24,
    scene(b) {
      const turn = out(seg(b, 43.9, 46.6));
      const p = seg(b, 43.9, 50);
      const model = M.mul(
        M.place([0, 1.15, 0], [mix(-52, -4, turn), mix(-64, -7 + p * 7, turn), mix(14, 0, turn)]),
        M.place([0, 0, 0], [0, 0, 0], mix(0.9, 1.02, p)),
      );
      const fly = (delay, far) => far * (1 - out(seg(b, 44 + delay, 45.3 + delay)));
      const layer = (tex, z, lit) => ({
        front: true,
        tex,
        model: M.mul(model, M.place([0, 0, 0.215 + z])),
        size: [1.06, 1.06],
        color: [lit, lit, lit],
      });
      return {
        camera: {
          eye: [0, 0.5, 17.5],
          look: [0, -0.1, 0],
          fov: 26,
          lens: 0.16,
          focus: [0, 1.15, 0.2],
        },
        sweep: mix(-3.2, 1.3, out(seg(b, 43.9, 47.6))) + p * 0.5,
        key: 1.25 * soft(seg(b, 43.9, 44.7)),
        tint: V.add([0.3, 0.3, 0.3], accent.off),
        slabs: [
          {
            shape: shape.icon,
            model,
            tex: art.icon,
            bright: soft(seg(b, 44, 45.1)),
            metal: [0.12, 0.42, 0.95],
            edgeColor: accent.off,
            edge: 0.3 * soft(seg(b, 44, 45.1)),
            gloss: 1.5,
          },
        ],
        glows: [
          {
            model: M.place([0, 1.15, -0.6]),
            size: [9, 7],
            color: V.mul(accent.off, 0.42 * soft(seg(b, 44.3, 45.8))),
            box: [1.2, 1.2, 0.6, 1.1],
          },
          layer(art.base, 0.02 + fly(0, 2.2), 0.95 * soft(seg(b, 44, 44.5))),
          layer(art.top, 0.05 + fly(0.25, 4), soft(seg(b, 44.2, 44.7))),
        ],
      };
    },
  },
];

const SHUTTER = 0.5 / 30;
window.render = (t, quality = 1) => {
  const beat = t / BEAT;
  const shot = SHOTS.find(({ from, to }) => beat >= from && beat < to);
  camera.frame(
    (moment) => shot.scene(Math.min(shot.to - 1e-6, (t + moment * SHUTTER) / BEAT)),
    Math.max(1, Math.round(shot.exposures * quality)),
    Math.round(t * 30),
  );
  for (const line of lines) line(beat);
};
window.cues = () =>
  Object.fromEntries(
    Object.entries(CUE).map(([key, value]) => [key, [value].flat().map((x) => x * BEAT)]),
  );
/** The picture for YouTube: the stack, with the line over it. */
window.thumbnail = () => {
  window.render(27.6 * BEAT, 2);
  document.getElementById('words').innerHTML =
    '<div class="line center" style="top:70px;font-size:176px">Your X, your way.</div>';
};
setup().then(
  () => document.fonts.load('650 100px Inter').then(() => (document.body.dataset.ready = '')),
  (error) => console.error(error.stack),
);
