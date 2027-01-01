/** What a built extension calls itself, read from its manifest, so one script tests either edition. */
import fs from 'node:fs';
import path from 'node:path';

export function editionOf(dir) {
  const { name, permissions } = JSON.parse(
    fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'),
  );
  return {
    name,
    /** The Chrome Web Store edition has no Spotify, so no `identity`. */
    store: !permissions.includes('identity'),
    /** Where its downloads go inside the Downloads folder (`DOWNLOAD_FOLDER`). */
    folder: name.replaceAll(' ', '-'),
  };
}

/**
 * Waits for the page a fresh install opens and closes it, as a person would: until then it is the
 * tab in front, and Chrome holds back the pages behind it. Returns whether it opened.
 */
export async function closeWelcome(browser, dir) {
  if (!fs.existsSync(path.join(dir, 'welcome.html'))) return false;
  const target = await browser
    .waitForTarget((t) => t.url().endsWith('/welcome.html'), { timeout: 10000 })
    .catch(() => null);
  await (await target?.page())?.close();
  return !!target;
}
