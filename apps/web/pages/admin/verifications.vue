<script setup lang="ts">
import { BadgeCheck, Check, Loader2, X } from 'lucide-vue-next';
import { ROUTES } from '~/config/routes';
import { QueueItemType, VerificationDecision } from '~/graphql/graphql';
import { useAdminErrorMessage } from '~/modules/admin/admin-errors';
import { useAdminSessionStore } from '~/modules/admin/session/admin-session-store';
import { useQueueClaim } from '~/modules/admin-queues/composables/use-queue-claim';
import { useVerificationQueue } from '~/modules/admin-queues/composables/use-verification-queue';
import { useQueueAge } from '~/modules/admin-queues/queue-format';

/**
 * Selfie verification queue (admin.md Screens, MOD-66): the selfie, the pose it
 * should show and the member's approved photos side by side. `A` approves, `R`
 * rejects with a reason; the open request is claimed (MOD-12).
 */
definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const store = useAdminSessionStore();
const errorMessage = useAdminErrorMessage();
const age = useQueueAge();
const { rows, loading, busy, error, pages, reload, goTo, review } = useVerificationQueue();

useHead({ title: () => `${t('pages.admin.verifications.title')} · ${t('admin.consoleName')}` });

const current = computed(() => rows.value[0] ?? null);
const claim = useQueueClaim(QueueItemType.VERIFICATION, () => current.value?.id ?? null);
const heldByOther = computed(() => {
  const row = current.value;
  return !!row && ((!!row.claim && row.claim.moderatorId !== store.admin?.id) || !!claim.heldBy.value);
});
const holder = computed(() => claim.heldBy.value?.moderatorName ?? current.value?.claim?.moderatorName ?? '');
const working = ref(false);
const rejectOpen = ref(false);

async function decide(decision: VerificationDecision, reason?: string) {
  const row = current.value;
  if (!row || heldByOther.value || working.value) return;
  working.value = true;
  const result = await review(row.id, decision, reason);
  working.value = false;
  if (result.error) {
    pushAlert(errorMessage(result.error) ?? '', { status: 'error' });
    return;
  }
  claim.forget();
  if (rows.value.length === 0) void reload();
}

function startReject() {
  if (current.value && !heldByOther.value) rejectOpen.value = true;
}

function onKey(event: KeyboardEvent) {
  if (rejectOpen.value || event.metaKey || event.ctrlKey || event.altKey) return;
  const target = event.target as HTMLElement | null;
  if (target?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
  if (event.key === 'a' || event.key === 'A') void decide(VerificationDecision.APPROVE);
  else if (event.key === 'r' || event.key === 'R') startReject();
  else return;
  event.preventDefault();
}

onMounted(() => {
  void reload();
  window.addEventListener('keydown', onKey);
});
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<template>
  <section class="mx-auto w-full max-w-5xl space-y-4">
    <div>
      <h1 class="text-2xl font-bold tracking-tight">{{ $t('pages.admin.verifications.title') }}</h1>
      <p class="text-sm text-muted-foreground">{{ $t('admin.queues.verification.shortcuts') }}</p>
    </div>

    <div v-if="loading" class="flex justify-center py-16"><Loader2 class="size-6 animate-spin text-muted-foreground" /></div>
    <Alert v-else-if="error" variant="destructive">
      <AlertDescription>{{ errorMessage(error) }}</AlertDescription>
    </Alert>
    <SharedEmptyState
      v-else-if="!current"
      :icon="BadgeCheck"
      :title="$t('pages.admin.verifications.emptyTitle')"
      :description="$t('pages.admin.verifications.emptyBody')"
    />

    <template v-else>
      <Card class="gap-4 p-4" :class="{ 'opacity-60': busy }">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="space-y-1">
            <p class="text-lg font-semibold">
              {{ $t(`admin.queues.verification.poses.${current.pose}`) }}
            </p>
            <p class="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
              <NuxtLink :to="ROUTES.admin.userDetail(current.userId)" class="underline-offset-2 hover:underline">
                {{ current.userName }}
              </NuxtLink>
              <span>· {{ age(current.submittedAt) }}</span>
              <span v-if="current.previousRejections">
                · {{ $t('admin.queues.verification.rejections', { count: current.previousRejections }) }}
              </span>
            </p>
          </div>
          <div class="flex flex-wrap gap-1">
            <Badge variant="secondary">{{ $t(`admin.queues.verification.method.${current.method}`) }}</Badge>
            <Badge v-if="current.similarity !== null" variant="outline">
              {{ $t('admin.queues.verification.similarity', { value: Math.round(current.similarity ?? 0) }) }}
            </Badge>
            <Badge variant="outline">{{ rows.length }}{{ pages.hasNext.value ? '+' : '' }}</Badge>
          </div>
        </div>

        <p v-if="heldByOther" class="text-sm text-warning">
          {{ $t('admin.queues.claim.heldBy', { name: holder }) }}
        </p>

        <div class="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div class="space-y-1">
            <p class="text-xs font-medium uppercase text-muted-foreground">{{ $t('admin.queues.verification.selfie') }}</p>
            <a v-if="current.selfieUrl" :href="current.selfieUrl" target="_blank" rel="noopener noreferrer">
              <img :src="current.selfieUrl" alt="" class="aspect-[3/4] w-full rounded-md bg-muted object-cover" />
            </a>
          </div>
          <div class="space-y-1">
            <p class="text-xs font-medium uppercase text-muted-foreground">{{ $t('admin.queues.verification.photos') }}</p>
            <div class="grid grid-cols-2 gap-2">
              <a v-for="photo in current.photos" :key="photo.id" :href="photo.url" target="_blank" rel="noopener noreferrer">
                <img :src="photo.url" alt="" class="aspect-[3/4] w-full rounded-md bg-muted object-cover" loading="lazy" />
              </a>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <Button variant="outline" :disabled="heldByOther || working" @click="decide(VerificationDecision.APPROVE)">
            <Check class="mr-1 size-4" /> {{ $t('admin.queues.verification.approve') }}
          </Button>
          <Button variant="destructive" :disabled="heldByOther || working" @click="startReject">
            <X class="mr-1 size-4" /> {{ $t('admin.queues.verification.reject') }}
          </Button>
        </div>
      </Card>

      <SharedPaginationControls
        :page="pages.page.value"
        :page-count="pages.pageCount.value"
        :disabled="busy"
        :next-disabled="!pages.hasNext.value || busy"
        @update:page="goTo"
      />
    </template>

    <AdminQueuesVerificationRejectDialog v-model:open="rejectOpen" @reject="(reason) => decide(VerificationDecision.REJECT, reason)" />
  </section>
</template>
