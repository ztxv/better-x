import type { Request } from '../../types/model';

export const EXTRA_CONTENT_REQUESTS: readonly Request['type'][] = [];

export const startExtras = (): ((message: Request) => Promise<unknown> | null) => () => null;
