<script setup lang="ts">
import { pill } from '~/modules/admin/admin-status';
import { LifeBuoy, Loader2 } from 'lucide-vue-next';
import { SupportCategory, SupportRequestStatus } from '~/graphql/graphql';
import { useAdminErrorMessage } from '~/modules/admin/admin-errors';
import { useAdminFormat } from '~/modules/admin/admin-format';
import { useSupportRequests, type SupportRequestRow } from '~/modules/admin-config/composables/use-support-requests';

/** Support inbox (APP-19, APP-20, ADM-32, `support:read`): safety first, then longest waiting; status and category filters. */
definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const errorMessage = useAdminErrorMessage();
const { formatDateTime } = useAdminFormat();
const { filters, rows, total, loading, busy, closing, error, pages, search, goTo, close } = useSupportRequests();

useHead({ title: () => `${t('pages.admin.support.title')} · ${t('admin.consoleName')}` });

const ALL = 'all';
const status = computed({
  get: () => filters.status ?? ALL,
  set: (value: string) => (filters.status = value === ALL ? null : (value as SupportRequestStatus)),
});
const category = computed({
  get: () => filters.category ?? ALL,
  set: (value: string) => (filters.category = value === ALL ? null : (value as SupportCategory)),
});

watch(() => [filters.status, filters.category], () => void search());
onMounted(search);

const selectedId = ref<string | null>(null);
const selected = computed(() => rows.value.find((row) => row.id === selectedId.value) ?? null);
const sheetOpen = computed({
  get: () => selected.value !== null,
  set: (value: boolean) => {
    if (!value) selectedId.value = null;
  },
});

const preview = (row: SupportRequestRow) => (row.message.length > 120 ? `${row.message.slice(0, 120)}…` : row.message);
</script>

<template>
  <section class="mx-auto w-full max-w-6xl space-y-4">
    <h1 class="text-2xl font-extrabold">{{ $t('pages.admin.support.title') }}</h1>

    <div class="flex flex-wrap items-center gap-3">
      <Select v-model="status">
        <SelectTrigger class="w-40" :aria-label="$t('admin.support.columns.status')"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem :value="ALL">{{ $t('admin.support.allStatuses') }}</SelectItem>
          <SelectItem v-for="value in Object.values(SupportRequestStatus)" :key="value" :value="value">
            {{ $t(`admin.support.status.${value}`) }}
          </SelectItem>
        </SelectContent>
      </Select>
      <Select v-model="category">
        <SelectTrigger class="w-44" :aria-label="$t('admin.support.columns.category')"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem :value="ALL">{{ $t('admin.support.allCategories') }}</SelectItem>
          <SelectItem v-for="value in Object.values(SupportCategory)" :key="value" :value="value">
            {{ $t(`admin.support.category.${value}`) }}
          </SelectItem>
        </SelectContent>
      </Select>
    </div>

    <Alert v-if="error && !sheetOpen" variant="destructive">
      <AlertDescription>{{ errorMessage(error) }}</AlertDescription>
    </Alert>

    <Card class="py-0">
      <div v-if="loading" class="flex justify-center py-16"><Loader2 class="size-6 animate-spin text-muted-foreground" /></div>
      <div v-else-if="!rows.length" class="flex flex-col items-center gap-2 py-16 text-muted-foreground">
        <LifeBuoy class="size-8" />
        {{ $t('admin.support.empty') }}
      </div>
      <Table v-else :class="{ 'opacity-60': busy }">
        <TableHeader>
          <TableRow>
            <TableHead>{{ $t('admin.support.columns.category') }}</TableHead>
            <TableHead>{{ $t('admin.support.columns.message') }}</TableHead>
            <TableHead>{{ $t('admin.support.columns.email') }}</TableHead>
            <TableHead>{{ $t('admin.support.columns.status') }}</TableHead>
            <TableHead>{{ $t('admin.support.columns.created') }}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="row in rows" :key="row.id" class="cursor-pointer" @click="selectedId = row.id">
            <TableCell>
              <Badge v-bind="pill(row.category === 'SAFETY' ? 'danger' : 'muted')">{{ $t(`admin.support.category.${row.category}`) }}</Badge>
            </TableCell>
            <TableCell class="max-w-md truncate">{{ preview(row) }}</TableCell>
            <TableCell class="max-w-48 truncate">
              {{ row.email ?? (row.userId ? $t('admin.support.member') : '—') }}
            </TableCell>
            <TableCell>
              <Badge v-bind="pill(row.status === 'OPEN' ? 'plum' : 'success')">{{ $t(`admin.support.status.${row.status}`) }}</Badge>
            </TableCell>
            <TableCell class="whitespace-nowrap">{{ formatDateTime(row.createdAt) }}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <div v-if="!loading && rows.length" class="border-t border-border p-3">
        <SharedPaginationControls
          :page="pages.page.value"
          :page-count="pages.pageCount.value"
          :total="total"
          :total-label="$t('admin.support.total', { count: total })"
          :disabled="busy"
          :next-disabled="!pages.hasNext.value || busy"
          @update:page="goTo"
        />
      </div>
    </Card>

    <AdminConfigSupportRequestSheet
      v-model:open="sheetOpen"
      :request="selected"
      :closing="closing"
      :error="errorMessage(error)"
      :close="close"
    />
  </section>
</template>
