import type { ExtraCategory } from '../../features/types';

type Names = Record<ExtraCategory, string>;

export const EXTRA_TITLES: Names = { insights: 'Account insights', filtering: 'Smart filtering' };
export const EXTRA_SHORT: Names = { insights: 'Insights', filtering: 'Filtering' };
export const EXTRA_HINTS: Names = {
  insights: 'Where an account is based and how it connects, from X',
  filtering: 'Collapse, hide or highlight posts by account country',
};
