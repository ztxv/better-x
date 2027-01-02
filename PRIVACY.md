# Privacy policy

**Better Xtension** (the Chrome Web Store version of Better X)<br>
Last updated: January 2, 2027

Better Xtension customizes and organizes your X experience. It has no account, no server and no analytics. The developer receives nothing from it: what you save stays in your browser.

**You agree first.** After installing, a page says what is described here in short, and nothing runs on X until you click **Agree and start**. If you close that page, the panel asks instead.

## What it stores, and where

Everything is kept in this browser profile, on your device.

| Data                                                                                                                                                                     | When it is stored                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| Posts you save: text, link, author name and handle, date, addresses of the avatar, photos and videos, and the quoted post, replied-to post or link preview shown with it | When you click Save on a post                                        |
| Your collections, tags and private notes                                                                                                                                 | When you add them                                                    |
| Download history: a copy of the post’s details as above, the file name, when, and whether it finished                                                                    | When you click Download. Chrome’s other downloads are never recorded |
| That you agreed, and when                                                                                                                                                | When you click **Agree and start**                                   |
| Settings, themes and small display preferences                                                                                                                           | When you change them                                                 |

Nothing is synced to other devices or to your Google account.

## What it reads

- **On x.com and twitter.com**, it reads the page’s structure to place its Save button and apply the changes you turned on, and it reads a post’s content, including the addresses of its media files, when you save that post. It does not read your password, cookies or sign-in tokens, does not collect your messages, and keeps no record of the pages you visit or the posts you scroll past.
- **The current tab’s address**, only at the moment you click the toolbar icon or use the shortcut, to tell an X tab from another site. It is not stored.

## What it sends

It contacts only X’s own servers, for two reasons:

- **Downloading media.** When you click Download, it requests that post’s photo, video or GIF from `pbs.twimg.com` or `video.twimg.com`. Its check that the file exists goes out without your cookies; the file itself is then an ordinary Chrome download.
- **Showing pictures in your library.** Saved posts show avatars and previews from X’s image servers (`*.twimg.com`), so those servers see a normal image request from your browser when you view your library.

As with any request, X’s servers can see your IP address. [X’s privacy policy](https://x.com/privacy) covers what X does with it. All of the extension’s code ships inside it; none is loaded from the internet.

## What it shares

Nothing. Your data is not sold, transferred to anyone, used for advertising or credit decisions, or read by any person.

The use of information received from Google APIs will adhere to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), including the Limited Use requirements.

## Your control

- **Delete:** remove single posts in the library, or use **Clear all bookmarks** and **Clear download history** in Settings.
- **Export:** save your library or settings as a JSON file. The file goes where you choose, and is not uploaded.
- **Uninstall:** removing the extension removes everything it stored. Files you downloaded or exported stay on your computer until you delete them.

## Permissions

| Permission                                      | Why                                                    |
| ----------------------------------------------- | ------------------------------------------------------ |
| `storage`                                       | Keep your settings                                     |
| `sidePanel`                                     | Show the library and settings beside X                 |
| `downloads`                                     | Save the media you choose and show whether it finished |
| `activeTab`                                     | Tell whether the tab you clicked the icon on is X      |
| Access to `x.com` and `twitter.com`             | Add the Save button and apply your customizations      |
| Access to `pbs.twimg.com` and `video.twimg.com` | Check the photo, video or GIF you asked to download    |

## Changes and contact

If this policy changes, the new version is published here with a new date, and its history is public in this repository. Questions: [open an issue](https://github.com/ztxv/better-x/issues). Issues are public, so please leave out anything private.

## The full version built from source

The code in this repository also builds a fuller version, Better X, which is not on the Chrome Web Store. Everything above applies to it too, plus two optional features that are off until you turn them on:

- **Spotify player:** talks to Spotify’s servers and keeps its sign-in tokens in the browser until you disconnect.
- **Account insights and Smart filtering:** ask x.com, using your own session, for the public “About this account” details of accounts on the page, and cache the answers in the browser. To make that request the extension reads X’s `ct0` page token; it does not store it.

Neither feature, nor its code or permissions, is in the Chrome Web Store version.

---

Better Xtension is an independent project. It is not affiliated with, endorsed by or sponsored by X Corp.
