import type { SmartPatch, SmartSettings } from '../../lib/smart-settings';

// This edition has no such settings, so it stores none: every function adds no fields.
const NONE = {} as SmartSettings;

export const SMART_DEFAULTS = NONE;
export const normalizeSmart = (_value: Record<string, unknown>) => NONE;
export const mergeSmart = (_current: SmartSettings, _patch: SmartPatch) => NONE;
export const keepSmart = (_current: SmartSettings) => NONE;
