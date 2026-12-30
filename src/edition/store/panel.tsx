import type { ComponentType } from 'react';
import type { ExtraCategory, FeatureCategory } from '../../features/types';
import { PRODUCT_NAME } from '../../lib/brand';
import type { Settings, SettingsPatch } from '../../lib/settings';
import type { Section, SectionTab } from '../../sidepanel/SectionTabs';

export const EXTRA_SECTIONS: readonly SectionTab[] = [];
export const EXTRA_CATEGORY_ICONS = {} as Record<ExtraCategory, ComponentType<{ size?: number }>>;

export const BACKUP_HINT = `Save them under a name you choose, then import that file in another browser or account, no sign-in needed: switches, sliders, colors, theme, X theme, library and download preferences, and how ${PRODUCT_NAME} opens. Not your library.`;

export function ExtraSections(_props: { section: Section }) {
  return null;
}

export function CategoryPanel(_props: {
  category: FeatureCategory;
  settings: Settings;
  onChange: (patch: SettingsPatch) => void;
}) {
  return null;
}

export function useRequestedSection(_setSection: (section: Section) => void): void {}
