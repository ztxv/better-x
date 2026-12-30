import { mediaKey, safeVideoUrl } from '../media/urls';
import type { BookmarkDraft, PostMedia } from '../types/model';

/**
 * Finds the MP4 behind a video on the page.
 *
 * X's player shows a `blob:` stream, so the DOM never names a file. X's own page code does: the
 * post it drew came with every rendition of its video. That data hangs off React's objects on the
 * page's elements, which only a script in the page's own world can see. So there are two halves:
 *
 * - `answerVideoRequests` runs in the page's world (`entrypoints/page-videos.content.ts`). It only
 *   reads, only when asked, and sends no request.
 * - `withPageVideos` runs in the extension's world when a post is saved, asks about that post, and
 *   keeps an answer only if it is an MP4 on X's video host for a video the post shows.
 *
 * They talk through two synchronous events on the post's element, carrying JSON text. The page
 * could forge an answer; at worst that names another file on `video.twimg.com`, because the worker
 * checks the address again before anything is stored or downloaded.
 *
 * Where in X's objects a video sits is X's business and changes, so nothing here depends on the
 * path: it walks what is near the post and recognises video addresses by their form.
 */

const ASK = 'bx:videos?';
const ANSWER = 'bx:videos';

/** One rendition, with the cover image of the media object it was found in. */
export interface PageVideo {
  url: string;
  bitrate: number;
  thumb: string | null;
}
interface Question {
  /** Posts whose video is wanted (the post, and the one it quotes). */
  ids: string[];
  /** The covers of the videos wanted. */
  covers: string[];
}

/* ------------------------------------------------------------------- matching */

/** The media ID in an address, for covers and files alike; null when there is none. */
const idOf = (url: string | null): string | null => {
  const key = url ? mediaKey({ thumbnailUrl: url }, 0) : 'n:0';
  return key.startsWith('n:') ? null : key;
};
/** A video is itself by its file's ID, or by its cover's: an uploaded cover is an ordinary photo. */
const belongs = (video: PageVideo, cover: string) =>
  idOf(video.url) === cover || idOf(video.thumb) === cover;

/** `…/1280x720/…` as a pixel count, for renditions listed without a bitrate. */
const pixels = (url: string) => {
  const size = url.match(/\/(\d{2,5})x(\d{2,5})\//);
  return size ? Number(size[1]) * Number(size[2]) : 0;
};
const best = (videos: PageVideo[]): PageVideo | null =>
  [...videos].sort((a, b) => b.bitrate - a.bitrate || pixels(b.url) - pixels(a.url))[0] ?? null;

/* -------------------------------------------------------------- the page's half */

type Bag = Record<string, unknown>;
interface Fiber extends Bag {
  return?: Fiber | null;
  stateNode?: unknown;
  memoizedProps?: unknown;
}

const isObject = (value: unknown): value is Bag => typeof value === 'object' && value !== null;
/** A property that may be a getter that throws. */
const read = (from: unknown, key: string): unknown => {
  try {
    return isObject(from) ? from[key] : undefined;
  } catch {
    return undefined;
  }
};

/** React's object for an element. The key ends in a random suffix. */
function fiberOf(element: Element): Fiber | null {
  const key = Object.keys(element).find(
    (name) => name.startsWith('__reactFiber$') || name.startsWith('__reactInternalInstance$'),
  );
  const fiber = key ? read(element, key) : null;
  return isObject(fiber) ? (fiber as Fiber) : null;
}

const MAX_DEPTH = 10;
/** Objects looked at per question. A post is a few hundred; this is for when X nests a feed. */
const MAX_OBJECTS = 40_000;
/** Components above the post's own element that may still be about that post. */
const ABOVE_POST = 15;

/** Everything found so far for one question. */
class Search {
  readonly found: PageVideo[] = [];
  private readonly seen = new WeakSet<object>();
  private left = MAX_OBJECTS;

  constructor(private readonly covers: string[]) {}

  get done() {
    return (
      this.left <= 0 ||
      this.covers.every((cover) => this.found.some((video) => belongs(video, cover)))
    );
  }

  /** Breadth first, so what is close to the post is seen before the limit is reached. */
  walk(root: unknown) {
    let level: Array<{ value: unknown; thumb: string | null }> = [{ value: root, thumb: null }];
    for (let depth = 0; depth <= MAX_DEPTH && level.length; depth++) {
      const next: typeof level = [];
      for (const { value, thumb } of level) {
        if (!isObject(value) || this.seen.has(value)) continue;
        // Not data: elements, React's own objects (they lead to the whole page), rendered children.
        if (value instanceof Node || value instanceof Window) continue;
        if (read(value, '$$typeof') || ('stateNode' in value && 'return' in value)) continue;
        if (--this.left <= 0) return;
        this.seen.add(value);
        const own = read(value, 'media_url_https') ?? read(value, 'poster');
        const cover = typeof own === 'string' ? own : thumb;
        for (const key of Object.keys(value)) {
          const child = read(value, key);
          if (typeof child === 'string') {
            const url = child.startsWith('https://video.twimg.com/') ? safeVideoUrl(child) : null;
            const bitrate = read(value, 'bitrate') ?? read(value, 'bit_rate');
            if (url)
              this.found.push({
                url,
                bitrate: typeof bitrate === 'number' ? bitrate : 0,
                thumb: cover,
              });
          } else if (isObject(child)) next.push({ value: child, thumb: cover });
        }
      }
      level = next;
    }
  }
}

/** The renditions X's page holds for the videos asked about. Exported for tests. */
export function findPageVideos(post: Element, { ids, covers }: Question): PageVideo[] {
  const search = new Search(covers);
  const starts = [
    ...post.querySelectorAll('video, img[src*="video_thumb/"], img[src*="/media/"]'),
    post,
  ];
  // The components between the video and the post are given the post, or its media, as props.
  for (const start of starts) {
    let above = Infinity;
    for (let fiber = fiberOf(start); fiber && above > 0; fiber = fiber.return ?? null, above--) {
      if (search.done) break;
      search.walk(read(fiber, 'memoizedProps'));
      if (fiber.stateNode === post) above = ABOVE_POST;
    }
  }
  // Otherwise X's store, which every page component sits under, has the post by its ID.
  if (!search.done)
    for (let fiber = fiberOf(post); fiber; fiber = fiber.return ?? null) {
      const props = read(fiber, 'memoizedProps');
      const store = read(props, 'store') ?? read(read(props, 'value'), 'store');
      const getState = read(store, 'getState');
      if (typeof getState !== 'function') continue;
      const posts = read(read(read(getState.call(store), 'entities'), 'tweets'), 'entities');
      for (const id of ids) search.walk(read(posts, id));
      break;
    }
  return search.found.filter((video) => covers.some((cover) => belongs(video, cover)));
}

/** The page's half: answers questions about a post until the page goes away. */
export function answerVideoRequests() {
  document.addEventListener(ASK, (event) => {
    const post = event.target;
    if (!(post instanceof Element) || !(event instanceof CustomEvent)) return;
    let videos: PageVideo[] = [];
    try {
      videos = findPageVideos(post, JSON.parse(String(event.detail)) as Question);
    } catch {
      // X changed something: no answer, and the post is saved without its file's address.
    }
    post.dispatchEvent(new CustomEvent(ANSWER, { detail: JSON.stringify(videos) }));
  });
}

/* --------------------------------------------------------- the extension's half */

function ask(post: Element, question: Question): PageVideo[] {
  let answer: unknown = [];
  const listen = (event: Event) => {
    try {
      answer = JSON.parse(String((event as CustomEvent).detail));
    } catch {
      /* not ours */
    }
  };
  post.addEventListener(ANSWER, listen);
  // Dispatching runs every listener, the page's included, before it returns.
  post.dispatchEvent(
    new CustomEvent(ASK, { bubbles: true, composed: true, detail: JSON.stringify(question) }),
  );
  post.removeEventListener(ANSWER, listen);
  if (!Array.isArray(answer)) return [];
  return answer.flatMap((item: Partial<PageVideo> | null): PageVideo[] => {
    const url = safeVideoUrl(item?.url);
    if (!url) return [];
    return [
      {
        url,
        bitrate: typeof item?.bitrate === 'number' ? item.bitrate : 0,
        thumb: typeof item?.thumb === 'string' ? item.thumb : null,
      },
    ];
  });
}

/** `draft` with the address of each video's best MP4, where X's page has it. */
export function withPageVideos(post: Element, draft: BookmarkDraft): BookmarkDraft {
  const wanted = (item: PostMedia) => item.kind === 'video' && !item.sourceUrl;
  const covers = [...draft.media, ...(draft.quote?.media ?? [])]
    .filter(wanted)
    .flatMap((item) => idOf(item.thumbnailUrl) ?? []);
  if (!covers.length) return draft;
  const videos = ask(post, {
    ids: [draft.tweetId, draft.quote?.tweetId ?? ''].filter(Boolean),
    covers,
  });
  const fill = (item: PostMedia): PostMedia => {
    const cover = wanted(item) ? idOf(item.thumbnailUrl) : null;
    const file = cover ? best(videos.filter((video) => belongs(video, cover))) : null;
    return file ? { ...item, sourceUrl: file.url } : item;
  };
  return {
    ...draft,
    media: draft.media.map(fill),
    quote: draft.quote && { ...draft.quote, media: draft.quote.media.map(fill) },
  };
}
