import { AdminMetric } from '~/graphql/graphql';
import type { AdminMetricsData, MetricSeries } from './composables/use-admin-metrics';

/** ADM-47: for these a rise is bad news, so up reads red. */
export const HIGHER_IS_WORSE: readonly AdminMetric[] = [AdminMetric.REPORTS, AdminMetric.BANS];

/** ADM-46: relative change, or null when there is nothing to compare with ("New"). */
export function changeRatio(value: number, previous: number): number | null {
  if (previous === 0) return value === 0 ? 0 : null;
  return (value - previous) / previous;
}

/** Labels and number formats of the dashboard, in the admin's UI language. */
export function useMetricsFormat() {
  const { t, locale } = useI18n();
  const integer = computed(() => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 0 }));
  const percent = computed(() => new Intl.NumberFormat(locale.value, { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' }));
  const day = computed(() => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', timeZone: 'UTC' }));

  const formatValue = (value: number) => integer.value.format(value);
  const formatMoney = (value: number, currency: string) => {
    try {
      return new Intl.NumberFormat(locale.value, { style: 'currency', currency, maximumFractionDigits: 2 }).format(value);
    } catch {
      return `${integer.value.format(value)} ${currency}`;
    }
  };
  const formatChange = (ratio: number) => percent.value.format(ratio);
  /** A business day `YYYY-MM-DD` as "3 Oct"; parsed at UTC so the day never shifts. */
  const formatDay = (date: string) => day.value.format(new Date(`${date}T00:00:00Z`));

  /** "iOS", "Like", "Gold", "App Store · VND"; the total reads as the metric's own name. */
  function seriesLabel(metric: AdminMetric, series: MetricSeries): string {
    const dimensions = (series.dimensions ?? {}) as Record<string, string>;
    if (dimensions.platform) return t(`admin.metrics.platforms.${dimensions.platform}`);
    if (dimensions.action) return t(`admin.metrics.swipeActions.${dimensions.action}`);
    if (dimensions.plan) return t(`admin.tier.${dimensions.plan}`);
    if (dimensions.store) return `${t(`admin.metrics.stores.${dimensions.store}`)} · ${dimensions.currency}`;
    return t(`admin.metrics.names.${metric}`);
  }

  return { formatValue, formatMoney, formatChange, formatDay, seriesLabel };
}

/** ADM-48: one row per day and metric dimension, as on screen. */
export function metricsCsv(data: AdminMetricsData): string {
  const lines = ['date,metric,dimension,value'];
  for (const result of data.metrics) {
    for (const series of result.series) {
      for (const point of series.points) {
        lines.push([point.date, result.metric, series.dimensionKey || 'total', String(point.value)].join(','));
      }
    }
  }
  return `${lines.join('\n')}\n`;
}

export function downloadCsv(fileName: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
