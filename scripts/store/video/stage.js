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

/** The song's: 89.97 beats a minute, one beat every 20 frames. */
const BEAT = 0.666867;
/** When things happen, in beats, each on a beat of the song (music.mjs). sound.mjs reads this too. */
const CUE = {
  rim: 0,
  on: 4, // the drums come in
  title: 8, // the drop
  junk: [10, 11, 12, 13],
  posts: 14,
  color: 16,
  wipe: Array.from({ length: 12 }, (_, i) => 16 + i / 2),
  apart: 24, // a new phrase
  sheets: Array.from({ length: 12 }, (_, i) => 24.5 + i / 8),
  shut: 26.4,
  save: 27,
  saved: 28,
  download: 30,
  library: 31,
  type: [32, 32.25, 32.5, 32.75, 33, 33.25],
  facts: [36, 37, 38], // the drums drop out after the second
  icon: 40, // and come back
  name: 41,
  line: 42, // the last hit
  end: 45,
};
/** The kicks. Each one swells the light a little and pushes the lens in by a hair. */
const KICKS = [4, 5, ...Array.from({ length: 30 }, (_, i) => i + 8), 40, 41, 42];
const pulse = (b) => {
  const last = KICKS.findLast((at) => b >= at);
  return last === undefined ? 0 : clamp((b - last) / 0.05) * Math.exp((last - b) * 3.6);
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
const QUICK = { step: 0.07, focus: 0.42, leaves: 0.2 }; // for a line that has only a beat
function say(
  text,
  from,
  to,
  { top, left, size = 150, kind = '', step = 0.13, focus = 1, leaves = 0.4 } = {},
) {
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
    const leave = soft(seg(beat, to - leaves, to));
    el.style.transform = `scale(${1 + 0.012 * seg(beat, from, to)})`;
    words.forEach((word, i) => {
      const p = out(seg(beat, from + i * step, from + i * step + focus));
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
  const module = ['Who to follow', 'Crypto Kyle', 'Growth Guru', 'Show more'];
  const feed = [
    ['Adam'],
    ['ztxv'],
    ['Agent 7', 0],
    ['Wrath'],
    ['Get verified', 1],
    ['atlas'],
    [module, 2],
    [['Sukuna', 'Gojo']],
    ['Gojo 2', 3],
    ['nullboy'],
    ['marlin'],
    ['ztxv'],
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
  const ada = piece['atlas'];
  row.ada = {
    h: ada.h / 100,
    save: [(ada.save.x - 299) / 100, (ada.h / 2 - ada.save.y) / 100],
    shape: row.list[5].shape,
    tex: row.list[5].tex,
  };
  const button = FILM['photo-saved'].button;
  row.ada.button = [(button.x - 299) / 100, (ada.h / 2 - button.y) / 100];

  // The logo is two square sheets seen from above: one solid, one an outline.
  shape.mark = camera.makeSlab({ w: 2.7, h: 2.7, radius: 0.36, deep: 0.1, bevel: 0.035 });
  art.solid = camera.texture(
    canvasOf(512, 512, (g) => {
      const fill = g.createLinearGradient(0, 0, 512, 512);
      fill.addColorStop(0, '#5cbcfb');
      fill.addColorStop(1, '#1d9bf0');
      g.fillStyle = fill;
      g.fillRect(0, 0, 512, 512);
    }),
  );

  say('Your X.', 8.1, 10, { top: 70, size: 166, step: 0.1, focus: 0.6 });
  ['No ads.', 'No upsells.', 'No strangers.', 'No Grok.'].forEach((text, i) =>
    say(text, CUE.junk[i], CUE.junk[i] + 1, { top: 462, left: 130, size: 134, ...QUICK }),
  );
  say('Just posts.', 14.05, 16, { top: 452, left: 130, size: 164, ...QUICK });
  say('In your colors.', 16, 22, { top: 62, step: 0.1, focus: 0.7 });
  say('Twelve themes.', 24, 26.7, { top: 62, step: 0.1, focus: 0.7 });
  say('Save it.', 27.3, 29.4, { top: 452, left: 130 });
  say('Keep the photo.', 29.6, 31, { top: 452, left: 130, size: 120 });
  say('And actually|find it again.', 33.6, 35.95, {
    step: 0.1,
    focus: 0.8,
    top: 392,
    left: 130,
    size: 140,
  });
  ['No account.', 'No tracking.', 'Free.'].forEach((text, i) =>
    say(text, CUE.facts[i], CUE.facts[i] + (i < 2 ? 1 : 1.7), { top: 448, size: 176, ...QUICK }),
  );
  say('Better Xtension', 41, 50, { top: 690, size: 132, step: 0.2 });
  say('Your X, your way.', 42, 50, { top: 852, size: 50, kind: 'small' });
  say('An independent project, not affiliated with X Corp.', 42.5, 50, {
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
      const p = out(seg(b, 7.1, 10));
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
    to: 16,
    exposures: 36,
    scene(b) {
      const k = Math.min(3, Math.max(0, CUE.junk.filter((at) => b >= at + 0.25).length - 1));
      const gone = [0, 1, 2, 3].map((i) => soft(seg(b, CUE.junk[i] + 0.48, CUE.junk[i] + 1.15)));
      let closed = 0;
      const rows = row.list.map((one) => {
        const at = one.y + closed;
        if (one.junk >= 0) closed += (one.h + 0.16) * gone[one.junk];
        return { ...one, at };
      });
      const where = (i) => rows.find((one) => one.junk === i).at;
      const turn = k < 3 ? gone[k] : 0;
      let y = k < 3 ? mix(where(k), where(k + 1), turn) : where(3);
      const calm = soft(seg(b, 13.75, 15));
      const middle = rows
        .filter((one) => one.junk < 0)
        .reduce((sum, one, _, all) => sum + one.at / all.length, 0);
      y = mix(y, middle + 0.5, calm);
      const drift = seg(b, 10, 16);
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
        sweep: mix(-1.8, 1.8, seg(b, 10, 16)),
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
            const rise = out(seg(b, start, start + 0.5));
            const fall = inn(seg(b, start + 0.5, start + 1.12));
            if (fall >= 1) return null;
            return {
              shape: one.shape,
              model: M.place(
                [fall * 1.6 - rise * 0.2, one.at - fall * 2.6, rise * 1.15 - fall * 13],
                [-fall * 48, rise * -5 + fall * 20, fall * 9],
              ),
              tex: one.tex,
              bright: mix(0.3, 1.1, rise) * (1 - soft(seg(b, start + 0.52, start + 0.95))),
              gloss: 1,
            };
          })
          .filter(Boolean),
      };
    },
  },
  // One display, twelve colors, each washing over it with its light.
  {
    from: 16,
    to: 22,
    exposures: 20,
    scene(b) {
      const p = glide(seg(b, 16, 22.15));
      const n = CUE.wipe.filter((at) => b >= at).length;
      const names = ['off', ...ORDER];
      const now = n ? soft(seg(b, CUE.wipe[n - 1], CUE.wipe[n - 1] + 0.44)) : 1;
      const [a, z] = n ? [names[n - 1], names[n]] : ['off', 'off'];
      const color = mix(accent[a], accent[z], now);
      const settle = soft(seg(b, 21, 22));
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
    from: 22,
    to: 27,
    exposures: 24,
    scene(b) {
      const lay = soft(seg(b, 22, 23.9));
      const open =
        mix(0.06 * soft(seg(b, 23, 23.9)), 1, out(seg(b, 24, 25.3))) *
        (1 - inn(seg(b, 26.3, 26.95)));
      const p = seg(b, 22, 27);
      const rush = inn(seg(b, 26.3, 27));
      const base = M.place(
        [0, mix(0, -0.75, lay), 0],
        [mix(0, -60, lay), mix(2, 0, lay), mix(0, 38 + p * 16, lay)],
        mix(1, 0.66, lay),
      );
      const names = ORDER;
      // Each sheet lights up in turn, bottom to top.
      const lit = (i) =>
        clamp((b - CUE.sheets[i]) / 0.05 + 1) * Math.exp(-Math.max(0, b - CUE.sheets[i]) * 2.6);
      const middle = (names.length - 1) / 2;
      const at = (i) =>
        M.mul(
          base,
          M.place([
            0,
            0,
            (i - mix(names.length - 1, middle, open)) *
              mix(0.055, 0.7, open) *
              (1 + 0.05 * open * pulse(b)),
          ]),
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
        exposure: 1 - soft(seg(b, 26.6, 27)),
        slabs: names.map((id, i) => ({
          shape: shape.sheet,
          model: at(i),
          tex: art[id],
          crop: CROP,
          edgeColor: accent[id],
          edge: 1.5 * open * (1 + 1.3 * lit(i)) + 0.1,
          gloss: mix(0.55, 0.22, lay),
          bright: i === names.length - 1 ? 1 : 0.9,
        })),
        glows: names.map((id, i) => ({
          front: true,
          model: M.mul(at(i), M.place([0, 0, -0.03])),
          size: [SCREEN.w / 2 + 1.7, SCREEN.h / 2 + 1.7],
          color: V.mul(accent[id], 0.17 * open * (1 + 1.1 * lit(i))),
          box: [SCREEN.w / 2, SCREEN.h / 2, 0.24, 0.34],
        })),
      };
    },
  },
  // One press under a post, then its photo.
  {
    from: 27,
    to: 31,
    exposures: 36,
    scene(b) {
      const { save, button } = row.ada;
      const pull = soft(seg(b, 28.35, 29.85));
      const p = seg(b, 27, 31);
      const close = V.add([...save, 0], [-1.05, 0.55, 0]);
      const wide = [-3, 0.1, 0];
      const look = mix(close, wide, pull);
      const hit = seg(b, CUE.saved, CUE.saved + 1.2);
      const got = seg(b, CUE.download, CUE.download + 1.1);
      const press = (at) => Math.sin(Math.PI * seg(b, at - 0.14, at + 0.3));
      const ring = (q, at) => [
        ...at,
        0.14 + out(q) * 1.1,
        q > 0 && q < 1 ? 0.75 * (1 - q) ** 2 : 0,
      ];
      const before = b < CUE.saved;
      return {
        camera: {
          eye: V.add(
            look,
            mix(
              mix([2.5, -1.7, 4.6], [1.9, -1.3, 4.4], seg(b, 27, 28.4)),
              mix([-4.2, 1, 15.8], [-3, 0.7, 15.2], p),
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
        exposure: soft(seg(b, 27, 27.4)),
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
    from: 31,
    to: 36,
    exposures: 32,
    scene(b) {
      const typed = CUE.type.filter((at) => b >= at).length;
      const pull = soft(seg(b, 33.3, 34.7));
      const p = seg(b, 31, 36);
      const look = mix([-0.35, 2.5, 0], [-3, 0.1, 0], pull);
      return {
        camera: {
          eye: V.add(
            look,
            mix(
              mix([-2.6, 1.3, 5.6], [-1.2, 0.8, 5.2], seg(b, 31, 33.7)),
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
        exposure: 1 - soft(seg(b, 35.6, 36)),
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
    from: 36,
    to: 39.9,
    exposures: 1,
    scene: () => ({ camera: { eye: [0, 0, 10], look: [0, 0, 0] }, slabs: [] }),
  },
  // Two sheets settle into the logo.
  {
    from: 39.9,
    to: 60,
    exposures: 24,
    scene(b) {
      const turn = out(seg(b, 39.9, 42.6));
      const p = seg(b, 39.9, 45.5);
      const lit = soft(seg(b, 39.92, 40.2));
      const base = M.place([0, 1.3, 0], [mix(-12, -51, turn), 0, mix(-52, 45, turn)]);
      const apart = mix(3.4, 0.86, out(seg(b, 40, 41.9)));
      const sheet = (z, gloss, frame) => ({
        shape: shape.mark,
        model: M.mul(base, M.place([0, 0, z])),
        tex: art.solid,
        gloss,
        frame,
        bright: lit,
        metal: [0.1, 0.42, 0.95],
        edgeColor: accent.off,
        edge: 0.8 * lit,
      });
      return {
        camera: { eye: [0, 0.4, mix(37, 35.5, p)], look: [0, -0.1, 0], fov: 12.5, lens: 0.2 },
        sweep: mix(-3.2, 1.6, out(seg(b, 39.9, 43.4))) + p * 0.5,
        key: 0.9 * lit,
        tint: V.add([0.3, 0.3, 0.3], accent.off),
        slabs: [sheet(-apart, 0.35, 0.3), sheet(apart, 0.6, 0)],
        glows: [
          {
            model: M.place([0, 1.3, -3]),
            size: [9, 7],
            color: V.mul(accent.off, 0.13 * soft(seg(b, 40, 41.2))),
            box: [0.6, 0.6, 0.5, 1.5],
          },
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
    (moment) => {
      const b = Math.min(shot.to - 1e-6, (t + moment * SHUTTER) / BEAT);
      const scene = shot.scene(b);
      const kick = pulse(b);
      scene.camera.fov = (scene.camera.fov ?? 26) * (1 - 0.007 * kick);
      scene.exposure = (scene.exposure ?? 1) * (1 + 0.07 * kick);
      for (const glow of scene.glows ?? []) glow.color = V.mul(glow.color, 1 + 0.45 * kick);
      return scene;
    },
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
  window.render(25.95 * BEAT, 2);
  document.getElementById('words').innerHTML =
    '<div class="line center" style="top:70px;font-size:176px">Your X, your way.</div>';
};
setup().then(
  () => document.fonts.load('650 100px Inter').then(() => (document.body.dataset.ready = '')),
  (error) => console.error(error.stack),
);
