<script setup lang="ts">
import { useEventListener } from '@vueuse/core';
import { useMutation, useQuery } from 'villus';
import { ROUTES } from '~/config/routes';
import {
  AcknowledgeModerationNoticeDocument,
  MyModerationNoticesDocument,
  type MyModerationNoticesQuery,
} from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';

/**
 * Moderator warnings (MOD-36..38): checked after sign-in (the app layout mounts
 * this) and whenever the tab regains focus, shown one at a time as a dialog that
 * only "I understand" closes. The Community Guidelines open in a new tab.
 */
const { t } = useI18n();
const fmt = useFormat();
const localePath = useLocalePath();
const errorMessage = useErrorMessage('safety');

const notices = ref<MyModerationNoticesQuery['myModerationNotices']['notices']>([]);
const failure = ref<ApiFailure | null>(null);
const query = useQuery({ query: MyModerationNoticesDocument, fetchOnMount: false });
const acknowledgeMutation = useMutation(AcknowledgeModerationNoticeDocument);

async function load() {
  if (query.isFetching.value) return;
  const { data, error } = await query.execute({ cachePolicy: 'network-only' });
  // A failed check keeps what is shown; the next focus retries.
  if (!error && data) notices.value = data.myModerationNotices.notices;
}

onMounted(load);
useEventListener(window, 'focus', () => void load());

const current = computed(() => notices.value[0] ?? null);
const body = computed(() => {
  if (!current.value) return '';
  const date = fmt.date(current.value.createdAt);
  return t('safety.moderationNotice.body', { date });
});

async function acknowledge() {
  const notice = current.value;
  if (!notice || acknowledgeMutation.isFetching.value) return;
  failure.value = null;
  const { error } = await acknowledgeMutation.execute({ input: { id: notice.id } });
  if (error) {
    failure.value = operationFailure(error);
    return;
  }
  notices.value = notices.value.filter((n) => n.id !== notice.id);
}
</script>

<template>
  <Dialog :open="!!current">
    <DialogContent
      class="max-w-md rounded-lg"
      :show-close-button="false"
      @escape-key-down.prevent
      @pointer-down-outside.prevent
      @interact-outside.prevent
    >
      <DialogHeader>
        <DialogTitle>{{ $t('safety.moderationNotice.title') }}</DialogTitle>
        <DialogDescription>{{ body }}</DialogDescription>
      </DialogHeader>
      <NuxtLink
        :to="localePath(ROUTES.public.communityGuidelines)"
        target="_blank"
        rel="noopener"
        class="text-sm font-medium text-primary underline underline-offset-4"
      >
        {{ $t('safety.moderationNotice.guidelines') }}
      </NuxtLink>
      <SharedFormError :message="errorMessage(failure)" />
      <DialogFooter>
        <Button class="rounded-full" :disabled="acknowledgeMutation.isFetching.value" @click="acknowledge">
          {{ $t('safety.moderationNotice.acknowledge') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
