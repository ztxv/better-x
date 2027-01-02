/**
 * The whole video as one function of time: render(t) draws the frame at t seconds.
 *
 * One idea, taken from the logo: X is a stack of layers, and Better Xtension lets you pull it
 * apart. Posts ride a belt, the junk lifts off and is thrown away, themes land in a pile, saved
 * posts stack up, and the last two layers are the logo.
 *
 * window.FILM is what the real extension showed (capture.mjs); nothing here redraws its interface.
 */
/* global FILM, FILM_URL */
const $ = (id) => document.getElementById(id);
const clamp = (x) => Math.min(1, Math.max(0, x));
const seg = (t, from, to) => clamp((t - from) / (to - from));
const mix = (a, b, p) => a + (b - a) * p;
const out = (p) => 1 - (1 - p) ** 3;
const inn = (p) => p ** 3;
const io = (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
const back = (p) => 1 + 2.3 * (p - 1) ** 3 + 1.3 * (p - 1) ** 2;

const BEAT = 0.6; // 100 beats a minute
const b = (beats) => beats * BEAT;
/** When things happen, in beats. sound.mjs reads this too. */
const CUE = {
  stop: 7.5,
  lift: [8, 9, 10, 11],
  cleanIn: 11.6,
  click: 13,
  fling: [13.25, 13.75, 14.25, 14.75],
  close: 15.25,
  page: 18,
  themes: Array.from({ length: 12 }, (_, i) => 20 + i / 2),
  fan: 26,
  drop: 29,
  posts: [29.25, 29.5, 29.75, 30, 30.25],
  save: 32.5,
  photo: 33.25,
  download: 35,
  downloaded: 35.75,
  panel: 37,
  type: [38.25, 38.5, 38.75, 39, 39.25, 39.5],
  facts: [42, 42.75, 43.5],
  logo: 45.25,
  name: 46,
  line: 47,
  end: 50,
};
const at = (key, i) => b(i === undefined ? CUE[key] : CUE[key][i]);

/* ------------------------------------------------------------------ things on the stage */
const U = 2; // stage units per pixel of the extension's page, so layers are drawn large and stay sharp
const INK = '#0b0f14';
const PAPER = '#dfe7ee';
const BLUE = '#1d9bf0';

function layer(file, w, h, { edge = '#0a0d11', shade = true } = {}) {
  const el = document.createElement('div');
  el.className = 'layer';
  el.style.width = `${w * U}px`;
  el.style.height = `${h * U}px`;
  // A little thickness, drawn flat: camera() turns these copies of the outline straight down.
  el.style.setProperty('--edge', edge);
  const image = new Image();
  image.src = FILM_URL + file;
  el.append(image);
  $('world').append(el);
  let ground = null;
  if (shade) {
    ground = document.createElement('div');
    ground.className = 'shade';
    ground.style.width = `${w * U}px`;
    ground.style.height = `${h * U}px`;
    $('world').append(ground);
  }
  return {
    el,
    image,
    ground,
    w: w * U,
    h: h * U,
    /** Puts the layer's middle at (x, y, z). `floorZ` is where its shadow falls. */
    put({ x, y, z = 0, rz = 0, rx = 0, s = 1, o = 1, floorZ = 0 }) {
      const hidden = o <= 0.001;
      el.style.display = hidden ? 'none' : 'block';
      if (ground) ground.style.display = hidden || z - floorZ < 2 ? 'none' : 'block';
      if (hidden) return;
      const spot = `translate3d(${x - this.w / 2}px,${y - this.h / 2}px,`;
      el.style.transform = `${spot}${z}px) rotateZ(${rz}deg) rotateX(${rx}deg) scale(${s})`;
      el.style.opacity = o;
      if (ground) {
        const far = clamp((z - floorZ) / 900);
        ground.style.transform = `${spot}${floorZ + 4}px) rotateZ(${rz}deg) scale(${s * mix(0.99, 0.86, far)})`;
        ground.style.opacity = o * mix(0.42, 0.06, far);
      }
    },
  };
}
const flat = (html) => {
  $('flat').insertAdjacentHTML('beforeend', html);
  return $('flat').lastElementChild;
};
/** A caption whose words land one after another. */
function caption(lines, { left, right, top, size = 150, from, to, step = 0.09, color }) {
  const place = left === undefined ? `right:${right}px` : `left:${left}px`;
  const el = flat(
    `<div class="cap ${left === undefined ? 'right' : ''}" style="${place};top:${top}px;font-size:${size}px;${color ? `color:${color}` : ''}">${lines
      .map((line) =>
        line
          .split(' ')
          .map((word) => `<span>${word}</span>`)
          .join(' '),
      )
      .join('<br>')}</div>`,
  );
  const words = [...el.querySelectorAll('span')];
  return (t) => {
    const shown = t >= from && t < to;
    el.style.display = shown ? 'block' : 'none';
    if (!shown) return;
    const leave = inn(seg(t, to - 0.22, to));
    words.forEach((word, i) => {
      const p = seg(t, from + i * step, from + i * step + 0.36);
      word.style.opacity = seg(p, 0, 0.3) * (1 - leave);
      word.style.transform = `translateY(${0.55 * (1 - back(p)) - 0.25 * leave}em) rotate(${6 * (1 - out(p))}deg)`;
    });
  };
}
const CURSOR =
  '<svg class="cursor" viewBox="0 0 24 24"><path d="M5 2.500 19.500 13l-6.400 1L9.700 20.500z" fill="#fff" stroke="#0b0f14" stroke-width="1.300" stroke-linejoin="round"/></svg>';
/** Where a point of a layer (as a share of its size) is on the screen. */
function onScreen(item, fx, fy) {
  const probe = item.probe ?? (item.probe = item.el.appendChild(document.createElement('b')));
  probe.style.cssText = `position:absolute;left:${fx * 100}%;top:${fy * 100}%;width:1px;height:1px`;
  const box = probe.getBoundingClientRect();
  return { x: box.left, y: box.top };
}
const press = (t, when) => 1 - 0.2 * Math.sin(Math.PI * seg(t, when - 0.07, when + 0.13));

/* ------------------------------------------------------------------ the set */
const GAP = 22;
const set = {};
const captions = [];
const flight = {}; // the paths of saved posts

function setup() {
  const before = Object.fromEntries(FILM.pieces.before.map((piece) => [piece.name, piece]));
  const module = ['Who to follow', 'River Chen', 'Noor Haddad', 'Show more'];
  // The feed, in the order it goes by. `junk` is what Clean really hid.
  const passing = [
    'Mika Sato',
    'Tomas Berg',
    'Nimbus Notes',
    'Lena Fischer',
    ...module,
    'Jordan Vale',
    'Priya Raman',
    'Get verified',
    'Nimbus Notes',
    'Ada Okafor',
    'Sam Reyes',
    'Tomas Berg',
    'Lena Fischer',
    'Mika Sato',
  ];
  const order = [
    ...passing,
    'Priya Raman',
    'Nimbus Notes',
    'Sam Reyes',
    'Get verified',
    'Ada Okafor',
    ...module,
    'Lena Fischer',
    'Jordan Vale',
    'Tomas Berg',
    'Priya Raman',
    'Mika Sato',
    'Lena Fischer',
  ];
  const START = passing.length; // where the belt stops
  let y = 0;
  set.belt = order.map((name, i) => {
    const piece = before[name];
    const item = layer(piece.file, piece.w, piece.h);
    const follows = module.indexOf(name) > 0;
    if (follows) y -= GAP; // one module, not four
    const row = {
      ...item,
      put: item.put,
      name,
      i,
      y: y + item.h / 2,
      top: y,
      junk: !FILM.kept.includes(name),
      here: i >= START,
    };
    y += item.h + GAP;
    return row;
  });
  const groups = [['Nimbus Notes'], ['Get verified'], module, ['Jordan Vale']];
  for (const row of set.belt)
    row.group = row.here ? groups.findIndex((names) => names.includes(row.name)) : -1;
  set.origin = set.belt[START].top;
  // Where each post ends up once the junk is gone.
  let gone = 0;
  for (const row of set.belt) {
    row.closed = row.y - gone;
    if (row.junk && row.here) gone += row.h + (module.indexOf(row.name) > 0 ? 0 : GAP);
  }
  set.tags = ['Ad', 'Upsell', 'Who to follow', 'Grok'].map((text) =>
    flat(`<div class="tag">${text}</div>`),
  );
  set.tagged = [['Nimbus Notes'], ['Get verified'], ['Who to follow'], ['Jordan Vale']].map(
    ([name]) => set.belt.find((row) => row.here && row.name === name),
  );
  set.clean = flat(
    `<div id="clean">${FILM.clean.map((c) => `<img src="${FILM_URL + c.file}">`).join('')}</div>`,
  );

  set.sheets = FILM.sheets.map((sheet) => {
    const theme = FILM.themes.find((one) => one.id === sheet.id);
    return { ...layer(sheet.file, sheet.w, sheet.h, { edge: theme?.raised ?? '#1c2127' }), theme };
  });
  set.themeNames = FILM.themes.map(({ title, bg }) =>
    flat(
      `<div class="cap" style="left:96px;top:92px;font-size:${title.length > 9 ? 136 : 200}px;color:${bg}">${title}</div>`,
    ),
  );

  const names = ['Priya Raman', 'Sam Reyes', 'Ada Okafor', 'Lena Fischer', 'Tomas Berg'];
  const piece = (list, name) => FILM.pieces[list].find((one) => one.name === name);
  y = 0;
  const edge = '#33231d';
  set.posts = names.map((name) => {
    const [plain, saved] = [piece('after', name), piece('saved', name)];
    const item = { ...layer(plain.file, plain.w, plain.h, { edge }), name, save: plain.save };
    item.saved = item.image.cloneNode();
    item.saved.src = FILM_URL + saved.file;
    item.el.append(item.saved);
    if (name === 'Ada Okafor')
      item.chips = ['photo-saved', 'photo-downloaded'].map((key) => {
        const image = item.image.cloneNode();
        image.src = FILM_URL + FILM[key].file;
        item.el.append(image);
        return image;
      });
    item.y = y + item.h / 2;
    y += item.h + GAP;
    return item;
  });
  set.library = FILM.library.map((frame) =>
    layer(frame.file, frame.w, frame.h, { edge, shade: true }),
  );
  set.cursor = flat(CURSOR);

  const say = (...args) => captions.push(caption(...args));
  say(['There’s a', 'good', 'feed'], {
    left: 96,
    top: 84,
    size: 176,
    from: b(0.75),
    to: b(8),
    color: INK,
  });
  say(['in here', 'somewhere.'], {
    right: 96,
    top: 700,
    size: 146,
    from: b(3.5),
    to: b(8),
    color: INK,
  });
  say(['One click.'], { left: 96, top: 84, size: 190, from: b(15.25), to: b(18), color: '#fff' });
  say(['Gone.'], { right: 96, top: 800, size: 230, from: b(16), to: b(18), color: '#fff' });
  say(['Now pick', 'a color.'], {
    left: 96,
    top: 84,
    size: 176,
    from: b(18.1),
    to: b(20),
    color: '#fff',
  });
  const ember = FILM.themes.at(-1);
  say(['Twelve themes.'], {
    left: 96,
    top: 84,
    size: 180,
    from: b(26.1),
    to: b(28.5),
    color: ember.bg,
  });
  say(['Or make', 'your own.'], {
    right: 96,
    top: 560,
    size: 150,
    from: b(26.7),
    to: b(28.5),
    color: ember.bg,
  });
  say(['So save it.'], {
    left: 96,
    top: 84,
    size: 190,
    from: b(31.75),
    to: b(33.4),
    color: ember.bg,
  });
  say(['Download', 'the photo,', 'GIF or video.'], {
    left: 96,
    top: 336,
    size: 116,
    from: b(34),
    to: b(37),
    color: ember.bg,
  });
  say(['And actually', 'find it again.'], {
    left: 96,
    top: 330,
    size: 168,
    from: b(37.4),
    to: b(42),
    color: ember.bg,
  });
  say(['No account.'], {
    left: 96,
    top: 250,
    size: 176,
    from: at('facts', 0),
    to: b(45.3),
    color: '#fff',
  });
  say(['No tracking.'], {
    left: 96,
    top: 440,
    size: 176,
    from: at('facts', 1),
    to: b(45.3),
    color: '#fff',
  });
  say(['Stays in your browser.'], {
    left: 96,
    top: 650,
    size: 104,
    from: at('facts', 2),
    to: b(45.3),
    color: '#8fd0fb',
  });

  // The logo, drawn as its own two layers.
  set.mark =
    flat(`<svg id="mark" viewBox="0 0 24 24" width="400" height="400" style="left:760px;top:120px">
    <path id="low" d="M13 21.740a2 2 0 0 1-2 0L2.500 16.870a1 1 0 0 1 0-1.740L11 10.260a2 2 0 0 1 2 0l8.500 4.870a1 1 0 0 1 0 1.740Z" fill="none" stroke="${BLUE}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path id="top" d="M13 13.740a2 2 0 0 1-2 0L2.500 8.870a1 1 0 0 1 0-1.740L11 2.260a2 2 0 0 1 2 0l8.500 4.870a1 1 0 0 1 0 1.740Z" fill="${BLUE}" stroke="${BLUE}" stroke-width="1.8" stroke-linejoin="round"/></svg>`);
  set.name = flat(
    '<div class="cap" style="left:0;right:0;top:560px;text-align:center;font-size:214px;color:#fff"><span>Better</span> <span style="font-weight:300">Xtension</span></div>',
  );
  set.line = flat(
    `<div class="cap" style="left:0;right:0;top:806px;text-align:center;font-size:84px;color:${BLUE}"><span>Your X,</span> <span>your way.</span></div>`,
  );
  set.note = flat(
    '<div id="note" style="color:#7f8b96">An independent project, not affiliated with X Corp.</div>',
  );
  return Promise.all([
    document.fonts.load('800 100px Bricolage'),
    document.fonts.load('300 100px Bricolage'),
    ...[...document.images].map((image) => image.decode()),
  ]);
}

/* ------------------------------------------------------------------ the camera */
const VIEW = {
  belt: { x: 598, y: 0, sx: 960, sy: 540, s: 0.56, rx: 50, rz: 34 },
  junk: { x: 660, y: 1480, sx: 900, sy: 655, s: 0.46, rx: 54, rz: 38 },
};
const camera = ({ x, y, z = 0, sx, sy, s, rx, rz }) => {
  $('world').style.transform =
    `translate(${sx}px,${sy}px) scale3d(${s},${s},${s}) rotateX(${rx}deg) rotateZ(${rz}deg) translate3d(${-x}px,${-y}px,${-z}px)`;
  const turn = (rz * Math.PI) / 180;
  const deep = 1.25 * Math.tan((rx * Math.PI) / 180);
  // In small steps: every change makes Chrome paint every layer again.
  const step = (x) => `${(Math.round(x * 25) / 25).toFixed(2)}px`;
  const edge = [step(Math.sin(turn) * deep), step(Math.cos(turn) * deep)];
  if (String(edge) === String(camera.edge)) return;
  camera.edge = edge;
  $('world').style.setProperty('--ex', edge[0]);
  $('world').style.setProperty('--ey', edge[1]);
};
const between = (from, to, p) =>
  Object.fromEntries(
    Object.keys({ ...from, ...to }).map((key) => [key, mix(from[key] ?? 0, to[key] ?? 0, p)]),
  );
const hide = (...items) => items.flat().forEach((item) => item.put({ x: 0, y: 0, o: 0 }));

/** The floor's color, and the next one spreading over it from the middle of the stage. */
const FLOORS = () => [
  [0, PAPER],
  [at('click'), BLUE],
  ...set.sheets.slice(1).map((sheet, i) => [at('themes', i), sheet.theme.accent]),
  [at('facts', 0), INK],
];
function floor(t) {
  const list = floor.list ?? (floor.list = FLOORS());
  const now = list.findLastIndex(([from]) => t >= from);
  const p = out(seg(t, list[now][0], list[now][0] + 0.42));
  $('floor').style.background = list[Math.max(0, now - (p < 1 ? 1 : 0))][1];
  $('flood').style.background = list[now][1];
  $('flood').style.clipPath = `circle(${p * 1200}px at 960px 600px)`;
}

/* ------------------------------------------------------------------ the scenes */
function belt(t) {
  const on = t < at('page') + 0.35;
  if (!on) {
    set.tags.forEach((tag) => (tag.style.display = 'none'));
    return hide(set.belt);
  }
  // Three swipes of a thumb, each running out, and the belt stops where the junk is thickest.
  const swipe = (from, to) => out(seg(t, b(from), b(to)));
  const total = set.origin - 420;
  const run =
    total *
    (0.1 * seg(t, 0, b(2)) + 0.3 * swipe(0.25, 2.6) + 0.3 * swipe(2.5, 5) + 0.3 * swipe(4.9, 7.5));
  const start = set.origin - total;
  const top = start + run;
  const closing = io(seg(t, at('close'), at('close') + 0.55));
  const away = inn(seg(t, at('page') - 0.05, at('page') + 0.3));

  const settle = io(seg(t, b(7), b(8.6)));
  const view = between(VIEW.belt, VIEW.junk, settle);
  view.y = mix(top + 620, set.origin + 1330, settle) - 260 * closing;
  view.s = mix(view.s, 0.56, io(seg(t, at('close'), at('close') + 1.4)));
  view.s *= 1 + 0.02 * seg(t, b(8.6), at('click'));
  camera(view);

  for (const row of set.belt) {
    let { y } = row;
    y = mix(y, row.closed, closing);
    let [x, z, rz, rx, o] = [598, 0, 0, 0, 1];
    if (Math.abs(y - view.y) > 3400) o = 0;
    if (row.group >= 0 && row.junk) {
      const up = seg(t, at('lift', row.group), at('lift', row.group) + 0.4);
      const go = inn(seg(t, at('fling', row.group), at('fling', row.group) + 0.5));
      z =
        [330, 430, 350, 400][row.group] * back(up) * (up > 0) +
        8 * Math.sin(t * 3 + row.group) * up;
      x += 3600 * go;
      z += 500 * go;
      rz = -34 * go;
      if (go >= 1) o = 0;
    }
    z -= 900 * away;
    o *= 1 - away;
    row.put({ x, y, z, rz, rx, o, floorZ: 0 });
  }
  set.tags.forEach((tag, i) => {
    const p = seg(t, at('lift', i) + 0.12, at('lift', i) + 0.42);
    const go = seg(t, at('fling', i) - 0.02, at('fling', i) + 0.08);
    tag.style.display = p > 0 && go < 1 ? 'block' : 'none';
    if (p <= 0 || go >= 1) return;
    const spot = onScreen(set.tagged[i], 0.12, 0.35);
    const stem = [128, 74, 74, 74][i];
    tag.style.setProperty('--stem', `${stem}px`);
    tag.style.transformOrigin = `42px ${stem + 70}px`;
    tag.style.opacity = seg(p, 0, 0.2) * (1 - go);
    tag.style.transform = `translate(${spot.x - 42}px,${spot.y - stem - 74}px) scale(${back(p)})`;
  });
}
function clean(t) {
  const enter = seg(t, at('cleanIn'), at('cleanIn') + 0.4);
  const leave = seg(t, at('close') - 0.1, at('close') + 0.2);
  set.clean.style.display = enter > 0 && leave < 1 ? 'block' : 'none';
  if (enter <= 0 || leave >= 1) return;
  const pressed = press(t, at('click'));
  set.clean.style.left = '1440px';
  set.clean.style.top = '610px';
  set.clean.style.opacity = seg(enter, 0, 0.25) * (1 - leave);
  set.clean.style.transform = `translateY(${460 * (1 - back(enter)) + 300 * inn(leave)}px) rotate(${mix(9, 2.5, out(enter))}deg) scale(${1 - (1 - pressed) * 0.35})`;
  set.clean.lastChild.style.opacity = t >= at('click') ? 1 : 0;
}

const HOME = { x: 1130, y: 800 }; // the middle of a page sheet
const PILE = { ...HOME, sx: 960, sy: 690, s: 0.47, rx: 54, rz: 38 };
const TWIST = [0, 2.4, -1.8, 1.2, -2.8, 2, -1.1, 2.9, -2.2, 1.5, -1.6, 2.3, 0];
function pile(t) {
  const from = at('page') - 0.12;
  if (t < from || t >= at('drop') + 0.5) {
    hide(set.sheets);
    set.themeNames.forEach((name) => (name.style.display = 'none'));
    return;
  }
  const lands = [at('page'), ...CUE.themes.map(b)];
  const landed = lands.filter((when) => t >= when).length;
  const fan =
    io(seg(t, at('fan'), at('fan') + 1)) * (1 - io(seg(t, at('drop') - 0.32, at('drop'))));
  const fall = inn(seg(t, at('drop') - 0.05, at('drop') + 0.42));
  const thud = lands.reduce(
    (sum, when) => sum + (t >= when ? Math.exp(-14 * (t - when)) * Math.cos(34 * (t - when)) : 0),
    0,
  );
  const view = { ...PILE };
  const height = Math.max(0, landed - 1) * 26;
  view.z = mix(height, 12 * 118 * 0.5, fan) + 14 * thud;
  view.s = mix(mix(0.54, PILE.s, io(seg(t, at('page'), at('themes', 0)))), 0.3, fan);
  view.rx = mix(PILE.rx, 66, fan);
  view.rz =
    PILE.rz + mix(0, 9, seg(t, at('page'), at('fan'))) + mix(0, 7, seg(t, at('fan'), at('drop')));
  view.sx = mix(960, 720, fan);
  view.sy = mix(PILE.sy, 650, fan);
  if (t >= at('page') - 0.05) camera(view);
  set.pileView = view; // posts() moves on from here
  set.sheets.forEach((sheet, i) => {
    const p = seg(t, lands[i] - 0.24, lands[i]);
    const rest = mix(i * 26, i * 118, fan);
    sheet.put({
      ...HOME,
      x: HOME.x + (i % 2 ? 14 : -14) * (i > 0),
      z: rest + 1500 * (1 - p) ** 1.6 - 2600 * fall,
      rz: TWIST[i] * (1 - fan) + 16 * (1 - p),
      o: seg(p, 0, 0.35) * (1 - seg(fall, 0.6, 1)),
      // Only a falling sheet has a shadow; thirteen large blurs a frame are slow.
      floorZ: p < 1 ? (i ? rest - 26 : 0) : rest,
    });
  });
  set.themeNames.forEach((name, i) => {
    const [mine, next] = [at('themes', i), i < 11 ? at('themes', i + 1) : at('fan') + 0.02];
    name.style.display = t >= mine && t < next ? 'block' : 'none';
    name.style.transform = `translateX(${-46 * (1 - out(seg(t, mine, mine + 0.16)))}px)`;
  });
}

function posts(t) {
  const [from, to] = [at('drop') - 0.05, at('facts', 0) + 0.6];
  if (t < from || t >= to) return hide(set.posts, set.library);
  const post = Object.fromEntries(set.posts.map((item) => [item.name, item]));
  const [sam, ada] = [post['Sam Reyes'], post['Ada Okafor']];
  // Close on the post that says it best, then the photo, then the whole library.
  const all = { x: 598, y: 1050, sx: 1050, sy: 560, s: 0.5, rx: 46, rz: 24 };
  const joke = { x: 598, y: sam.y, sx: 960, sy: 640, s: 1.3, rx: 26, rz: 9 };
  const photo = { x: 598, y: ada.y, sx: 1330, sy: 550, s: 0.93, rx: 24, rz: 10 };
  const shelf = { x: 598, y: ada.y, sx: 1400, sy: 700, s: 0.8, rx: 0, rz: 0 };
  let view = between(all, joke, io(seg(t, b(30), b(31))));
  if (t < at('drop') + 0.45)
    view = between(set.pileView, view, io(seg(t, from, at('drop') + 0.45)));
  view.s *= 1 + 0.035 * seg(t, b(31), at('photo'));
  view = between(view, photo, io(seg(t, at('photo'), at('photo') + 0.55)));
  view.s *= 1 + 0.03 * seg(t, at('photo') + 0.5, at('panel'));
  view = between(view, shelf, io(seg(t, at('panel') - 0.15, at('panel') + 0.5)));
  view.s *= 1 + 0.05 * out(seg(t, at('type', 5), at('type', 5) + 0.6));
  camera(view);

  // One post at a time holds the stage; the others wait underneath.
  const solo = {
    [sam.name]: io(seg(t, b(30), b(30.8))),
    [ada.name]: io(seg(t, at('photo'), at('photo') + 0.45)),
  };
  const stack = io(seg(t, at('panel') - 0.2, at('panel') + 0.3));
  const leave = inn(seg(t, at('facts', 0) - 0.1, at('facts', 0) + 0.3));
  set.posts.forEach((item, i) => {
    const p = seg(t, at('posts', i) - 0.22, at('posts', i));
    const mine = item === sam ? at('save') : item === ada ? at('photo') + 0.4 : b(36.2 + i * 0.12);
    const pop = Math.sin(Math.PI * seg(t, mine, mine + 0.3));
    item.saved.style.opacity = t >= mine ? 1 : 0;
    item.chips?.forEach(
      (chip, n) =>
        (chip.style.opacity =
          t >= [mine + 0.1, at('downloaded')][n] && t < at('panel') - 0.2 ? 1 : 0),
    );
    const under =
      (item === ada
        ? solo[sam.name] * (1 - solo[ada.name])
        : item === sam
          ? solo[ada.name]
          : solo[sam.name]) *
      (1 - stack);
    item.put({
      x: 598, // all of them slide into one stack, which the panel lands on
      y: mix(item.y, ada.y, stack),
      z: 1300 * (1 - p) ** 1.6 + 60 * pop + stack * (4 - i) * 24 - 1500 * under,
      rz:
        12 * (1 - p) +
        stack * [3, -4, 1, 5, -2][i] * (1 - seg(t, at('panel') + 0.2, at('panel') + 0.4)),
      s: mix(1, 0.62, stack),
      o: seg(p, 0, 0.35) * (1 - under) ** 2 * (1 - seg(t, at('panel') + 0.22, at('panel') + 0.42)),
    });
  });
  const typed = CUE.type.filter((beat) => t >= b(beat)).length;
  set.library.forEach((frame, i) => {
    const p = seg(t, at('panel') - 0.02, at('panel') + 0.42);
    frame.put({
      x: 598,
      y: ada.y,
      z: 200 + 1500 * (1 - back(p)) * (p < 1),
      rz: 10 * (1 - out(p)) + 1.6,
      o: i === typed ? seg(p, 0, 0.3) * (1 - leave) : 0,
      s: 1 - 0.5 * leave,
    });
  });
}

function cursor(t) {
  const el = set.cursor;
  const post = (name) => set.posts.find((item) => item.name === name);
  let spot = null;
  let when = 0;
  let from = { x: 1990, y: 1130 };
  let go = 1;
  if (t >= at('cleanIn') && t < at('close')) {
    [spot, when, go] = [
      { x: 1600, y: 800 },
      at('click'),
      io(seg(t, at('cleanIn') + 0.2, at('click') - 0.12)),
    ];
    go *= 1 - io(seg(t, at('fling', 1), at('close') - 0.1));
  } else if (t >= b(31.25) && t < at('photo') + 0.1) {
    const sam = post('Sam Reyes');
    spot = onScreen(sam, (sam.save.x * U) / sam.w, (sam.save.y * U) / sam.h);
    [when, go] = [at('save'), io(seg(t, b(31.25), at('save') - 0.12))];
    go *= 1 - io(seg(t, at('save') + 0.22, at('photo') + 0.1));
  } else if (t >= at('photo') + 0.3 && t < at('panel') - 0.1) {
    const { button, w, h } = FILM['photo-saved'];
    spot = onScreen(post('Ada Okafor'), button.x / w, button.y / h);
    [when, go] = [at('download'), io(seg(t, at('photo') + 0.35, at('download') - 0.12))];
    go *= 1 - io(seg(t, at('downloaded'), at('panel') - 0.15));
  }
  el.style.display = spot && go > 0 ? 'block' : 'none';
  if (spot)
    el.style.transform = `translate(${mix(from.x, spot.x - 19, go)}px,${mix(from.y, spot.y - 9, go)}px) scale(${press(t, when)})`;
}

function logo(t) {
  // Two layers land while the facts are read, then slide to the middle and become the logo.
  const [low, top] = ['low', 'top'].map((id) => $(id));
  const on = t >= at('facts', 0) - 0.05;
  set.mark.style.display = on ? 'block' : 'none';
  if (on) {
    const drop = (when) => 1 - back(seg(t, when, when + 0.42));
    const a = drop(at('facts', 0));
    const c = drop(at('facts', 1));
    const squash = seg(t, at('facts', 2), at('facts', 2) + 0.5);
    const lift = 3.2 * (1 - io(squash)); // the layers hang apart, then close up
    low.style.opacity = seg(t, at('facts', 0), at('facts', 0) + 0.1);
    top.style.opacity = seg(t, at('facts', 1), at('facts', 1) + 0.1);
    low.style.transform = `translateY(${-14 * a + lift * 0.4}px)`;
    top.style.transform = `translateY(${-16 * c - lift}px)`;
    const move = io(seg(t, at('logo') - 0.35, at('logo') + 0.3));
    const bump = 0.07 * Math.exp(-7 * Math.max(0, t - at('logo') - 0.25)) * (t > at('logo') + 0.25);
    set.mark.style.transform = `translate(${mix(500, 0, move)}px,${mix(200, 0, move)}px) scale(${mix(1.45, 1, move) + bump})`;
  }
  const words = (el, when, gap) => {
    el.style.display = t >= when ? 'block' : 'none';
    [...el.querySelectorAll('span')].forEach((word, i) => {
      const p = seg(t, when + i * gap, when + i * gap + 0.4);
      word.style.opacity = seg(p, 0, 0.3);
      word.style.transform = `translateY(${0.5 * (1 - back(p))}em)`;
    });
  };
  words(set.name, at('name'), 0.14);
  words(set.line, at('line'), b(0.5));
  set.note.style.opacity = seg(t, b(48), b(48.6));
}

/** What the soundtrack follows, in seconds. */
window.cues = () =>
  Object.fromEntries(Object.entries(CUE).map(([key, beats]) => [key, [beats].flat().map(b)]));

/** The YouTube thumbnail, 1280 x 720. Its bottom right corner stays empty for the time stamp. */
window.thumbnail = () => {
  Object.assign(VIEW.junk, { sx: 1290, sy: 690, s: 0.5 });
  render(at('lift', 3) + 0.6);
  $('stage').style.cssText =
    'width:1920px;height:1080px;right:auto;bottom:auto;transform-origin:0 0;transform:scale(0.66667)';
  for (const el of $('flat').querySelectorAll('.cap, #clean, .cursor')) el.style.display = 'none';
  $('floor').style.background = $('flood').style.background = BLUE;
  flat(
    '<div class="cap" style="left:84px;top:70px;font-size:232px;color:#fff;line-height:.88">Fix<br>your<br>feed.</div>',
  );
  flat(
    `<div class="cap" style="right:84px;top:914px;font-size:80px;color:${INK}">Better <span style="font-weight:400">Xtension</span></div>`,
  );
};

window.render = render;
function render(t) {
  floor(t);
  belt(t);
  clean(t);
  pile(t);
  posts(t);
  cursor(t);
  logo(t);
  for (const draw of captions) draw(t);
}
setup().then(
  () => (document.getElementById('stage').dataset.ready = 'yes'),
  (error) => console.error(error),
);
