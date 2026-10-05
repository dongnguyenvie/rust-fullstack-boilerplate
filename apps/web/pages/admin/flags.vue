<script setup lang="ts">
import { pill } from '~/modules/admin/admin-status';
import { PermissionKey } from '@repo/core';
import { Loader2, ShieldAlert } from 'lucide-vue-next';
import { ROUTES } from '~/config/routes';
import { UserFlagType } from '~/graphql/graphql';
import { useAdminErrorMessage } from '~/modules/admin/admin-errors';
import { useAdminPermissions } from '~/modules/admin/admin-permissions';
import { useFlagQueue, type FlagQueueRow } from '~/modules/admin-queues/composables/use-flag-queue';
import { useQueueAge } from '~/modules/admin-queues/queue-format';

/**
 * Flags queue (admin.md Screens, MOD-39, ADM-33): unresolved automatic flags,
 * urgent first, filtered by type in the URL. Dismiss closes one flag (and lifts
 * an auto-hide); sanctions happen on the member's page.
 */
definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const errorMessage = useAdminErrorMessage();
const age = useQueueAge();
const { can } = useAdminPermissions();

useHead({ title: () => `${t('pages.admin.flags.title')} · ${t('admin.consoleName')}` });

const ALL = 'all';
const TYPES = Object.values(UserFlagType);
const initial = typeof route.query.type === 'string' && (TYPES as string[]).includes(route.query.type) ? (route.query.type as UserFlagType) : null;

const { type, rows, loading, busy, error, pages, reload, goTo, dismiss } = useFlagQueue(initial);

const typeTab = computed({
  get: () => type.value ?? ALL,
  set: (value: string) => (type.value = value === ALL ? null : (value as UserFlagType)),
});

watch(type, () => {
  void router.replace({ query: { type: type.value ?? undefined } });
  void reload();
});
onMounted(reload);

/** `details` is free-form JSON from the safety service; shown as `key: value`. */
function detailText(details: unknown): string {
  if (!details || typeof details !== 'object') return '';
  return Object.entries(details as Record<string, unknown>)
    .map(([key, value]) => `${key}: ${typeof value === 'object' ? JSON.stringify(value) : String(value)}`)
    .join(' · ');
}

const confirming = ref<FlagQueueRow | null>(null);
const confirmOpen = computed({
  get: () => !!confirming.value,
  set: (value: boolean) => {
    if (!value) confirming.value = null;
  },
});
const saving = ref(false);

async function confirmDismiss() {
  const flag = confirming.value;
  if (!flag) return;
  saving.value = true;
  const result = await dismiss(flag.id);
  saving.value = false;
  confirming.value = null;
  if (result.error) pushAlert(errorMessage(result.error) ?? '', { status: 'error' });
  else pushAlert(t('admin.queues.flags.dismissed'), { status: 'success' });
}
</script>

<template>
  <section class="mx-auto w-full max-w-7xl space-y-4">
    <h1 class="text-2xl font-extrabold">{{ $t('pages.admin.flags.title') }}</h1>

    <Tabs v-model="typeTab">
      <TabsList class="flex-wrap">
        <TabsTrigger :value="ALL">{{ $t('admin.queues.flags.all') }}</TabsTrigger>
        <TabsTrigger v-for="value in TYPES" :key="value" :value="value">{{ $t(`admin.queues.flagTypes.${value}`) }}</TabsTrigger>
      </TabsList>
    </Tabs>

    <div v-if="loading" class="flex justify-center py-16"><Loader2 class="size-6 animate-spin text-muted-foreground" /></div>
    <SharedLoadError v-else-if="error" :message="errorMessage(error) ?? undefined" @retry="reload" />
    <SharedEmptyState v-else-if="!rows.length" :icon="ShieldAlert" :title="$t('admin.queues.flags.empty')" />

    <Card v-else class="py-0" :class="busy ? 'opacity-60' : ''">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{{ $t('admin.queues.flags.columns.member') }}</TableHead>
            <TableHead>{{ $t('admin.queues.flags.columns.type') }}</TableHead>
            <TableHead>{{ $t('admin.queues.flags.columns.details') }}</TableHead>
            <TableHead>{{ $t('admin.queues.flags.columns.age') }}</TableHead>
            <TableHead class="text-right" />
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="flag in rows" :key="flag.id">
            <TableCell>
              <NuxtLink :to="ROUTES.admin.userDetail(flag.userId)" class="font-medium hover:underline">
                {{ flag.userName ?? $t('admin.detail.noName') }}
              </NuxtLink>
              <span v-if="flag.userStatus" class="ml-2 text-xs text-muted-foreground">{{ $t(`admin.memberStatus.${flag.userStatus}`) }}</span>
            </TableCell>
            <TableCell>
              <div class="flex flex-wrap gap-1">
                <Badge variant="outline">{{ $t(`admin.queues.flagTypes.${flag.type}`) }}</Badge>
                <Badge v-if="flag.priority === 'URGENT'" v-bind="pill('danger')">{{ $t('admin.queues.report.urgent') }}</Badge>
              </div>
            </TableCell>
            <TableCell class="max-w-sm truncate font-mono text-xs text-muted-foreground" :title="detailText(flag.details)">
              {{ detailText(flag.details) }}
            </TableCell>
            <TableCell class="whitespace-nowrap">{{ age(flag.createdAt) }}</TableCell>
            <TableCell class="text-right">
              <Button v-if="can(PermissionKey.FLAG_REVIEW)" size="sm" variant="outline" @click="confirming = flag">
                {{ $t('admin.queues.flags.dismiss') }}
              </Button>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <div class="border-t px-4 py-2">
        <SharedPaginationControls
          :page="pages.page.value"
          :page-count="pages.pageCount.value"
          :disabled="busy"
          :next-disabled="!pages.hasNext.value || busy"
          @update:page="goTo"
        />
      </div>
    </Card>

    <Dialog v-model:open="confirmOpen">
      <DialogContent class="max-w-md">
        <DialogHeader>
          <DialogTitle>{{ $t('admin.queues.flags.dismissTitle') }}</DialogTitle>
          <DialogDescription>
            {{
              confirming?.type === UserFlagType.AUTO_HIDDEN ? $t('admin.queues.flags.dismissAutoHidden') : $t('admin.queues.flags.dismissIntro')
            }}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" :disabled="saving" @click="confirming = null">{{ $t('admin.actions.cancel') }}</Button>
          <Button :disabled="saving" @click="confirmDismiss">
            <Loader2 v-if="saving" class="size-4 animate-spin" />
            {{ $t('admin.queues.flags.dismiss') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </section>
</template>
