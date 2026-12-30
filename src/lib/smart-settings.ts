/**
 * The Account insights and Smart filtering part of settings: its shape, defaults and validation.
 * `src/lib/settings.ts` composes it in through `#edition/settings`, so an edition without those
 * features stores none of it and does not bundle this file (or the country tables behind it).
 */

import { placeKey, resolveSelectable } from '../insights/places';
import { bool, isRecord, pick } from './normalize';

/**
 * When account lookups happen. `manual`: only when a person clicks a badge's lookup control.
 * `hover`: when the pointer rests on one (or it takes focus). `visible`: automatically for posts
 * on screen, at a bounded rate. The country filter needs an account's country to act, so while it
 * is on (with countries chosen) posts on screen are looked up whatever this says.
 */
export type LookupMode = 'manual' | 'hover' | 'visible';
/** What happens to a post (or quote) from a selected country. */
export type FilterMode = 'collapse' | 'hide' | 'highlight';

export interface InsightsSettings {
  lookup: LookupMode;
}

/** An account the country filter never acts on. `id` (X's numeric id) is kept once it is known. */
export interface AlwaysShowEntry {
  handle: string;
  id?: string;
}

export interface FilterSettings {
  /** Country names and region labels, canonical, no duplicates. */
  countries: string[];
  mode: FilterMode;
  /** Act on posts whose author is in a selected place. */
  posts: boolean;
  /** Act on quoted posts whose author is in a selected place (independently of the post). */
  quotes: boolean;
  alwaysShow: AlwaysShowEntry[];
}

export interface SmartSettings {
  /** How account lookups are triggered. The Account insights toggles live in `features`. */
  insights: InsightsSettings;
  /** The country filter's list and behavior. Whether it runs is the `filtering.country` toggle. */
  filter: FilterSettings;
}

export interface SmartPatch {
  /** Merged field by field into the stored insights settings. */
  insights?: Partial<InsightsSettings>;
  /** Merged field by field; a list given here replaces the stored list. */
  filter?: Partial<FilterSettings>;
}

export const MAX_COUNTRIES = 250;
export const MAX_ALWAYS_SHOW = 200;

export const SMART_DEFAULTS: SmartSettings = {
  insights: { lookup: 'hover' },
  filter: { countries: [], mode: 'collapse', posts: true, quotes: true, alwaysShow: [] },
};

const LOOKUPS = new Set<LookupMode>(['manual', 'hover', 'visible']);
const FILTER_MODES = new Set<FilterMode>(['collapse', 'hide', 'highlight']);

/** Selected places as canonical names: only real countries and region labels, once each. */
export function normalizeCountries(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of input.slice(0, MAX_COUNTRIES * 2)) {
    const place = resolveSelectable(item);
    if (!place || seen.has(placeKey(place))) continue;
    seen.add(placeKey(place));
    result.push(place.name);
    if (result.length >= MAX_COUNTRIES) break;
  }
  return result;
}

/** A handle as people type it ("@Name" or "Name"), lowercase, or null when X could not have it. */
export function normalizeHandle(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const handle = input.trim().replace(/^@/, '').toLowerCase();
  return /^[a-z0-9_]{1,15}$/.test(handle) ? handle : null;
}

export function normalizeAlwaysShow(input: unknown): AlwaysShowEntry[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const result: AlwaysShowEntry[] = [];
  for (const item of input.slice(0, MAX_ALWAYS_SHOW * 2)) {
    const entry: Record<string, unknown> = isRecord(item) ? item : { handle: item };
    const handle = normalizeHandle(entry.handle);
    if (!handle || seen.has(handle)) continue;
    seen.add(handle);
    const id = typeof entry.id === 'string' && /^\d{1,25}$/.test(entry.id) ? entry.id : undefined;
    result.push(id ? { handle, id } : { handle });
    if (result.length >= MAX_ALWAYS_SHOW) break;
  }
  return result;
}

function normalizeFilter(input: unknown): FilterSettings {
  const value = isRecord(input) ? input : {};
  const d = SMART_DEFAULTS.filter;
  return {
    countries: normalizeCountries(value.countries),
    mode: pick(value.mode, FILTER_MODES, d.mode),
    posts: bool(value.posts, d.posts),
    quotes: bool(value.quotes, d.quotes),
    alwaysShow: normalizeAlwaysShow(value.alwaysShow),
  };
}

/** The stored settings' smart fields, each valid or at its default. */
export function normalizeSmart(value: Record<string, unknown>): SmartSettings {
  return {
    insights: {
      lookup: pick(
        isRecord(value.insights) ? value.insights.lookup : undefined,
        LOOKUPS,
        SMART_DEFAULTS.insights.lookup,
      ),
    },
    filter: normalizeFilter(value.filter),
  };
}

export const mergeSmart = (current: SmartSettings, patch: SmartPatch): SmartSettings => ({
  insights: { ...current.insights, ...patch.insights },
  filter: { ...current.filter, ...patch.filter },
});

/** What a reset of the look leaves alone. */
export const keepSmart = ({ insights, filter }: SmartSettings): SmartSettings => ({
  insights,
  filter,
});
