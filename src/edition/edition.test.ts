import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as background from './full/background';
import * as brand from './full/brand';
import * as categories from './full/categories';
import * as consent from './full/consent';
import * as content from './full/content';
import * as features from './full/features';
import * as panel from './full/panel';
import * as runtime from './full/runtime';
import * as settings from './full/settings';
import * as settingsBackup from './full/settings-backup';
import * as storeBackground from './store/background';
import * as storeBrand from './store/brand';
import * as storeCategories from './store/categories';
import * as storeConsent from './store/consent';
import * as storeContent from './store/content';
import * as storeFeatures from './store/features';
import * as storePanel from './store/panel';
import * as storeRuntime from './store/runtime';
import * as storeSettings from './store/settings';
import * as storeSettingsBackup from './store/settings-backup';

const SRC = resolve(__dirname, '..');

/** Each Store module next to the full one it stands in for. */
const PAIRS = {
  background: [background, storeBackground],
  brand: [brand, storeBrand],
  categories: [categories, storeCategories],
  consent: [consent, storeConsent],
  content: [content, storeContent],
  features: [features, storeFeatures],
  panel: [panel, storePanel],
  runtime: [runtime, storeRuntime],
  settings: [settings, storeSettings],
  'settings-backup': [settingsBackup, storeSettingsBackup],
} as const;

/** Every module a file reaches with imports that survive the build (`import type` does not). */
function reachable(entries: string[], edition: 'full' | 'store'): Set<string> {
  const seen = new Set<string>();
  const queue = [...entries];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    if (file.endsWith('.css')) continue;
    const text = readFileSync(file, 'utf8');
    for (const [, spec] of text.matchAll(
      /^(?:import|export)\s+(?!type\b)(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]/gm,
    )) {
      if (spec!.includes('?')) continue; // an asset (`mark.svg?raw`), not a module
      const base = spec!.startsWith('#edition/')
        ? join(SRC, 'edition', edition, spec!.slice('#edition/'.length))
        : spec!.startsWith('.')
          ? resolve(dirname(file), spec!)
          : null;
      if (!base) continue;
      const siblings = readdirSync(dirname(base));
      const name = base.slice(dirname(base).length + 1);
      const hit = [name, `${name}.ts`, `${name}.tsx`].find(
        (n) => siblings.includes(n) && /\.\w+$/.test(n),
      );
      queue.push(hit ? join(dirname(base), hit) : join(base, 'index.ts'));
    }
  }
  return seen;
}
const ENTRIES = [
  'background.ts',
  'content.ts',
  'page-videos.content.ts',
  'theme.content.ts',
  'sidepanel/main.tsx',
  'compact/main.tsx',
].map((name) => resolve(SRC, '../entrypoints', name));
const EXCLUDED =
  /\/(insights|spotify|plugins)\/|\/features\/(insights|filtering|twitter-bird)\.|\/about-|\/runtime\/accounts\.|\/smart-|\/(FilterPanel|InsightsPanel|Plugins|SpotifySettings)\.|extras\.css/;

describe('editions', () => {
  it('the Store edition stands in for every full module, name for name', () => {
    expect(readdirSync(join(SRC, 'edition/store')).sort()).toEqual(
      readdirSync(join(SRC, 'edition/full')).sort(),
    );
    for (const [name, [full, store]] of Object.entries(PAIRS)) {
      const shared = Object.keys(full).sort();
      expect(Object.keys(store).sort(), name).toEqual(shared);
      for (const key of shared)
        expect(typeof (store as Record<string, unknown>)[key], `${name}.${key}`).toBe(
          typeof (full as Record<string, unknown>)[key],
        );
    }
  });

  it('nothing the Store build bundles reaches the excluded features', () => {
    const store = [...reachable(ENTRIES, 'store')].map((file) => file.replaceAll('\\', '/'));
    expect(store.filter((file) => EXCLUDED.test(file))).toEqual([]);
    // The same walk does find them in the full edition, so the check above is not vacuous.
    const full = [...reachable(ENTRIES, 'full')].map((file) => file.replaceAll('\\', '/'));
    expect(full.filter((file) => EXCLUDED.test(file)).length).toBeGreaterThan(20);
  });

  it('the Store name and summary fit the Chrome Web Store’s limits', () => {
    expect(storeBrand.PRODUCT_NAME.length).toBeLessThanOrEqual(75);
    expect(storeBrand.DESCRIPTION.length).toBeLessThanOrEqual(132);
    expect(storeBrand.DOWNLOAD_FOLDER).toMatch(/^[A-Za-z0-9-]+$/);
  });

  it('a full settings backup opens in the Store edition with its extra settings reported', () => {
    const parsed = storeSettingsBackup.parseSmart(
      {
        format: 'x',
        features: { a: true },
        insights: { lookup: 'hover' },
        filter: { mode: 'hide' },
      },
      3,
    );
    expect(parsed).toMatchObject({ found: 2, unsupported: 2, invalid: 0 });
    expect(storeSettingsBackup.smartPatch(parsed.backup, 'replace', {})).toEqual({});
  });
});
