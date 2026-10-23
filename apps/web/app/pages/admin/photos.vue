<script setup lang="ts">
import { Check, Images, X } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { ModerationDecision, PhotoReviewKind, ModerationPriority } from '~/graphql';
import { useAdminErrorMessage } from '~/features/admin/composables/use-admin-error-message';
import { useAdminSessionStore } from '~/features/admin/session/admin-session-store';
import { usePhotoQueue, type PhotoQueueRow } from '~/features/admin-queues/composables/use-photo-queue';
import { percent } from '~/features/admin-queues/queue-format';
import { useQueueAge } from '~/features/admin-queues/composables/use-queue-age';

/**
 * Photo review queue (admin.md Screens, MOD-14, ADM-29): a grid with the
 * screening labels and confidences; Approve / Reject per photo, `A` / `R` on
 * the focused one, arrows to move, Space to select, bulk approve.
 */
definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const store = useAdminSessionStore();
const errorMessage = useAdminErrorMessage();
const age = useQueueAge();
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

/** Top-level labels first, each with its confidence; the label that queued it is highlighted. */
function labelsOf(row: PhotoQueueRow) {
  return [...row.labels].sort((a, b) => b.confidence - a.confidence);
}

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
        <Card
          v-for="(row, index) in rows"
          :id="`photo-${row.id}`"
          :key="row.id"
          class="gap-3 overflow-hidden py-0 transition-shadow"
          :class="[index === focused ? 'ring-2 ring-primary' : '', heldByOther(row) ? 'opacity-60' : '']"
          @click="focused = index"
        >
          <div class="relative">
            <!-- MOD-74: a video item plays muted in place of the image. -->
            <video
              v-if="row.kind === PhotoReviewKind.VIDEO"
              :src="row.imageUrl"
              class="aspect-[3/4] w-full bg-muted object-cover"
              controls
              muted
              loop
              playsinline
              preload="metadata"
              @click.stop
            />
            <a v-else :href="row.imageUrl" target="_blank" rel="noopener noreferrer" @click.stop>
              <img
                :src="row.imageUrl"
                alt=""
                class="aspect-[3/4] w-full bg-muted object-cover"
                loading="lazy"
              />
            </a>
            <div class="absolute left-2 top-2 rounded bg-background/80 p-1" @click.stop>
              <Checkbox
                :model-value="selected.has(row.id)"
                :disabled="heldByOther(row)"
                :aria-label="$t('admin.queues.photo.select')"
                @update:model-value="toggle(row.id)"
              />
            </div>
            <div class="absolute right-2 top-2 flex flex-wrap justify-end gap-1">
              <Badge v-if="row.priority === ModerationPriority.URGENT" variant="soft" tone="danger">{{
                $t('admin.queues.report.urgent')
              }}</Badge>
              <Badge variant="secondary">{{ $t(`admin.queues.photo.kind.${row.kind}`) }}</Badge>
            </div>
          </div>

          <div class="space-y-2 px-3 text-sm">
            <div class="flex flex-wrap gap-1">
              <Badge
                v-for="label in labelsOf(row)"
                :key="`${label.parent}/${label.name}`"
                :variant="label.name === row.reason ? 'destructive' : 'outline'"
              >
                {{ label.name }} {{ percent(label.confidence) }}
              </Badge>
              <Badge v-if="row.labels.length === 0 && row.reason" variant="destructive">
                {{
                  $te(`admin.queues.photo.screeningReason.${row.reason}`)
                    ? $t(`admin.queues.photo.screeningReason.${row.reason}`)
                    : row.reason
                }}
              </Badge>
            </div>
            <p v-if="row.faceCount !== null" class="text-xs text-muted-foreground">
              {{ $t('admin.queues.photo.faces', { count: row.faceCount }) }}
            </p>
            <p class="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              <NuxtLink
                :to="ROUTES.admin.userDetail(row.userId)"
                class="underline-offset-2 hover:underline"
                @click.stop
              >
                {{ $t('admin.queues.photo.owner') }}
              </NuxtLink>
              <span v-if="row.ownerRejections"
                >· {{ $t('admin.queues.photo.rejections', { count: row.ownerRejections }) }}</span
              >
              <span>· {{ age(row.createdAt) }}</span>
            </p>
            <p v-if="heldByOther(row)" class="text-xs text-warning">
              {{ $t('admin.queues.claim.heldBy', { name: row.claim?.moderatorName }) }}
            </p>
          </div>

          <div class="grid grid-cols-2 gap-2 px-3 pb-3">
            <Button
              size="sm"
              variant="outline"
              :disabled="heldByOther(row) || working.has(row.id)"
              @click.stop="approve(row)"
            >
              <Check class="mr-1 size-4" /> {{ $t('admin.queues.photo.approve') }}
            </Button>
            <Button
              size="sm"
              variant="destructive"
              :disabled="heldByOther(row) || working.has(row.id)"
              @click.stop="startReject(row)"
            >
              <X class="mr-1 size-4" /> {{ $t('admin.queues.photo.reject') }}
            </Button>
          </div>
        </Card>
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
