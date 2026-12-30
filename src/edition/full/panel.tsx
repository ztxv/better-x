import { Filter, Globe } from 'lucide-react';
import { useEffect } from 'react';
import type { FeatureCategory } from '../../features/types';
import type { Settings, SettingsPatch } from '../../lib/settings';
import { OPEN_SECTION_KEY } from '../../plugins/state';
import { FilterPanel } from '../../sidepanel/FilterPanel';
import { InsightsPanel } from '../../sidepanel/InsightsPanel';
import { Plugins } from '../../sidepanel/Plugins';
import type { Section, SectionTab } from '../../sidepanel/SectionTabs';

export const EXTRA_SECTIONS: readonly SectionTab[] = [{ id: 'plugins', label: 'Plugins' }];
export const EXTRA_CATEGORY_ICONS = { insights: Globe, filtering: Filter };

export const BACKUP_HINT =
  'Save them under a name you choose, then import that file in another browser or account, no sign-in needed: switches, sliders, colors, theme, X theme, library and download preferences, how Better X opens, account insights and country filter choices. Not your library, and never any cached account data.';

export function ExtraSections({ section }: { section: Section }) {
  return <Plugins hidden={section !== 'plugins'} />;
}

/** The settings a category has beyond its switches, under them. */
export function CategoryPanel({
  category,
  ...props
}: {
  category: FeatureCategory;
  settings: Settings;
  onChange: (patch: SettingsPatch) => void;
}) {
  if (category === 'insights') return <InsightsPanel {...props} />;
  if (category === 'filtering') return <FilterPanel {...props} />;
  return null;
}

/**
 * A plugin on the X page can ask for its settings ("Set up" on the Spotify player): it leaves a
 * note in storage, read here once (whether the panel was open already or opens because of it).
 */
export function useRequestedSection(setSection: (section: Section) => void): void {
  useEffect(() => {
    const take = (value: unknown) => {
      if (value !== 'plugins') return;
      setSection('plugins');
      void chrome.storage.local.remove(OPEN_SECTION_KEY);
    };
    chrome.storage.local
      .get(OPEN_SECTION_KEY)
      .then((stored) => take(stored[OPEN_SECTION_KEY]))
      .catch(() => {});
    const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && changes[OPEN_SECTION_KEY]) take(changes[OPEN_SECTION_KEY].newValue);
    };
    chrome.storage.onChanged.addListener(onChanged);
    return () => chrome.storage.onChanged.removeListener(onChanged);
  }, [setSection]);
}
