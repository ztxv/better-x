/**
 * The soundtrack: the song (music.mjs), and a sound made from scratch for each thing that moves, in
 * one large room and in the song's key, A minor. Returns a stereo 48 kHz WAV.
 */
const RATE = 48000;
/** How loud each is in the mix. */
const [SONG, EFFECTS] = [0.64, 1.05];
export function sound(cue, seconds, song) {
  const n = RATE * seconds;
  const dry = [new Float32Array(n), new Float32Array(n)];
  const room = [new Float32Array(n), new Float32Array(n)];
  let seed = 11;
  const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
  const hz = (note) => 440 * 2 ** ((note - 69) / 12);
  const sine = (f, t) => Math.sin(2 * Math.PI * f * t);
  const BEAT = 0.666867;
  const b = (beats) => beats * BEAT;
  /** Adds wave(t, i/n) at a time; `wet` is how much of it goes into the room. */
  const add = (at, length, volume, pan, wet, wave) => {
    const start = Math.round(at * RATE);
    const count = length * RATE;
    for (let i = Math.max(0, -start); i < count && start + i < n; i++) {
      const v = wave(i / RATE, i / count) * volume;
      const side = typeof pan === 'function' ? pan(i / count) : pan;
      const l = v * Math.cos(((side + 1) * Math.PI) / 4);
      const r = v * Math.sin(((side + 1) * Math.PI) / 4);
      dry[0][start + i] += l;
      dry[1][start + i] += r;
      room[0][start + i] += l * wet;
      room[1][start + i] += r * wet;
    }
  };

  /* ---- instruments */
  /** Felt piano: soft hammer, partials that die at their own pace, two strings a hair apart. */
  const piano = (at, note, v = 0.12, pan = 0) => {
    const f = hz(note);
    add(at, 3.2, v, pan, 0.45, (t) => {
      let x = 0;
      for (let k = 1; k <= 6; k++) {
        const g = f * k * Math.sqrt(1 + 0.0004 * k * k);
        x +=
          ((sine(g, t) + sine(g * 1.0007, t)) * 0.5 * Math.exp(-t * (0.9 + 0.75 * k))) / k ** 1.7;
      }
      return (x + 0.03 * noise() * Math.exp(-t * 90)) * Math.min(1, t * 260);
    });
  };
  /** A glass ping. */
  const glass = (at, note, v = 0.08, pan = 0) => {
    const f = hz(note);
    add(
      at,
      1.6,
      v,
      pan,
      0.9,
      (t) =>
        (sine(f, t) * Math.exp(-t * 4.5) +
          0.4 * sine(f * 2.756, t) * Math.exp(-t * 11) +
          0.16 * sine(f * 5.404, t) * Math.exp(-t * 24)) *
        Math.min(1, t * 1200),
    );
  };
  /** Air moving past: filtered noise that opens and closes. */
  const air = (at, length, v = 0.2, from = -0.6, to = 0.6, peak = 0.5, bright = 0.24) => {
    let [x, y] = [0, 0];
    add(
      at,
      length,
      v,
      (p) => from + (to - from) * p,
      0.5,
      (t, p) => {
        const open = p < peak ? (p / peak) ** 2.2 : ((1 - p) / (1 - peak)) ** 1.6;
        x += (noise() - x) * (0.015 + bright * open);
        y += (x - y) * 0.012;
        return (x - y) * open * 2.4;
      },
    );
  };
  /** A low hit that fills the room. */
  const hit = (at, v = 0.7) => {
    let low = 0;
    add(at, 2.2, v, 0, 0.28, (t) => {
      low += (noise() - low) * 0.06;
      return (
        Math.sin(2 * Math.PI * (34 * t + 5.5 * (1 - Math.exp(-t * 15)))) *
          Math.exp(-t * 2.5) *
          Math.min(1, t * 500) +
        low * 1.4 * Math.exp(-t * 15)
      );
    });
  };
  const click = (at, v = 0.3, f = 1900) => {
    for (const [delay, pitch, gain] of [
      [0, f, 1],
      [0.065, f * 0.76, 0.5],
    ])
      add(
        at + delay,
        0.03,
        v * gain,
        0.15,
        0.25,
        (t) => (sine(pitch, t) + 0.4 * noise()) * Math.exp(-t * 260),
      );
  };

  /* ---- what happens on screen */
  air(0.05, 2.1, 0.16, -0.9, 0.9, 0.5, 0.12);
  hit(cue.on[0], 0.34);
  glass(cue.on[0], 81, 0.05, -0.2);
  air(b(6.3), b(1.9), 0.3, 0.3, 0, 0.93);
  hit(cue.title[0], 0.85);
  cue.junk.forEach((at, i) => {
    hit(at, 0.42);
    glass(at, [76, 74, 72, 69][i], 0.05, 0.4);
    air(at + b(0.45), b(0.8), 0.36, 0.2, 0.8, 0.45, 0.16);
  });
  hit(cue.posts[0], 0.8);
  [64, 71, 76, 79].forEach((note, i) =>
    piano(cue.posts[0] + i * 0.03, note, 0.11, (i - 1.5) * 0.4),
  );
  hit(cue.color[0], 0.5);
  const scale = [69, 72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96];
  cue.wipe.forEach((at, i) => {
    glass(at, scale[i], 0.052, i % 2 ? 0.5 : -0.5);
    air(at - 0.05, 0.42, 0.14, -0.6, 0.6, 0.5, 0.3);
  });
  air(cue.apart[0] - b(1.4), b(1.5), 0.34, -0.3, 0.1, 0.94);
  hit(cue.apart[0], 0.95);
  cue.sheets.forEach((at, i) => glass(at, scale[i] - 12, 0.034, -0.6 + i * 0.11));
  air(cue.shut[0] - b(0.3), b(0.95), 0.42, 0.4, 0, 0.9);
  click(cue.saved[0], 0.34);
  hit(cue.saved[0], 0.3);
  [76, 81, 88].forEach((note, i) => glass(cue.saved[0] + 0.02 + i * 0.07, note, 0.075, 0.2));
  click(cue.download[0], 0.34);
  [72, 79, 84].forEach((note, i) => glass(cue.download[0] + 0.02 + i * 0.07, note, 0.07, 0.3));
  air(cue.library[0] - 0.25, 0.7, 0.2, 0.7, -0.1, 0.4);
  cue.type.forEach((at, i) =>
    add(
      at,
      0.06,
      0.2,
      0.1,
      0.2,
      (t) => (sine(620 + (i % 3) * 70, t) * 0.6 + noise()) * Math.exp(-t * 130),
    ),
  );
  glass(cue.type.at(-1) + 0.16, 88, 0.06, 0.2);
  air(b(33.3), b(1.4), 0.16, -0.5, 0.4);
  cue.facts.forEach((at, i) => {
    hit(at, 0.72);
    piano(at, [45, 45, 40][i], 0.16);
    piano(at, [76, 72, 71][i], 0.1, 0.2);
  });
  air(cue.icon[0] - b(0.9), b(1), 0.4, 0.5, 0, 0.94);
  hit(cue.icon[0], 1);
  [57, 60, 64, 69, 72, 76].forEach((note, i) =>
    piano(cue.name[0] + i * b(1 / 6), note, 0.12, (i - 2.5) * 0.25),
  );
  [83, 88, 95].forEach((note, i) => glass(cue.line[0] + i * 0.2, note, 0.045, (i - 1) * 0.5));

  /* ---- the room: eight delays feeding each other, darker with every pass */
  const SIZE = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116].map((x) => Math.round(x * 2.3));
  const lines = SIZE.map((size) => new Float32Array(size));
  const damp = new Float32Array(8);
  const pre = Math.round(0.022 * RATE);
  for (let i = 0; i < n; i++) {
    const taps = lines.map((line, k) => line[i % SIZE[k]]);
    const mean = taps.reduce((sum, x) => sum + x, 0) / 4;
    for (let k = 0; k < 8; k++) {
      damp[k] += (taps[k] - mean - damp[k]) * 0.42;
      lines[k][i % SIZE[k]] = damp[k] * 0.9 + (i >= pre ? room[k % 2][i - pre] * 0.34 : 0);
    }
    dry[0][i] += (taps[0] + taps[2] - taps[4] + taps[6]) * 0.42;
    dry[1][i] += (taps[1] + taps[3] - taps[5] + taps[7]) * 0.42;
  }

  /* ---- the mix: the song gives way a little under each hit, so neither has to shout */
  const hits = [cue.title, cue.junk, cue.posts, cue.color, cue.apart, cue.facts, cue.icon].flat();
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const last = hits.findLast((at) => t >= at - 0.01);
    const give = last === undefined ? 0 : Math.exp(-Math.max(0, t - last) * 7);
    const gain = SONG * (1 - 0.16 * give);
    for (const c of [0, 1]) dry[c][i] = dry[c][i] * EFFECTS + song[c][i] * gain;
  }

  /* ---- to a file */
  const fade = (i) => Math.min(1, i / (0.01 * RATE), (n - i) / (1.1 * RATE));
  // Straight up to a point, then rounded off below full scale.
  const ceiling = (x) => {
    const over = Math.abs(x) - 0.62;
    return over <= 0 ? x : Math.sign(x) * (0.62 + 0.22 * Math.tanh(over / 0.22));
  };
  const wav = Buffer.alloc(44 + n * 4);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + n * 4, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 4, 28);
  wav.writeUInt16LE(4, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++)
    for (const c of [0, 1])
      wav.writeInt16LE(Math.round(ceiling(dry[c][i]) * fade(i) * 32767), 44 + i * 4 + c * 2);
  return wav;
}
