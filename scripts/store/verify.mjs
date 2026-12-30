/**
 * Checks a built extension against what the Chrome Web Store edition may contain: exactly these
 * permissions, no trace of the excluded features, no address outside the list, no remote code.
 *
 *   node scripts/store/verify.mjs [extension dir]     (default: .output/chrome-mv3-store)
 *
 * Exits 1 and says what is wrong. It reads the built files, not the source, so it also catches
 * something that slipped in through a shared module. (Run it on `.output/chrome-mv3`, the full
 * build, and it must fail: that is how to see the patterns still match something real.)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = path.resolve(process.argv[2] ?? path.join(ROOT, '.output/chrome-mv3-store'));

const PERMISSIONS = ['activeTab', 'downloads', 'sidePanel', 'storage'];
const HOSTS = [
  'https://cdn.syndication.twimg.com/*',
  'https://pbs.twimg.com/*',
  'https://video.twimg.com/*',
];
const X_PAGES = ['https://twitter.com/*', 'https://x.com/*'];

/** Words that only the excluded features use. */
const EXCLUDED = {
  Spotify: /spotify|scdn\.co|chromiumapp|launchWebAuthFlow|chrome\.identity/i,
  Plugins: /bx\.plugins|plugin-card|plugins-panel/i,
  'Account insights': /AboutAccount|bx\.accounts|insights\.|Account insights|based in|\bct0\b/i,
  'Country filter': /filtering\.|Smart filtering|alwaysShow|\bcountr(y|ies)\b|South Asia/i,
  // Twitter's logo, a trademark: the name of the setting and the start of its drawing.
  'Twitter bird': /twitterBird|twitter bird|M23\.643 4\.937/i,
};

/** Every host the built files may name, and why it is there. */
const KNOWN_HOSTS = new Set([
  'x.com', // the site it runs on, links to saved posts
  'twitter.com',
  'pbs.twimg.com', // photos and previews
  'video.twimg.com', // videos and GIFs
  'cdn.syndication.twimg.com', // public post metadata, to find a video's file
  'grok.com', // only in the selectors that hide X's Grok links
  'github.com', // the source link in Settings
  'react.dev', // React's own error text
  'www.w3.org', // XML namespaces
]);

const problems = [];
const same = (what, actual, expected) => {
  const got = JSON.stringify([...(actual ?? [])].sort());
  if (got !== JSON.stringify(expected)) problems.push(`${what} is ${got}`);
};

const manifest = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8'));
same('permissions', manifest.permissions, PERMISSIONS);
same('host_permissions', manifest.host_permissions, HOSTS);
same('optional_permissions', manifest.optional_permissions, []);
same('optional_host_permissions', manifest.optional_host_permissions, []);
for (const script of manifest.content_scripts)
  same('content script matches', script.matches, X_PAGES);
if (manifest.key || manifest.update_url) problems.push('manifest has a key or update_url');

if (!fs.existsSync(path.join(DIR, 'licenses.txt'))) problems.push('licenses.txt is missing');
const files = fs
  .readdirSync(DIR, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => path.join(entry.parentPath, entry.name));
for (const file of files) {
  const name = path.relative(DIR, file);
  if (/\.(png)$/.test(file) || name === 'licenses.txt') continue;
  if (!/\.(js|css|html|json)$/.test(file)) {
    problems.push(`unexpected file ${name}`);
    continue;
  }
  const text = fs.readFileSync(file, 'utf8');
  const around = (index) => text.slice(Math.max(0, index - 40), index + 40).replace(/\s+/g, ' ');
  for (const [feature, pattern] of Object.entries(EXCLUDED)) {
    const match = pattern.exec(text);
    if (match) problems.push(`${name} has ${feature}: …${around(match.index)}…`);
  }
  for (const [, host] of text.matchAll(/https?:\/\/([a-z0-9.*-]+\.[a-z]+)/gi))
    if (!KNOWN_HOSTS.has(host.toLowerCase())) problems.push(`${name} names the host ${host}`);
  for (const pattern of [
    /\beval\(/,
    /new Function\(/,
    /importScripts\(/,
    /<script[^>]+src="https?:/,
  ]) {
    const match = pattern.exec(text);
    if (match) problems.push(`${name} may run remote code: …${around(match.index)}…`);
  }
}

// The full edition's name, left behind in text or split across elements. (Console messages keep
// their `[Better X]` prefix in both editions.)
if (manifest.name !== 'Better X')
  for (const file of files.filter((name) => /\.(js|html|json)$/.test(name))) {
    const match = /(?<!\[)Better X(?![a-z])|"Better"/.exec(fs.readFileSync(file, 'utf8'));
    if (match) problems.push(`${path.relative(DIR, file)} still says ${match[0]}`);
  }

if (problems.length) {
  console.error(`Not fit for the Chrome Web Store edition (${DIR}):`);
  for (const problem of new Set(problems)) console.error(`  - ${problem}`);
  process.exit(1);
}
console.log(
  `OK: "${manifest.name}" ${manifest.version}, ${files.length} files, permissions ${PERMISSIONS.join(', ')}; none of the excluded features.`,
);
