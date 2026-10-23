import {
  addCalendarDays,
  calendarDaysBetween,
  PermissionKey,
  PRODUCT_TIME_ZONE,
  todayInTimeZone,
} from '@repo/core';
import { AdminMetric, AdminMetricsDocument, type AdminMetricsQuery, type DevicePlatform } from '~/graphql';
import { adminRequest } from '~/features/admin/admin-client';
import { useAdminPermissions } from '~/features/admin/composables/use-admin-permissions';
import type { ApiFailure } from '~/core/graphql/graphql-errors';
import type { RangePreset } from '../metrics-range';
import { computed, ref } from 'vue';

export type AdminMetricsData = AdminMetricsQuery['adminMetrics'];
export type MetricResult = AdminMetricsData['metrics'][number];
export type MetricSeries = MetricResult['series'][number];

const MAX_RANGE_DAYS = 366;

/** Dashboard order: activity, funnel, engagement, safety, money. */
const METRICS: AdminMetric[] = [
  AdminMetric.DAU,
  AdminMetric.WAU,
  AdminMetric.MAU,
  AdminMetric.SIGN_UPS,
  AdminMetric.ONBOARDING_COMPLETIONS,
  AdminMetric.SWIPES,
  AdminMetric.MATCHES,
  AdminMetric.FIRST_MESSAGES,
  AdminMetric.MESSAGES,
  AdminMetric.REPORTS,
  AdminMetric.BANS,
  AdminMetric.ACTIVE_SUBSCRIPTIONS,
  AdminMetric.REVENUE,
];

/** Metrics dashboard (ADM-44..48): range, platform filter and the `adminMetrics` answer. */
export function useAdminMetrics() {
  const { can } = useAdminPermissions();
  const yesterday = addCalendarDays(todayInTimeZone(PRODUCT_TIME_ZONE), -1);

  const preset = ref<RangePreset>(30);
  const from = ref(addCalendarDays(yesterday, -29));
  const to = ref(yesterday);
  const platform = ref<DevicePlatform | null>(null);

  const data = ref<AdminMetricsData | null>(null);
  const loading = ref(true);
  const busy = ref(false);
  const failure = ref<ApiFailure | null>(null);

  // ADM-44: without `revenue:read` revenue is neither asked for nor shown.
  const metrics = computed(() =>
    METRICS.filter((metric) => metric !== AdminMetric.REVENUE || can(PermissionKey.REVENUE_READ)),
  );

  const rangeValid = computed(() => {
    if (!from.value || !to.value) return false;
    const days = calendarDaysBetween(from.value, to.value) + 1;
    return days >= 1 && days <= MAX_RANGE_DAYS && to.value <= todayInTimeZone(PRODUCT_TIME_ZONE);
  });

  function applyPreset(value: RangePreset) {
    preset.value = value;
    if (value === 'custom') return;
    to.value = yesterday;
    from.value = addCalendarDays(yesterday, -(value - 1));
  }

  async function refresh() {
    if (!rangeValid.value) return;
    busy.value = true;
    const result = await adminRequest(AdminMetricsDocument, {
      input: { from: from.value, to: to.value, metrics: metrics.value, platform: platform.value },
    });
    busy.value = false;
    loading.value = false;
    failure.value = result.failure;
    data.value = result.failure ? null : result.data.adminMetrics;
  }

  return {
    preset,
    from,
    to,
    platform,
    data,
    loading,
    busy,
    failure,
    rangeValid,
    maxDate: yesterday,
    applyPreset,
    refresh,
  };
}
