/**
 * The soundtrack, made from scratch: felt piano, a soft pad and a deep, sparse beat at 100 BPM in D,
 * with a sound for each thing that moves, all in one large room. Returns a stereo 48 kHz WAV.
 */
const RATE = 48000;
export function sound(cue, seconds) {
  const n = RATE * seconds;
  const dry = [new Float32Array(n), new Float32Array(n)];
  const room = [new Float32Array(n), new Float32Array(n)];
  let seed = 11;
  const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
  const hz = (note) => 440 * 2 ** ((note - 69) / 12);
  const sine = (f, t) => Math.sin(2 * Math.PI * f * t);
  const BEAT = 0.6;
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
  const kick = (at, v = 0.6) =>
    add(
      at,
      0.5,
      v,
      0,
      0.04,
      (t) =>
        Math.sin(2 * Math.PI * (43 * t + 3.6 * (1 - Math.exp(-t * 34)))) *
        Math.exp(-t * 7.5) *
        Math.min(1, t * 600),
    );
  const snap = (at, v = 0.2) => {
    let [low, last] = [0, 0];
    add(at, 0.12, v, 0.1, 0.9, (t) => {
      low += (noise() - low) * 0.5;
      const high = low - last;
      last += high * 0.25;
      return high * (Math.exp(-t * 60) + (t < 0.02 ? 0.7 * Math.exp(-(t % 0.01) * 500) : 0)) * 2;
    });
  };
  const hat = (at, v = 0.02, pan = 0.3) => {
    let last = 0;
    add(at, 0.05, v, pan, 0.15, (t) => {
      const x = noise();
      const y = x - last;
      last = x;
      return y * Math.exp(-t * 110);
    });
  };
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
  const pad = (from, length, notes, v = 0.03) =>
    notes.forEach((note, i) => {
      for (const side of [-0.8, 0.8]) {
        const f = hz(note) * (1 + side * 0.0025);
        add(from, length + 0.8, v, side, 0.5, (t) => {
          const shape = Math.min(1, t / 0.7) * Math.min(1, (length + 0.8 - t) / 0.8);
          const warm = 0.55 + 0.25 * sine(0.13 + i * 0.03, t + i);
          return (sine(f, t) + warm * 0.5 * sine(2 * f, t) + warm * 0.22 * sine(3 * f, t)) * shape;
        });
      }
    });
  const bass = (at, note, length, v = 0.26) =>
    add(
      at,
      length,
      v,
      0,
      0.03,
      (t) =>
        Math.tanh(1.5 * (sine(hz(note), t) + 0.3 * sine(2 * hz(note), t) * Math.exp(-t * 5))) *
        Math.min(1, t * 90) *
        Math.min(1, (length - t) * 14) *
        Math.exp(-t * 0.8),
    );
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

  /* ---- the music: Dmaj9, Bm9, Gmaj9, Asus, a bar (four beats) each */
  const chords = [
    [38, 57, 61, 64, 66],
    [35, 57, 61, 62, 66],
    [31, 57, 59, 62, 66],
    [33, 57, 59, 62, 64],
  ];
  const bar = (beat) => chords[Math.floor((beat - 10) / 4 + 8) % 4];
  add(
    0,
    b(8.2),
    0.13,
    0,
    0.3,
    (t, p) =>
      (sine(hz(26), t) + 0.5 * sine(hz(38), t) + 0.12 * sine(hz(45) * 1.002, t)) *
      Math.min(1, t / 1.5) *
      (0.5 + 0.5 * p),
  );
  pad(b(1.5), b(6.5), [57, 61, 64], 0.016);
  [
    [0.6, 81],
    [2.1, 78],
    [3.5, 76],
    [4.1, 73],
    [5.5, 78],
    [6.9, 76],
  ].forEach(([at, note], i) => piano(b(at), note, 0.085, i % 2 ? 0.35 : -0.35));
  pad(b(8), b(2), [57, 61, 64, 66], 0.03);
  for (let at = 10; at < 40; at += 4)
    pad(b(at), b(Math.min(4, 40 - at)), bar(at).slice(1), at < 14 ? 0.02 : 0.032);
  const riff = [1, null, 3, null, 4, null, 2, 3]; // eighths, over two beats and answered over the next two
  const quiet = (at) =>
    (at >= 14.9 && at < 15) || (at >= 23.6 && at < 24.25) || (at >= 29.2 && at < 31);
  for (let at = 10; at < 40; at += 0.5) {
    const chord = bar(at);
    const step = Math.round((at - 10) * 2) % 8;
    const full = (at >= 15 && at < 29) || (at >= 34 && at < 39.5);
    if (quiet(at)) continue;
    if (step === 0 || step === 5) {
      kick(b(at), full ? 0.55 : 0.4);
      bass(b(at), chord[0] + (chord[0] < 33 ? 12 : 0), b(step ? 0.9 : 1.6), full ? 0.27 : 0.18);
    }
    if (step === 4 && at >= 15) snap(b(at), full ? 0.2 : 0.12);
    if (full) {
      hat(b(at), step % 2 ? 0.032 : 0.016, step % 4 < 2 ? 0.35 : -0.3);
      if (step % 2) hat(b(at + 0.25), 0.011, -0.4);
    }
    if (riff[step] !== null && at >= 15)
      piano(b(at), chord[riff[step]] + 12, full ? 0.07 : 0.05, step % 2 ? 0.4 : -0.35);
  }

  /* ---- what happens on screen */
  air(0.05, 2.1, 0.16, -0.9, 0.9, 0.5, 0.12);
  hit(cue.on[0], 0.34);
  glass(cue.on[0], 81, 0.05, -0.2);
  air(b(6.3), b(1.9), 0.3, 0.3, 0, 0.93);
  hit(cue.title[0], 0.85);
  cue.junk.forEach((at, i) => {
    hit(at, 0.42);
    glass(at, [74, 73, 69, 66][i], 0.05, 0.4);
    air(at + b(0.5), b(1), 0.36, 0.2, 0.8, 0.45, 0.16);
  });
  hit(cue.posts[0], 0.8);
  [62, 69, 73, 78].forEach((note, i) =>
    piano(cue.posts[0] + i * 0.03, note, 0.11, (i - 1.5) * 0.4),
  );
  hit(cue.color[0], 0.5);
  const scale = [69, 71, 73, 74, 76, 78, 81, 83, 85, 86, 88, 90];
  cue.wipe.forEach((at, i) => {
    glass(at + 0.06, scale[i], 0.052, i % 2 ? 0.5 : -0.5);
    air(at - 0.05, 0.42, 0.14, -0.6, 0.6, 0.5, 0.3);
  });
  air(cue.apart[0] - b(0.9), b(1), 0.34, -0.3, 0.1, 0.94);
  hit(cue.apart[0], 0.95);
  for (let i = 0; i < 12; i++)
    glass(cue.apart[0] + b(0.6) + i * 0.075, scale[i] - 12, 0.034, -0.6 + i * 0.11);
  air(cue.shut[0] - b(0.3), b(1), 0.42, 0.4, 0, 0.9);
  click(cue.saved[0], 0.34);
  hit(cue.saved[0], 0.3);
  [74, 81, 86].forEach((note, i) => glass(cue.saved[0] + 0.02 + i * 0.07, note, 0.075, 0.2));
  click(cue.download[0], 0.34);
  [69, 78, 85].forEach((note, i) => glass(cue.download[0] + 0.02 + i * 0.07, note, 0.07, 0.3));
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
  glass(cue.type.at(-1) + 0.16, 86, 0.06, 0.2);
  air(b(36.2), b(1.6), 0.16, -0.5, 0.4);
  cue.facts.forEach((at, i) => {
    hit(at, 0.72);
    piano(at, [50, 47, 45][i], 0.16);
    piano(at, [69, 66, 64][i], 0.1, 0.2);
  });
  air(cue.icon[0] - b(0.9), b(1), 0.4, 0.5, 0, 0.94);
  hit(cue.icon[0], 1);
  pad(cue.icon[0], b(5.2), [50, 57, 61, 64, 66], 0.036);
  bass(cue.icon[0], 38, 2.6, 0.3);
  [62, 66, 69, 73, 76, 81].forEach((note, i) =>
    piano(cue.name[0] + i * 0.11, note, 0.12, (i - 2.5) * 0.25),
  );
  [85, 88, 93].forEach((note, i) => glass(cue.line[0] + i * 0.2, note, 0.045, (i - 1) * 0.5));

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

  /* ---- to a file */
  const fade = (i) => Math.min(1, i / (0.01 * RATE), (n - i) / (0.9 * RATE));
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
      wav.writeInt16LE(
        Math.round(Math.tanh(dry[c][i] * 0.9) * fade(i) * 32000),
        44 + i * 4 + c * 2,
      );
  return wav;
}
