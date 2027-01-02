import { DISCLOSURE } from '#edition/consent';
import type { Scope } from '../runtime/scope';

/** What the welcome page and the panel say before anything runs, in an edition that asks. */
export interface Disclosure {
  title: string;
  points: { title: string; text: string }[];
  promise: string;
  /** The privacy policy's address. */
  policy: string;
}

export const CONSENT_KEY = 'bx.consent';
/** Raise it to ask everyone again. */
export const CONSENT_VERSION = 1;

const agreed = (value: unknown): boolean =>
  (value as { version?: unknown } | undefined)?.version === CONSENT_VERSION;

/** Whether this edition may run: it never asks, or the person said yes. */
export async function hasConsent(): Promise<boolean> {
  if (!DISCLOSURE) return true;
  return agreed((await chrome.storage.local.get(CONSENT_KEY))[CONSENT_KEY]);
}

export const giveConsent = (): Promise<void> =>
  chrome.storage.local.set({ [CONSENT_KEY]: { version: CONSENT_VERSION, at: Date.now() } });

/** Calls back when the person agrees, here or in any other page of the extension. */
export function onConsent(callback: () => void): () => void {
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === 'local' && agreed(changes[CONSENT_KEY]?.newValue)) callback();
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}

/** Starts a content script's work, once, as soon as it may run; an open tab needs no refresh. */
export function startWithConsent(scope: Scope, start: () => void): void {
  if (!DISCLOSURE) return start();
  let started = false;
  const go = () => {
    if (started || scope.disposed) return;
    started = true;
    stop();
    start();
  };
  const stop = onConsent(go);
  scope.add(stop);
  void hasConsent().then(
    (yes) => yes && go(),
    (error: unknown) => console.error('[Better X] consent could not be read', error),
  );
}
