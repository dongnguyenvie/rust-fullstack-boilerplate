<script setup lang="ts">
import { PermissionKey } from '@repo/core';
import { Check, Gavel, RotateCcw } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { AppealDecision, AppealStatus } from '~/graphql';
import { useAdminErrorMessage } from '~/features/admin/composables/use-admin-error-message';
import { useAdminFormat } from '~/features/admin/composables/use-admin-format';
import { useAdminPermissions } from '~/features/admin/composables/use-admin-permissions';
import { useAppealQueue } from '~/features/admin-queues/composables/use-appeal-queue';
import { useQueueAge } from '~/features/admin-queues/composables/use-queue-age';
import type { ApiFailure } from '~/core/graphql/graphql-errors';

/**
 * Appeal queue (admin.md Screens, MOD-84..86): the member's message next to the
 * original action (reason, moderator note, who took it), the reports against
 * the member with links to their evidence, and the ban-list entry count.
 * Uphold or overturn with an internal note; overturning runs `restore`.
 */
definePageMeta({ layout: 'admin' });

const { t, te } = useI18n();
const { can } = useAdminPermissions();
const errorMessage = useAdminErrorMessage();
const age = useQueueAge();
const { status, rows, loading, busy, failure, pages, refresh, goTo, decide } = useAppealQueue();

useHead({ title: () => t('admin.queues.appeal.title') });

const canResolve = computed(() => can(PermissionKey.REPORT_RESOLVE));
const canOverturn = computed(() => canResolve.value && can(PermissionKey.USER_RESTORE));
const dialogOpen = ref(false);
const decision = ref<AppealDecision>(AppealDecision.UPHOLD);
const target = ref<string | null>(null);
const saving = ref(false);
const decideFailure = ref<ApiFailure | null>(null);

const { formatDateTime } = useAdminFormat();
const reasonLabel = (reason: string) =>
  te(`admin.reasons.${reason}`) ? t(`admin.reasons.${reason}`) : reason;

function start(id: string, value: AppealDecision) {
  target.value = id;
  decision.value = value;
  decideFailure.value = null;
  dialogOpen.value = true;
}

async function confirm(note: string) {
  if (!target.value || saving.value) return;
  saving.value = true;
  decideFailure.value = await decide(target.value, decision.value, note);
  saving.value = false;
  if (decideFailure.value) return;
  dialogOpen.value = false;
  pushAlert(
    t(`admin.queues.appeal.${decision.value === AppealDecision.OVERTURN ? 'overturn' : 'uphold'}.done`),
    { status: 'success' },
  );
  if (rows.value.length === 0) void refresh();
}

onMounted(() => void refresh());
</script>

<template>
  <section class="w-full space-y-4">
    <div class="flex flex-wrap items-end justify-between gap-2">
      <div>
        <h1 class="text-2xl font-extrabold">{{ $t('admin.queues.appeal.title') }}</h1>
        <p class="text-sm text-muted-foreground">{{ $t('admin.queues.appeal.intro') }}</p>
      </div>
      <Select v-model="status">
        <SelectTrigger class="w-48" :aria-label="$t('admin.queues.appeal.statusFilter')"
          ><SelectValue
        /></SelectTrigger>
        <SelectContent>
          <SelectItem
            v-for="value in [AppealStatus.PENDING, AppealStatus.UPHELD, AppealStatus.OVERTURNED]"
            :key="value"
            :value="value"
          >
            {{ $t(`admin.queues.appeal.status.${value}`) }}
          </SelectItem>
        </SelectContent>
      </Select>
    </div>

    <SharedSpinner v-if="loading" pane />
    <Alert v-else-if="failure" variant="destructive">
      <AlertDescription>{{ errorMessage(failure) }}</AlertDescription>
    </Alert>
    <SharedEmptyState
      v-else-if="rows.length === 0"
      :icon="Gavel"
      :title="$t('admin.queues.appeal.emptyTitle')"
      :description="$t('admin.queues.appeal.emptyBody')"
    />

    <template v-else>
      <Card v-for="row in rows" :key="row.id" class="gap-4 p-4" :class="{ 'opacity-60': busy }">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <p class="flex flex-wrap items-center gap-x-2 text-sm">
            <NuxtLink
              :to="ROUTES.admin.userDetail(row.userId)"
              class="font-semibold underline-offset-2 hover:underline"
            >
              {{ row.userName ?? row.userId }}
            </NuxtLink>
            <span class="text-muted-foreground">· {{ age(row.createdAt) }}</span>
            <span class="text-muted-foreground">· {{ row.locale.toUpperCase() }}</span>
          </p>
          <div class="flex flex-wrap gap-1">
            <Badge variant="secondary">{{ $t(`admin.queues.appeal.type.${row.action.type}`) }}</Badge>
            <Badge v-if="row.userStatus" variant="outline">{{ row.userStatus }}</Badge>
            <Badge v-if="row.status !== AppealStatus.PENDING" variant="soft" tone="muted">{{
              $t(`admin.queues.appeal.status.${row.status}`)
            }}</Badge>
          </div>
        </div>

        <div class="space-y-1">
          <p class="text-xs font-medium uppercase text-muted-foreground">
            {{ $t('admin.queues.appeal.message') }}
          </p>
          <p class="whitespace-pre-wrap rounded-md bg-muted p-3 text-sm">{{ row.message }}</p>
        </div>

        <div class="grid gap-4 md:grid-cols-2">
          <div class="space-y-1 text-sm">
            <p class="text-xs font-medium uppercase text-muted-foreground">
              {{ $t('admin.queues.appeal.action') }}
            </p>
            <p>
              <span class="font-medium">{{ reasonLabel(row.action.reason) }}</span>
              <span class="text-muted-foreground"> · {{ formatDateTime(row.action.createdAt) }}</span>
            </p>
            <p v-if="row.action.expiresAt" class="text-muted-foreground">
              {{ $t('admin.queues.appeal.until', { date: formatDateTime(row.action.expiresAt) }) }}
            </p>
            <p class="text-muted-foreground">
              {{ $t('admin.queues.appeal.by', { name: row.action.actorName ?? $t('admin.audit.system') }) }}
            </p>
            <p v-if="row.action.note" class="whitespace-pre-wrap rounded-md border p-2">
              {{ row.action.note }}
            </p>
            <p class="text-muted-foreground">
              {{ $t('admin.queues.appeal.banEntries', { count: row.action.banEntries }) }}
            </p>
            <NuxtLink
              v-if="row.action.reportId"
              :to="ROUTES.admin.reportDetail(row.action.reportId)"
              class="text-primary underline-offset-2 hover:underline"
            >
              {{ $t('admin.queues.appeal.sourceReport') }}
            </NuxtLink>
          </div>

          <div class="space-y-1 text-sm">
            <p class="text-xs font-medium uppercase text-muted-foreground">
              {{ $t('admin.queues.appeal.reports', { count: row.reports.length }) }}
            </p>
            <p v-if="row.reports.length === 0" class="text-muted-foreground">{{ $t('admin.detail.none') }}</p>
            <ul class="space-y-1">
              <li v-for="report in row.reports" :key="report.id" class="rounded-md border px-2 py-1">
                <NuxtLink
                  :to="ROUTES.admin.reportDetail(report.id)"
                  class="font-medium underline-offset-2 hover:underline"
                >
                  {{ report.reasons.map((reason) => $t(`safety.reasons.${reason}`)).join(', ') }}
                </NuxtLink>
                <span class="text-muted-foreground">
                  · {{ formatDateTime(report.createdAt) }}
                  <template v-if="report.evidenceCount"
                    >· {{ $t('admin.queues.appeal.evidence', { count: report.evidenceCount }) }}</template
                  >
                </span>
                <p v-if="report.details" class="line-clamp-2 text-muted-foreground">{{ report.details }}</p>
              </li>
            </ul>
          </div>
        </div>

        <div v-if="row.status !== AppealStatus.PENDING" class="space-y-1 text-sm">
          <p class="text-xs font-medium uppercase text-muted-foreground">
            {{ $t('admin.queues.appeal.decisionNote') }}
          </p>
          <p class="whitespace-pre-wrap">{{ row.note }}</p>
          <p v-if="row.decidedAt" class="text-muted-foreground">{{ formatDateTime(row.decidedAt) }}</p>
        </div>

        <div v-else-if="canResolve" class="grid grid-cols-2 gap-2">
          <Button variant="outline" :disabled="saving" @click="start(row.id, AppealDecision.UPHOLD)">
            <Check class="mr-1 size-4" /> {{ $t('admin.queues.appeal.uphold.button') }}
          </Button>
          <Button :disabled="saving || !canOverturn" @click="start(row.id, AppealDecision.OVERTURN)">
            <RotateCcw class="mr-1 size-4" /> {{ $t('admin.queues.appeal.overturn.button') }}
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

    <AdminQueuesAppealDecisionDialog
      v-model:open="dialogOpen"
      :decision="decision"
      :saving="saving"
      :failure="decideFailure"
      @confirm="confirm"
    />
  </section>
</template>
