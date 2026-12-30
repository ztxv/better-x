import type { ExtraCategory } from '../../features/types';

// Empty at run time: nothing here has a category to name. The type is what shared code expects.
type Names = Record<ExtraCategory, string>;

export const EXTRA_TITLES = {} as Names;
export const EXTRA_SHORT = {} as Names;
export const EXTRA_HINTS = {} as Names;
