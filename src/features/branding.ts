import { observe } from '../runtime/observe';
import type { ToggleFeature } from './types';

/**
 * Twitter branding: "Twitter" in the tab title (the bird icon is in `./twitter-bird`). It only
 * touches `<title>`, never X's page, and watches `<head>` with one managed observer for as long as
 * it is on, because X rewrites the title as you navigate and when notifications arrive. Switching
 * off puts X's own title back.
 */

/**
 * X's title with X named Twitter: "Home / X" → "Home / Twitter", "Name on X: "…" / X" →
 * "Name on Twitter: "…" / Twitter", and a bare "X" → "Twitter". Anything else is unchanged.
 */
export function twitterTitle(title: string): string {
  if (title === 'X') return 'Twitter';
  return title.replace(/ on X: /, ' on Twitter: ').replace(/ \/ X$/, ' / Twitter');
}

export const twitterName: ToggleFeature = {
  id: 'appearance.twitterTitle',
  category: 'appearance',
  title: 'Say Twitter in the tab title',
  description: 'Name the site Twitter in the browser tab, as in “Home / Twitter”.',
  keywords: ['title', 'tab', 'twitter', 'name', 'branding'],
  kind: 'toggle',
  defaultEnabled: false,
  activate({ scope }) {
    /** The last title X itself wrote, to restore when switched off. */
    let original = document.title;
    const apply = () => {
      const title = document.title;
      const renamed = twitterTitle(title);
      if (renamed === title) {
        // Either X wrote something with no "X" in it, or this is already ours.
        if (twitterTitle(original) !== title) original = title;
        return;
      }
      original = title;
      document.title = renamed;
    };
    apply();
    observe(scope, document.head, { childList: true, subtree: true, characterData: true }, apply);
    scope.add(() => {
      if (document.title === twitterTitle(original)) document.title = original;
    });
  },
};

export const BRANDING_FEATURES = [twitterName] as const;
