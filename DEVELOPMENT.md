# Development notes

## Architecture

WXT builds the Manifest V3 background worker, X content script, and React side panel. WXT was chosen over manual Vite configuration because its named entrypoints generate the manifest and bundle content scripts without a custom build pipeline. The runtime UI uses plain CSS design tokens and Lucide icons; no component framework or styling runtime is required.

- `entrypoints/content.ts` is only an entrypoint: it creates the lifetime scope and starts the shared runtime (`src/runtime/`) and then the Saved feature (`src/saved/`). The runtime's `PostStream` watches X's dynamic timeline through one managed observer, scanning added or changed article branches after the initial page scan rather than polling the document, and its `ActionRow` injects idempotent action elements such as the save button.
- `src/x/selectors.ts` holds all X DOM selectors and visible-post extraction, including media, quotes, replies, and link cards. `src/lib/context.ts` sanitizes that context on save, import, and read. `src/x/url.ts` owns URL normalization and canonical post IDs.
- `entrypoints/background.ts` handles typed extension messages, checks that each comes from an extension page or (for a short allow-list) the X content script, and owns Chrome download events. `src/storage/db.ts` owns the IndexedDB connection and versioning; `src/storage/repository.ts` owns bookmark and collection CRUD.
- `src/media/` resolves media to files: `urls.ts` holds the pure URL rules and stable media keys, and `resolver.ts` picks and verifies a file. `src/downloads/` holds download history (`repository.ts`), the lifecycle (`service.ts`), file naming, backup helpers, and shared wording.
- `src/lib/settings.ts` holds versioned, validated settings in `chrome.storage.local`, read and watched live by the panel, every X tab, and the worker.
- `src/content/popover.ts` places the X-page overlays (post-save chip, saved-post menu).
- `entrypoints/sidepanel/` mounts the React library UI. `src/sidepanel/App.tsx` provides browsing, editing, search, filtering, and import/export.
- `src/lib/validation.ts` checks imports and normalizes tags and URLs.

The content script and side panel share the same repository through background messages. Requests carry identities (post ID, media scope/index/key), never URLs or file names to fetch: the background re-reads the saved post and derives every URL itself. The X page asks only for saved IDs (`savedIds`), not the whole library. Bookmarks use the post ID as the IndexedDB key, so repeated saves of the same post do not create duplicates. The database is named `better-x`. Database upgrades belong in the `onupgradeneeded` block in `src/storage/db.ts` when a store or index changes. Version 2 added the `downloads` store (indexes `tweetId`, `chromeId`, `status`); bookmarks and collections are untouched. Saving is a single read-then-write transaction, so duplicate saves from two tabs never replace notes, tags, collection, or save date; a re-save only fills author details, media, or a quote that were missing. Schema 2 added optional post-context fields (`media`, `quote`, `replyTo`, `card`) to bookmark rows without a database upgrade: rows saved by schema 1 are normalized to empty context when read. Schema 3 added `PostMedia.sourceUrl` (original photo or direct MP4 when X exposed one). Exports are Better X backups (`format: "better-x"`, version 1), built by `createBackup` in `src/lib/backup.ts`. They keep the Saved for X version 3 structure: bookmarks, collections, and a `downloads` array of completed history with no Chrome IDs, file URLs, statuses, or folders. `src/lib/backup.ts` is the only place that knows which formats import (`better-x` 1 and Saved for X's `saved-for-x` 1-3) and how older versions upgrade; Saved for X versions 1 and 2 import with empty context or history. Other formats and versions are rejected with a message. Synthetic fixtures for each format are in `src/lib/fixtures/backups/`. On import, a bookmark that already exists locally is kept unchanged (notes, tags, collection all win), new collections and bookmarks are added, and history entries become `historical` with no local file. Invalid history entries are skipped without rejecting the file. Context is lenient: an unsafe or malformed field (for example, a non-`twimg.com` image) is dropped without rejecting its bookmark.

### Editions

One source builds the full extension and the Chrome Web Store edition, which leaves out Spotify, Account insights, country filtering and the Twitter bird icon. Shared code reaches anything edition-specific through `#edition/*`. That resolves to `src/edition/full/` (the `imports` field in `package.json`) unless `BX_EDITION=store`, when `wxt.config.ts` points it at `src/edition/store/`, whose files export the same names and do nothing. The excluded modules are therefore never imported by the Store build, rather than imported and hopefully tree-shaken.

- Something only the full edition has goes behind an `#edition` module, with a matching export in both folders. Do not import `src/insights`, `src/spotify`, `src/plugins` or the account modules from shared code: `src/edition/edition.test.ts` walks the Store's imports and fails.
- `scripts/store/verify.mjs` runs after every Store build. It fails on any permission, host or file outside its list, any trace of the excluded features, and remote code. A new permission or host has to be added there, in [PRIVACY.md](PRIVACY.md) and in [docs/store/LISTING.md](docs/store/LISTING.md).
- The Store edition's name, summary and download folder are in `src/edition/store/brand.ts`. Shared text uses `PRODUCT_NAME`.
- Settings and library files are interchangeable. The Store edition lists full-only settings in an imported file as unsupported.

## DOM assumptions

X currently serves two post layouts, and extraction supports both:

- **Test-ID layout** (signed-in X at the time of writing): `article`, `[data-testid="tweetText"]`, `[data-testid="User-Name"]`, `time` inside the status link, `[data-testid="card.wrapper"]`, and an action `[role="group"]` with `[data-testid="reply"]`. Quotes are `[role="link"]` blocks holding another author; replies may show "Replying to @handle".
- **Newer layout** (served to signed-out visitors on x.com as of 2026-10-02): no test IDs and no `time`. Quotes are `article` elements nested in a `[role="link"]` block, link cards are `t.co` links holding a `card_img` image with a separate "From domain" line, and the action row is the last row whose children each hold an icon control.

Every lookup is scoped to the saved post's own content, so quoted text and media are never mixed into the author's text. Replies are detected from the "Replying to" label or from X's thread connector line joining the post to the one directly above it. Post dates fall back to the time encoded in the post ID. Missing metadata is allowed; a valid status URL and ID are required. X can change this markup; update `src/x/selectors.ts` and repeat the browser smoke test if saving or context disappears.

The injected control uses the Lucide `Layers2` mark and its own `bx-` CSS selectors. It is the `save` slot of the shared action row, appended to the row and sized from X's own last visible icon (normally Share); the content script then measures both icon centers and corrects any remaining vertical offset, again after window resizes, so it stays aligned in timeline and detail layouts, at any X font size, and at any zoom without changing the row height. It does not depend on X's generated class names. The toolbar state refreshes when the library revision marker changes. The side panel follows the operating system theme by default and also offers manual light/dark choices.

## Downloads

### Feasibility (verified 2026-10-03, without a signed-in X account)

- Photos: `https://pbs.twimg.com/media/{id}?format={fmt}&name=orig` returns the original (for example 218,553 bytes against 33,403 for the default rendition). Requesting a different format returns 404, so the served format is kept.
- GIFs: X serves MP4s. `tweet_video_thumb/{id}` maps to `https://video.twimg.com/tweet_video/{id}.mp4` (checked on a real asset: `200 video/mp4`).
- Videos: the x.com player plays a `blob:` media-source stream, so the page never exposes a file, and the poster is just an image. Progressive MP4 variants exist on `video.twimg.com` and download without authentication (`200 video/mp4`, valid `ftyp`). Their URLs are only in post metadata, which X's own page code holds for every post it draws. `src/x/page-videos.ts` reads them there when a post is saved.
- Not used: X's embed endpoint `cdn.syndication.twimg.com/tweet-result`, the source until 1.3.5. In December 2026 X began answering `403 Forbidden` to anything but its own embed widget, which signs its requests. Copying that signature would be getting around a block, and would break whenever X changes it.
- Not used: X's private GraphQL API (needs signed-in tokens and changing query IDs), third-party downloader services, HLS assembly. A `.m3u8` is never renamed to `.mp4`.

The page data is the one maintenance risk: React's objects on X's elements are not an interface, and X can rearrange them. So `page-videos.ts` does not follow a path: it walks the props of the components around the video (then X's store, by post ID), recognises addresses by their form, and matches them to the post's own video by media ID or cover. It runs in the page's world (`entrypoints/page-videos.content.ts`), only when a post is saved, and sends no request. Its answer is untrusted: the worker validates the address again. If nothing is found, the video reports **Video unavailable to download** with **Open post on X**. Saving a post again (clicking its save control) adds an address that was missing. **Not yet confirmed on live, signed-in X**, which refuses automated browsers; the tests use objects of the same shape.

### Lifecycle

`DownloadService` (background) stores a `resolving` record before anything else, resolves and probes the file (`HEAD`, real content type and extension), moves the record to `starting` with the resolved URL, calls `chrome.downloads.download` (`conflictAction: 'uniquify'`, optional `saveAs`), binds the returned Chrome ID (`inProgress`), then immediately reads the item with `downloads.search` in case Chrome finished before the ID was stored. `downloads.onChanged` is registered synchronously at worker start. Every transition is an atomic read-modify-write; terminal states are idempotent and a completed record is never downgraded. A pending item cannot be started twice; a retry replaces earlier failed attempts for that item.

On worker start and whenever the library opens, active records are reconciled: a bound download is read back from Chrome (or marked `interrupted`/unknown if Chrome no longer lists it); a `starting` record without an ID is matched by URL and start time; anything else is marked interrupted. Nothing is restarted automatically. Cancelling calls `downloads.cancel`; nothing ever calls `downloads.removeFile`.

Only completed (or imported `historical`) records put a post in **Downloaded**. The view is derived from history, never from `collectionId`, so a user collection named "Downloaded" is unrelated. Clearing history keeps in-progress records. Records keep a sanitized snapshot of the post so a removed bookmark still shows in Downloaded without returning to All Bookmarks.

`downloads` is a required permission rather than optional: `chrome.permissions.request` needs a user gesture in an extension page, and the Download click happens in the X content script. If the API is unavailable the UI reports a permission error. The three host permissions are needed because the background's checks are cross-origin fetches.

## Settings and theming

Settings (`theme`, `accent`, `downloadsEnabled`, `afterSave`, `menuActions`, `saveAs`, `features`, the customization toggles, and `values`, the slider numbers; version 3) live under one `bx.settings` key in `chrome.storage.local`. Each field falls back to its default when invalid. The panel also caches the theme in `localStorage` (`bx.theme`) so it opens without a flash of the wrong theme. The library and history change markers are `bx.libraryRevision` and `bx.downloadsRevision`. The panel maps the accent to `--brand`, `--accent-light/dark`, and `--accent-soft-light/dark`; every accent keeps small text at 4.5:1 or better (tested). On X, the content script sets only `--bx-accent` in its own `<style>`, and tints are mixed from it with `color-mix`. X-page overlays follow X's own theme (read from the page background), not the OS theme.

The X-page overlays are ordinary popovers (not ARIA menus): native buttons in Tab order, Arrow keys between actions, Escape closes and returns focus to the control, and Tab from the control enters an open overlay (leaving it returns to the control). They are measured after rendering, flip above or below, clamp to the viewport, follow their control on scroll, and close when the control leaves the screen or X reuses the post element for another post. The chip dismisses after 3 seconds idle (8 seconds when saved from the keyboard), never while hovered or focused, and when its post scrolls away.

## Run and verify

```bash
npm ci
npm run check
npm test
npm run build
```

Load `.output/chrome-mv3` through `chrome://extensions` → Developer mode → Load unpacked. Open `x.com`, save a visible post, and click the extension icon. For changes to content or background code in a production build, click **Reload** on the extension card and refresh the X tab.

`npm run smoke` builds, then runs `scripts/smoke/run.mjs`, `restart.mjs`, `reload.mjs` and `catalog.mjs` with the installed Chrome (`CHROME_PATH` to override) and the unpacked build. It serves an X-shaped fixture at `https://x.com/home` through request interception (no X account), and downloads real media from X's CDNs, so it needs network access. Files and the throwaway profile go to `.smoke/`. It covers text-only, photo, GIF, a real video behind a `blob:` player, a partial two-photo batch, quoted media, an undescribable video, menu order and keyboard use, placement and flipping, recycled posts, two tabs saving at once, live settings, the library views and dialog, dark theme, reduced motion, and stopping the worker mid-download.

`catalog.mjs` is driven by `catalog-fixture.mjs` (one X-shaped page with a target and a decoy for every feature) and `catalog-spec.mjs` (per feature: what it hides, what it keeps, on which route, layout and sidebar state, or which computed style it sets). A new feature needs a scenario there; `src/features/catalog.test.ts` fails if one is missing or a slider's limits disagree with the spec. Add a decoy for anything the selector could plausibly catch by accident.

Performance: `npm run perf` is the 200-post baseline. `node scripts/perf/run.mjs --shape x --features default,typical,all` serves the same posts inside X's shell (timeline cells, test IDs, action rows, navigation, sidebar) with those customizations on (`cat:<category>` and `ids:<id>+<id>` also work, which is how to find what a new rule costs). Compare builds only by alternating them in one session (see `perf/README.md`).

On Windows, run Vitest from a path whose drive letter is upper case (`C:\Users\…`, not `c:\Users\…`, which is what VS Code's terminal can give). With a lower-case drive letter Vitest loads two copies of itself and every file fails with `Cannot read properties of undefined (reading 'config')`. In PowerShell, `Set-Location 'C:\path\to\better-x'` first. The smoke scripts run on Windows with `CHROME_PATH='C:\Program Files\Google\Chrome\Application\chrome.exe'`.

Unit tests (`npm test`) cover extraction (including the avatar regressions), URL rules, the metadata adapter with recorded responses, resolution outcomes, the download lifecycle with a scripted `chrome.downloads`, repository atomicity, settings, backup round-trips, and opening a version 1 database.

## Current limits

- The library stores a link, visible metadata, and thumbnail URLs on X's CDN, not an offline snapshot. Thumbnails stop loading if X removes the media. Downloaded files are ordinary files in your Downloads folder; the library does not hold copies.
- Video downloads depend on X's undocumented public post-metadata endpoint (see Downloads). Videos on protected, deleted, age-restricted, or withheld posts are not downloadable.
- Only downloads started by this extension are tracked. Older bookmarks saved before media loaded fill in their media the next time you click their saved icon on X.
- Reply context is only captured when X shows it at save time. Posts saved before schema 2 have no context.
- One collection per bookmark; tags can be multiple.
- The current search scans local bookmarks in memory. A dedicated full-text index may help very large libraries.
- X DOM changes may require selector maintenance. Browser tests against real X pages should be repeated before publishing.
- There is no cloud sync or migration of X's native bookmark list.

## Planned: X customization (not started)

Cleaning up and changing X (promoted posts, Who to follow, Premium upsells, Grok, navigation, sidebar, feed behavior) is planned as part of Better X itself, not as a separate content script or settings system. The approved design is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): a shared X runtime owns observation, routes, layout, post discovery, and styles; customization features are declarative definitions on top of it; X internals sit behind a MAIN-world capability layer. Constraints that still apply:

- Hide, never delete, X's nodes. Prefer a stylesheet toggled by `data-bx-*` attributes on `<html>` (instant on/off, easy to inspect) over per-node work.
- Match structure and accessible labels rather than generated class names, as `src/x/selectors.ts` does. Ads need the most care: a false positive hides a real post, so match the promoted label on the post itself and cover it with tests against recorded markup fixtures.

## Future work

Add a small content-script organization popover, optional favorites, and indexed search after the core save flow is stable. Cloud sync should remain opt-in and should not replace local storage.
