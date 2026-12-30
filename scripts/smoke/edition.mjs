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
