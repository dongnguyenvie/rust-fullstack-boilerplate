import { InjectQueue } from '@nestjs/bullmq';
import { Inject, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Queue } from 'bullmq';
import {
  PaidFeature,
  MemberStatus,
  TOP_PICKS,
  addCalendarDays,
  dayjs,
  todayInTimeZone,
  DAY_MS,
  HOUR_MS,
} from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { DISCOVERY_JOBS, DISCOVERY_QUEUE, type DiscoveryJob } from '../jobs/discovery.jobs';
import { LikesBlurService } from '@modules/matches/services/likes-blur.service';
import { PhotosService } from '@modules/photos';
import { ENTITLEMENT_SERVICE, type EntitlementService } from '@modules/subscriptions/entitlements';
import { USER_EVENTS, type UserLifecycleEvent } from '@modules/users/users.events';
import { ProfilesService } from '@modules/profiles/profiles.service';
import { PASSPORT_PLANS } from '@modules/users/passport';
import { topPicksQuery, type TopPickRow } from '../deck.query';
import {
  MIN_APPROVED_PHOTOS,
  TOP_PICKS_ACTIVE_DAYS,
  TOP_PICKS_BATCH_SIZE,
  TOP_PICKS_EMPTY_TTL_S,
  TOP_PICKS_SCHEDULE_ID,
  topPicksEmptyKey,
} from '../discovery.constants';
import { DiscoveryExclusions } from '../providers/discovery-exclusion.provider';
import { DiscoveryService } from '../discovery.service';
import type { DeckCard } from '../dtos/deck.dto';
import type { TopPicksOutput } from '../dtos/top-picks.output';

/**
 * Top Picks (DIS-120..126): a daily set per member, scored in the database over
 * the same candidates as the deck at rung 0. The daily job fans out into batches
 * on the `discovery` queue (worker in `@queue/discovery`); a viewer with no live
 * set gets one on demand.
 */
@Injectable()
export class TopPicksService implements OnApplicationBootstrap {
  private readonly logger = new Logger(TopPicksService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly discovery: DiscoveryService,
    private readonly exclusions: DiscoveryExclusions,
    private readonly profiles: ProfilesService,
    private readonly photos: PhotosService,
    private readonly blur: LikesBlurService,
    @Inject(ENTITLEMENT_SERVICE) private readonly entitlements: EntitlementService,
    @InjectQueue(DISCOVERY_QUEUE) private readonly queue: Queue<DiscoveryJob>,
  ) {}

  /** DIS-120: the daily run. A Redis outage must not stop the API from starting. */
  async onApplicationBootstrap() {
    try {
      await this.queue.upsertJobScheduler(
        TOP_PICKS_SCHEDULE_ID,
        { pattern: `0 ${TOP_PICKS.refreshHour} * * *`, tz: TOP_PICKS.timeZone },
        { name: DISCOVERY_JOBS.topPicks, data: {} },
      );
    } catch (error) {
      this.logger.warn(`Could not schedule the Top Picks job: ${(error as Error)?.message ?? error}`);
    }
  }

  /** DIS-120: one batch job per `TOP_PICKS_BATCH_SIZE` recently active members. */
  async runDaily(): Promise<number> {
    const since = new Date(Date.now() - TOP_PICKS_ACTIVE_DAYS * DAY_MS);
    let after: string | undefined;
    let total = 0;
    for (;;) {
      const rows = await this.prisma.user.findMany({
        where: {
          status: MemberStatus.ACTIVE,
          deletedAt: null,
          onboardingCompletedAt: { not: null },
          lat: { not: null },
          lastActiveAt: { gte: since },
          ...(after ? { id: { gt: after } } : {}),
        },
        select: { id: true },
        orderBy: { id: 'asc' },
        take: TOP_PICKS_BATCH_SIZE,
      });
      if (!rows.length) break;
      const viewerIds = rows.map((r) => r.id);
      await this.queue.add(DISCOVERY_JOBS.topPicksBatch, { viewerIds });
      total += viewerIds.length;
      after = viewerIds[viewerIds.length - 1];
      if (rows.length < TOP_PICKS_BATCH_SIZE) break;
    }
    // Sets nobody will read again; live sets are replaced per viewer.
    await this.prisma.topPick.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    return total;
  }

  async runBatch(viewerIds: string[]): Promise<number> {
    let made = 0;
    for (const viewerId of viewerIds) {
      try {
        made += (await this.compute(viewerId)) ? 1 : 0;
      } catch (error) {
        // Onboarding, no location or one bad row must not fail the whole batch.
        this.logger.warn(`Top Picks for ${viewerId} skipped: ${(error as Error).message}`);
      }
    }
    return made;
  }

  /** DIS-121, DIS-122: replace the viewer's set. Returns how many picks were stored. */
  async compute(viewerId: string, now: Date = new Date()): Promise<number> {
    const context = await this.discovery.viewerContext(viewerId);
    if (!context) {
      await this.prisma.topPick.deleteMany({ where: { viewerId } });
      return 0;
    }
    const [excluded, likedYou] = await Promise.all([
      this.exclusions.excludedUserIds(viewerId),
      this.exclusions.likedViewerIds(viewerId),
    ]);
    const rows = await this.prisma.$queryRaw<TopPickRow[]>(
      topPicksQuery({
        viewer: context.viewer,
        filters: context.filters,
        excludeIds: [...new Set([...excluded, ...likedYou])],
        passportPlans: PASSPORT_PLANS,
        viewerInterests: context.interests,
        viewerLookingFor: context.lookingFor,
        day: todayInTimeZone(TOP_PICKS.timeZone, now),
        limit: TOP_PICKS.dailySize,
      }),
    );
    const expiresAt = new Date(now.getTime() + TOP_PICKS.ttlHours * HOUR_MS);
    await this.prisma.$transaction([
      this.prisma.topPick.deleteMany({ where: { viewerId } }),
      this.prisma.topPick.createMany({
        data: rows.map((r, i) => ({
          viewerId,
          candidateId: r.id,
          rank: i + 1,
          score: Number(r.score),
          createdAt: now,
          expiresAt,
        })),
      }),
    ]);
    if (!rows.length) await this.markEmpty(viewerId);
    return rows.length;
  }

  /** DIS-123..125: today's set minus everyone who stopped being a candidate. */
  async topPicks(viewerId: string, now: Date = new Date()): Promise<TopPicksOutput> {
    const refreshesAt = nextRefresh(now);
    const context = await this.discovery.viewerContext(viewerId);
    if (!context) return { cards: [], locked: [], total: 0, unlocked: false, refreshesAt, paused: true };

    let picks = await this.livePicks(viewerId, now);
    if (!picks.length && !(await this.isMarkedEmpty(viewerId))) {
      await this.compute(viewerId, now);
      picks = await this.livePicks(viewerId, now);
    }
    const [unlocked, remaining] = await Promise.all([
      this.entitlements.has(viewerId, PaidFeature.TOP_PICKS),
      this.stillCandidates(
        viewerId,
        picks.map((p) => p.candidateId),
      ),
    ]);
    const left = picks.filter((p) => remaining.has(p.candidateId));
    // DIS-124: without TOP_PICKS only the set's first pick is a card, and only while it remains.
    const open = unlocked ? left : left.filter((p) => p.rank === 1);
    const openIds = new Set(open.map((p) => p.candidateId));
    const profiles = await this.profiles.publicProfiles(
      viewerId,
      open.map((p) => p.candidateId),
    );
    const cards: DeckCard[] = [];
    for (const pick of open) {
      const profile = profiles.get(pick.candidateId);
      if (profile) cards.push({ ...profile, superLikedYou: false });
    }
    const hidden = left.filter((p) => !openIds.has(p.candidateId)).map((p) => p.candidateId);
    const photos = await this.photos.visiblePhotos(hidden);
    const locked = await Promise.all(
      hidden.map(async (id) => {
        const main = photos.get(id)?.[0];
        return {
          imageUrl: main
            ? await this.blur.previewUrl(id, {
                id: main.id,
                storageKey: main.storageKey,
                bucket: main.bucket,
              })
            : null,
        };
      }),
    );
    return { cards, locked, total: cards.length + locked.length, unlocked, refreshesAt, paused: false };
  }

  /** ACC-61: the purge removes the member's picks and every pick of them. */
  @OnEvent(USER_EVENTS.purged)
  async onPurged({ userId }: UserLifecycleEvent): Promise<void> {
    try {
      await this.prisma.topPick.deleteMany({
        where: { OR: [{ viewerId: userId }, { candidateId: userId }] },
      });
    } catch (error) {
      this.logger.error(`Top Picks purge for ${userId} failed: ${(error as Error).message}`);
    }
  }

  private livePicks(viewerId: string, now: Date) {
    return this.prisma.topPick.findMany({
      where: { viewerId, expiresAt: { gt: now } },
      orderBy: { rank: 'asc' },
      select: { candidateId: true, rank: true },
    });
  }

  /**
   * DIS-123: still active with enough approved photos, and not swiped, blocked or
   * matched (the deck's exclusions). Filters and distance wait for the next set.
   */
  private async stillCandidates(viewerId: string, ids: string[]): Promise<Set<string>> {
    if (!ids.length) return new Set();
    const [excluded, users, photos] = await Promise.all([
      this.exclusions.excludedUserIds(viewerId),
      this.prisma.user.findMany({
        where: { id: { in: ids }, status: MemberStatus.ACTIVE, deletedAt: null },
        select: { id: true },
      }),
      this.photos.visiblePhotos(ids),
    ]);
    const gone = new Set(excluded);
    return new Set(
      users
        .map((u) => u.id)
        .filter((id) => !gone.has(id) && (photos.get(id)?.length ?? 0) >= MIN_APPROVED_PHOTOS),
    );
  }

  private async markEmpty(viewerId: string) {
    try {
      await this.redis.getClient().set(topPicksEmptyKey(viewerId), '1', 'EX', TOP_PICKS_EMPTY_TTL_S);
    } catch (error) {
      this.logger.warn(`Top Picks empty marker not saved: ${(error as Error).message}`);
    }
  }

  private async isMarkedEmpty(viewerId: string): Promise<boolean> {
    try {
      return (await this.redis.getClient().exists(topPicksEmptyKey(viewerId))) > 0;
    } catch {
      return false;
    }
  }
}

/** DIS-125: the next daily run, `TOP_PICKS.refreshHour` in `TOP_PICKS.timeZone`. */
export function nextRefresh(now: Date): Date {
  const hour = String(TOP_PICKS.refreshHour).padStart(2, '0');
  const today = todayInTimeZone(TOP_PICKS.timeZone, now);
  const at = dayjs.tz(`${today}T${hour}:00:00`, TOP_PICKS.timeZone).toDate();
  return at > now ? at : dayjs.tz(`${addCalendarDays(today, 1)}T${hour}:00:00`, TOP_PICKS.timeZone).toDate();
}
