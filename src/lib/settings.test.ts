import { beforeEach, describe, expect, it } from 'vitest';
import { STORE_EDITION } from '../test/edition';
import { freshEnvironment } from '../test/fakes';
import {
  ACCENTS,
  DEFAULT_SETTINGS,
  loadSettings,
  normalizeSettings,
  resetSettings,
  saveSettings,
  SETTINGS_VERSION,
  watchSettings,
} from './settings';

beforeEach(async () => {
  await freshEnvironment();
});

describe('settings', () => {
  it('fall back field by field to safe defaults', () => {
    expect(normalizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(
      normalizeSettings({
        theme: 'neon',
        accent: 'toString',
        downloadsEnabled: 'yes',
        afterSave: 'quiet',
        menuActions: { download: false, openLibrary: 3 },
        saveAs: true,
      }),
    ).toEqual({
      ...DEFAULT_SETTINGS,
      afterSave: 'quiet',
      menuActions: { download: false, openLibrary: true },
      saveAs: true,
    });
  });

  it('save partial changes and notify other contexts live', async () => {
    const seen: string[] = [];
    const stop = watchSettings((settings) => seen.push(settings.accent));
    await saveSettings({ accent: 'green' });
    await saveSettings({ menuActions: { openLibrary: false } });
    expect(await loadSettings()).toMatchObject({
      accent: 'green',
      menuActions: { download: true, openLibrary: false },
    });
    expect(seen).toEqual(['green', 'green']);
    stop();
    await resetSettings();
    expect(await loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('every accent keeps small text at 4.5:1 or better', () => {
    const luminance = (hex: string) => {
      const [r, g, b] = [1, 3, 5]
        .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const contrast = (a: string, b: string) => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (hi! + 0.05) / (lo! + 0.05);
    };
    for (const accent of Object.values(ACCENTS)) {
      expect(contrast(accent.text, '#ffffff')).toBeGreaterThanOrEqual(4.5);
      expect(contrast(accent.text, '#f7f8f8')).toBeGreaterThanOrEqual(4.5);
      expect(contrast(accent.textDark, '#000000')).toBeGreaterThanOrEqual(4.5);
      expect(contrast(accent.textDark, '#101215')).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('settings: customization toggles', () => {
  it('load a stored version 1 object with every other value kept and no toggles set', async () => {
    const { data } = await freshEnvironment();
    data['bx.settings'] = {
      version: 1,
      theme: 'dark',
      accent: 'green',
      downloadsEnabled: false,
      afterSave: 'quiet',
      menuActions: { download: false, openLibrary: true },
      saveAs: true,
    };
    expect(await loadSettings()).toEqual({
      ...DEFAULT_SETTINGS,
      theme: 'dark',
      accent: 'green',
      downloadsEnabled: false,
      afterSave: 'quiet',
      menuActions: { download: false, openLibrary: true },
      saveAs: true,
      features: {},
    });
    await saveSettings({ accent: 'pink' });
    expect(data['bx.settings']).toMatchObject({
      version: SETTINGS_VERSION,
      theme: 'dark',
      accent: 'pink',
    });
  });

  it('keep only well-formed id: boolean entries', () => {
    const features = normalizeSettings({
      features: {
        'cleanup.hideAds': true,
        'feed.hideForYou': false,
        'cleanup.bad': 'yes',
        'no-dot': true,
        '__proto__.x': true,
        'Cleanup.upper': true,
      },
    }).features;
    expect(features).toEqual({ 'cleanup.hideAds': true, 'feed.hideForYou': false });
    expect(normalizeSettings({ features: [true] }).features).toEqual({});
    expect(normalizeSettings({ features: 'x' }).features).toEqual({});
  });

  it('merge a features patch with what is stored, and tell other contexts', async () => {
    const seen: Array<Record<string, boolean>> = [];
    const stop = watchSettings((settings) => seen.push(settings.features));
    await saveSettings({ features: { 'cleanup.hideAds': true } });
    await saveSettings({ features: { 'feed.hideForYou': true } });
    await saveSettings({ features: { 'cleanup.hideAds': false } });
    expect((await loadSettings()).features).toEqual({
      'cleanup.hideAds': false,
      'feed.hideForYou': true,
    });
    expect(seen).toHaveLength(3);
    expect(seen[1]).toEqual({ 'cleanup.hideAds': true, 'feed.hideForYou': true });
    stop();
  });

  it('are not changed by changing an unrelated preference', async () => {
    await saveSettings({ features: { 'cleanup.hideAds': true } });
    await saveSettings({ accent: 'orange', menuActions: { download: false } });
    expect((await loadSettings()).features).toEqual({ 'cleanup.hideAds': true });
  });

  it('survive resetting appearance and Saved preferences', async () => {
    await saveSettings({ accent: 'orange', saveAs: true, features: { 'cleanup.hideAds': true } });
    await resetSettings();
    expect(await loadSettings()).toEqual({
      ...DEFAULT_SETTINGS,
      features: { 'cleanup.hideAds': true },
    });
  });
});

describe('settings: version 3 slider values', () => {
  it('load a stored version 2 object keeping its toggles, with no slider values', async () => {
    const { data } = await freshEnvironment();
    data['bx.settings'] = {
      version: 2,
      theme: 'light',
      accent: 'purple',
      downloadsEnabled: true,
      afterSave: 'downloadOffer',
      menuActions: { download: true, openLibrary: false },
      saveAs: false,
      features: { 'cleanup.hideAds': true, 'feed.hideForYou': false },
    };
    const loaded = await loadSettings();
    expect(loaded).toMatchObject({
      version: SETTINGS_VERSION,
      theme: 'light',
      accent: 'purple',
      menuActions: { download: true, openLibrary: false },
      features: { 'cleanup.hideAds': true, 'feed.hideForYou': false },
      values: {},
    });
    await saveSettings({ values: { 'appearance.timelineWidth': 800 } });
    expect(data['bx.settings']).toMatchObject({
      version: SETTINGS_VERSION,
      features: { 'cleanup.hideAds': true, 'feed.hideForYou': false },
      values: { 'appearance.timelineWidth': 800 },
    });
  });

  it('keep only well-formed id: finite number entries', () => {
    expect(
      normalizeSettings({
        values: {
          'appearance.timelineWidth': 640,
          'appearance.navSpacing': 0,
          'appearance.bad': '12',
          'appearance.nan': Number.NaN,
          'appearance.inf': Number.POSITIVE_INFINITY,
          'no-dot': 5,
          'Appearance.upper': 5,
        },
      }).values,
    ).toEqual({ 'appearance.timelineWidth': 640, 'appearance.navSpacing': 0 });
    expect(normalizeSettings({ values: [1] }).values).toEqual({});
    expect(normalizeSettings({ values: 'x' }).values).toEqual({});
  });

  it('merge a values patch, and forget an id when it is patched to null', async () => {
    await saveSettings({ values: { 'appearance.timelineWidth': 800 } });
    await saveSettings({ values: { 'appearance.sidebarWidth': 300 } });
    expect((await loadSettings()).values).toEqual({
      'appearance.timelineWidth': 800,
      'appearance.sidebarWidth': 300,
    });
    await saveSettings({ values: { 'appearance.timelineWidth': null } });
    expect((await loadSettings()).values).toEqual({ 'appearance.sidebarWidth': 300 });
    await saveSettings({ features: { 'cleanup.hideAds': true } });
    await saveSettings({ features: { 'cleanup.hideAds': null } });
    expect((await loadSettings()).features).toEqual({});
  });

  it('survive resetting the other preferences', async () => {
    await saveSettings({
      accent: 'pink',
      features: { 'cleanup.hideAds': true },
      values: { 'appearance.postTextSize': 18 },
    });
    const after = await resetSettings();
    expect(after.accent).toBe(DEFAULT_SETTINGS.accent);
    expect(after.features).toEqual({ 'cleanup.hideAds': true });
    expect(after.values).toEqual({ 'appearance.postTextSize': 18 });
  });
});

describe('settings: overlapping writes', () => {
  it('keep every change when saved without waiting, and the later one wins for the same id', async () => {
    const saves = [
      saveSettings({ values: { 'appearance.timelineWidth': 1000 } }),
      saveSettings({ values: { 'appearance.timelineWidth': 500 } }),
      saveSettings({ features: { 'cleanup.hideAds': true } }),
      saveSettings({ values: { 'appearance.sidebarWidth': 300 } }),
    ];
    await Promise.all(saves);
    const stored = await loadSettings();
    expect(stored.values).toEqual({
      'appearance.timelineWidth': 500,
      'appearance.sidebarWidth': 300,
    });
    expect(stored.features).toEqual({ 'cleanup.hideAds': true });
  });

  it('still saves after a write that failed', async () => {
    const original = chrome.storage.local.set;
    let fail = true;
    chrome.storage.local.set = (async (values: Record<string, unknown>) => {
      if (fail) {
        fail = false;
        throw new Error('quota');
      }
      return original(values);
    }) as typeof chrome.storage.local.set;
    const first = saveSettings({ accent: 'pink' });
    const second = saveSettings({ accent: 'green' });
    await expect(first).rejects.toThrow('quota');
    await second;
    expect((await loadSettings()).accent).toBe('green');
  });
});

describe('settings: version 6 X theme', () => {
  it('load a stored version 5 object unchanged, with the X theme off', async () => {
    const { data } = await freshEnvironment();
    const v5 = {
      version: 5,
      theme: 'dark',
      accent: '#abcdef',
      insights: { lookup: 'visible' },
      features: { 'cleanup.hideAds': true },
      values: { 'appearance.timelineWidth': 800 },
    };
    data['bx.settings'] = v5;
    const loaded = await loadSettings();
    const { insights, ...shared } = v5;
    expect(loaded).toMatchObject({ ...shared, version: SETTINGS_VERSION });
    // The Chrome Web Store edition has no such setting, and does not keep one it finds.
    expect(loaded.insights).toEqual(STORE_EDITION ? undefined : insights);
    expect(loaded.xTheme).toEqual(DEFAULT_SETTINGS.xTheme);
    expect(DEFAULT_SETTINGS.xTheme.active).toBeNull();
  });

  it('fall back field by field and color by color, keeping only #rrggbb lowercase', () => {
    const xTheme = normalizeSettings({
      xTheme: {
        active: 'nord',
        chat: 'yes',
        custom: {
          bg: '#ABCDEF',
          text: 'red;}body{display:none',
          accent: '#fff',
          muted: '#12345678',
          raised: 'url(x)',
          extra: '#000000',
        },
      },
    }).xTheme;
    const d = DEFAULT_SETTINGS.xTheme.custom;
    expect(xTheme).toEqual({
      active: 'nord',
      chat: false,
      matchPanel: false,
      saved: [],
      custom: { ...d, bg: '#abcdef' },
    });
    for (const bad of ['Nord', 'toString', '__proto__', 7, {}, ''])
      expect(normalizeSettings({ xTheme: { active: bad } }).xTheme.active).toBeNull();
    expect(normalizeSettings({ xTheme: { active: 'custom' } }).xTheme.active).toBe('custom');
    expect(normalizeSettings({ xTheme: 'dim' }).xTheme).toEqual(DEFAULT_SETTINGS.xTheme);
  });

  it('merge an X theme patch field by field and color by color', async () => {
    await saveSettings({ xTheme: { active: 'dracula' } });
    await saveSettings({ xTheme: { custom: { bg: '#112233' } } });
    await saveSettings({ xTheme: { custom: { accent: '#445566' }, chat: true } });
    const { xTheme } = await loadSettings();
    expect(xTheme).toEqual({
      active: 'dracula',
      chat: true,
      matchPanel: false,
      saved: [],
      custom: { ...DEFAULT_SETTINGS.xTheme.custom, bg: '#112233', accent: '#445566' },
    });
    await saveSettings({ xTheme: { active: null } });
    expect((await loadSettings()).xTheme.custom.bg).toBe('#112233');
  });

  it('survive resetting appearance and Saved preferences', async () => {
    await saveSettings({ accent: 'pink', xTheme: { active: 'mocha', custom: { bg: '#101010' } } });
    const after = await resetSettings();
    expect(after.accent).toBe(DEFAULT_SETTINGS.accent);
    expect(after.xTheme.active).toBe('mocha');
    expect(after.xTheme.custom.bg).toBe('#101010');
  });
});
