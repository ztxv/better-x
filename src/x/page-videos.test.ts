// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { BookmarkDraft, PostMedia } from '../types/model';
import { answerVideoRequests, withPageVideos } from './page-videos';

const COVER = 'https://pbs.twimg.com/amplify_video_thumb/111/img/a.jpg';
const file = (size: string, id = '111') =>
  `https://video.twimg.com/amplify_video/${id}/vid/avc1/${size}/x.mp4?tag=14`;
const entity = (id = '111', media_url_https = COVER) => ({
  type: 'video',
  media_url_https,
  video_info: {
    variants: [
      { content_type: 'application/x-mpegURL', url: file('1x1', id).replace('.mp4', '.m3u8') },
      { content_type: 'video/mp4', bitrate: 256000, url: file('480x270', id) },
      { content_type: 'video/mp4', bitrate: 2176000, url: file('1280x720', id) },
      { content_type: 'video/mp4', bitrate: 832000, url: file('640x360', id) },
    ],
  },
});
const video = (thumbnailUrl: string | null = COVER): PostMedia => ({
  kind: 'video',
  thumbnailUrl,
  sourceUrl: null,
  alt: null,
});
const draft = (media: PostMedia[], quoted?: PostMedia[]) =>
  ({
    tweetId: '1',
    media,
    quote: quoted ? { tweetId: '2', media: quoted } : null,
  }) as unknown as BookmarkDraft;

/** A post with a player, and React-shaped objects: `above` are the props of what holds the player. */
function page(...above: unknown[]) {
  document.body.innerHTML = '<article><div><video></video></div></article>';
  const post = document.querySelector('article')!;
  const root = above.reduceRight<object | null>(
    (parent, memoizedProps) => ({ stateNode: null, memoizedProps, return: parent }),
    null,
  );
  const attach = (element: Element) =>
    Object.assign(element, {
      __reactFiber$abc: { stateNode: element, memoizedProps: {}, return: root },
    });
  attach(post.querySelector('video')!);
  attach(post);
  return post;
}
const source = (post: Element, media = [video()]) =>
  withPageVideos(post, draft(media)).media.map((item) => item.sourceUrl);

beforeAll(() => answerVideoRequests());
afterEach(() => {
  document.body.innerHTML = '';
});

describe('videos from X’s page data', () => {
  it('takes the best MP4 of the video on show, never the playlist', () => {
    expect(source(page({ tweet: { extended_entities: { media: [entity()] } } }))).toEqual([
      file('1280x720'),
    ]);
  });

  it('does not depend on names or nesting, and ranks by size without a bitrate', () => {
    const sources = ['480x270', '1920x1080', '640x360'].map((size) => ({ src: file(size) }));
    expect(source(page({}, { a: { b: [{ c: { sources } }] } }))).toEqual([file('1920x1080')]);
  });

  it('matches a video with an uploaded cover by that cover', () => {
    const cover = 'https://pbs.twimg.com/media/Cover1?format=jpg&name=small';
    const post = page({
      media: [entity('9'), entity('8', 'https://pbs.twimg.com/media/Cover1.jpg')],
    });
    expect(source(post, [video(cover)])).toEqual([file('1280x720', '8')]);
  });

  it('never uses another post’s video', () => {
    expect(source(page({ tweets: [entity('222', COVER.replace('111', '222'))] }))).toEqual([null]);
  });

  it('fills the post’s own and the quoted video, each with its own', () => {
    const other = COVER.replace('111', '222');
    const post = page({ tweet: { media: [entity()], quoted: { media: [entity('222', other)] } } });
    const filled = withPageVideos(post, draft([video()], [video(other)]));
    expect(filled.media[0]!.sourceUrl).toBe(file('1280x720'));
    expect(filled.quote!.media[0]!.sourceUrl).toBe(file('1280x720', '222'));
  });

  it('falls back to X’s store, by post ID', () => {
    const entities = { tweets: { entities: { '1': { media: [entity()] } } } };
    const store = { getState: () => ({ entities }) };
    expect(source(page({}, { store }))).toEqual([file('1280x720')]);
  });

  it('survives loops, elements and properties that throw', () => {
    const loop: Record<string, unknown> = { node: document.body };
    loop.self = loop;
    Object.defineProperty(loop, 'bad', {
      enumerable: true,
      get: () => {
        throw new Error('no');
      },
    });
    expect(source(page(loop, { media: entity() }))).toEqual([file('1280x720')]);
  });

  it('leaves the post as it was when X’s data is not there', () => {
    document.body.innerHTML = '<article><video></video></article>';
    const before = draft([video(), video(null)]);
    expect(withPageVideos(document.querySelector('article')!, before)).toEqual(before);
  });

  it('ignores a forged answer that points anywhere but X’s video host', () => {
    document.body.innerHTML = '<article></article>';
    const post = document.querySelector('article')!;
    const forged = [
      { url: 'https://evil.example/amplify_video/111/a.mp4', bitrate: 9, thumb: COVER },
    ];
    post.addEventListener('bx:videos?', () =>
      post.dispatchEvent(new CustomEvent('bx:videos', { detail: JSON.stringify(forged) })),
    );
    expect(source(post)).toEqual([null]);
  });
});
