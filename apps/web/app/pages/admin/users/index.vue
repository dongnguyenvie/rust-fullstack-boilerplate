<script setup lang="ts">
import type { ColDef, RowClickedEvent } from 'ag-grid-community';
import { useDebounceFn } from '@vueuse/core';
import { Users } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { MemberStatus, SubscriptionTier } from '~/graphql';
import { useAdminErrorMessage } from '~/features/admin/composables/use-admin-error-message';
import { useAdminFormat } from '~/features/admin/composables/use-admin-format';
import { MEMBER_STATUS_BADGE, MEMBER_STATUSES } from '~/features/admin-users/admin-users-status';
import { useAdminUsers, type AdminUserRow } from '~/features/admin-users/composables/use-admin-users';
import { badgeCell, badgeListCell } from '~/features/admin/ag-grid';

/** Member search (ADM-8..10): id, email, first name, Google/Apple subject or report id; status, tier and flag filters. */
definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const router = useRouter();
const errorMessage = useAdminErrorMessage();
const { formatDate } = useAdminFormat();
const { filters, rows, loading, busy, failure, pages, search, goTo } = useAdminUsers();

useHead({ title: () => t('admin.users.title') });

const ALL = 'all';
const status = computed({
  get: () => filters.status ?? ALL,
  set: (value: string) => (filters.status = parseEnum(value, MemberStatus)),
});
const tier = computed({
  get: () => filters.tier ?? ALL,
  set: (value: string) => (filters.tier = parseEnum(value, SubscriptionTier)),
});

const searchSoon = useDebounceFn(search, 350);
watch(
  () => filters.query,
  () => void searchSoon(),
);
watch(
  () => [filters.status, filters.tier, filters.flagged, filters.hasOpenReport],
  () => void search(),
);
onMounted(search);

const columnDefs = computed<ColDef<AdminUserRow>[]>(() => [
  {
    headerName: t('admin.users.columns.name'),
    valueGetter: ({ data }) => (data?.deleted ? t('admin.users.deleted') : (data?.firstName ?? '—')),
    flex: 1,
    minWidth: 140,
  },
  {
    headerName: t('admin.users.columns.email'),
    valueGetter: ({ data }) => data?.email ?? '—',
    flex: 1.4,
    minWidth: 180,
  },
  {
    headerName: t('admin.users.columns.status'),
    cellRenderer: badgeCell<AdminUserRow>((row) => ({
      label: t(`admin.memberStatus.${row.status}`),
      ...MEMBER_STATUS_BADGE[row.status],
    })),
    width: 130,
  },
  {
    headerName: t('admin.users.columns.flags'),
    cellRenderer: badgeListCell<AdminUserRow>((row) => [
      ...(row.hasOpenReport ? [t('admin.users.openReport')] : []),
      ...(row.flagged ? [t('admin.users.flagged')] : []),
    ]),
    flex: 1,
    minWidth: 160,
  },
  {
    headerName: t('admin.users.columns.joined'),
    valueGetter: ({ data }) => formatDate(data?.createdAt),
    width: 140,
  },
  {
    headerName: t('admin.users.columns.id'),
    field: 'id',
    cellClass: 'font-mono text-muted-foreground',
    flex: 1,
    minWidth: 200,
  },
]);

function open(event: RowClickedEvent<AdminUserRow>) {
  if (event.data) void router.push(ROUTES.admin.userDetail(event.data.id));
}
</script>

<template>
  <section class="w-full space-y-4">
    <h1 class="text-2xl font-extrabold">{{ $t('admin.users.title') }}</h1>

    <div class="flex flex-wrap items-center gap-3">
      <SharedSearchInput
        v-model="filters.query"
        class="w-full max-w-sm"
        :placeholder="$t('admin.users.searchPlaceholder')"
        :ariaLabel="$t('admin.users.searchPlaceholder')"
      />
      <Select v-model="status">
        <SelectTrigger class="w-44" :aria-label="$t('admin.users.columns.status')"
          ><SelectValue
        /></SelectTrigger>
        <SelectContent>
          <SelectItem :value="ALL">{{ $t('admin.users.allStatuses') }}</SelectItem>
          <SelectItem v-for="value in MEMBER_STATUSES" :key="value" :value="value">
            {{ $t(`admin.memberStatus.${value}`) }}
          </SelectItem>
        </SelectContent>
      </Select>
      <Select v-model="tier">
        <SelectTrigger class="w-36" :aria-label="$t('admin.users.tier')"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem :value="ALL">{{ $t('admin.users.allTiers') }}</SelectItem>
          <SelectItem v-for="value in Object.values(SubscriptionTier)" :key="value" :value="value">
            {{ $t(`admin.tier.${value}`) }}
          </SelectItem>
        </SelectContent>
      </Select>
      <label class="flex items-center gap-2 text-sm">
        <Checkbox v-model="filters.hasOpenReport" />
        {{ $t('admin.users.openReport') }}
      </label>
      <label class="flex items-center gap-2 text-sm">
        <Checkbox v-model="filters.flagged" />
        {{ $t('admin.users.flagged') }}
      </label>
    </div>

    <AdminDataGrid
      :loading="loading"
      :busy="busy"
      :error="errorMessage(failure)"
      :row-data="rows"
      :column-defs="columnDefs"
      :get-row-id="({ data }) => data.id"
      :empty-text="$t('admin.users.empty')"
      row-class="cursor-pointer"
      @row-clicked="open"
    >
      <template #empty-icon><Users class="size-8 text-muted-foreground" /></template>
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
