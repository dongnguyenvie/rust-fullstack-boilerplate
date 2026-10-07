import { registerEnumType } from '@nestjs/graphql';
import { PRODUCT_TIME_ZONE } from '@repo/core';

/** Metrics of the admin dashboard (admin.md "Metrics dashboard"). The value is stored in `daily_metrics.metric`. */
export enum AdminMetric {
  DAU = 'DAU',
  WAU = 'WAU',
  MAU = 'MAU',
  SIGN_UPS = 'SIGN_UPS',
  ONBOARDING_COMPLETIONS = 'ONBOARDING_COMPLETIONS',
  SWIPES = 'SWIPES',
  MATCHES = 'MATCHES',
  FIRST_MESSAGES = 'FIRST_MESSAGES',
  MESSAGES = 'MESSAGES',
  REPORTS = 'REPORTS',
  BANS = 'BANS',
  ACTIVE_SUBSCRIPTIONS = 'ACTIVE_SUBSCRIPTIONS',
  REVENUE = 'REVENUE',
}

/** How a metric's daily values make the period value of a KPI tile. */
export enum MetricAggregation {
  SUM = 'SUM',
  AVERAGE = 'AVERAGE',
  /** The latest day of the period that has a value. */
  LAST = 'LAST',
}

registerEnumType(AdminMetric, { name: 'AdminMetric', description: 'Metric of the admin dashboard (ADM-40..48)' });
registerEnumType(MetricAggregation, { name: 'MetricAggregation', description: 'How daily values make the period value' });

/** ADM-40: every metric counts business days in this zone (UTC+7, no daylight saving). */
export const METRICS_TIME_ZONE = PRODUCT_TIME_ZONE;

/** ADM-41: the nightly run, 00:30 business time. Six-field cron (seconds first). */
export const METRICS_DAILY_SCHEDULE = { id: 'metrics-daily', pattern: '0 30 0 * * *' } as const;

/** ADM-42: an empty table gets this many days back. The job id keeps several instances from queueing it twice. */
export const METRICS_BACKFILL = { days: 90, jobId: 'metrics-backfill' } as const;

/** `adminMetrics` range limit, in days (inclusive). */
export const METRICS_MAX_RANGE_DAYS = 366;

/** Snapshot metrics can only be measured for the day that just ended (ADM-42). */
export const SNAPSHOT_METRICS: readonly AdminMetric[] = [AdminMetric.DAU, AdminMetric.WAU, AdminMetric.MAU];

export const METRIC_AGGREGATION: Record<AdminMetric, MetricAggregation> = {
  [AdminMetric.DAU]: MetricAggregation.AVERAGE,
  [AdminMetric.WAU]: MetricAggregation.LAST,
  [AdminMetric.MAU]: MetricAggregation.LAST,
  [AdminMetric.SIGN_UPS]: MetricAggregation.SUM,
  [AdminMetric.ONBOARDING_COMPLETIONS]: MetricAggregation.SUM,
  [AdminMetric.SWIPES]: MetricAggregation.SUM,
  [AdminMetric.MATCHES]: MetricAggregation.SUM,
  [AdminMetric.FIRST_MESSAGES]: MetricAggregation.SUM,
  [AdminMetric.MESSAGES]: MetricAggregation.SUM,
  [AdminMetric.REPORTS]: MetricAggregation.SUM,
  [AdminMetric.BANS]: MetricAggregation.SUM,
  [AdminMetric.ACTIVE_SUBSCRIPTIONS]: MetricAggregation.LAST,
  [AdminMetric.REVENUE]: MetricAggregation.SUM,
};

/** ADM-45: the metrics the platform filter applies to. */
export const PLATFORM_METRICS: readonly AdminMetric[] = [AdminMetric.DAU, AdminMetric.SIGN_UPS];

export type MetricDimensions = Record<string, string>;

/** Canonical `name:value|name:value` in name order; empty for a metric's total. */
export function dimensionKeyOf(dimensions: MetricDimensions): string {
  return Object.keys(dimensions)
    .sort()
    .map((name) => `${name}:${dimensions[name]}`)
    .join('|');
}

export interface MetricsJob {
  /** Backfill only: how many days back from yesterday. */
  days?: number;
}
