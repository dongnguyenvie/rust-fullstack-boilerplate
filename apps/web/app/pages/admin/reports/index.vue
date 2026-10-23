<script setup lang="ts">
import type { ColDef, RowClickedEvent } from 'ag-grid-community';
import { Flag } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { ReportReason, ReportStatus, ModerationPriority } from '~/graphql';
import { useAdminErrorMessage } from '~/features/admin/composables/use-admin-error-message';
import { useReportQueue, type ReportQueueRow } from '~/features/admin-queues/composables/use-report-queue';
import { openReportCount, statusCount } from '~/features/admin-queues/queue-format';
import { useQueueAge } from '~/features/admin-queues/composables/use-queue-age';
import { badgeCell, badgeListCell } from '~/features/admin/ag-grid';

/**
 * Report queue (admin.md Screens, MOD-31, ADM-28): the API's order (auto-hidden
 * targets first), status tabs with counts, a reason filter. The filters live in
 * the URL so the report page's Next keeps them.
 */
definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const errorMessage = useAdminErrorMessage();
const age = useQueueAge();

useHead({ title: () => t('admin.queues.report.title') });

const OPEN = 'open';
const ALL = 'all';
const STATUS_TABS = [OPEN, ReportStatus.ACTIONED, ReportStatus.DISMISSED] as const;
/** The tabs after Open; Open itself is `status: null`. */
const CLOSED_STATUSES = [ReportStatus.ACTIONED, ReportStatus.DISMISSED];

const { filters, rows, counts, loading, busy, failure, pages, search, goTo } = useReportQueue({
  status: parseEnum(route.query.status, CLOSED_STATUSES),
  reason: parseEnum(route.query.reason, ReportReason),
});

const statusTab = computed({
  get: () => filters.status ?? OPEN,
  set: (value: string) => (filters.status = parseEnum(value, CLOSED_STATUSES)),
});
const reason = computed({
  get: () => filters.reason ?? ALL,
  set: (value: string) => (filters.reason = parseEnum(value, ReportReason)),
});

function tabCount(tab: (typeof STATUS_TABS)[number]) {
  return tab === OPEN ? openReportCount(counts.value) : statusCount(counts.value, tab);
}

watch(
  () => [filters.status, filters.reason],
  () => {
    void router.replace({
      query: { status: filters.status ?? undefined, reason: filters.reason ?? undefined },
    });
    void search();
  },
);
onMounted(search);

const columnDefs = computed<ColDef<ReportQueueRow>[]>(() => [
  {
    headerName: t('admin.queues.report.columns.target'),
    valueGetter: ({ data }) => data?.targetFirstName ?? t('admin.detail.noName'),
    flex: 1,
    minWidth: 130,
  },
  {
    headerName: t('admin.queues.report.columns.signals'),
    cellRenderer: badgeListCell<ReportQueueRow>((row) => [
      ...(row.targetAutoHidden ? [t('admin.queues.report.autoHidden')] : []),
      ...(row.priority === ModerationPriority.URGENT ? [t('admin.queues.report.urgent')] : []),
      ...(row.lowTrust ? [t('admin.queues.report.lowTrust')] : []),
    ]),
    flex: 1,
    minWidth: 180,
  },
  {
    headerName: t('admin.queues.report.columns.reasons'),
    valueGetter: ({ data }) => data?.reasons.map((key) => t(`safety.reasons.${key}`)).join(', ') ?? '',
    flex: 1.6,
    minWidth: 200,
  },
  {
    headerName: t('admin.queues.report.columns.openAgainst'),
    valueGetter: ({ data }) => data?.targetOpenReports ?? 0,
    width: 120,
    cellClass: 'tabular-nums',
  },
  {
    headerName: t('admin.queues.report.columns.status'),
    cellRenderer: badgeCell<ReportQueueRow>((row) => ({
      label: t(`admin.queues.reportStatus.${row.status}`),
      variant: 'soft',
      tone:
        row.status === ReportStatus.ACTIONED
          ? 'success'
          : row.status === ReportStatus.DISMISSED
            ? 'muted'
            : row.targetAutoHidden
              ? 'danger'
              : 'warning',
    })),
    width: 130,
  },
  {
    headerName: t('admin.queues.report.columns.age'),
    valueGetter: ({ data }) => age(data?.createdAt),
    width: 140,
  },
  {
    headerName: t('admin.queues.report.columns.claim'),
    valueGetter: ({ data }) =>
      data?.claim ? t('admin.queues.claim.heldBy', { name: data.claim.moderatorName }) : '',
    flex: 1,
    minWidth: 160,
    cellClass: 'text-muted-foreground',
  },
]);

function open(event: RowClickedEvent<ReportQueueRow>) {
  if (event.data)
    void router.push({
      path: ROUTES.admin.reportDetail(event.data.id),
      query: { reason: filters.reason ?? undefined },
    });
}
</script>

<template>
  <section class="w-full space-y-4">
    <h1 class="text-2xl font-extrabold">{{ $t('admin.queues.report.title') }}</h1>

    <div class="flex flex-wrap items-center gap-3">
      <Tabs v-model="statusTab">
        <TabsList>
          <TabsTrigger v-for="tab in STATUS_TABS" :key="tab" :value="tab">
            {{ $t(`admin.queues.report.tabs.${tab}`) }}
            <span class="ml-1 tabular-nums text-muted-foreground">{{ tabCount(tab) }}</span>
          </TabsTrigger>
        </TabsList>
      </Tabs>
      <Select v-model="reason">
        <SelectTrigger class="w-64" :aria-label="$t('admin.queues.report.columns.reasons')"
          ><SelectValue
        /></SelectTrigger>
        <SelectContent>
          <SelectItem :value="ALL">{{ $t('admin.queues.report.allReasons') }}</SelectItem>
          <SelectItem v-for="value in Object.values(ReportReason)" :key="value" :value="value">
            {{ $t(`safety.reasons.${value}`) }}
          </SelectItem>
        </SelectContent>
      </Select>
      <span v-if="counts?.autoHidden" class="text-sm text-muted-foreground">
        {{ $t('admin.queues.report.autoHiddenCount', { count: counts.autoHidden }) }}
      </span>
    </div>

    <AdminDataGrid
      :loading="loading"
      :busy="busy"
      :error="errorMessage(failure)"
      :row-data="rows"
      :column-defs="columnDefs"
      :get-row-id="({ data }) => data.id"
      :empty-text="$t('admin.queues.report.empty')"
      row-class="cursor-pointer"
      @row-clicked="open"
    >
      <template #empty-icon><Flag class="size-8 text-muted-foreground" /></template>
      <template #footer>
        <SharedPaginationControls
          :page="pages.page.value"
          :page-count="pages.pageCount.value"
          :disabled="busy"
          :next-disabled="!pages.hasNext.value || busy"
          @update:page="goTo"
        />
      </template>
    </AdminDataGrid>
  </section>
</template>
