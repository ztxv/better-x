import { CONTENT_PLUGINS } from '../../plugins/content';
import { startPlugins } from '../../plugins/host';
import { OPEN_SECTION_KEY } from '../../plugins/state';
import type { Runtime } from '../../runtime';
import type { Scope } from '../../runtime/scope';

/** Plugins (the Spotify player, ...), each independent of the others. */
export function startExtras(scope: Scope, runtime: Runtime, openPanel: () => void): void {
  startPlugins(scope, runtime, CONTENT_PLUGINS, () => {
    void chrome.storage.local.set({ [OPEN_SECTION_KEY]: 'plugins' }).catch(() => {});
    openPanel();
  });
}
