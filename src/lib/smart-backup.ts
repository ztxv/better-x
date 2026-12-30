/**
 * The Account insights and Smart filtering sections of a settings backup (`insights`, `filter`):
 * writing, checking, applying and counting them. Composed into `src/lib/settings-backup.ts`
 * through `#edition/settings-backup`, so an edition without those features does not bundle it.
 */

import { resolveSelectable } from '../insights/places';
import { isRecord } from './normalize';
import {
  MAX_ALWAYS_SHOW,
  MAX_COUNTRIES,
  normalizeAlwaysShow,
  normalizeCountries,
  normalizeHandle,
  SMART_DEFAULTS,
  type AlwaysShowEntry,
  type FilterMode,
  type FilterSettings,
  type LookupMode,
  type SmartPatch,
  type SmartSettings,
} from './smart-settings';

const LOOKUPS: readonly LookupMode[] = ['manual', 'hover', 'visible'];
const MODES: readonly FilterMode[] = ['collapse', 'hide', 'highlight'];

/** The top-level sections this part owns; each must be an object when a file has it. */
export const SMART_SECTIONS: readonly string[] = ['insights', 'filter'];

/** What a file may set here, after validation. */
export interface SmartBackup {
  /**
   * True when the file's version knows about account insights and the country filter, so
   * Replace may reset them. A version 1 file cannot name them and leaves them alone.
   */
  smart: boolean;
  insights: { lookup?: LookupMode };
  filter: {
    countries?: string[];
    mode?: FilterMode;
    posts?: boolean;
    quotes?: boolean;
    alwaysShow?: AlwaysShowEntry[];
  };
}

export interface ParsedSmart {
  backup: SmartBackup;
  found: number;
  unsupported: number;
  invalid: number;
}

export function smartForBackup(settings: Partial<SmartSettings>): SmartSettings {
  const filter = settings.filter ?? SMART_DEFAULTS.filter;
  return {
    insights: { lookup: (settings.insights ?? SMART_DEFAULTS.insights).lookup },
    filter: {
      countries: [...filter.countries],
      mode: filter.mode,
      posts: filter.posts,
      quotes: filter.quotes,
      alwaysShow: filter.alwaysShow.map((entry) => ({ ...entry })),
    },
  };
}

/** Reads the sections of a file already known to be a settings backup of this `version`. */
export function parseSmart(data: Record<string, unknown>, version: number): ParsedSmart {
  const insights = (data.insights ?? {}) as Record<string, unknown>;
  const filter = (data.filter ?? {}) as Record<string, unknown>;
  const backup: SmartBackup = { smart: version >= 2, insights: {}, filter: {} };
  let found = 0;
  let invalid = 0;
  if (insights.lookup !== undefined) {
    found++;
    if (LOOKUPS.includes(insights.lookup as LookupMode))
      backup.insights.lookup = insights.lookup as LookupMode;
    else invalid++;
  }
  if (filter.mode !== undefined) {
    found++;
    if (MODES.includes(filter.mode as FilterMode)) backup.filter.mode = filter.mode as FilterMode;
    else invalid++;
  }
  for (const key of ['posts', 'quotes'] as const) {
    if (filter[key] === undefined) continue;
    found++;
    if (typeof filter[key] === 'boolean') backup.filter[key] = filter[key] as boolean;
    else invalid++;
  }
  if (filter.countries !== undefined) {
    if (!Array.isArray(filter.countries)) {
      found++;
      invalid++;
    } else {
      const names: string[] = [];
      for (const item of filter.countries.slice(0, MAX_COUNTRIES * 2)) {
        found++;
        if (resolveSelectable(item)) names.push(item as string);
        else invalid++;
      }
      backup.filter.countries = normalizeCountries(names);
    }
  }
  if (filter.alwaysShow !== undefined) {
    if (!Array.isArray(filter.alwaysShow)) {
      found++;
      invalid++;
    } else {
      const good: unknown[] = [];
      for (const item of filter.alwaysShow.slice(0, MAX_ALWAYS_SHOW * 2)) {
        found++;
        const entry: Record<string, unknown> = isRecord(item) ? item : { handle: item };
        const idOk =
          entry.id === undefined || (typeof entry.id === 'string' && /^\d{1,25}$/.test(entry.id));
        if (normalizeHandle(entry.handle) && idOk) good.push(entry);
        else invalid++;
      }
      backup.filter.alwaysShow = normalizeAlwaysShow(good);
    }
  }
  return { backup, found, unsupported: 0, invalid };
}

/** The part of an import's settings change that covers these sections. */
export function smartPatch(
  backup: SmartBackup,
  mode: 'merge' | 'replace',
  current: Partial<SmartSettings>,
): SmartPatch {
  const patch: SmartPatch = {};
  const resets = mode === 'replace' && backup.smart;
  const lookup = backup.insights.lookup ?? (resets ? SMART_DEFAULTS.insights.lookup : undefined);
  if (lookup) patch.insights = { lookup };

  const base = current.filter ?? SMART_DEFAULTS.filter;
  const merging = mode === 'merge';
  const next: Partial<FilterSettings> = {};
  const defaults = SMART_DEFAULTS.filter;
  const mode_ = backup.filter.mode ?? (resets ? defaults.mode : undefined);
  if (mode_) next.mode = mode_;
  const posts = backup.filter.posts ?? (resets ? defaults.posts : undefined);
  if (posts !== undefined) next.posts = posts;
  const quotes = backup.filter.quotes ?? (resets ? defaults.quotes : undefined);
  if (quotes !== undefined) next.quotes = quotes;
  if (backup.filter.countries !== undefined)
    next.countries = merging
      ? normalizeCountries([...base.countries, ...backup.filter.countries])
      : backup.filter.countries;
  else if (resets) next.countries = [];
  if (backup.filter.alwaysShow !== undefined)
    next.alwaysShow = merging
      ? normalizeAlwaysShow([...base.alwaysShow, ...backup.filter.alwaysShow])
      : backup.filter.alwaysShow;
  else if (resets) next.alwaysShow = [];
  if (Object.keys(next).length) patch.filter = next;
  return patch;
}

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((item) => b.includes(item));

/** How many of these settings a patch would change. */
export function countSmartChanges(current: Partial<SmartSettings>, patch: SmartPatch): number {
  let changes = 0;
  const insights = current.insights ?? SMART_DEFAULTS.insights;
  if (patch.insights?.lookup !== undefined && patch.insights.lookup !== insights.lookup) changes++;
  const filter = current.filter ?? SMART_DEFAULTS.filter;
  const next = patch.filter;
  if (next) {
    if (next.mode !== undefined && next.mode !== filter.mode) changes++;
    if (next.posts !== undefined && next.posts !== filter.posts) changes++;
    if (next.quotes !== undefined && next.quotes !== filter.quotes) changes++;
    if (next.countries && !sameList(next.countries, filter.countries)) {
      // One change per country added or removed.
      const before = new Set(filter.countries);
      const after = new Set(next.countries);
      changes += [...after].filter((c) => !before.has(c)).length;
      changes += [...before].filter((c) => !after.has(c)).length;
    }
    if (next.alwaysShow) {
      const before = new Set(filter.alwaysShow.map((entry) => entry.handle));
      const after = new Set(next.alwaysShow.map((entry) => entry.handle));
      changes += [...after].filter((h) => !before.has(h)).length;
      changes += [...before].filter((h) => !after.has(h)).length;
    }
  }
  return changes;
}
