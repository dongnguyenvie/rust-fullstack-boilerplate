<script setup lang="ts">
import { Flame, Heart, Star, X } from 'lucide-vue-next';

import { AnalyticsEvent, track } from '~/modules/analytics/analytics';

definePageMeta({ layout: 'app' });

onMounted(() => track(AnalyticsEvent.DECK_VIEWED));

// Placeholder deck: the round action buttons are here so the swipe colours
// can be checked in place; they do nothing until the discover ticket.
const actions = [
  { key: 'pass', icon: X, labelKey: 'discover.actions.pass', class: 'size-16 text-pass', iconClass: 'size-8' },
  { key: 'superLike', icon: Star, labelKey: 'discover.actions.superLike', class: 'size-12 text-super-like', iconClass: 'size-5' },
  { key: 'like', icon: Heart, labelKey: 'discover.actions.like', class: 'size-16 text-like', iconClass: 'size-8' },
] as const;
</script>

<template>
  <SharedPagePlaceholder page-key="app.discover" :icon="Flame">
    <div class="flex items-center justify-center gap-5">
      <button
        v-for="action in actions"
        :key="action.key"
        type="button"
        disabled
        class="flex items-center justify-center rounded-full bg-card shadow-lg disabled:cursor-not-allowed"
        :class="action.class"
        :aria-label="$t(action.labelKey)"
      >
        <component :is="action.icon" :class="action.iconClass" stroke-width="2.5" />
      </button>
    </div>
  </SharedPagePlaceholder>
</template>
