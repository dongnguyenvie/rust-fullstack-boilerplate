<script setup lang="ts">
import { AnalyticsEvent, track } from '~/core/analytics/analytics';
import type { UpsellEntry } from '../subscriptions-types';
import { watch } from 'vue';
import SubscriptionsUpsellPanel from '~/features/subscriptions/components/upsell-panel.vue';
import { Button } from '~/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/shared/ui/dialog';

/**
 * "Get it in the app" for like and super-like limits, rewind, likes-you, hide age / distance, incognito, Boost and Passport.
 * Tracks `upsell_viewed` each time it opens.
 */
const props = defineProps<{ entry: UpsellEntry }>();
const open = defineModel<boolean>('open', { required: true });

watch(
  open,
  (isOpen) => {
    if (isOpen) track(AnalyticsEvent.UPSELL_VIEWED, { entry_point: props.entry });
  },
  { immediate: true },
);
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-h-[90dvh] max-w-md overflow-y-auto rounded-xl">
      <DialogHeader class="items-center text-center sm:text-center">
        <DialogTitle>{{ $t(`subscriptions.upsell.${entry}.title`) }}</DialogTitle>
        <DialogDescription>{{ $t(`subscriptions.upsell.${entry}.body`) }}</DialogDescription>
      </DialogHeader>
      <SubscriptionsUpsellPanel />
      <DialogFooter class="sm:justify-center">
        <Button variant="outline" class="rounded-full" @click="open = false">{{
          $t('subscriptions.upsell.close')
        }}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
