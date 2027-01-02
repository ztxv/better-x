# Chrome Web Store listing

Everything to paste into the [Developer Dashboard](https://chrome.google.com/webstore/devconsole) for the Store edition. Build the package with `npm run zip:store`; upload `.output/better-x-store-<version>.zip`.

## Store listing tab

**Title** (from the manifest): Better Xtension

**Summary** (from the manifest, 132 characters at most): Customize and organize your X experience: themes, a cleaner layout, media downloads, and a private library of saved posts.

**Category:** Social Networking (Productivity also fits). **Language:** English.

**Description:**

```
Better Xtension customizes and organizes your X experience. Hide what you don't use, recolor the site, and keep the posts you care about in a private library on your own device.

CUSTOMIZE
• 72 settings, all off until you choose them
• Hide ads, Grok, Premium upsells, suggested accounts and menu items you never open
• Adjust timeline width, sidebar width, menu spacing and text size
• Quick setups: Clean, Minimal and Focus apply a whole combination in one click, with Undo
• Changes apply right away, and turning one off puts the original back

THEMES
• Twelve presets, including Dim, Nord, Dracula and Forest
• Make your own, with live preview and readability warnings
• Themes show while X's background is set to Lights out, in X's own Display settings

ORGANIZE
• Save any post from its action row
• Search your library, sort it into collections, and add tags and private notes
• Export and import your library as a file

DOWNLOAD
• Save a post's photos, GIFs and videos at the best quality available
• Nothing downloads unless you click

PRIVATE
• No account, no analytics, no ads
• Your library stays in your browser
• It tells you what it does with your data first, and nothing runs until you agree

Some videos can't be downloaded. Please download only what you have the right to keep. X changes its site often, so a setting may need an update to catch up.

Better Xtension is an independent project. It is not affiliated with, endorsed by or sponsored by X Corp.
```

**Images** (in `docs/store/images`; regenerate with `npm run build:store && node scripts/store/screenshots.mjs`):

| Field                          | File                                                                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Store icon, 128 × 128          | `public/icons/icon-128.png`                                                                                                           |
| Screenshots, 1280 × 800 (five) | `1-make-x-yours.png`, `2-clean-in-one-click.png`, `3-twelve-themes.png`, `4-save-and-find.png`, `5-download-media.png`, in that order |
| Small promo tile, 440 × 280    | `promo-440x280.png`                                                                                                                   |
| Marquee promo tile, 1400 × 560 | `marquee-1400x560.png`                                                                                                                |

The images and the video show the real extension on a simulated timeline. The people and posts are made up, apart from the developer's own account (@ztxvz).

**Promo video:** the field takes a YouTube link, so upload `docs/store/video/better-xtension-promo.mp4` to YouTube first (30 seconds, thumbnail `youtube-thumbnail.png`; the MP4 is too large to keep in the repository, and its song is the developer's own and isn't in it either, see `scripts/store/video/music.mjs`). It is optional and can be added later. Regenerate with `npm run build:store && node scripts/store/video/render.mjs video`. Text for YouTube:

```
Better Xtension: your X, your way
```

```
Hide the ads and clutter, pick one of twelve themes, and save posts to a private library you can actually search. Better Xtension is a free, open source Chrome extension for X.

No account. No tracking. Your library stays in your browser.

Source code: https://github.com/ztxv/better-x

The posts, people and ads in this video are made up, apart from the developer's own account. Better Xtension is an independent project. It is not affiliated with, endorsed by or sponsored by X Corp.
```

**Homepage URL:** https://better-x-extension.vercel.app/ · **Support URL:** https://github.com/ztxv/better-x/issues

## Privacy practices tab

**Single purpose:**

```
Customize and organize your X experience. The extension changes how x.com looks (layout, hidden elements, themes) and lets you save X posts and their media to a private library in your browser.
```

**Permission justifications:**

| Field            | Text                                                                                                                                                                                                                                                                                                |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `storage`        | Keeps the user's settings and themes in the browser and applies changes to open X tabs.                                                                                                                                                                                                             |
| `sidePanel`      | Shows the library, customization settings and themes in Chrome's side panel beside X.                                                                                                                                                                                                               |
| `downloads`      | Saves the photo, GIF or video of a post when the user clicks Download, and shows whether that download finished. Other downloads are ignored.                                                                                                                                                       |
| `activeTab`      | When the user clicks the toolbar icon, reads that tab's address to tell whether it is X, so the panel can open inside the page there and in the side panel elsewhere.                                                                                                                               |
| Host permissions | x.com and twitter.com (content script): adds the Save button, reads the post the user saves, and applies the customizations and theme the user chose. pbs.twimg.com and video.twimg.com (X's media servers): when the user clicks Download, checks that the file exists. No other site is accessed. |

The package includes one script that runs in the page's own world (`page-videos.js`). It reads the media addresses X has already loaded for a post the user saves. It sends nothing and changes nothing.

**Remote code:** No, I am not using remote code.

**Data usage.** The library holds content the user saves from X, so the cautious answer is to tick **Website content** and leave the rest unticked: nothing else is collected, and nothing leaves the device for the developer. The extension says so itself and waits for a yes before it runs (`src/edition/store/consent.ts`), which is the prominent disclosure and consent the Store's user data policy asks for. Then tick all three certifications (no selling or transfer to third parties outside the approved uses, no use unrelated to the single purpose, no use for creditworthiness or lending); all three are true of this build.

**Privacy policy URL:** https://github.com/ztxv/better-x/blob/main/PRIVACY.md (works once this is on `main`, and only while the repository is public)

## Notes for the reviewer

```
A page opens after installing that says what is done with data: click Agree and start. Nothing runs on X before that (the panel asks too, if the page was closed). No sign-in is needed for the extension itself, but it only acts on x.com, which needs an X account to show a timeline. To test: open x.com (refresh it if it was already open), click the layers icon in any post's action row to save the post, then click the toolbar icon to open the library. Customize and Themes are the tabs beside it; Customize > Clean shows several settings at once. Themes apply while X's own display setting is Lights out.
```

## Steps

A new developer first [registers](https://developer.chrome.com/docs/webstore/register) (one-time fee, 2-Step Verification, a verified contact email that the listing shows publicly) and declares [trader or non-trader](https://developer.chrome.com/docs/webstore/program-policies/trader-disclosure) status. Then:

1. Run [the manual checklist](../MANUAL-CHECKLIST.md) with `.output/chrome-mv3-store` on real, signed-in x.com. The automated tests can't do this.
2. `npm run zip:store`, then **New item** in the dashboard and upload the zip.
3. **Store listing**: paste the description, pick the category and language, add the images, and save the draft.
4. **Privacy**: paste the purpose and justifications, answer remote code and data usage, and add the policy URL.
5. **Distribution**: free, all regions, and Public, or Unlisted to try the listing first.
6. **Test instructions**: paste the notes for the reviewer.
7. **Submit for review**. If the button is greyed out, **Why can't I submit?** names what is missing. While it is pending, leave the item alone.
8. **Once it is approved**, set `STORE_URL` in `demo-site/app.js` to the listing's address, which turns the site's "Coming to the Chrome Web Store" labels into Add to Chrome buttons.
9. For every update, raise `version` in `wxt.config.ts` and `package.json`; the Store refuses a repeated version.

## The name

The Store edition's name is set in one file, `src/edition/store/brand.ts` (name, summary, download folder). After changing it, regenerate the images and update this page and `PRIVACY.md`.

- **Not “Better X”.** The Store already has [Better X/Twitter](https://chromewebstore.google.com/detail/better-xtwitter/gocailmemnpenlpafmdopghpbahbjbnp) and [Better X (Twitter) Timeline](https://chromewebstore.google.com/detail/agbaobkfpfedjnenbolnophkaonjolkp).
- **Better Xtension** keeps the link to Better X and turned up no existing extension in a web search. Search the Store itself before submitting. Its weakness: people searching “X” or “Twitter” may not find it by title, and the summary has to do that work.
- **Better Extension** says nothing about X and is close to unsearchable.
- Alternatives that also turned up nothing: **Restyle X**, **Tidy X**, **Layers for X** (matches the icon).

## Known risks

- **Trademarks.** Chrome can remove a listing after a trademark complaint. The name doesn't use “X” as a separate word, the icon is original, and the description says it is unaffiliated. Twitter's bird logo is left out of this edition; the build check fails if it returns. **Say Twitter in the tab title** stays: it is only the word, and off by default.
- **Video downloads** find a video's file in X's own page data when a post is saved. X can rearrange that data; then videos stop downloading until an update, and everything else keeps working.
- **Both editions at once** put two Save buttons on every post, and each has its own library. Turn one off, and move data with the export files.
