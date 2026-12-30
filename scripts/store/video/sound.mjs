/**
 * The soundtrack, made from scratch: a laid-back beat at 100 BPM in D, wooden mallets, and a sound
 * for each thing that lands, lifts or flies off. Returns a stereo 48 kHz WAV.
 */
const RATE = 48000;
export function sound(cue, seconds) {
  const n = RATE * seconds;
  const [left, right] = [new Float32Array(n), new Float32Array(n)];
  let seed = 11;
  const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
  const add = (at, length, volume, pan, wave) => {
    const start = Math.round(at * RATE);
    const l = volume * Math.cos(((pan + 1) * Math.PI) / 4);
    const r = volume * Math.sin(((pan + 1) * Math.PI) / 4);
    for (let i = Math.max(0, -start); i < length * RATE && start + i < n; i++) {
      const v = wave(i / RATE);
      left[start + i] += v * l;
      right[start + i] += v * r;
    }
  };
  const hz = (note) => 440 * 2 ** ((note - 69) / 12);
  const sine = (f, t) => Math.sin(2 * Math.PI * f * t);
  const BEAT = 0.6;
  const swing = (step) => (Math.floor(step / 2) + (step % 2 ? 0.58 : 0)) * (BEAT / 2); // sixteenths, a little late

  /* ---- instruments */
  const kick = (at, v = 0.62) =>
    add(
      at,
      0.35,
      v,
      0,
      (t) =>
        Math.sin(2 * Math.PI * (46 * t + 4.5 * (1 - Math.exp(-t * 30)))) *
        Math.exp(-t * 9) *
        Math.min(1, t * 700),
    );
  const snap = (at, v = 0.2) => {
    let band = 0;
    let last = 0;
    add(at, 0.16, v, 0.15, (t) => {
      const x = noise();
      band += (x - band) * 0.42;
      const y = band - last;
      last += (band - last) * 0.2;
      return y * (Math.exp(-t * 46) + (t < 0.018 ? 0.6 * Math.exp(-(t % 0.009) * 420) : 0)) * 1.6;
    });
  };
  const shaker = (at, v = 0.03, pan = 0.35) => {
    let last = 0;
    add(at, 0.07, v, pan, (t) => {
      const x = noise();
      const y = x - last;
      last = x;
      return y * Math.sin(Math.PI * Math.min(1, t / 0.07));
    });
  };
  /** A wooden bar: the note, its fourth partial, and the knock of the mallet. */
  const mallet = (at, note, v = 0.14, pan = 0, ring = 5) => {
    const f = hz(note);
    for (const [delay, gain, side] of [
      [0, 1, pan],
      [0.3, 0.22, -pan || 0.5],
    ])
      add(
        at + delay,
        1,
        v * gain,
        side,
        (t) =>
          (sine(f, t) * Math.exp(-t * ring) +
            0.35 * sine(3.98 * f, t) * Math.exp(-t * 26) +
            0.12 * noise() * Math.exp(-t * 260)) *
          Math.min(1, t * 900),
      );
  };
  const bass = (at, note, length, v = 0.26) =>
    add(
      at,
      length,
      v,
      0,
      (t) =>
        Math.tanh(1.3 * (sine(hz(note), t) + 0.22 * sine(2 * hz(note), t))) *
        Math.min(1, t * 120) *
        Math.min(1, (length - t) * 25) *
        Math.exp(-t * 0.9),
    );
  const keys = (at, notes, length, v = 0.034) =>
    notes.forEach((note, i) =>
      [-0.6, 0.6].forEach((side) => {
        const f = hz(note) * (1 + side * 0.002);
        add(
          at,
          length,
          v,
          side,
          (t) =>
            (sine(f, t) + 0.35 * sine(2 * f, t) * Math.exp(-t * 3)) *
            Math.min(1, t * 30) *
            Math.exp(-t * (0.9 + i * 0.1)) *
            Math.min(1, (length - t) * 8),
        );
      }),
    );
  const swish = (at, length, v = 0.2, from = -0.6, to = 0.6) => {
    let a = 0;
    let c = 0;
    const start = Math.round(at * RATE);
    for (let i = Math.max(0, -start); i < length * RATE && start + i < n; i++) {
      const p = i / RATE / length;
      const cut = 0.04 + 0.3 * Math.sin(Math.PI * p);
      a += (noise() - a) * cut;
      c += (a - c) * 0.05;
      const x = (a - c) * v * 2 * Math.sin(Math.PI * p) ** 1.5;
      const pan = from + (to - from) * p;
      left[start + i] += x * Math.cos(((pan + 1) * Math.PI) / 4);
      right[start + i] += x * Math.sin(((pan + 1) * Math.PI) / 4);
    }
  };
  /** A card put down on a pile of cards. */
  const slap = (at, v = 0.4, pan = 0) => {
    let low = 0;
    add(at, 0.14, v, pan, (t) => {
      low += (noise() - low) * 0.22;
      return (
        low * 1.7 * Math.exp(-t * 60) +
        Math.sin(2 * Math.PI * (120 * t + 1.6 * (1 - Math.exp(-t * 60)))) * Math.exp(-t * 34)
      );
    });
  };
  const click = (at, v = 0.3) => {
    for (const [delay, f, gain] of [
      [0, 2300, 1],
      [0.07, 1700, 0.6],
    ])
      add(
        at + delay,
        0.03,
        v * gain,
        0.2,
        (t) => (sine(f, t) + 0.5 * noise()) * Math.exp(-t * 220),
      );
  };
  const pop = (at, note, v = 0.24, pan = 0) => {
    const f = hz(note);
    add(
      at,
      0.16,
      v,
      pan,
      (t) =>
        Math.sin(2 * Math.PI * f * (t + 0.9 * t * t * 3)) *
        Math.exp(-t * 26) *
        Math.min(1, t * 900),
    );
  };
  const boom = (at, v = 0.7) =>
    add(
      at,
      1.4,
      v,
      0,
      (t) =>
        Math.sin(2 * Math.PI * (36 * t + 6 * (1 - Math.exp(-t * 16)))) *
        Math.exp(-t * 3.6) *
        Math.min(1, t * 500),
    );

  /* ---- the tune: Dmaj9, Bm7, Gmaj7, A6, a bar (four beats) each */
  const chords = [
    [50, 54, 57, 61, 64],
    [47, 54, 57, 62, 66],
    [43, 54, 57, 59, 62],
    [45, 54, 57, 61, 66],
  ];
  const riff = [0, null, 2, 4, null, 3, null, 1, 2, null, 4, null, 3, 1, null, null];
  const bar = (index) => chords[index % 4];
  const TOTAL = Math.round(seconds / BEAT);
  for (let beat = 0; beat < TOTAL; beat++) {
    const at = beat * BEAT;
    const chord = bar(Math.floor(beat / 4));
    const intro = beat < 8;
    const hush = beat >= 11 && beat < 13; // before the click
    const facts = beat >= 42 && beat < 45;
    const over = beat >= 45;
    if (beat % 4 === 0 && !over) keys(at, chord.slice(1), 4 * BEAT, intro ? 0.024 : 0.034);
    if (over) continue;
    if (!hush && !facts) {
      kick(at, beat % 2 ? 0.34 : 0.6);
      if (beat % 2 && beat >= 4) snap(at);
      if (beat >= 4)
        for (let step = 0; step < 4; step++)
          shaker(at + swing(step), step % 2 ? 0.018 : 0.034, step % 2 ? -0.3 : 0.35);
    }
    if (beat >= 4 && !hush) {
      bass(at, chord[0] - 12, BEAT * 0.7, facts ? 0.18 : 0.27);
      if (beat % 2 && !facts) bass(at + swing(3), chord[0] - 5, BEAT * 0.3, 0.17);
    }
    for (let step = 0; step < 4; step++) {
      const tone = riff[(beat % 4) * 4 + step];
      if (tone !== null && !hush)
        mallet(
          at + swing(step),
          chord[tone] + 12,
          intro || facts ? 0.07 : 0.085,
          step % 2 ? 0.4 : -0.4,
        );
    }
  }

  /* ---- what happens on screen */
  const [first] = [0];
  for (const beat of [0.25, 2.5, 4.9]) swish(beat * BEAT, 0.5, 0.26, 0.5, -0.5); // the thumb
  slap(cue.stop[first], 0.3);
  cue.lift.forEach((at, i) => {
    pop(at, [62, 66, 69, 73][i], 0.3, (i - 1.5) * 0.3);
    swish(at - 0.05, 0.3, 0.12);
  });
  swish(cue.cleanIn[0], 0.35, 0.16, 0.8, 0.3);
  click(cue.click[0], 0.45);
  boom(cue.click[0], 0.5);
  cue.fling.forEach((at, i) => {
    swish(at + 0.1, 0.45, 0.42, -0.4, 1);
    pop(at + 0.05, [74, 73, 69, 66][i], 0.16, 0.4);
  });
  slap(cue.close[0] + 0.45, 0.6);
  [62, 66, 69, 74].forEach((note, i) =>
    mallet(cue.close[0] + 0.45 + i * 0.05, note + 12, 0.16, (i - 1.5) * 0.4, 3),
  );
  slap(cue.page[0], 0.8);
  boom(cue.page[0], 0.4);
  const scale = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88];
  cue.themes.forEach((at, i) => {
    slap(at, 0.55, i % 2 ? 0.25 : -0.25);
    mallet(at, scale[i], 0.17, i % 2 ? 0.4 : -0.4, 4);
  });
  for (let i = 0; i < 13; i++) slap(cue.fan[0] + 0.1 + i * 0.06, 0.16, -0.5 + i * 0.08); // a riffle
  swish(cue.fan[0], 0.9, 0.18);
  swish(cue.drop[0] - 0.05, 0.4, 0.3, 0, 0);
  cue.posts.forEach((at, i) => slap(at, 0.4, (i - 2) * 0.2));
  click(cue.save[0]);
  [74, 81].forEach((note, i) => mallet(cue.save[0] + i * 0.09, note + 12, 0.17, 0.2, 4));
  swish(cue.photo[0], 0.4, 0.16);
  click(cue.download[0]);
  [69, 74, 78].forEach((note, i) => mallet(cue.downloaded[0] + i * 0.08, note + 12, 0.17, 0.2, 4));
  swish(cue.panel[0] - 0.2, 0.45, 0.2, -0.5, 0.5);
  slap(cue.panel[0] + 0.25, 0.7, 0.3);
  cue.type.forEach((at, i) =>
    add(
      at,
      0.05,
      0.2,
      0.35,
      (t) => (sine(900 + (i % 3) * 130, t) + 0.8 * noise()) * Math.exp(-t * 150),
    ),
  );
  [81, 86].forEach((note, i) => mallet(cue.type.at(-1) + 0.25 + i * 0.1, note, 0.2, 0.3, 3));
  cue.facts.forEach((at, i) => {
    slap(at, 0.8);
    boom(at, 0.42);
    mallet(at, [62, 66, 69][i], 0.2, 0, 3);
  });
  swish(cue.logo[0] - 0.4, 0.5, 0.26, 0.6, 0);
  boom(cue.logo[0] + 0.25, 0.75);
  slap(cue.logo[0] + 0.25, 0.8);
  keys(cue.logo[0] + 0.25, [50, 57, 61, 64, 66], 2.7, 0.06);
  bass(cue.logo[0] + 0.25, 38, 2.2, 0.28);
  [62, 66, 69, 73, 76, 81].forEach((note, i) =>
    mallet(cue.name[0] + i * 0.1, note + 12, 0.14, (i - 2.5) * 0.25, 2.5),
  );
  [78, 81, 86].forEach((note, i) => mallet(cue.line[0] + i * 0.3, note, 0.13, (i - 1) * 0.4, 2.5));

  /* ---- to a file */
  const fade = (i) => Math.min(1, i / (0.01 * RATE), (n - i) / (0.7 * RATE));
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
  for (let i = 0; i < n; i++) {
    wav.writeInt16LE(Math.round(Math.tanh(left[i] * 0.9) * fade(i) * 32000), 44 + i * 4);
    wav.writeInt16LE(Math.round(Math.tanh(right[i] * 0.9) * fade(i) * 32000), 46 + i * 4);
  }
  return wav;
}
