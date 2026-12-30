import { EXTRA_BRANDING, EXTRA_FEATURES } from '#edition/features';
import { APPEARANCE_FEATURES } from './appearance';
import { BRANDING_FEATURES } from './branding';
import { CLEANUP_FEATURES } from './cleanup';
import { dragPhotos, dragTimelinePhotos } from './drag-photos';
import { FEED_FEATURES } from './feed';
import { hideAds } from './hide-ads';
import { hideForYou } from './hide-for-you';
import { hideGrok } from './hide-grok';
import { NAV_ITEM_FEATURES } from './nav-items';
import { NAVIGATION_FEATURES } from './navigation';
import { POST_FEATURES } from './posts';
import { createFeatureRegistry } from './registry';
import { SIDEBAR_FEATURES } from './sidebar';
import type { FeatureDef } from './types';

/**
 * Every customization feature this edition ships, grouped by category in the order the Customize
 * view shows them. Ids are what settings store: add to this list, never rename an id.
 */
export const FEATURES: readonly FeatureDef[] = [
  ...NAVIGATION_FEATURES,
  ...NAV_ITEM_FEATURES,
  hideForYou,
  ...FEED_FEATURES,
  ...POST_FEATURES,
  dragPhotos,
  dragTimelinePhotos,
  ...EXTRA_FEATURES,
  ...SIDEBAR_FEATURES,
  ...APPEARANCE_FEATURES,
  ...EXTRA_BRANDING,
  ...BRANDING_FEATURES,
  hideAds,
  hideGrok,
  ...CLEANUP_FEATURES,
];

export const featureRegistry = createFeatureRegistry(FEATURES);
