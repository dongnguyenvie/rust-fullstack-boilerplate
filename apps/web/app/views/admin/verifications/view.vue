<script setup lang="ts">
import { BadgeCheck } from 'lucide-vue-next';
import { QueueItemType, ModerationDecision } from '~/graphql';
import { useAdminErrorMessage } from '~/features/admin/composables/use-admin-error-message';
import { useAdminSessionStore } from '~/features/admin/session/admin-session-store';
import { useQueueClaim } from '~/features/admin-queues/composables/use-queue-claim';
import { useVerificationQueue } from '~/features/admin-queues/composables/use-verification-queue';
import VerificationCard from './verification-card.vue';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useHead, useI18n } from '#imports';
import { pushAlert } from '~/core/shell/alerts-store';
import AdminQueuesVerificationRejectDialog from '~/features/admin-queues/components/verification-reject-dialog.vue';
import SharedEmptyState from '~/shared/components/empty-state.vue';
import SharedPaginationControls from '~/shared/components/pagination-controls.vue';
import SharedSpinner from '~/shared/components/spinner.vue';
import { Alert, AlertDescription } from '~/shared/ui/alert';

/**
 * Selfie verification queue (admin.md Screens, MOD-66): the selfie, the pose it
 * should show and the member's approved photos side by side. `A` approves, `R`
 * rejects with a reason; the open request is claimed (MOD-12).
 */
const { t } = useI18n();
const store = useAdminSessionStore();
const errorMessage = useAdminErrorMessage();
const { rows, loading, busy, failure, pages, refresh, goTo, review } = useVerificationQueue();

useHead({ title: () => t('admin.queues.verification.title') });

const current = computed(() => rows.value[0] ?? null);
const claim = useQueueClaim(QueueItemType.VERIFICATION, () => current.value?.id ?? null);
const heldByOther = computed(() => {
  const row = current.value;
  return !!row && ((!!row.claim && row.claim.moderatorId !== store.admin?.id) || !!claim.heldBy.value);
});
const holder = computed(() => claim.heldBy.value?.moderatorName ?? current.value?.claim?.moderatorName ?? '');
const working = ref(false);
const rejectOpen = ref(false);

async function decide(decision: ModerationDecision, reason?: string) {
  const row = current.value;
  if (!row || heldByOther.value || working.value) return;
  working.value = true;
  const reviewFailure = await review(row.id, decision, reason);
  working.value = false;
  if (reviewFailure) {
    pushAlert(errorMessage(reviewFailure) ?? '', { status: 'error' });
    return;
  }
  claim.forget();
  if (rows.value.length === 0) void refresh();
}

function startReject() {
  if (current.value && !heldByOther.value) rejectOpen.value = true;
}

function onKey(event: KeyboardEvent) {
  if (rejectOpen.value || event.metaKey || event.ctrlKey || event.altKey) return;
  const target = event.target as HTMLElement | null;
  if (target?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
  if (event.key === 'a' || event.key === 'A') void decide(ModerationDecision.APPROVE);
  else if (event.key === 'r' || event.key === 'R') startReject();
  else return;
  event.preventDefault();
}

onMounted(() => {
  void refresh();
  window.addEventListener('keydown', onKey);
});
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<template>
  <section class="w-full space-y-4">
    <div>
      <h1 class="text-2xl font-extrabold">{{ $t('admin.queues.verification.title') }}</h1>
      <p class="text-sm text-muted-foreground">{{ $t('admin.queues.verification.shortcuts') }}</p>
    </div>

    <SharedSpinner v-if="loading" pane />
    <Alert v-else-if="failure" variant="destructive">
      <AlertDescription>{{ errorMessage(failure) }}</AlertDescription>
    </Alert>
    <SharedEmptyState
      v-else-if="!current"
      :icon="BadgeCheck"
      :title="$t('admin.queues.verification.emptyTitle')"
      :description="$t('admin.queues.verification.emptyBody')"
    />

    <template v-else>
      <VerificationCard
        :current="current"
        :busy="busy"
        :count="rows.length"
        :has-more="pages.hasNext.value"
        :held-by-other="heldByOther"
        :holder="holder"
        :working="working"
        @approve="decide(ModerationDecision.APPROVE)"
        @reject="startReject"
      />

      <SharedPaginationControls
        :page="pages.page.value"
        :page-count="pages.pageCount.value"
        :disabled="busy"
        :next-disabled="!pages.hasNext.value || busy"
        @update:page="goTo"
      />
    </template>

    <AdminQueuesVerificationRejectDialog
      v-model:open="rejectOpen"
      @reject="(reason) => decide(ModerationDecision.REJECT, reason)"
    />
  </section>
</template>
