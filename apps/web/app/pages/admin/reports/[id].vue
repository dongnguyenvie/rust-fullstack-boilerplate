<script setup lang="ts">
import { PermissionKey } from '@repo/core';
import { ArrowLeft, ChevronDown, ChevronRight } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import {
  MemberStatus,
  ModerationActionType,
  QueueItemType,
  ReportReason,
  ReportStatus,
  ModerationPriority,
} from '~/graphql';
import { useAdminErrorMessage } from '~/features/admin/composables/use-admin-error-message';
import { useAdminFormat } from '~/features/admin/composables/use-admin-format';
import {
  ACTION_PERMISSION,
  REPORT_REASON_SANCTION,
  availableActions,
} from '~/features/admin/admin-moderation';
import { useAdminPermissions } from '~/features/admin/composables/use-admin-permissions';
import { useAdminSessionStore } from '~/features/admin/session/admin-session-store';
import { useAdminReport } from '~/features/admin-queues/composables/use-admin-report';
import { useQueueClaim } from '~/features/admin-queues/composables/use-queue-claim';
import { nextOpenReportId } from '~/features/admin-queues/queue-api';
import { useQueueAge } from '~/features/admin-queues/composables/use-queue-age';

/**
 * Report case (admin.md Screens, MOD-14, ADM-28): reporter and target, reasons,
 * details, every open report on the target, the evidence; Dismiss or Take
 * action. The report is claimed while open (MOD-12); Next moves to the next
 * open report in queue order.
 */
definePageMeta({ layout: 'admin' });

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const { can } = useAdminPermissions();
const store = useAdminSessionStore();
const errorMessage = useAdminErrorMessage();
const { formatDateTime, formatEnum } = useAdminFormat();
const age = useQueueAge();

const id = computed(() => String(route.params.id));
const reasonFilter = computed(() => parseEnum(route.query.reason, ReportReason));
const { report, loading, failure } = useAdminReport(id);

const isOpen = computed(
  () => report.value?.status === ReportStatus.OPEN || report.value?.status === ReportStatus.IN_REVIEW,
);
const canResolve = computed(() => can(PermissionKey.REPORT_RESOLVE));
const claim = useQueueClaim(QueueItemType.REPORT, () => (canResolve.value && isOpen.value ? id.value : null));

useHead({ title: () => t('admin.queues.report.detailTitle', { id: id.value.slice(0, 8) }) });

const targetName = computed(() => report.value?.targetFirstName ?? t('admin.detail.noName'));
const decidable = computed(() => isOpen.value && canResolve.value && !claim.heldBy.value);
const targetStatus = computed(() => parseEnum(report.value?.targetStatus, MemberStatus));
const actions = computed(() =>
  targetStatus.value
    ? availableActions(targetStatus.value)
        .filter((action) => action !== ModerationActionType.RESTORE)
        .filter((action) => can(ACTION_PERMISSION[action]))
    : [],
);

/** QA-13: the count includes this report, the table below does not. */
const otherOpenCount = computed(() =>
  Math.max(0, (report.value?.targetOpenReports ?? 0) - (isOpen.value ? 1 : 0)),
);

/** The target's other open reports first; closed ones after. */
const openAgainstTarget = computed(() =>
  (report.value?.targetReports ?? []).filter(
    (row) => row.status === ReportStatus.OPEN || row.status === ReportStatus.IN_REVIEW,
  ),
);
const closedAgainstTarget = computed(() =>
  (report.value?.targetReports ?? []).filter((row) => !openAgainstTarget.value.includes(row)),
);

const dismissOpen = ref(false);
const actionOpen = ref(false);
const action = ref<ModerationActionType | null>(null);
const presetReason = computed(() => {
  const first = report.value?.reasons[0];
  return first ? REPORT_REASON_SANCTION[first] : null;
});
function takeAction(type: ModerationActionType) {
  action.value = type;
  actionOpen.value = true;
}

const movingOn = ref(false);
async function next() {
  movingOn.value = true;
  const nextId = await nextOpenReportId(id.value, reasonFilter.value, store.admin?.id ?? null);
  movingOn.value = false;
  if (nextId) {
    await router.push({ path: ROUTES.admin.reportDetail(nextId), query: route.query });
    return;
  }
  pushAlert(t('admin.queues.report.queueEmpty'), { status: 'success' });
  await router.push({ path: ROUTES.admin.reports, query: { reason: reasonFilter.value ?? undefined } });
}

/** The decision ended the claim server-side (MOD-12a); move on to the next item. */
function decided() {
  claim.forget();
  void next();
}

const reasonLabels = (reasons: string[]) => reasons.map((reason) => t(`safety.reasons.${reason}`)).join(', ');
</script>

<template>
  <section class="w-full space-y-4">
    <NuxtLink
      :to="{ path: ROUTES.admin.reports, query: { reason: reasonFilter ?? undefined } }"
      class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft class="size-4" /> {{ $t('admin.queues.report.back') }}
    </NuxtLink>

    <SharedSpinner v-if="loading" pane />
    <Alert v-else-if="failure && !report" variant="destructive">
      <AlertDescription>{{ errorMessage(failure) }}</AlertDescription>
    </Alert>

    <template v-else-if="report">
      <header class="flex flex-wrap items-start justify-between gap-4">
        <div class="space-y-2">
          <h1 class="text-2xl font-extrabold">
            {{ $t('admin.queues.report.heading', { name: targetName }) }}
          </h1>
          <div class="flex flex-wrap items-center gap-2">
            <Badge
              variant="soft"
              :tone="
                report.status === ReportStatus.ACTIONED
                  ? 'success'
                  : report.status === ReportStatus.DISMISSED
                    ? 'muted'
                    : 'warning'
              "
            >
              {{ $t(`admin.queues.reportStatus.${report.status}`) }}
            </Badge>
            <Badge v-if="report.resolution" variant="soft" tone="muted">{{ report.resolution }}</Badge>
            <Badge v-if="report.targetAutoHidden" variant="soft" tone="danger">{{
              $t('admin.queues.report.autoHidden')
            }}</Badge>
            <Badge v-if="report.priority === ModerationPriority.URGENT" variant="soft" tone="danger">{{
              $t('admin.queues.report.urgent')
            }}</Badge>
            <Badge v-if="report.lowTrust" variant="soft" tone="warning">{{
              $t('admin.queues.report.lowTrust')
            }}</Badge>
            <span class="text-sm text-muted-foreground">{{ age(report.createdAt) }}</span>
          </div>
          <p class="font-mono text-xs text-muted-foreground">{{ report.id }}</p>
        </div>

        <div class="flex flex-wrap gap-2">
          <template v-if="decidable">
            <Button variant="outline" size="sm" @click="dismissOpen = true">{{
              $t('admin.queues.report.dismiss')
            }}</Button>
            <DropdownMenu v-if="actions.length">
              <DropdownMenuTrigger as-child>
                <Button variant="destructive" size="sm">
                  {{ $t('admin.queues.report.takeAction') }} <ChevronDown class="ml-1 size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem v-for="type in actions" :key="type" @select="takeAction(type)">
                  {{ $t(`admin.actions.${type.toLowerCase()}.button`) }}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </template>
          <Button variant="ghost" size="sm" :disabled="movingOn" @click="next">
            {{ $t('admin.queues.report.next') }} <ChevronRight class="ml-1 size-4" />
          </Button>
        </div>
      </header>

      <Alert v-if="claim.heldBy.value" variant="destructive">
        <AlertDescription>
          {{
            $t('admin.queues.claim.heldByUntil', {
              name: claim.heldBy.value.moderatorName,
              until: formatDateTime(claim.heldBy.value.expiresAt),
            })
          }}
        </AlertDescription>
      </Alert>
      <Alert v-else-if="claim.failure.value" variant="destructive">
        <AlertDescription>{{ errorMessage(claim.failure.value) }}</AlertDescription>
      </Alert>

      <div class="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            ><CardTitle class="text-base">{{ $t('admin.queues.report.case') }}</CardTitle></CardHeader
          >
          <CardContent>
            <dl class="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-2 text-sm">
              <dt class="text-muted-foreground">{{ $t('admin.queues.report.reported') }}</dt>
              <dd>
                <NuxtLink
                  :to="ROUTES.admin.userDetail(report.reportedId)"
                  class="underline-offset-2 hover:underline"
                  >{{ targetName }}</NuxtLink
                >
                <span class="text-muted-foreground">
                  · {{ $t(`admin.memberStatus.${report.targetStatus}`) }}</span
                >
              </dd>
              <dt class="text-muted-foreground">{{ $t('admin.queues.report.reporter') }}</dt>
              <dd>
                <NuxtLink
                  :to="ROUTES.admin.userDetail(report.reporterId)"
                  class="underline-offset-2 hover:underline"
                >
                  {{ report.reporterFirstName ?? $t('admin.detail.noName') }}
                </NuxtLink>
              </dd>
              <dt class="text-muted-foreground">{{ $t('admin.queues.report.columns.reasons') }}</dt>
              <dd>{{ reasonLabels(report.reasons) }}</dd>
              <dt class="text-muted-foreground">{{ $t('admin.queues.report.context') }}</dt>
              <dd>{{ $t(`admin.queues.reportContext.${report.context}`) }}</dd>
              <dt class="text-muted-foreground">{{ $t('admin.queues.report.filed') }}</dt>
              <dd>{{ formatDateTime(report.createdAt) }}</dd>
              <template v-if="report.resolvedAt">
                <dt class="text-muted-foreground">{{ $t('admin.queues.report.resolved') }}</dt>
                <dd>{{ formatDateTime(report.resolvedAt) }}</dd>
              </template>
              <dt class="text-muted-foreground">{{ $t('admin.queues.report.details') }}</dt>
              <dd class="whitespace-pre-line">{{ report.details || '—' }}</dd>
            </dl>
          </CardContent>
        </Card>

        <Card class="gap-0 py-0">
          <CardHeader class="py-4">
            <CardTitle class="text-base">
              {{ $t('admin.queues.report.openAgainst', { name: targetName, count: otherOpenCount }) }}
            </CardTitle>
          </CardHeader>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{{ $t('admin.queues.report.columns.reasons') }}</TableHead>
                <TableHead>{{ $t('admin.queues.report.columns.status') }}</TableHead>
                <TableHead>{{ $t('admin.queues.report.columns.age') }}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-if="report.targetReports.length === 0">
                <TableCell colspan="3" class="text-center text-muted-foreground">{{
                  $t('admin.detail.none')
                }}</TableCell>
              </TableRow>
              <TableRow
                v-for="other in [...openAgainstTarget, ...closedAgainstTarget]"
                :key="other.id"
                class="cursor-pointer"
                :class="{ 'text-muted-foreground': !openAgainstTarget.includes(other) }"
                @click="router.push({ path: ROUTES.admin.reportDetail(other.id), query: route.query })"
              >
                <TableCell>{{ reasonLabels(other.reasons) }}</TableCell>
                <TableCell>{{ $t(`admin.queues.reportStatus.${other.status}`) }}</TableCell>
                <TableCell>{{ age(other.createdAt) }}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </Card>

        <Card class="gap-0 py-0 lg:col-span-2">
          <CardHeader class="py-4"
            ><CardTitle class="text-base">{{ $t('admin.detail.sanctions') }}</CardTitle></CardHeader
          >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{{ $t('admin.detail.sanction.type') }}</TableHead>
                <TableHead>{{ $t('admin.detail.sanction.reason') }}</TableHead>
                <TableHead>{{ $t('admin.detail.sanction.note') }}</TableHead>
                <TableHead>{{ $t('admin.detail.sanction.created') }}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-if="report.targetActions.length === 0">
                <TableCell colspan="4" class="text-center text-muted-foreground">{{
                  $t('admin.detail.none')
                }}</TableCell>
              </TableRow>
              <TableRow v-for="sanction in report.targetActions" :key="sanction.id">
                <TableCell
                  ><Badge variant="outline">{{
                    formatEnum('admin.enums.sanctionType', sanction.type)
                  }}</Badge></TableCell
                >
                <TableCell>{{ formatEnum('admin.reasons', sanction.reason) }}</TableCell>
                <TableCell class="max-w-md whitespace-pre-line">{{ sanction.note }}</TableCell>
                <TableCell>{{ formatDateTime(sanction.createdAt) }}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </Card>
      </div>

      <h2 class="pt-2 text-lg font-semibold">{{ $t('admin.queues.evidence.heading') }}</h2>
      <AdminQueuesReportEvidence
        :evidence="report.evidence"
        :reporter-id="report.reporterId"
        :reported-id="report.reportedId"
        :target-name="targetName"
      />

      <AdminQueuesDismissDialog v-model:open="dismissOpen" :report-id="report.id" @done="decided" />
      <AdminUsersActionDialog
        v-model:open="actionOpen"
        :user-id="report.reportedId"
        :action="action"
        :report-id="report.id"
        :preset-reason="presetReason"
        @done="decided"
      />
    </template>
  </section>
</template>
