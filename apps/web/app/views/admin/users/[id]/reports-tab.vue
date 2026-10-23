<script setup lang="ts">
import { ROUTES } from '~/core/navigation/routes';
import { useAdminFormat } from '~/features/admin/composables/use-admin-format';
import type { AdminUserDetail } from '~/features/admin-users/composables/use-admin-user';
import { useI18n } from '#imports';
import { NuxtLink } from '#components';
import { Card, CardHeader, CardTitle } from '~/shared/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '~/shared/ui/table';

/** Reports the member received and made (ADM-17). */
defineProps<{ user: AdminUserDetail }>();

const { t } = useI18n();
const { formatDateTime, formatEnum } = useAdminFormat();

function reasonLabels(reasons: string[]) {
  return reasons.map((reason) => t(`safety.reasons.${reason}`)).join(', ');
}
</script>

<template>
  <div class="space-y-4">
    <Card v-for="side in ['reportsReceived', 'reportsMade'] as const" :key="side" class="gap-0 py-0">
      <CardHeader class="py-4"
        ><CardTitle class="text-base">{{ $t(`admin.detail.${side}`) }}</CardTitle></CardHeader
      >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{{ $t('admin.detail.reports.reasons') }}</TableHead>
            <TableHead>{{
              $t(side === 'reportsReceived' ? 'admin.detail.reports.reporter' : 'admin.detail.reports.target')
            }}</TableHead>
            <TableHead>{{ $t('admin.detail.reports.status') }}</TableHead>
            <TableHead>{{ $t('admin.detail.reports.created') }}</TableHead>
            <TableHead>{{ $t('admin.detail.reports.resolved') }}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-if="user[side].length === 0">
            <TableCell colspan="5" class="text-center text-muted-foreground">{{
              $t('admin.detail.none')
            }}</TableCell>
          </TableRow>
          <TableRow v-for="report in user[side]" :key="report.id">
            <TableCell>{{ reasonLabels(report.reasons) }}</TableCell>
            <TableCell>
              <NuxtLink
                :to="ROUTES.admin.userDetail(report.otherUserId)"
                class="underline-offset-2 hover:underline"
              >
                {{ report.otherFirstName ?? $t('admin.detail.noName') }}
              </NuxtLink>
            </TableCell>
            <TableCell>
              {{ formatEnum('admin.queues.reportStatus', report.status)
              }}<span v-if="report.resolution" class="text-muted-foreground">
                · {{ formatEnum('admin.enums.reportResolution', report.resolution) }}</span
              >
            </TableCell>
            <TableCell>{{ formatDateTime(report.createdAt) }}</TableCell>
            <TableCell>{{ formatDateTime(report.resolvedAt) }}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </Card>
  </div>
</template>
