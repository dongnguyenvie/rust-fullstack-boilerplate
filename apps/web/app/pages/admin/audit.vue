<script setup lang="ts">
import type { ColDef, RowClickedEvent } from 'ag-grid-community';
import { ScrollText } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { AUDIT_ACTIONS } from '~/features/admin-audit/admin-audit-actions';
import { useAuditActionLabel } from '~/features/admin-audit/composables/use-audit-action-label';
import { useAdminErrorMessage } from '~/features/admin/composables/use-admin-error-message';
import { useAdminFormat } from '~/features/admin/composables/use-admin-format';
import { useAuditLog, type AuditLogRow } from '~/features/admin-audit/composables/use-audit-log';

/** Audit log (admin.md Audit log, `audit:read`): filter by actor, target, action and date range; a row opens its before / after. */
definePageMeta({ layout: 'admin' });

const route = useRoute();
const { t } = useI18n();
const errorMessage = useAdminErrorMessage();
const { formatDateTime } = useAdminFormat();
const actionLabel = useAuditActionLabel();
const { filters, rows, loading, busy, failure, pages, search, goTo } = useAuditLog({
  targetUserId: typeof route.query.target === 'string' ? route.query.target : '',
  actorId: typeof route.query.actor === 'string' ? route.query.actor : '',
});

useHead({ title: () => t('admin.audit.title') });

const ALL = 'all';
const action = computed({
  get: () => filters.action ?? ALL,
  set: (value: string) => (filters.action = value === ALL ? null : value),
});

watch(
  () => [filters.action, filters.from, filters.to],
  () => void search(),
);
onMounted(search);

function clear() {
  Object.assign(filters, { actorId: '', targetUserId: '', action: null, from: '', to: '' });
  void search();
}

const columnDefs = computed<ColDef<AuditLogRow>[]>(() => [
  {
    headerName: t('admin.audit.columns.date'),
    valueGetter: ({ data }) => formatDateTime(data?.createdAt),
    width: 180,
  },
  {
    headerName: t('admin.audit.columns.action'),
    valueGetter: ({ data }) => (data ? actionLabel(data.action) : ''),
    width: 220,
  },
  {
    headerName: t('admin.audit.columns.actor'),
    valueGetter: ({ data }) => data?.actorEmail ?? data?.actorId ?? t('admin.audit.system'),
    flex: 1,
    minWidth: 180,
  },
  {
    headerName: t('admin.audit.columns.entity'),
    valueGetter: ({ data }) => (data ? [data.entityType, data.entityId].filter(Boolean).join(' · ') : ''),
    cellClass: 'font-mono text-muted-foreground',
    flex: 1,
    minWidth: 200,
  },
  {
    headerName: t('admin.audit.columns.target'),
    valueGetter: ({ data }) => data?.targetUserId ?? '—',
    cellClass: 'font-mono text-muted-foreground',
    flex: 1,
    minWidth: 200,
  },
]);

const selected = ref<AuditLogRow | null>(null);
const sheetOpen = computed({
  get: () => selected.value !== null,
  set: (value: boolean) => {
    if (!value) selected.value = null;
  },
});
function open(event: RowClickedEvent<AuditLogRow>) {
  selected.value = event.data ?? null;
}
</script>

<template>
  <section class="w-full space-y-4">
    <h1 class="text-2xl font-extrabold">{{ $t('admin.audit.title') }}</h1>

    <form class="flex flex-wrap items-end gap-3" @submit.prevent="search">
      <div class="grid gap-1">
        <Label for="audit-actor" class="text-xs text-muted-foreground">{{
          $t('admin.audit.columns.actor')
        }}</Label>
        <Input
          id="audit-actor"
          v-model="filters.actorId"
          class="w-64"
          :placeholder="$t('admin.audit.idPlaceholder')"
        />
      </div>
      <div class="grid gap-1">
        <Label for="audit-target" class="text-xs text-muted-foreground">{{
          $t('admin.audit.columns.target')
        }}</Label>
        <Input
          id="audit-target"
          v-model="filters.targetUserId"
          class="w-64"
          :placeholder="$t('admin.audit.idPlaceholder')"
        />
      </div>
      <div class="grid gap-1">
        <Label class="text-xs text-muted-foreground">{{ $t('admin.audit.columns.action') }}</Label>
        <Select v-model="action">
          <SelectTrigger class="w-56" :aria-label="$t('admin.audit.columns.action')"
            ><SelectValue
          /></SelectTrigger>
          <SelectContent>
            <SelectItem :value="ALL">{{ $t('admin.audit.allActions') }}</SelectItem>
            <SelectItem v-for="key in AUDIT_ACTIONS" :key="key" :value="key">{{
              actionLabel(key)
            }}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div class="grid gap-1">
        <Label for="audit-from" class="text-xs text-muted-foreground">{{ $t('admin.audit.from') }}</Label>
        <Input id="audit-from" v-model="filters.from" type="date" class="w-40" />
      </div>
      <div class="grid gap-1">
        <Label for="audit-to" class="text-xs text-muted-foreground">{{ $t('admin.audit.to') }}</Label>
        <Input id="audit-to" v-model="filters.to" type="date" class="w-40" />
      </div>
      <Button type="submit">{{ $t('admin.audit.apply') }}</Button>
      <Button type="button" variant="ghost" @click="clear">{{ $t('admin.audit.clear') }}</Button>
    </form>

    <AdminDataGrid
      :loading="loading"
      :busy="busy"
      :error="errorMessage(failure)"
      :row-data="rows"
      :column-defs="columnDefs"
      :get-row-id="({ data }) => data.id"
      :empty-text="$t('admin.audit.empty')"
      row-class="cursor-pointer"
      @row-clicked="open"
    >
      <template #empty-icon><ScrollText class="size-8 text-muted-foreground" /></template>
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

    <Sheet v-model:open="sheetOpen">
      <SheetContent class="w-full overflow-y-auto sm:max-w-2xl">
        <SheetHeader v-if="selected">
          <SheetTitle>{{ actionLabel(selected.action) }}</SheetTitle>
          <SheetDescription>
            {{ formatDateTime(selected.createdAt) }} ·
            <span class="font-mono text-xs">{{ selected.action }}</span>
          </SheetDescription>
        </SheetHeader>
        <div v-if="selected" class="space-y-4 px-4 pb-6">
          <dl class="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-2 text-sm">
            <dt class="text-muted-foreground">{{ $t('admin.audit.columns.actor') }}</dt>
            <dd>{{ selected.actorEmail ?? selected.actorId ?? $t('admin.audit.system') }}</dd>
            <dt class="text-muted-foreground">{{ $t('admin.audit.columns.entity') }}</dt>
            <dd class="font-mono text-xs">
              {{ [selected.entityType, selected.entityId].filter(Boolean).join(' · ') }}
            </dd>
            <template v-if="selected.targetUserId">
              <dt class="text-muted-foreground">{{ $t('admin.audit.columns.target') }}</dt>
              <dd>
                <NuxtLink
                  :to="ROUTES.admin.userDetail(selected.targetUserId)"
                  class="font-mono text-xs underline underline-offset-2"
                >
                  {{ selected.targetUserId }}
                </NuxtLink>
              </dd>
            </template>
            <template v-if="selected.requestId">
              <dt class="text-muted-foreground">{{ $t('admin.audit.requestId') }}</dt>
              <dd class="font-mono text-xs">{{ selected.requestId }}</dd>
            </template>
          </dl>
          <AdminJsonDiff :before="selected.before" :after="selected.after" />
        </div>
      </SheetContent>
    </Sheet>
  </section>
</template>
