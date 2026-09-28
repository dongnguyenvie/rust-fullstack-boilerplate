<script setup lang="ts">
import { calendarDateRange } from '@repo/core';
import { Download, Loader2 } from 'lucide-vue-next';
import { DevicePlatform } from '~/graphql/graphql';
import { useAdminErrorMessage } from '~/modules/admin/admin-errors';
import { RANGE_PRESETS, useAdminMetrics, type RangePreset } from '~/modules/admin-metrics/composables/use-admin-metrics';
import { downloadCsv, metricsCsv } from '~/modules/admin-metrics/metrics-format';

/** Metrics dashboard (ADM-40..48, `metrics:read`): KPI tiles with change vs previous period, a chart per metric, CSV. */
definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const errorMessage = useAdminErrorMessage();
const { preset, from, to, platform, data, loading, busy, error, rangeValid, maxDate, applyPreset, load } = useAdminMetrics();

useHead({ title: () => `${t('pages.admin.metrics.title')} · ${t('admin.consoleName')}` });

const ALL = 'all';
const platformValue = computed({
  get: () => platform.value ?? ALL,
  set: (value: string) => (platform.value = value === ALL ? null : (value as DevicePlatform)),
});
const presetValue = computed({
  get: () => String(preset.value),
  set: (value: string) => applyPreset(value === 'custom' ? 'custom' : (Number(value) as RangePreset)),
});

watch([from, to, platform], () => void load());
onMounted(load);

const dates = computed(() => (data.value ? calendarDateRange(data.value.from, data.value.to) : []));

function exportCsv() {
  if (!data.value) return;
  downloadCsv(`heart-flint-metrics-${data.value.from}-${data.value.to}.csv`, metricsCsv(data.value));
}
</script>

<template>
  <section class="mx-auto w-full max-w-6xl space-y-4">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">{{ $t('pages.admin.metrics.title') }}</h1>
        <p class="text-sm text-muted-foreground">{{ $t('admin.metrics.timeZoneNote') }}</p>
      </div>
      <Button variant="outline" :disabled="!data || busy" @click="exportCsv">
        <Download class="size-4" />
        {{ $t('admin.metrics.exportCsv') }}
      </Button>
    </div>

    <div class="flex flex-wrap items-center gap-3">
      <Select v-model="presetValue">
        <SelectTrigger class="w-44" :aria-label="$t('admin.metrics.range')"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem v-for="days in RANGE_PRESETS" :key="days" :value="String(days)">
            {{ $t('admin.metrics.lastDays', { count: days }) }}
          </SelectItem>
          <SelectItem value="custom">{{ $t('admin.metrics.custom') }}</SelectItem>
        </SelectContent>
      </Select>
      <template v-if="preset === 'custom'">
        <Label class="flex items-center gap-2 text-sm font-normal">
          {{ $t('admin.metrics.from') }}
          <Input v-model="from" type="date" class="w-40" :max="to || maxDate" />
        </Label>
        <Label class="flex items-center gap-2 text-sm font-normal">
          {{ $t('admin.metrics.to') }}
          <Input v-model="to" type="date" class="w-40" :min="from" :max="maxDate" />
        </Label>
      </template>
      <Select v-model="platformValue">
        <SelectTrigger class="w-40" :aria-label="$t('admin.metrics.platform')"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem :value="ALL">{{ $t('admin.metrics.allPlatforms') }}</SelectItem>
          <SelectItem v-for="value in Object.values(DevicePlatform)" :key="value" :value="value">
            {{ $t(`admin.metrics.platforms.${value}`) }}
          </SelectItem>
        </SelectContent>
      </Select>
      <Loader2 v-if="busy && !loading" class="size-4 animate-spin text-muted-foreground" />
    </div>

    <Alert v-if="!rangeValid" variant="destructive">
      <AlertDescription>{{ $t('admin.metrics.invalidRange') }}</AlertDescription>
    </Alert>
    <Alert v-else-if="error" variant="destructive">
      <AlertDescription>{{ errorMessage(error) }}</AlertDescription>
    </Alert>

    <div v-if="loading" class="flex justify-center py-16"><Loader2 class="size-6 animate-spin text-muted-foreground" /></div>
    <template v-else-if="data">
      <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3" :class="{ 'opacity-60': busy }">
        <AdminMetricsMetricCard
          v-for="result in data.metrics"
          :key="result.metric"
          :result="result"
          :dates="dates"
          :platform-filtered="platform !== null"
        />
      </div>
      <p class="text-xs text-muted-foreground">{{ $t('admin.metrics.latestDayNote') }}</p>
    </template>
  </section>
</template>
