<script setup lang="ts">
import { Zap } from 'lucide-vue-next';
import { useMutation, useQuery } from 'villus';
import { DismissBoostSummaryDocument, MyBoostDocument } from '~/graphql/graphql';
import { useResetCountdown } from '../composables/use-reset-countdown';

/**
 * DIS-107: a running Boost with its countdown, the summary once it ended (dismissable),
 * otherwise a "Boost in the app" button that opens the "Get it in the app" dialog.
 */
const query = useQuery({ query: MyBoostDocument, cachePolicy: 'network-only' });
const dismissMutation = useMutation(DismissBoostSummaryDocument);
const boost = computed(() => dismissMutation.data.value?.dismissBoostSummary ?? query.data.value?.myBoost ?? null);
const upsellOpen = ref(false);

const countdown = useResetCountdown(() => boost.value?.active?.endsAt);
const running = computed(() => !!boost.value?.active && !countdown.expired.value);
watch(countdown.expired, (expired) => {
  if (expired) void query.execute({ cachePolicy: 'network-only' });
});

async function dismiss() {
  const id = boost.value?.summary?.id;
  if (id) await dismissMutation.execute({ id });
}
</script>

<template>
  <div v-if="boost" class="flex w-full max-w-sm flex-col items-center gap-2">
    <div
      v-if="running"
      class="flex w-full items-center gap-3 rounded-full bg-primary/10 px-4 py-2 text-primary"
      role="status"
      :title="$t('discover.boost.activeHint')"
    >
      <Zap class="size-4 fill-current" />
      <span class="flex-1 text-sm font-semibold">{{ $t('discover.boost.active') }}</span>
      <span class="font-mono text-sm tabular-nums" role="timer">
        {{ $t('discover.boost.timeLeft', { time: countdown.label.value }) }}
      </span>
    </div>
    <div v-else-if="boost.summary" class="flex w-full flex-col items-center gap-1 rounded-2xl border p-4 text-center" role="status">
      <Zap class="size-6 fill-current text-primary" />
      <p class="font-semibold">{{ $t('discover.boost.summaryTitle') }}</p>
      <p class="text-primary">{{ $t('discover.boost.views', { count: boost.summary.views }, boost.summary.views) }}</p>
      <p class="text-sm text-muted-foreground">{{ $t('discover.boost.likes', { count: boost.summary.likes }, boost.summary.likes) }}</p>
      <Button size="sm" class="mt-2 rounded-full" :disabled="dismissMutation.isFetching.value" @click="dismiss">
        {{ $t('discover.boost.dismiss') }}
      </Button>
    </div>
    <Button v-else variant="outline" size="sm" class="gap-2 self-end rounded-full text-primary" @click="upsellOpen = true">
      <Zap class="size-4" />
      {{ $t('discover.boost.inApp') }}
    </Button>
    <SubscriptionsUpsellDialog v-model:open="upsellOpen" entry="boost" />
  </div>
</template>
