import { Injectable } from '@nestjs/common';
import {
  addCalendarDays,
  calendarDateRange,
  calendarDaysBetween,
  dateOnlyFromDate,
  dateOnlyToDate,
  PermissionKey,
  todayInTimeZone,
  type DevicePlatform,
  AdminErrorCode,
  AdminMetric,
  MetricAggregation,
} from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { AdminAccessService } from './admin-access.service';
import type { StaffPrincipal } from '@core/auth/principals';
import { AdminError } from '../admin.errors';
import {
  METRIC_AGGREGATION,
  METRICS_MAX_RANGE_DAYS,
  METRICS_TIME_ZONE,
  PLATFORM_METRICS,
  type MetricDimensions,
} from '../admin-metrics.constants';
import type {
  AdminMetricResult,
  AdminMetricSeries,
  AdminMetricsInput,
  AdminMetricsOutput,
} from '../dtos/admin-metrics.dto';

interface StoredRow {
  date: string;
  dimensionKey: string;
  dimensions: MetricDimensions;
  value: number;
}

/** `adminMetrics`: reads the nightly `daily_metrics` rows, never the live tables (ADM-44..46). */
@Injectable()
export class AdminMetricsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AdminAccessService,
  ) {}

  async metrics(principal: StaffPrincipal, input: AdminMetricsInput): Promise<AdminMetricsOutput> {
    const { from, to } = input;
    const length = calendarDaysBetween(from, to) + 1;
    if (length < 1 || length > METRICS_MAX_RANGE_DAYS || to > todayInTimeZone(METRICS_TIME_ZONE)) {
      throw new AdminError(AdminErrorCode.INVALID_RANGE, { maxDays: METRICS_MAX_RANGE_DAYS });
    }
    const metrics = [...new Set(input.metrics)];
    // ADM-44: revenue is for the admin role only.
    if (metrics.includes(AdminMetric.REVENUE))
      await this.access.require(principal, PermissionKey.REVENUE_READ, 'adminMetrics');

    const previousTo = addCalendarDays(from, -1);
    const previousFrom = addCalendarDays(from, -length);
    const rows = await this.prisma.dailyMetric.findMany({
      where: {
        metric: { in: metrics },
        date: { gte: dateOnlyToDate(previousFrom), lte: dateOnlyToDate(to) },
      },
      select: { date: true, metric: true, dimensionKey: true, dimensions: true, value: true },
    });

    const byMetric = new Map<string, StoredRow[]>();
    for (const row of rows) {
      const list = byMetric.get(row.metric) ?? [];
      list.push({
        date: dateOnlyFromDate(row.date),
        dimensionKey: row.dimensionKey,
        dimensions: row.dimensions as MetricDimensions,
        value: Number(row.value),
      });
      byMetric.set(row.metric, list);
    }

    const days = calendarDateRange(from, to);
    const previousDays = calendarDateRange(previousFrom, previousTo);
    return {
      timeZone: METRICS_TIME_ZONE,
      from,
      to,
      previousFrom,
      previousTo,
      metrics: metrics.map((metric) =>
        this.result(metric, byMetric.get(metric) ?? [], days, previousDays, input.platform ?? null),
      ),
    };
  }

  private result(
    metric: AdminMetric,
    rows: StoredRow[],
    days: string[],
    previousDays: string[],
    platform: DevicePlatform | null,
  ): AdminMetricResult {
    const aggregation = METRIC_AGGREGATION[metric];
    const platformApplied = platform !== null && PLATFORM_METRICS.includes(metric);
    const platformKey = platformApplied ? `platform:${platform}` : null;

    const groups = new Map<string, StoredRow[]>();
    for (const row of rows) {
      if (platformKey !== null && row.dimensionKey !== platformKey) continue;
      const list = groups.get(row.dimensionKey) ?? [];
      list.push(row);
      groups.set(row.dimensionKey, list);
    }
    // The filtered platform keeps its (empty) series so the tile still shows 0.
    if (platformKey !== null && !groups.has(platformKey)) groups.set(platformKey, []);
    if (platformKey === null && metric !== AdminMetric.REVENUE && !groups.has('')) groups.set('', []);

    const series: AdminMetricSeries[] = [...groups.entries()]
      .sort(([a], [b]) => (a === b ? 0 : a < b ? -1 : 1))
      .map(([dimensionKey, list]) => {
        const values = new Map(list.map((row) => [row.date, row.value]));
        return {
          dimensionKey,
          dimensions: list[0]?.dimensions ?? this.dimensionsOf(dimensionKey),
          primary: dimensionKey === (platformKey ?? ''),
          value: this.aggregate(aggregation, days, values),
          previousValue: this.aggregate(aggregation, previousDays, values),
          points: days.map((date) => ({ date, value: values.get(date) ?? 0 })),
        };
      });
    return { metric, aggregation, platformApplied, series };
  }

  /** Average and last only look at days that have an aggregate, so a day not yet computed does not read as 0. */
  private aggregate(aggregation: MetricAggregation, days: string[], values: Map<string, number>): number {
    const present = days.filter((date) => values.has(date)).map((date) => values.get(date)!);
    if (!present.length) return 0;
    if (aggregation === MetricAggregation.LAST) return present[present.length - 1]!;
    const sum = present.reduce((total, value) => total + value, 0);
    return aggregation === MetricAggregation.AVERAGE ? sum / present.length : sum;
  }

  private dimensionsOf(dimensionKey: string): MetricDimensions {
    if (!dimensionKey) return {};
    return Object.fromEntries(dimensionKey.split('|').map((pair) => pair.split(':') as [string, string]));
  }
}
