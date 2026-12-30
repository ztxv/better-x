/**
 * The text of `licenses.txt` in the Chrome Web Store package. The licenses of the code that ends up
 * in it ask that their notices go wherever a copy goes, and the package is a copy.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8').trim();

/** Sections of THIRD_PARTY_NOTICES.md whose material the Store edition contains. */
const ADAPTED = ['Control Panel for Twitter', 'Dim Mode for Twitter / X'];
/** npm packages bundled into it (react-dom brings scheduler). */
const PACKAGES = ['react', 'react-dom', 'scheduler', 'lucide-react'];

export function storeLicenses(name: string) {
  const notices = read('THIRD_PARTY_NOTICES.md').split(/^## /m);
  const parts = [[name, read('LICENSE')]];
  for (const title of ADAPTED) {
    const section = notices.find((text) => text.startsWith(`${title}\n`));
    const source = section?.match(/Source: <(.+)>/)?.[1];
    const license = section?.match(/```\n([\s\S]+?)\n```/)?.[1];
    if (!source || !license) throw new Error(`No notice for ${title} in THIRD_PARTY_NOTICES.md`);
    parts.push([`${title} (parts adapted)\n${source}`, license]);
  }
  for (const id of PACKAGES) parts.push([id, read(`node_modules/${id}/LICENSE`)]);
  return parts.map(([title, text]) => `${title}\n\n${text}\n`).join(`\n${'-'.repeat(72)}\n\n`);
}
