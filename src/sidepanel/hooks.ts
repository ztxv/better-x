import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { request } from '../lib/api';
import {
  ACCENTS,
  accentPalette,
  DEFAULT_SETTINGS,
  loadSettings,
  POPUP_HEIGHT_PX,
  normalizeSettings,
  saveSettings,
  watchSettings,
  type Settings,
  type SettingsPatch,
} from '../lib/settings';
import { DOWNLOADS_REVISION_KEY } from '../storage/db';
import { panelTokens } from '../themes/panel';
import type { DownloadRecord } from '../types/model';

/** The theme is also cached locally so the panel opens without a flash of the wrong theme. */
const THEME_CACHE = 'bx.theme';
/** Cached the same way, so the popup opens at its chosen height instead of growing after load. */
const POPUP_HEIGHT_CACHE = 'bx.popupHeight';

const PANEL_VARS = [
  '--bg',
  '--surface',
  '--surface-muted',
  '--hover',
  '--text',
  '--muted',
  '--border',
  '--brand',
  '--accent',
  '--accent-soft',
  '--on-accent',
] as const;

export function applyAppearance(settings: Settings) {
  const root = document.documentElement;
  const accent = accentPalette(settings.accent);
  root.dataset.theme = settings.theme;
  root.dataset.density = settings.density;
  root.dataset.accent = Object.hasOwn(ACCENTS, settings.accent) ? settings.accent : 'custom';
  root.style.setProperty('--accent-light', accent.text);
  root.style.setProperty('--accent-dark', accent.textDark);
  root.style.setProperty('--accent-soft-light', accent.softLight);
  root.style.setProperty('--accent-soft-dark', accent.softDark);
  root.style.setProperty('--popup-height', `${POPUP_HEIGHT_PX[settings.popupHeight]}px`);
  // "Match Better X to my X theme": the X theme's palette replaces the panel's own colors. Set
  // inline on <html>, so it wins over the light/dark blocks in styles.css; cleared when off.
  const matched = panelTokens(settings.xTheme);
  for (const name of PANEL_VARS)
    if (matched) root.style.setProperty(name, matched[name]);
    else root.style.removeProperty(name);
  // After the loop, which clears every panel color: unmatched, the brand color is the accent's.
  if (!matched) root.style.setProperty('--brand', accent.brand);
  if (matched) {
    root.dataset.theme = 'dark';
    root.dataset.xtheme = 'match';
  } else delete root.dataset.xtheme;
  try {
    localStorage.setItem(THEME_CACHE, settings.theme);
    localStorage.setItem(POPUP_HEIGHT_CACHE, settings.popupHeight);
  } catch {
    /* Storage can be unavailable; the shared setting still applies. */
  }
}

function cached(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Shared settings, live across the panel, every X tab, and the background worker. */
export function useSettings() {
  const [settings, setSettings] = useState<Settings>(() =>
    normalizeSettings({
      ...DEFAULT_SETTINGS,
      theme: cached(THEME_CACHE),
      popupHeight: cached(POPUP_HEIGHT_CACHE),
    }),
  );
  const [ready, setReady] = useState(false);
  // Before paint, so the first frame already has the right theme and popup height.
  useLayoutEffect(() => {
    applyAppearance(settings);
  }, [settings]);
  useEffect(() => {
    let active = true;
    void loadSettings().then((loaded) => {
      if (!active) return;
      setSettings(loaded);
      setReady(true);
    });
    const stop = watchSettings(setSettings);
    return () => {
      active = false;
      stop();
    };
  }, []);
  const update = useCallback(async (patch: SettingsPatch) => {
    setSettings(await saveSettings(patch));
  }, []);
  return { settings, ready, update };
}

/** Download history, refreshed whenever any context records a change. */
export function useDownloads() {
  const [records, setRecords] = useState<DownloadRecord[]>([]);
  const refresh = useCallback(async () => {
    try {
      setRecords(await request<DownloadRecord[]>({ type: 'downloads' }));
    } catch {
      /* History is optional for browsing; the library keeps working. */
    }
  }, []);
  useEffect(() => {
    // Opening the library is a good moment to catch up with Chrome's own download state.
    void request({ type: 'reconcileDownloads' })
      .catch(() => {})
      .finally(() => void refresh());
    const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && changes[DOWNLOADS_REVISION_KEY]) void refresh();
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, [refresh]);
  return { records, refresh };
}

const FIRST = 40;
const STEP = 80;

/**
 * How many of `total` rows to draw: a first page, then more each time the row after the last one
 * (`more`) comes within two screens of view. Any change in `key` starts again from the first page.
 */
export function useGrowingList(total: number, key: readonly unknown[]) {
  const [state, setState] = useState({ key, limit: FIRST });
  // Reset while rendering, not in an effect: a long list is never drawn once more in full.
  const same = key.every((value, index) => value === state.key[index]);
  if (!same) setState({ key, limit: FIRST });
  const limit = same ? state.limit : FIRST;
  const observer = useRef<IntersectionObserver | null>(null);
  const more = useCallback(
    (node: HTMLElement | null) => {
      observer.current?.disconnect();
      observer.current = null;
      if (!node) return;
      // The popup scrolls its body; the other layouts scroll the page (named, because a margin
      // around the default root is ignored inside the overlay's frame).
      const body = node.closest('.app-body');
      const scrolls = body && getComputedStyle(body).overflowY === 'auto';
      observer.current = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting))
            setState((current) => ({ ...current, limit: current.limit + STEP }));
        },
        { root: scrolls ? body : document, rootMargin: '1600px 0px' },
      );
      observer.current.observe(node);
    },
    // A new observer after each step: it reports again if the end is still in view.
    [limit],
  );
  return { limit: Math.min(limit, total), more };
}

/** Whether each completed download's file is still where Chrome saved it. */
export function useFileStatus(records: DownloadRecord[]) {
  const [exists, setExists] = useState<Map<number, boolean>>(new Map());
  const ids = records
    .filter((record) => record.status === 'complete' && record.chromeId !== null)
    .map((record) => record.chromeId!)
    .join(',');
  useEffect(() => {
    if (!ids || !chrome.downloads?.search) return;
    let active = true;
    void Promise.all(
      ids.split(',').map(async (id) => {
        const [item] = await chrome.downloads.search({ id: Number(id) }).catch(() => []);
        return [Number(id), !!item?.exists] as const;
      }),
    ).then((entries) => {
      if (active) setExists(new Map(entries));
    });
    return () => {
      active = false;
    };
  }, [ids]);
  return exists;
}
