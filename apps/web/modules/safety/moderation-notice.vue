<script setup lang="ts">
import { useEventListener } from '@vueuse/core';
import { useMutation, useQuery } from 'villus';
import { ROUTES } from '~/config/routes';
import {
  AcknowledgeModerationNoticeDocument,
  MyModerationNoticesDocument,
  type MyModerationNoticesQuery,
} from '~/graphql/graphql';

/**
 * Moderator warnings (MOD-36..38): checked after sign-in (the app layout mounts
 * this) and whenever the tab regains focus, shown one at a time as a dialog that
 * only "I understand" closes. The Community Guidelines open in a new tab.
 */
const { t, locale } = useI18n();
const localePath = useLocalePath();

const notices = ref<MyModerationNoticesQuery['myModerationNotices']>([]);
const failed = ref(false);
const query = useQuery({ query: MyModerationNoticesDocument, fetchOnMount: false });
const acknowledgeMutation = useMutation(AcknowledgeModerationNoticeDocument);

async function load() {
  if (query.isFetching.value) return;
  const { data, error } = await query.execute({ cachePolicy: 'network-only' });
  // A failed check keeps what is shown; the next focus retries.
  if (!error && data) notices.value = data.myModerationNotices;
}

onMounted(load);
useEventListener(window, 'focus', () => void load());

const current = computed(() => notices.value[0] ?? null);
const body = computed(() => {
  if (!current.value) return '';
  const date = new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }).format(new Date(current.value.createdAt));
  return t('safety.moderationNotice.body', { date });
});

async function acknowledge() {
  const notice = current.value;
  if (!notice || acknowledgeMutation.isFetching.value) return;
  failed.value = false;
  const { error } = await acknowledgeMutation.execute({ id: notice.id });
  if (error) {
    failed.value = true;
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
      <p v-if="failed" class="text-sm text-destructive" role="alert">{{ $t('safety.moderationNotice.failed') }}</p>
      <DialogFooter>
        <Button class="rounded-full" :disabled="acknowledgeMutation.isFetching.value" @click="acknowledge">
          {{ $t('safety.moderationNotice.acknowledge') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
