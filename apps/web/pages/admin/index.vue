<script setup lang="ts">
import { PermissionKey } from '@repo/core';
import { BadgeCheck, EyeOff, Flag, Gavel, Hand, Images, Loader2, ShieldAlert } from 'lucide-vue-next';
import { ROUTES } from '~/config/routes';
import { useAdminPermissions } from '~/modules/admin/admin-permissions';
import { fetchQueueCounts, type QueueCounts } from '~/modules/admin-queues/composables/use-report-queue';
import { openReportCount, useQueueAge } from '~/modules/admin-queues/queue-format';

/** Admin home (admin.md Screens, MOD-38, MOD-39): open items per queue, the oldest item's age, my claims. */
definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const { can } = useAdminPermissions();
const age = useQueueAge();
const NuxtLink = resolveComponent('NuxtLink');

useHead({ title: () => `${t('pages.admin.dashboard.title')} · ${t('admin.consoleName')}` });

const counts = ref<QueueCounts | null>(null);
const loading = ref(true);
const failed = ref(false);

async function load() {
  counts.value = await fetchQueueCounts();
  failed.value = !counts.value;
  loading.value = false;
}
onMounted(load);

const tiles = computed(() => {
  const value = counts.value;
  if (!value) return [];
  return [
    {
      key: 'openReports',
      icon: Flag,
      count: openReportCount(value),
      oldest: value.oldestOpenReportAt,
      to: can(PermissionKey.REPORT_READ) ? ROUTES.admin.reports : null,
    },
    {
      key: 'autoHidden',
      icon: EyeOff,
      count: value.autoHidden,
      oldest: null,
      to: can(PermissionKey.FLAG_REVIEW) ? `${ROUTES.admin.flags}?type=AUTO_HIDDEN` : can(PermissionKey.REPORT_READ) ? ROUTES.admin.reports : null,
    },
    {
      key: 'pendingPhotos',
      icon: Images,
      count: value.pendingPhotos,
      oldest: value.oldestPendingPhotoAt,
      to: can(PermissionKey.PHOTO_REVIEW) ? ROUTES.admin.photos : null,
    },
    {
      key: 'pendingVerifications',
      icon: BadgeCheck,
      count: value.pendingVerifications,
      oldest: value.oldestPendingVerificationAt,
      to: can(PermissionKey.PHOTO_REVIEW) ? ROUTES.admin.verifications : null,
    },
    {
      key: 'pendingAppeals',
      icon: Gavel,
      count: value.pendingAppeals,
      oldest: null,
      to: can(PermissionKey.REPORT_READ) ? ROUTES.admin.appeals : null,
    },
    { key: 'openFlags', icon: ShieldAlert, count: value.openFlags, oldest: null, to: can(PermissionKey.FLAG_REVIEW) ? ROUTES.admin.flags : null },
    { key: 'myClaims', icon: Hand, count: value.myClaims, oldest: null, to: null },
  ];
});
</script>

<template>
  <section class="mx-auto w-full max-w-6xl space-y-4">
    <h1 class="text-2xl font-bold tracking-tight">{{ $t('pages.admin.dashboard.title') }}</h1>

    <div v-if="loading" class="flex justify-center py-16"><Loader2 class="size-6 animate-spin text-muted-foreground" /></div>
    <SharedLoadError v-else-if="failed" @retry="load" />

    <div v-else class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      <component
        :is="tile.to ? NuxtLink : 'div'"
        v-for="tile in tiles"
        :key="tile.key"
        :to="tile.to ?? undefined"
        class="block rounded-xl"
        :class="tile.to ? 'transition-colors hover:bg-accent/40' : ''"
      >
        <Card class="h-full gap-2 bg-transparent">
          <CardHeader class="flex flex-row items-center justify-between space-y-0">
            <CardTitle class="text-sm font-medium text-muted-foreground">{{ $t(`admin.queues.dashboard.${tile.key}`) }}</CardTitle>
            <component :is="tile.icon" class="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p class="text-3xl font-semibold tabular-nums">{{ tile.count }}</p>
            <p v-if="tile.oldest" class="mt-1 text-xs text-muted-foreground">
              {{ $t('admin.queues.dashboard.oldest', { age: age(tile.oldest) }) }}
            </p>
          </CardContent>
        </Card>
      </component>
    </div>
  </section>
</template>
