import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DISCLOSURE as STORE } from '../edition/store/consent';
import { Scope } from '../runtime/scope';
import { freshEnvironment } from '../test/fakes';
import { CONSENT_KEY, giveConsent, hasConsent, startWithConsent } from './consent';

// The Store edition's, whichever edition the tests run as: the full one never asks.
vi.mock('#edition/consent', async () => await import('../edition/store/consent'));

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('consent', () => {
  beforeEach(async () => {
    await freshEnvironment();
  });

  it('starts nothing until the person agrees, then starts once without a reload', async () => {
    const start = vi.fn();
    startWithConsent(new Scope(), start);
    await settle();
    expect(start).not.toHaveBeenCalled();
    expect(await hasConsent()).toBe(false);

    await chrome.storage.local.set({ 'bx.other': 1 });
    await settle();
    expect(start).not.toHaveBeenCalled();

    await giveConsent();
    await giveConsent();
    await settle();
    expect(start).toHaveBeenCalledTimes(1);
    expect(await hasConsent()).toBe(true);
  });

  it('starts right away for someone who already agreed', async () => {
    await giveConsent();
    const start = vi.fn();
    startWithConsent(new Scope(), start);
    await settle();
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('asks again when what was agreed to is an older version, or is not an answer', async () => {
    for (const value of [{ version: 0, at: 1 }, true, null, 'yes']) {
      await chrome.storage.local.set({ [CONSENT_KEY]: value });
      expect(await hasConsent()).toBe(false);
    }
  });

  it('does not start in a page that is gone', async () => {
    const scope = new Scope();
    const start = vi.fn();
    startWithConsent(scope, start);
    scope.dispose();
    await giveConsent();
    await settle();
    expect(start).not.toHaveBeenCalled();
  });

  it('says what is handled, where it stays, and links the policy', () => {
    const said = JSON.stringify(STORE);
    for (const part of ['Save', 'Download', 'X’s pages', 'stays in this browser', 'PRIVACY.md'])
      expect(said).toContain(part);
  });
});
