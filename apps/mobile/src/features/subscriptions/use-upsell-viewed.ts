import { AnalyticsEvent, type PaywallEntry } from '@repo/core';
import { useEffect } from 'react';
import { track } from '@/core/observability';

/** Tracks `upsell_viewed` each time an upsell opens (`open` turns true). */
export function useUpsellViewed(open: boolean, entry: PaywallEntry) {
  useEffect(() => {
    if (open) track(AnalyticsEvent.UPSELL_VIEWED, { entry_point: entry });
  }, [open, entry]);
}
