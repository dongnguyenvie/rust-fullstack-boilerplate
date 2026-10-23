import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';
import { addCalendarDays, dateOnlyToDate, dayjs, todayInTimeZone, AdminMetric } from '@repo/core';
import { Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { jobId } from '@queue/core';
import { METRICS_JOBS, METRICS_QUEUE, type MetricsJob } from '../jobs/metrics.jobs';
import {
  METRICS_BACKFILL,
  METRICS_DAILY_SCHEDULE,
  METRICS_TIME_ZONE,
  SNAPSHOT_METRICS,
  dimensionKeyOf,
  type MetricDimensions,
} from '../admin-metrics.constants';

interface MetricRow {
  metric: AdminMetric;
  dimensions: MetricDimensions;
  value: number;
}

/** Bounds of one business day as ISO instants (ADM-40). */
interface DayBounds {
  start: string;
  end: string;
}

/**
 * Writes the `daily_metrics` rows of the admin dashboard (ADM-40..43). Everything is
 * read straight from the domain tables with SQL: demo members are left out, and
 * `users` / `sessions` timestamps are UTC without a zone, hence the `AT TIME ZONE 'UTC'`.
 */
@Injectable()
export class AdminMetricsAggregationService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdminMetricsAggregationService.name);

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(METRICS_QUEUE) private readonly queue: Queue<MetricsJob>,
  ) {}

  /** ADM-41 schedule and ADM-42 first backfill. A Redis outage must not stop the API from starting. */
  async onApplicationBootstrap() {
    try {
      await this.queue.upsertJobScheduler(
        METRICS_DAILY_SCHEDULE.id,
        { pattern: METRICS_DAILY_SCHEDULE.pattern, tz: METRICS_TIME_ZONE },
        { name: METRICS_JOBS.daily, data: {} },
      );
      if ((await this.prisma.dailyMetric.count()) === 0) {
        await this.queue.add(
          METRICS_JOBS.backfill,
          { days: METRICS_BACKFILL.days },
          { jobId: jobId(METRICS_JOBS.backfill, 'once') },
        );
      }
    } catch (error) {
      this.logger.warn(`Could not schedule the metrics job: ${(error as Error)?.message ?? error}`);
    }
  }

  /** ADM-41: the day that just ended (snapshots included) and a rewrite of the day before. */
  async runDaily(now: Date = new Date()) {
    const yesterday = addCalendarDays(todayInTimeZone(METRICS_TIME_ZONE, now), -1);
    await this.compute(yesterday, true);
    await this.compute(addCalendarDays(yesterday, -1), false);
  }

  /** ADM-42: event metrics for the last `days` days; snapshots only for yesterday. */
  async backfill(days: number, now: Date = new Date()) {
    const yesterday = addCalendarDays(todayInTimeZone(METRICS_TIME_ZONE, now), -1);
    for (let back = days - 1; back >= 0; back--) {
      await this.compute(addCalendarDays(yesterday, -back), back === 0);
    }
  }

  /** Recomputes one business day and replaces its rows, so a rerun never duplicates. */
  async compute(date: string, withSnapshots: boolean) {
    const day = this.bounds(date);
    const rows: MetricRow[] = [
      ...(withSnapshots ? await this.activeUsers(date, day) : []),
      ...(await this.signUps(day)),
      ...(await this.simpleCounts(day)),
      ...(await this.swipes(day)),
      ...(await this.firstMessages(day)),
      ...(await this.activeSubscriptions(day)),
      ...(await this.revenue(date, day)),
    ];
    // Every metric this run measures, so a dimension (or revenue currency) gone since the last run is removed too.
    const metrics = Object.values(AdminMetric).filter(
      (metric) => withSnapshots || !SNAPSHOT_METRICS.includes(metric),
    );
    const stored = dateOnlyToDate(date);

    await this.prisma.$transaction([
      this.prisma.dailyMetric.deleteMany({ where: { date: stored, metric: { in: metrics } } }),
      this.prisma.dailyMetric.createMany({
        data: rows.map((row) => ({
          date: stored,
          metric: row.metric,
          dimensionKey: dimensionKeyOf(row.dimensions),
          dimensions: row.dimensions,
          value: row.value,
        })),
      }),
    ]);
    this.logger.log(`Metrics for ${date}: ${rows.length} rows${withSnapshots ? ' (with snapshots)' : ''}.`);
  }

  private bounds(date: string): DayBounds {
    const start = dayjs.tz(date, METRICS_TIME_ZONE);
    return { start: start.toISOString(), end: start.add(1, 'day').toISOString() };
  }

  /** DAU / WAU / MAU from `lastActiveAt` read now (ADM-42), DAU per platform from sessions used that day. */
  private async activeUsers(date: string, day: DayBounds): Promise<MetricRow[]> {
    const weekStart = this.bounds(addCalendarDays(date, -6)).start;
    const monthStart = this.bounds(addCalendarDays(date, -29)).start;
    const [counts] = await this.prisma.$queryRaw<Array<{ dau: number; wau: number; mau: number }>>(Prisma.sql`
      SELECT
        count(*) FILTER (WHERE last_active_at >= (${day.start}::timestamptz AT TIME ZONE 'UTC'))::int AS dau,
        count(*) FILTER (WHERE last_active_at >= (${weekStart}::timestamptz AT TIME ZONE 'UTC'))::int AS wau,
        count(*)::int AS mau
      FROM users
      WHERE NOT is_demo AND last_active_at >= (${monthStart}::timestamptz AT TIME ZONE 'UTC')`);
    const platforms = await this.prisma.$queryRaw<Array<{ platform: string; value: number }>>(Prisma.sql`
      SELECT s.platform, count(DISTINCT s.user_id)::int AS value
      FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE NOT u.is_demo AND s.last_used_at >= (${day.start}::timestamptz AT TIME ZONE 'UTC')
      GROUP BY s.platform`);
    return [
      { metric: AdminMetric.DAU, dimensions: {}, value: counts?.dau ?? 0 },
      { metric: AdminMetric.WAU, dimensions: {}, value: counts?.wau ?? 0 },
      { metric: AdminMetric.MAU, dimensions: {}, value: counts?.mau ?? 0 },
      ...platforms.map((row) => ({
        metric: AdminMetric.DAU,
        dimensions: { platform: row.platform },
        value: row.value,
      })),
    ];
  }

  /** Sign-ups by the platform of the member's first session; members without one only count in the total. */
  private async signUps(day: DayBounds): Promise<MetricRow[]> {
    const rows = await this.prisma.$queryRaw<Array<{ platform: string | null; value: number }>>(Prisma.sql`
      SELECT first.platform, count(*)::int AS value
      FROM users u
      LEFT JOIN LATERAL (
        SELECT platform FROM sessions WHERE user_id = u.id ORDER BY created_at LIMIT 1
      ) first ON true
      WHERE NOT u.is_demo
        AND u.created_at >= (${day.start}::timestamptz AT TIME ZONE 'UTC')
        AND u.created_at < (${day.end}::timestamptz AT TIME ZONE 'UTC')
      GROUP BY first.platform`);
    return [
      { metric: AdminMetric.SIGN_UPS, dimensions: {}, value: rows.reduce((sum, row) => sum + row.value, 0) },
      ...rows
        .filter((row) => row.platform !== null)
        .map((row) => ({
          metric: AdminMetric.SIGN_UPS,
          dimensions: { platform: row.platform! },
          value: row.value,
        })),
    ];
  }

  private async simpleCounts(day: DayBounds): Promise<MetricRow[]> {
    const [counts] = await this.prisma.$queryRaw<
      Array<{ onboarding: number; matches: number; messages: number; reports: number; bans: number }>
    >(Prisma.sql`
      SELECT
        (SELECT count(*)::int FROM users
          WHERE NOT is_demo
            AND onboarding_completed_at >= (${day.start}::timestamptz AT TIME ZONE 'UTC')
            AND onboarding_completed_at < (${day.end}::timestamptz AT TIME ZONE 'UTC')) AS onboarding,
        (SELECT count(*)::int FROM matches m
          WHERE m.created_at >= ${day.start}::timestamptz AND m.created_at < ${day.end}::timestamptz
            AND NOT EXISTS (SELECT 1 FROM users d WHERE d.id IN (m.user_low_id, m.user_high_id) AND d.is_demo)) AS matches,
        (SELECT count(*)::int FROM messages m
          WHERE m.created_at >= ${day.start}::timestamptz AND m.created_at < ${day.end}::timestamptz
            AND NOT EXISTS (SELECT 1 FROM users d WHERE d.id = m.sender_id AND d.is_demo)) AS messages,
        (SELECT count(*)::int FROM reports r
          WHERE r.created_at >= ${day.start}::timestamptz AND r.created_at < ${day.end}::timestamptz
            AND NOT EXISTS (SELECT 1 FROM users d WHERE d.id = r.reporter_id AND d.is_demo)) AS reports,
        (SELECT count(*)::int FROM moderation_actions a
          WHERE a.type = 'BAN' AND a.created_at >= ${day.start}::timestamptz AND a.created_at < ${day.end}::timestamptz
            AND NOT EXISTS (SELECT 1 FROM users d WHERE d.id = a.user_id AND d.is_demo)) AS bans`);
    return [
      { metric: AdminMetric.ONBOARDING_COMPLETIONS, dimensions: {}, value: counts?.onboarding ?? 0 },
      { metric: AdminMetric.MATCHES, dimensions: {}, value: counts?.matches ?? 0 },
      { metric: AdminMetric.MESSAGES, dimensions: {}, value: counts?.messages ?? 0 },
      { metric: AdminMetric.REPORTS, dimensions: {}, value: counts?.reports ?? 0 },
      { metric: AdminMetric.BANS, dimensions: {}, value: counts?.bans ?? 0 },
    ];
  }

  private async swipes(day: DayBounds): Promise<MetricRow[]> {
    const rows = await this.prisma.$queryRaw<Array<{ action: string; value: number }>>(Prisma.sql`
      SELECT s.action, count(*)::int AS value
      FROM swipes s
      WHERE s.created_at >= ${day.start}::timestamptz AND s.created_at < ${day.end}::timestamptz
        AND NOT EXISTS (SELECT 1 FROM users d WHERE d.id = s.swiper_id AND d.is_demo)
      GROUP BY s.action`);
    return [
      { metric: AdminMetric.SWIPES, dimensions: {}, value: rows.reduce((sum, row) => sum + row.value, 0) },
      ...rows.map((row) => ({
        metric: AdminMetric.SWIPES,
        dimensions: { action: row.action },
        value: row.value,
      })),
    ];
  }

  /** Conversations with a message that day and none before it. */
  private async firstMessages(day: DayBounds): Promise<MetricRow[]> {
    const [row] = await this.prisma.$queryRaw<Array<{ value: number }>>(Prisma.sql`
      SELECT count(*)::int AS value
      FROM (
        SELECT DISTINCT m.conversation_id FROM messages m
        WHERE m.created_at >= ${day.start}::timestamptz AND m.created_at < ${day.end}::timestamptz
          AND NOT EXISTS (SELECT 1 FROM users d WHERE d.id = m.sender_id AND d.is_demo)
      ) today
      WHERE NOT EXISTS (
        SELECT 1 FROM messages earlier
        WHERE earlier.conversation_id = today.conversation_id AND earlier.created_at < ${day.start}::timestamptz
      )`);
    return [{ metric: AdminMetric.FIRST_MESSAGES, dimensions: {}, value: row?.value ?? 0 }];
  }

  /** Members covered at the end of the day, once each on their highest plan (SUB-4). */
  private async activeSubscriptions(day: DayBounds): Promise<MetricRow[]> {
    const rows = await this.prisma.$queryRaw<Array<{ plan: string; value: number }>>(Prisma.sql`
      SELECT plan, count(*)::int AS value
      FROM (
        SELECT DISTINCT ON (e.user_id) e.user_id, e.plan
        FROM entitlements e
        WHERE e.status <> 'REVOKED' AND e.starts_at < ${day.end}::timestamptz AND e.expires_at >= ${day.end}::timestamptz
          AND NOT EXISTS (SELECT 1 FROM users d WHERE d.id = e.user_id AND d.is_demo)
        ORDER BY e.user_id, CASE e.plan WHEN 'GOLD' THEN 2 WHEN 'PLUS' THEN 1 ELSE 0 END DESC
      ) best
      GROUP BY plan`);
    return [
      {
        metric: AdminMetric.ACTIVE_SUBSCRIPTIONS,
        dimensions: {},
        value: rows.reduce((sum, row) => sum + row.value, 0),
      },
      ...rows.map((row) => ({
        metric: AdminMetric.ACTIVE_SUBSCRIPTIONS,
        dimensions: { plan: row.plan },
        value: row.value,
      })),
    ];
  }

  /**
   * Gross revenue estimate per store and currency (admin.md metrics table): App Store `price` is in
   * milliunits; Play's `recurringPrice` is `units` + `nanos`. No total row: currencies never add up.
   */
  private async revenue(date: string, day: DayBounds): Promise<MetricRow[]> {
    const rows = await this.prisma.$queryRaw<
      Array<{ store: string; currency: string | null; value: string | null; count: number }>
    >(Prisma.sql`
      SELECT store, currency, sum(amount)::text AS value, count(*)::int AS count
      FROM (
        SELECT t.store,
          CASE WHEN t.store = 'APP_STORE' THEN t.payload->'transaction'->>'currency'
               ELSE t.payload->'purchase'->'lineItems'->0->'autoRenewingPlan'->'recurringPrice'->>'currencyCode' END AS currency,
          CASE WHEN t.store = 'APP_STORE' THEN (t.payload->'transaction'->>'price')::numeric / 1000
               ELSE (t.payload->'purchase'->'lineItems'->0->'autoRenewingPlan'->'recurringPrice'->>'units')::numeric
                  + coalesce((t.payload->'purchase'->'lineItems'->0->'autoRenewingPlan'->'recurringPrice'->>'nanos')::numeric, 0) / 1000000000
          END AS amount
        FROM store_transactions t
        WHERE t.environment = 'PRODUCTION' AND t.status <> 'REVOKED'
          AND t.purchased_at >= ${day.start}::timestamptz AND t.purchased_at < ${day.end}::timestamptz
          AND NOT EXISTS (SELECT 1 FROM users d WHERE d.id = t.user_id AND d.is_demo)
      ) priced
      GROUP BY store, currency, amount IS NULL`);
    const unpriced = rows
      .filter((row) => row.currency === null || row.value === null)
      .reduce((sum, row) => sum + row.count, 0);
    if (unpriced)
      this.logger.warn(`Revenue for ${date}: ${unpriced} transactions without a price were skipped.`);
    return rows
      .filter((row) => row.currency !== null && row.value !== null)
      .map((row) => ({
        metric: AdminMetric.REVENUE,
        dimensions: { store: row.store, currency: row.currency! },
        value: Number(row.value),
      }));
  }
}
