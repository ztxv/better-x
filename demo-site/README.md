# Better Xtension website

A static page that shows what Better Xtension, the Chrome Web Store edition, does. Live at
**[better-x-extension.vercel.app](https://better-x-extension.vercel.app/)**. It has no build step and no dependencies. It runs
the Store edition's real feature catalog, quick setups, theme engine and post extractor against a
**simulated**, X-shaped timeline (`mock/timeline.html`) next to a working replica of the panel.

## Deploy to Vercel

**Drag and drop:** go to [vercel.com/drop](https://vercel.com/drop) and drop this whole
`demo-site` folder. `index.html` is at the top level and nothing needs building.

**From Git:** import the repository in Vercel and keep the defaults. The repository's root
`vercel.json` tells Vercel to install and build nothing and to serve this folder, so every push
to the production branch redeploys it. (Without it, Vercel would build the extension from the
root `package.json` and serve the root `public/` folder, which holds only icons: every page is a
404.) Setting **Root Directory** to `demo-site` in the project settings also works; Vercel then
ignores the root `vercel.json`.

## When the Chrome Web Store approves it

Set `STORE_URL` at the top of `app.js` to the listing's address. Every "Coming to the Chrome Web
Store" label then becomes an **Add to Chrome** button.

## Run it locally

Any static server works. From the repository root:

```sh
npm run demo:serve
```

Opening `index.html` straight from disk won't work, because the page talks to the simulated
timeline in an iframe, and browsers isolate `file://` pages from each other.

## Keep it in sync

`engine/better-x-engine.js` is **generated** from the extension's TypeScript source by
`scripts/demo/build-engine.mjs` (entry point: `scripts/demo/engine.ts`). After you change
anything under `src/` that the demo uses, rebuild it:

```sh
npm run demo:engine
```

`npm test` includes `src/demo-engine.test.ts`, which rebuilds the bundle in memory and fails if
the committed copy is out of date. It also fails if any file here references something outside
`demo-site/`.

## The look

A black stage, one typeface (Inter, served from `assets/font/` with its license beside it) and
pictures of the real extension in `assets/shots/`. `scenes.js` ties three scenes to the scroll
position: the display tilting up, the feed losing its junk, and the stack of themes coming apart.
With reduced motion each scene is shown already finished. `app.js` runs the demo, and its
`STORE_URL` turns every "Try it" button into "Add to Chrome" once the extension is published.

The harbor photo in the timeline is drawn by `scripts/demo/art/`. The other pictures and the profile
pictures were supplied for the site and aren't covered by the repository's license. `mock/timeline.js` says which posts are real.

`assets/better-xtension.mp4` is a smaller copy of
the promo video; after re-rendering that one, make it again:

```sh
ffmpeg -i docs/store/video/better-xtension-promo.mp4 -vf scale=1280:-2 -c:v libx264 -crf 27 \
  -pix_fmt yuv420p -c:a aac -b:a 112k -movflags +faststart demo-site/assets/better-xtension.mp4
```

## What's real and what's simulated

| Real (from the extension's source)                                          | Simulated                                                  |
| --------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Every setting's title, description, group and CSS (`src/features/`)         | The timeline and nearly all of its accounts, posts and ads |
| How settings combine into one stylesheet (same logic as `features/host.ts`) | Hide For You and the Twitter tab title (two small shims)   |
| Quick setups and Undo (`presetPatch`)                                       | The library: saved posts live in the page, not IndexedDB   |
| Theme tokens and contrast warnings (`deriveTokens`, `contrastWarnings`)     | Theme colors mapped onto the mock page's own CSS variables |
| Post extraction when you click Save (`extractPost`)                         | Downloads (not shown)                                      |

Settings that only do something through live x.com behavior (dragging
photos, for example) are listed with an "x.com only" tag and can't be turned on.
