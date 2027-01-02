/**
 * The song under the film, cut to it: 30 seconds out of four minutes, joined only on bar lines
 * and always at the same place in the song's four-chord loop, so the joins can't be heard.
 *
 * The song belongs to the developer and isn't in the repository. Put it at
 * docs/store/video/music.mp3, or name it with MUSIC=.
 */
import { execFileSync } from 'node:child_process';

const RATE = 48000;
/** Where the song's first bar starts, and how long a bar is (two beats of the film), in seconds. */
const [START, BAR] = [0.0133, 1.3337335];
/** Runs of the song's bars, in the order the film plays them. */
const CUT = [
  [72, 73], // the breakdown: an edge of light
  [78, 93], // drums, a breath, and the drop on "Your X."
  [158, 160], // thins out, stops for "Free.", and drops again on the logo
  [175, 176], // the last hit, ringing out
];
const JOIN = 0.006;

/** Two channels of 48 kHz samples. */
export function music(file, seconds) {
  const raw = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', `${RATE}`, '-'],
    { maxBuffer: 1 << 29 },
  );
  const song = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  const out = [0, 1].map(() => new Float32Array(RATE * seconds));
  let at = 0;
  for (const [first, last] of CUT) {
    const length = (last - first + 1) * BAR;
    const from = Math.round((START + first * BAR - JOIN) * RATE);
    const to = Math.round((at - JOIN) * RATE);
    const count = Math.round((length + JOIN) * RATE);
    const fade = JOIN * RATE;
    for (let i = Math.max(0, -to); i < count && to + i < RATE * seconds; i++) {
      // Each run comes in over the last moment of the one before it, just ahead of the beat.
      const gain = Math.min(1, i / fade, (count - i) / fade);
      for (const c of [0, 1]) out[c][to + i] += (song[(from + i) * 2 + c] ?? 0) * gain;
    }
    at += length;
  }
  return out;
}
