import { FILTERING_FEATURES } from '../../features/filtering';
import { INSIGHT_FEATURES } from '../../features/insights';
import type { FeatureDef } from '../../features/types';

export const EXTRA_FEATURES: readonly FeatureDef[] = [...INSIGHT_FEATURES, ...FILTERING_FEATURES];
