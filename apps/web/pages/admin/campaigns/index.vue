<script setup lang="ts">
import { Loader2, Mail, Plus } from 'lucide-vue-next';
import { ROUTES } from '~/config/routes';
import { useAdminErrorMessage } from '~/modules/admin/admin-errors';
import { useAdminFormat } from '~/modules/admin/admin-format';
import { STATUS_VARIANT, useAdminCampaigns } from '~/modules/admin-campaigns/composables/use-admin-campaigns';

/** Campaign list (admin.md ADM-34, notifications.md MKT-7..19): newest first with state and counts. */
definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const errorMessage = useAdminErrorMessage();
const { formatDateTime } = useAdminFormat();

useHead({ title: () => `${t('pages.admin.campaigns.title')} · ${t('admin.consoleName')}` });

const { rows, nextCursor, loading, loadingMore, error, reload, loadMore } = useAdminCampaigns();
onMounted(reload);
</script>

<template>
  <section class="mx-auto w-full max-w-7xl space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-bold tracking-tight">{{ $t('pages.admin.campaigns.title') }}</h1>
      <Button as-child>
        <NuxtLink :to="ROUTES.admin.campaignDetail('new')"><Plus class="size-4" />{{ $t('admin.campaigns.new') }}</NuxtLink>
      </Button>
    </div>

    <div v-if="loading" class="flex justify-center py-16"><Loader2 class="size-6 animate-spin text-muted-foreground" /></div>
    <SharedLoadError v-else-if="error && !rows.length" :message="errorMessage(error) ?? undefined" @retry="reload" />
    <SharedEmptyState v-else-if="!rows.length" :icon="Mail" :title="$t('admin.campaigns.empty')" />

    <Card v-else class="py-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{{ $t('admin.campaigns.columns.name') }}</TableHead>
            <TableHead>{{ $t('admin.campaigns.columns.status') }}</TableHead>
            <TableHead>{{ $t('admin.campaigns.columns.segment') }}</TableHead>
            <TableHead>{{ $t('admin.campaigns.columns.scheduledAt') }}</TableHead>
            <TableHead class="text-right">{{ $t('admin.campaigns.stats.sent') }}</TableHead>
            <TableHead class="text-right">{{ $t('admin.campaigns.stats.skipped') }}</TableHead>
            <TableHead class="text-right">{{ $t('admin.campaigns.stats.failed') }}</TableHead>
            <TableHead class="text-right">{{ $t('admin.campaigns.stats.opened') }}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="campaign in rows" :key="campaign.id">
            <TableCell>
              <NuxtLink :to="ROUTES.admin.campaignDetail(campaign.id)" class="font-medium hover:underline">{{ campaign.name }}</NuxtLink>
            </TableCell>
            <TableCell>
              <Badge :variant="STATUS_VARIANT[campaign.status]">{{ $t(`admin.campaigns.status.${campaign.status}`) }}</Badge>
            </TableCell>
            <TableCell>{{ $t(`admin.campaigns.segments.${campaign.segment}`) }}</TableCell>
            <TableCell class="whitespace-nowrap">{{ formatDateTime(campaign.scheduledAt) }}</TableCell>
            <TableCell class="text-right tabular-nums">{{ campaign.stats.sent }}</TableCell>
            <TableCell class="text-right tabular-nums">{{ campaign.stats.skipped }}</TableCell>
            <TableCell class="text-right tabular-nums">{{ campaign.stats.failed }}</TableCell>
            <TableCell class="text-right tabular-nums">{{ campaign.stats.sent ? campaign.stats.opened : '—' }}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <div v-if="nextCursor" class="flex justify-center border-t px-4 py-2">
        <Button variant="ghost" size="sm" :disabled="loadingMore" @click="loadMore">
          <Loader2 v-if="loadingMore" class="size-4 animate-spin" />
          {{ $t('admin.campaigns.loadMore') }}
        </Button>
      </div>
    </Card>
  </section>
</template>
