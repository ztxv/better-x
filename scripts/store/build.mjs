/**
 * Builds the Chrome Web Store edition into `.output/chrome-mv3-store`, then checks it.
 *
 *   npm run build:store     the unpacked build
 *   npm run zip:store       that, plus the zip to upload (.output/better-x-store-<version>.zip)
 *
 * A script rather than `BX_EDITION=store wxt build` so the same command works on Windows.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function run(script, args, env = {}) {
  const { status } = spawnSync(process.execPath, [path.join(ROOT, script), ...args], {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, ...env },
  });
  if (status !== 0) process.exit(status ?? 1);
}

run('node_modules/wxt/bin/wxt.mjs', [process.argv.includes('--zip') ? 'zip' : 'build'], {
  BX_EDITION: 'store',
});
run('scripts/store/verify.mjs', []);
