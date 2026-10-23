<script setup lang="ts">
import { ImageOff } from 'lucide-vue-next';
import { PhotoModerationStatus } from '~/graphql';
import { useAdminFormat } from '~/features/admin/composables/use-admin-format';
import type { AdminUserDetail } from '~/features/admin-users/composables/use-admin-user';
import { Badge } from '~/shared/ui/badge';
import { Card } from '~/shared/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '~/shared/ui/table';

/** Every photo of the member with moderation and screening state (ADM-17). */
defineProps<{ user: AdminUserDetail }>();

const { formatDateTime, formatEnum } = useAdminFormat();

/** ScreeningLabel (MOD-29) as stored; anything else is shown raw. */
function screeningLabels(labels: unknown): string[] {
  if (!Array.isArray(labels)) return [];
  return labels.map((label) =>
    label && typeof label === 'object' && 'name' in label
      ? `${String(label.name)} ${Math.round(Number((label as { confidence?: number }).confidence ?? 0))}%`
      : JSON.stringify(label),
  );
}
</script>

<template>
  <Card class="py-0">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>#</TableHead>
          <TableHead>{{ $t('admin.detail.photos.image') }}</TableHead>
          <TableHead>{{ $t('admin.detail.photos.status') }}</TableHead>
          <TableHead>{{ $t('admin.detail.photos.screening') }}</TableHead>
          <TableHead>{{ $t('admin.detail.photos.labels') }}</TableHead>
          <TableHead>{{ $t('admin.detail.photos.uploaded') }}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow v-if="user.photos.length === 0">
          <TableCell colspan="6" class="text-center text-muted-foreground">{{
            $t('admin.detail.none')
          }}</TableCell>
        </TableRow>
        <TableRow v-for="photo in user.photos" :key="photo.id" :class="{ 'opacity-50': photo.deletedAt }">
          <TableCell>{{ photo.position + 1 }}</TableCell>
          <TableCell>
            <a v-if="photo.url" :href="photo.url" target="_blank" rel="noopener noreferrer">
              <img :src="photo.url" alt="" class="h-20 w-16 rounded-md border object-cover" loading="lazy" />
            </a>
            <div
              v-else
              class="flex h-20 w-16 items-center justify-center rounded-md border bg-muted text-muted-foreground"
            >
              <ImageOff class="size-4" />
            </div>
          </TableCell>
          <TableCell>
            <Badge
              variant="soft"
              :tone="
                photo.moderationStatus === PhotoModerationStatus.REJECTED
                  ? 'danger'
                  : photo.moderationStatus === PhotoModerationStatus.APPROVED
                    ? 'success'
                    : 'warning'
              "
              >{{ formatEnum('admin.enums.photoStatus', photo.moderationStatus) }}</Badge
            >
            <p v-if="photo.rejectionReason" class="mt-1 text-xs text-muted-foreground">
              {{ photo.rejectionReason }}
            </p>
            <p v-if="photo.deletedAt" class="mt-1 text-xs text-muted-foreground">
              {{ $t('admin.detail.photos.deleted') }}
            </p>
          </TableCell>
          <TableCell>{{ formatEnum('admin.enums.screeningStatus', photo.screeningStatus) }}</TableCell>
          <TableCell>
            <div class="flex flex-wrap gap-1">
              <Badge
                v-for="label in screeningLabels(photo.screeningLabels)"
                :key="label"
                variant="secondary"
                >{{ label }}</Badge
              >
              <span v-if="screeningLabels(photo.screeningLabels).length === 0" class="text-muted-foreground"
                >—</span
              >
            </div>
          </TableCell>
          <TableCell>{{ formatDateTime(photo.createdAt) }}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  </Card>
</template>
