import { AnalyticsEvent } from '@repo/core';
import { useEffect } from 'react';
import { track } from '@/lib/observability';

/** Entry points that lead to the paywall (`entry_point` of the analytics events). */
export type PaywallEntry = 'like_limit' | 'super_like_limit' | 'rewind' | 'likes_you' | 'settings' | 'hide_age_distance' | 'incognito' | 'boost' | 'passport' | 'top_picks';

/** Tracks `upsell_viewed` each time an upsell opens (`open` turns true). */
export function useUpsellViewed(open: boolean, entry: PaywallEntry) {
  useEffect(() => {
    if (open) track(AnalyticsEvent.UPSELL_VIEWED, { entry_point: entry });
  }, [open, entry]);
}
