// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { ACCENTS, DEFAULT_SETTINGS } from '../lib/settings';
import { applyAppearance } from './hooks';

const brand = () => document.documentElement.style.getPropertyValue('--brand');

describe('applyAppearance', () => {
  it('paints the panel with the chosen accent, also after matching an X theme and back', () => {
    applyAppearance({ ...DEFAULT_SETTINGS, accent: 'green' });
    expect(brand()).toBe(ACCENTS.green.brand);

    const xTheme = { ...DEFAULT_SETTINGS.xTheme, active: 'dracula', matchPanel: true };
    applyAppearance({ ...DEFAULT_SETTINGS, accent: 'green', xTheme });
    expect(brand()).not.toBe(ACCENTS.green.brand);
    expect(document.documentElement.style.getPropertyValue('--bg')).not.toBe('');

    applyAppearance({ ...DEFAULT_SETTINGS, accent: 'green' });
    expect(brand()).toBe(ACCENTS.green.brand);
    expect(document.documentElement.style.getPropertyValue('--bg')).toBe('');
  });
});
