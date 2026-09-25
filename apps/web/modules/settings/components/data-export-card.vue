<script setup lang="ts">
import { DataExportStatus } from '~/graphql/graphql';
import { settingsErrorKey } from '~/modules/settings/settings-errors';
import { useDataExport } from '~/modules/settings/composables/use-data-export';

/** ACC-145: "Download my data" with the status of the latest export. */
const { locale, t, te } = useI18n();
const state = useDataExport();
const format = computed(() => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' }));
const when = (value: string | null | undefined) => (value ? format.value.format(new Date(value)) : '');

onMounted(state.load);

// The sweep may expire a file while the page is open.
const status = computed(() => {
  const row = state.latest.value;
  if (!row) return null;
  if (row.status === DataExportStatus.READY && row.expiresAt && new Date(row.expiresAt) <= new Date()) return DataExportStatus.EXPIRED;
  return row.status;
});
const canRequest = computed(() => status.value !== DataExportStatus.PENDING);
const errorMessage = computed(() => {
  const code = state.errorCode.value;
  return code ? t(settingsErrorKey(code, te)) : null;
});
</script>

<template>
  <div class="flex flex-col gap-4">
    <p class="text-sm text-muted-foreground">{{ $t('settings.dataExport.hint') }}</p>

    <SharedLoadError v-if="state.loadFailed.value" @retry="state.load" />
    <Skeleton v-else-if="!state.loaded.value" class="h-16 w-full" />

    <template v-else>
      <p v-if="status === DataExportStatus.PENDING" class="text-sm" role="status">
        {{ $t('settings.dataExport.pending', { date: when(state.latest.value?.requestedAt) }) }}
      </p>
      <p v-else-if="status === DataExportStatus.READY" class="text-sm" role="status">
        {{ $t('settings.dataExport.ready', { date: when(state.latest.value?.expiresAt) }) }}
      </p>
      <p v-else-if="status === DataExportStatus.EXPIRED" class="text-sm text-muted-foreground" role="status">
        {{ $t('settings.dataExport.expired') }}
      </p>
      <p v-else-if="status === DataExportStatus.FAILED" class="text-sm text-destructive" role="alert">
        {{ $t('settings.dataExport.failed') }}
      </p>

      <p v-if="errorMessage" class="text-sm text-destructive" role="alert">{{ errorMessage }}</p>

      <div class="flex flex-wrap gap-2">
        <Button
          v-if="status === DataExportStatus.READY"
          class="rounded-full"
          :disabled="state.downloading.value"
          @click="state.downloadFile"
        >
          {{ $t('settings.dataExport.download') }}
        </Button>
        <Button
          v-if="status !== DataExportStatus.READY"
          variant="outline"
          class="rounded-full"
          :disabled="!canRequest || state.requesting.value"
          @click="state.requestExport"
        >
          {{ $t('settings.dataExport.request') }}
        </Button>
      </div>
    </template>
  </div>
</template>
