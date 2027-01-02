import type { Disclosure } from '../../lib/consent';

/**
 * What someone agrees to before this edition does anything. The Chrome Web Store asks for this to
 * be said inside the product, in plain words, with a clear yes. Keep it true to `PRIVACY.md`, and
 * raise `CONSENT_VERSION` (src/lib/consent.ts) if what is done with data ever changes.
 */
export const DISCLOSURE: Disclosure | null = {
  title: 'Here’s what it does with your data.',
  points: [
    {
      title: 'Posts you save',
      text: 'When you click Save or Download, it keeps a copy of that post: the text, author, link and media addresses. Your collections, tags and notes are kept with it.',
    },
    {
      title: 'Pages on X',
      text: 'It reads X’s pages to add its Save button and apply the changes and theme you choose. It keeps no record of what you visit or scroll past.',
    },
    {
      title: 'Photos and videos',
      text: 'Downloads, and the pictures in your library, come straight from X’s own servers.',
    },
  ],
  promise:
    'All of it stays in this browser. Nothing is sent to the developer, sold or shared, and there is no account and no tracking.',
  policy: 'https://github.com/ztxv/better-x/blob/main/PRIVACY.md',
};
