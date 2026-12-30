import type { ParsedSmart, SmartBackup } from '../../lib/smart-backup';
import type { SmartPatch, SmartSettings } from '../../lib/smart-settings';
import { isRecord } from '../../lib/normalize';

export const SMART_SECTIONS: readonly string[] = [];
export const smartForBackup = (_settings: Partial<SmartSettings>) => ({}) as SmartSettings;

const KNOWN = new Set([
  'format',
  'version',
  'exportedAt',
  'features',
  'values',
  'appearance',
  'preferences',
  'launch',
  'xTheme',
]);

/** Settings from sections this edition does not have are reported as unsupported, not applied. */
export function parseSmart(data: Record<string, unknown>, _version: number): ParsedSmart {
  let unsupported = 0;
  for (const [name, section] of Object.entries(data))
    if (!KNOWN.has(name) && isRecord(section)) unsupported += Object.keys(section).length;
  const backup = { smart: false } as SmartBackup;
  return { backup, found: unsupported, unsupported, invalid: 0 };
}

export const smartPatch = (
  _backup: SmartBackup,
  _mode: 'merge' | 'replace',
  _current: Partial<SmartSettings>,
): SmartPatch => ({});
export const countSmartChanges = (_current: Partial<SmartSettings>, _patch: SmartPatch) => 0;
