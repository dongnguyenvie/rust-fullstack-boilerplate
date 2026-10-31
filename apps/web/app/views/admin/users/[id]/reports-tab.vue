<script setup lang="ts">
import { useAdminFormat } from '~/features/admin';
import type { AdminUserDetail } from '~/features/admin-users';
import { useI18n } from '#imports';
import { Card, CardHeader, CardTitle } from '~/shared/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '~/shared/ui/table';

/** Reports the member received (ADM-17). */
defineProps<{ user: AdminUserDetail }>();

const { t } = useI18n();
const { formatDateTime, formatEnum } = useAdminFormat();

function reasonLabels(reasons: string[]) {
  return reasons.map((reason) => t(`safety.reasons.${reason}`)).join(', ');
}
</script>

<template>
  <div class="space-y-4">
    <Card v-for="side in ['reportsReceived'] as const" :key="side" class="gap-0 py-0">
      <CardHeader class="py-4"
        ><CardTitle class="text-base">{{ $t(`admin.detail.${side}`) }}</CardTitle></CardHeader
      >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{{ $t('admin.detail.reports.reasons') }}</TableHead>
            <TableHead>{{ $t('admin.detail.reports.status') }}</TableHead>
            <TableHead>{{ $t('admin.detail.reports.created') }}</TableHead>
            <TableHead>{{ $t('admin.detail.reports.resolved') }}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-if="user[side].length === 0">
            <TableCell colspan="4" class="text-center text-muted-foreground">{{
              $t('admin.detail.none')
            }}</TableCell>
          </TableRow>
          <TableRow v-for="report in user[side]" :key="report.id">
            <TableCell>{{ reasonLabels(report.reasons) }}</TableCell>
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
