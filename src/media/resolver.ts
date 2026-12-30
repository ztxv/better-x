import type { MediaKind, PostMedia } from '../types/model';
import { extensionFor } from '../downloads/filename';
import { gifVideoUrl, originalPhotoUrl, safeVideoUrl } from './urls';

/**
 * Turns a saved media item into a file the browser can download. Every address comes from what was
 * saved with the post; nothing is looked up (X closed its public lookup in December 2026).
 *
 * - `available`: a verified file on X's CDN, with the extension of what X actually serves.
 * - `needsPost`: the saved post has no file address. Saving or downloading it from its page on X
 *   finds one (`src/x/page-videos.ts`). Never substitutes the poster image for the video.
 * - `unsupported`: the address does not serve the expected kind of file.
 * - `unavailable`: the file is gone.
 * - `network`: the request itself failed (offline, rate limited); worth retrying later.
 */
export type Resolution =
  | { status: 'available'; url: string; extension: string }
  | { status: 'needsPost' | 'unsupported' | 'unavailable' | 'network' };

/** The file's address, known without any request from what was saved with the bookmark. */
export function directUrl(kind: MediaKind, item: PostMedia | null): string | null {
  if (!item) return null;
  if (kind === 'image')
    return originalPhotoUrl(item.sourceUrl) ?? originalPhotoUrl(item.thumbnailUrl);
  if (kind === 'gif') return safeVideoUrl(item.sourceUrl) ?? gifVideoUrl(item.thumbnailUrl);
  return safeVideoUrl(item.sourceUrl);
}

/** Confirms the file exists and is the expected type, and reads its real extension. */
export async function probe(
  url: string,
  kind: MediaKind,
  fetcher: typeof fetch = fetch,
): Promise<Resolution> {
  let response: Response;
  try {
    response = await fetcher(url, {
      method: 'HEAD',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
    });
  } catch {
    return { status: 'network' };
  }
  if (response.status === 429 || response.status >= 500) return { status: 'network' };
  if (!response.ok) return { status: 'unavailable' };
  const type = response.headers.get('content-type');
  const expected = kind === 'image' ? /^image\//i : /^video\/mp4/i;
  if (type && !expected.test(type)) return { status: 'unsupported' };
  return { status: 'available', url, extension: extensionFor(kind, type, url) };
}

export async function resolveMedia(
  kind: MediaKind,
  item: PostMedia | null,
  fetcher: typeof fetch = fetch,
): Promise<Resolution> {
  const url = directUrl(kind, item);
  return url ? probe(url, kind, fetcher) : { status: 'needsPost' };
}
