<script setup lang="ts">
import { Images } from 'lucide-vue-next';
import { ModerationDecision } from '~/graphql';
import { useAdminErrorMessage } from '~/features/admin/composables/use-admin-error-message';
import { useAdminSessionStore } from '~/features/admin/session/admin-session-store';
import { usePhotoQueue, type PhotoQueueRow } from '~/features/admin-queues/composables/use-photo-queue';
import PhotoCard from './photo-card.vue';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useHead, useI18n } from '#imports';
import { pushAlert } from '~/core/shell/alerts-store';
import AdminQueuesPhotoRejectDialog from '~/features/admin-queues/components/photo-reject-dialog.vue';
import SharedEmptyState from '~/shared/components/empty-state.vue';
import SharedPaginationControls from '~/shared/components/pagination-controls.vue';
import SharedSpinner from '~/shared/components/spinner.vue';
import { Alert, AlertDescription } from '~/shared/ui/alert';
import { Button } from '~/shared/ui/button';
import { Checkbox } from '~/shared/ui/checkbox';

/**
 * Photo review queue (admin.md Screens, MOD-14, ADM-29): a grid with the
 * screening labels and confidences; Approve / Reject per photo, `A` / `R` on
 * the focused one, arrows to move, Space to select, bulk approve.
 */
const { t } = useI18n();
const store = useAdminSessionStore();
const errorMessage = useAdminErrorMessage();
const { rows, loading, busy, failure, pages, refresh, goTo, review } = usePhotoQueue();

useHead({ title: () => t('admin.queues.photo.title') });

const focused = ref(0);
const selected = ref(new Set<string>());
const working = ref(new Set<string>());
const rejectOpen = ref(false);
const rejectTarget = ref<string | null>(null);
const bulkBusy = ref(false);

const focusedRow = computed(() => rows.value[focused.value] ?? null);
const heldByOther = (row: PhotoQueueRow) => !!row.claim && row.claim.moderatorId !== store.admin?.id;
const selectable = computed(() => rows.value.filter((row) => !heldByOther(row)));
const allSelected = computed(
  () => selectable.value.length > 0 && selectable.value.every((row) => selected.value.has(row.id)),
);

function toggle(id: string) {
  const next = new Set(selected.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  selected.value = next;
}

function toggleAll() {
  selected.value = allSelected.value ? new Set() : new Set(selectable.value.map((row) => row.id));
}

async function decide(row: PhotoQueueRow, decision: ModerationDecision, reason?: string): Promise<boolean> {
  if (heldByOther(row) || working.value.has(row.id)) return false;
  working.value = new Set(working.value).add(row.id);
  const index = rows.value.indexOf(row);
  const reviewFailure = await review(row.id, decision, reason);
  const rest = new Set(working.value);
  rest.delete(row.id);
  working.value = rest;
  if (reviewFailure) {
    pushAlert(errorMessage(reviewFailure) ?? '', { status: 'error' });
    return false;
  }
  if (selected.value.has(row.id)) toggle(row.id);
  if (index >= 0 && index < focused.value) focused.value -= 1;
  focused.value = Math.min(focused.value, Math.max(rows.value.length - 1, 0));
  if (rows.value.length === 0 && !bulkBusy.value) void refresh();
  return true;
}

function approve(row: PhotoQueueRow) {
  void decide(row, ModerationDecision.APPROVE);
}

function startReject(row: PhotoQueueRow) {
  if (heldByOther(row)) return;
  rejectTarget.value = row.id;
  rejectOpen.value = true;
}

function reject(reason: string) {
  const row = rows.value.find((candidate) => candidate.id === rejectTarget.value);
  rejectTarget.value = null;
  if (row) void decide(row, ModerationDecision.REJECT, reason);
}

async function approveSelected() {
  const targets = rows.value.filter((row) => selected.value.has(row.id));
  if (!targets.length) return;
  bulkBusy.value = true;
  let approved = 0;
  for (const row of targets) if (await decide(row, ModerationDecision.APPROVE)) approved += 1;
  bulkBusy.value = false;
  pushAlert(t('admin.queues.photo.bulkDone', { approved, total: targets.length }), {
    status: approved === targets.length ? 'success' : 'error',
  });
  if (rows.value.length === 0) void refresh();
}

function onKey(event: KeyboardEvent) {
  if (rejectOpen.value || event.metaKey || event.ctrlKey || event.altKey) return;
  const target = event.target as HTMLElement | null;
  if (target?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
  const row = focusedRow.value;
  switch (event.key) {
    case 'ArrowRight':
    case 'ArrowDown':
      focused.value = Math.min(focused.value + 1, rows.value.length - 1);
      break;
    case 'ArrowLeft':
    case 'ArrowUp':
      focused.value = Math.max(focused.value - 1, 0);
      break;
    case 'a':
    case 'A':
      if (row) approve(row);
      break;
    case 'r':
    case 'R':
      if (row) startReject(row);
      break;
    case ' ':
      if (row && !heldByOther(row)) toggle(row.id);
      break;
    default:
      return;
  }
  event.preventDefault();
}

watch(focused, (index) => {
  const id = rows.value[index]?.id;
  if (id) document.getElementById(`photo-${id}`)?.scrollIntoView({ block: 'nearest' });
});
watch(rows, () => {
  focused.value = Math.min(focused.value, Math.max(rows.value.length - 1, 0));
});

onMounted(() => {
  void refresh();
  window.addEventListener('keydown', onKey);
});
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<template>
  <section class="w-full space-y-4">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="text-2xl font-extrabold">{{ $t('admin.queues.photo.title') }}</h1>
        <p class="text-sm text-muted-foreground">{{ $t('admin.queues.photo.shortcuts') }}</p>
      </div>
      <div class="flex items-center gap-3">
        <label class="flex items-center gap-2 text-sm">
          <Checkbox
            :model-value="allSelected"
            :disabled="selectable.length === 0"
            @update:model-value="toggleAll"
          />
          {{ $t('admin.queues.photo.selectAll') }}
        </label>
        <Button size="sm" :disabled="selected.size === 0 || bulkBusy" @click="approveSelected">
          <SharedSpinner v-if="bulkBusy" class="mr-1" />
          {{ $t('admin.queues.photo.approveSelected', { count: selected.size }) }}
        </Button>
      </div>
    </div>

    <SharedSpinner v-if="loading" pane />
    <Alert v-else-if="failure" variant="destructive">
      <AlertDescription>{{ errorMessage(failure) }}</AlertDescription>
    </Alert>
    <SharedEmptyState
      v-else-if="rows.length === 0"
      :icon="Images"
      :title="$t('admin.queues.photo.emptyTitle')"
      :description="$t('admin.queues.photo.emptyBody')"
    />

    <template v-else>
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" :class="{ 'opacity-60': busy }">
        <PhotoCard
          v-for="(row, index) in rows"
          :key="row.id"
          :row="row"
          :focused="index === focused"
          :selected="selected.has(row.id)"
          :held-by-other="heldByOther(row)"
          :working="working.has(row.id)"
          @focus="focused = index"
          @toggle="toggle(row.id)"
          @approve="approve(row)"
          @reject="startReject(row)"
        />
      </div>

      <SharedPaginationControls
        :page="pages.page.value"
        :page-count="pages.pageCount.value"
        :disabled="busy"
        :next-disabled="!pages.hasNext.value || busy"
        @update:page="goTo"
      />
    </template>

    <AdminQueuesPhotoRejectDialog v-model:open="rejectOpen" @reject="reject" />
  </section>
</template>
