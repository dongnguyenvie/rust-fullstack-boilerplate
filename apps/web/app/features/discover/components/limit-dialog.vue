<script setup lang="ts">
import { Heart, Star } from 'lucide-vue-next';
import type { LimitKind } from '../composables/use-deck';
import { ref, watch } from 'vue';
import SubscriptionsUpsellDialog from '~/features/subscriptions/components/upsell-dialog.vue';
import { useCountdown } from '~/shared/composables/use-countdown';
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
 * Out of likes (DIS-31) or super likes (DIS-41): a live countdown to the reset.
 * When it runs out the dialog asks the deck to refetch the limits and closes.
 */
const props = defineProps<{ kind: LimitKind; resetsAt: string | null }>();
const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ expired: [] }>();
const upsellOpen = ref(false);

const countdown = useCountdown(() => props.resetsAt);
watch(countdown.expired, (expired) => {
  if (expired && open.value) {
    open.value = false;
    emit('expired');
  }
});
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-w-sm rounded-xl text-center">
      <DialogHeader class="items-center text-center sm:text-center">
        <span
          class="mb-2 flex size-14 items-center justify-center rounded-full"
          :class="kind === 'like' ? 'bg-like/10 text-like' : 'bg-super-like/10 text-super-like'"
        >
          <component :is="kind === 'like' ? Heart : Star" class="size-7" />
        </span>
        <DialogTitle>{{ $t(`discover.limit.${kind}.title`) }}</DialogTitle>
        <DialogDescription>{{ $t(`discover.limit.${kind}.body`) }}</DialogDescription>
      </DialogHeader>
      <p v-if="resetsAt" class="text-sm text-muted-foreground">
        {{ $t('discover.limit.resetsIn') }}
        <span class="block font-mono text-3xl font-bold tabular-nums text-foreground" role="timer">
          {{ countdown.label.value }}
        </span>
      </p>
      <DialogFooter class="sm:justify-center">
        <Button variant="outline" class="rounded-full" @click="open = false">{{
          $t('discover.limit.ok')
        }}</Button>
        <Button class="rounded-full" @click="((open = false), (upsellOpen = true))">{{
          $t('discover.limit.more')
        }}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
  <SubscriptionsUpsellDialog
    v-model:open="upsellOpen"
    :entry="kind === 'like' ? 'like_limit' : 'super_like_limit'"
  />
</template>
