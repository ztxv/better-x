/** Small guards every settings reader uses: a value of the wrong kind becomes the fallback. */

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
export const pick = <T>(value: unknown, allowed: Set<T>, fallback: T): T =>
  allowed.has(value as T) ? (value as T) : fallback;
export const bool = (value: unknown, fallback: boolean) =>
  typeof value === 'boolean' ? value : fallback;
