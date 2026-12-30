import { fileURLToPath } from 'node:url';
import { configDefaults, defineConfig } from 'vitest/config';

/**
 * `npm run test:store`: the shared tests again, with `#edition/*` resolved to the Chrome Web Store
 * edition as `wxt.config.ts` does for that build. Left out: tests of what that edition does not
 * have, and tests whose subject is the full edition's own catalog or the demo built from it.
 */
export default defineConfig({
  resolve: {
    alias: [
      // The shared tests quote the full edition's name, so they run under it here too: renaming the
      // Store edition must not break them. `src/edition/edition.test.ts` covers the real one.
      {
        find: '#edition/brand',
        replacement: fileURLToPath(new URL('./src/edition/full/brand.ts', import.meta.url)),
      },
      {
        find: /^#edition\//,
        replacement: fileURLToPath(new URL('./src/edition/store/', import.meta.url)),
      },
    ],
  },
  test: {
    env: { BX_EDITION: 'store' },
    exclude: [
      ...configDefaults.exclude,
      'src/insights/**',
      'src/plugins/**',
      'src/spotify/**',
      'src/x/about-*.test.ts',
      'src/runtime/accounts.test.ts',
      'src/features/twitter-bird.test.ts',
      'src/lib/settings-filter.test.ts',
      'src/lib/settings-backup-smart.test.ts',
      'src/sidepanel/smart-panels.test.tsx',
      'src/demo-engine.test.ts',
    ],
  },
});
