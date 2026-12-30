import { defineConfig } from 'wxt';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import * as full from './src/edition/full/brand';
import * as store from './src/edition/store/brand';
import { storeLicenses } from './scripts/store/licenses';

/**
 * Two editions build from this source. `full` (the default) has everything. `store`, the Chrome
 * Web Store version, is made by `npm run build:store`, which sets BX_EDITION: every `#edition/*`
 * import then resolves to `src/edition/store` instead of `src/edition/full`, so the Spotify
 * plugin, Account insights and the country filter are never part of the bundle, and the manifest
 * below leaves out what only they need. `scripts/store/verify.mjs` checks the result.
 */
const STORE = process.env.BX_EDITION === 'store';
const { PRODUCT_NAME, DESCRIPTION } = STORE ? store : full;

export default defineConfig({
  modules: [],
  outDirTemplate: STORE ? '{{browser}}-mv{{manifestVersion}}-store' : undefined,
  zip: STORE ? { artifactTemplate: 'better-x-store-{{version}}.zip' } : undefined,
  hooks: {
    'build:publicAssets': (_wxt, files) => {
      if (STORE)
        files.push({ contents: storeLicenses(PRODUCT_NAME), relativeDest: 'licenses.txt' });
    },
  },
  vite: () => ({
    plugins: [
      react(),
      {
        name: 'bx-page-title',
        transformIndexHtml: (html: string) =>
          html.replace(/<title>.*<\/title>/, `<title>${PRODUCT_NAME}</title>`),
      },
    ],
    define: { __BUILD_DATE__: JSON.stringify(new Date().toISOString()) },
    resolve: STORE
      ? {
          alias: [
            {
              find: /^#edition\//,
              replacement: fileURLToPath(new URL('./src/edition/store/', import.meta.url)),
            },
          ],
        }
      : {},
  }),
  manifest: {
    name: PRODUCT_NAME,
    description: DESCRIPTION,
    version: '1.3.5',
    minimum_chrome_version: '116',
    // `downloads` saves media through the browser's own downloader. The first three host
    // permissions are only for the background worker's media checks: X's photo/video CDNs and the
    // public post-metadata endpoint used to find video files. No other site is reachable.
    // `activeTab` (no install warning, no standing access) lets a toolbar click or the shortcut
    // read the clicked tab's URL, so the panel overlay can tell an X tab from any other.
    // Full edition only: `identity` opens Spotify's consent window when the person connects the
    // Spotify plugin (Authorization Code + PKCE; there is no client secret). The Spotify hosts are
    // reached only by that plugin: the token endpoint, the Web API, and cover art (fetched by the
    // worker because X's page may not load images from Spotify's hosts).
    permissions: [
      'storage',
      'sidePanel',
      'downloads',
      'activeTab',
      ...(STORE ? [] : ['identity' as const]),
    ],
    host_permissions: [
      'https://pbs.twimg.com/*',
      'https://video.twimg.com/*',
      'https://cdn.syndication.twimg.com/*',
      ...(STORE
        ? []
        : [
            'https://api.spotify.com/*',
            'https://accounts.spotify.com/*',
            'https://*.scdn.co/*',
            'https://*.spotifycdn.com/*',
            // Only to see a sign-in tab arrive at the Spotify redirect address (the fallback when
            // Chrome's own sign-in window will not open); nothing is fetched from it.
            'https://*.chromiumapp.org/*',
          ]),
    ],
    action: { default_title: `Open ${PRODUCT_NAME}` },
    // The shortcut does exactly what clicking the toolbar icon does, in every mode.
    commands: {
      _execute_action: { suggested_key: { default: 'Alt+Shift+B' } },
    },
    // The panel overlay frames the side panel's page inside x.com, so only X may load it.
    web_accessible_resources: [
      { resources: ['sidepanel.html'], matches: ['https://x.com/*', 'https://twitter.com/*'] },
    ],
    icons: {
      16: 'icons/icon-16.png',
      32: 'icons/icon-32.png',
      48: 'icons/icon-48.png',
      128: 'icons/icon-128.png',
    },
  },
});
