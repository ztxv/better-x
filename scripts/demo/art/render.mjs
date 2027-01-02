/**
 * Renders the demo feed's photos from the shaders beside this file, and draws its portraits, so
 * nothing on the site is a picture of a real place or person. Needs ffmpeg.
 *
 *   CHROME_PATH=... node scripts/demo/art/render.mjs
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../../demo-site/mock');
const [W, H, TILE] = [1600, 900, 100];
const read = (file) => fs.readFileSync(path.join(HERE, file), 'utf8');

execFileSync('node', [path.join(HERE, 'avatars.mjs'), path.join(OUT, 'avatars')]);
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH,
  headless: true,
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []),
  ],
  defaultViewport: { width: W, height: H },
});
for (const name of ['harbor', 'ridge']) {
  const page = await browser.newPage();
  await page.setContent(
    `<body style="margin:0"><canvas width="${W}" height="${H}" style="display:block"></canvas>`,
  );
  await page.evaluate(
    async (source, W, H, TILE) => {
      const gl = document
        .querySelector('canvas')
        .getContext('webgl2', { preserveDrawingBuffer: true });
      const program = gl.createProgram();
      const vertex =
        '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}';
      for (const [type, text] of [
        [gl.VERTEX_SHADER, vertex],
        [gl.FRAGMENT_SHADER, source],
      ]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, text);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
          throw new Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      gl.useProgram(program);
      gl.uniform2f(gl.getUniformLocation(program, 'R'), W, H);
      // In tiles, so no single draw is long enough for Chrome to give up on it.
      gl.enable(gl.SCISSOR_TEST);
      for (let y = 0; y < H; y += TILE)
        for (let x = 0; x < W; x += TILE) {
          gl.scissor(x, y, TILE, TILE);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
          await new Promise((resolve) => setTimeout(resolve));
        }
    },
    read('common.glsl') + read(`${name}.glsl`),
    W,
    H,
    TILE,
  );
  const png = path.join(OUT, 'photos', `${name}.png`);
  await page.screenshot({ path: png });
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    png,
    '-q:v',
    '3',
    png.replace('.png', '.jpg'),
  ]);
  fs.unlinkSync(png);
}
await browser.close();
