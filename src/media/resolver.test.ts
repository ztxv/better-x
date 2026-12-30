import { describe, expect, it } from 'vitest';
import type { PostMedia } from '../types/model';
import { fakeFetch, ok } from '../test/fakes';
import { resolveMedia } from './resolver';

const BEST_MP4 =
  'https://video.twimg.com/ext_tw_video/1585341912877146112/pu/vid/1920x1080/aeoVUvTgj4wHShhN.mp4?tag=14';
const VIDEO_THUMB =
  'https://pbs.twimg.com/ext_tw_video_thumb/1585341912877146112/pu/img/DwJ7wlGIe9iryk6N.jpg';

const media = (item: Partial<PostMedia> & Pick<PostMedia, 'kind'>): PostMedia => ({
  thumbnailUrl: null,
  sourceUrl: null,
  alt: null,
  ...item,
});

describe('resolving media', () => {
  it('downloads photos at original resolution with the served extension', async () => {
    const orig = 'https://pbs.twimg.com/media/AbC?format=png&name=orig';
    const { fetcher, calls } = fakeFetch({ [orig]: ok('image/png') });
    const thumbnailUrl = 'https://pbs.twimg.com/media/AbC?format=png&name=small';
    expect(await resolveMedia('image', media({ kind: 'image', thumbnailUrl }), fetcher)).toEqual({
      status: 'available',
      url: orig,
      extension: 'png',
    });
    expect(calls).toEqual([{ url: orig, method: 'HEAD' }]);
  });

  it('finds a GIF’s MP4 from its preview', async () => {
    const mp4 = 'https://video.twimg.com/tweet_video/G1.mp4';
    const { fetcher, calls } = fakeFetch({ [mp4]: ok('video/mp4') });
    const thumbnailUrl = 'https://pbs.twimg.com/tweet_video_thumb/G1.jpg';
    expect(await resolveMedia('gif', media({ kind: 'gif', thumbnailUrl }), fetcher)).toEqual({
      status: 'available',
      url: mp4,
      extension: 'mp4',
    });
    expect(calls).toHaveLength(1);
  });

  it('downloads a video from the address saved with the post', async () => {
    const { fetcher, calls } = fakeFetch({ [BEST_MP4]: ok('video/mp4') });
    const item = media({ kind: 'video', thumbnailUrl: VIDEO_THUMB, sourceUrl: BEST_MP4 });
    expect(await resolveMedia('video', item, fetcher)).toEqual({
      status: 'available',
      url: BEST_MP4,
      extension: 'mp4',
    });
    expect(calls).toEqual([{ url: BEST_MP4, method: 'HEAD' }]);
  });

  it('asks for the post when a video has no saved address, without any request', async () => {
    const { fetcher, calls } = fakeFetch({});
    const item = media({ kind: 'video', thumbnailUrl: VIDEO_THUMB });
    expect(await resolveMedia('video', item, fetcher)).toEqual({ status: 'needsPost' });
    expect(await resolveMedia('image', null, fetcher)).toEqual({ status: 'needsPost' });
    // Above all, the cover is never saved as the video.
    expect(calls).toEqual([]);
  });

  it('refuses an address that is not a file on X’s media servers', async () => {
    const { fetcher, calls } = fakeFetch({});
    const item = media({ kind: 'video', sourceUrl: 'https://example.com/a.mp4' });
    expect(await resolveMedia('video', item, fetcher)).toEqual({ status: 'needsPost' });
    expect(calls).toEqual([]);
  });

  it('tells offline, removed and wrong-type files apart', async () => {
    const item = media({ kind: 'video', sourceUrl: BEST_MP4 });
    const result = async (answer?: () => Response) =>
      (await resolveMedia('video', item, fakeFetch(answer ? { [BEST_MP4]: answer } : {}).fetcher))
        .status;
    expect(await result()).toBe('network');
    expect(await result(() => new Response(null, { status: 429 }))).toBe('network');
    expect(await result(() => new Response(null, { status: 404 }))).toBe('unavailable');
    expect(await result(ok('image/jpeg'))).toBe('unsupported');
  });
});
