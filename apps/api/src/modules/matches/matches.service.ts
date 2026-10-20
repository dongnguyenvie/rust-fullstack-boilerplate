import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { PaidFeature, MatchErrorCode } from '@repo/core';
import type { Match, Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { PubSubService } from '@core/graphql/pubsub.service';
import { DiscoveryExclusions } from '@modules/discovery';
import { BLOCK_CHECKER, ProfilesService, type BlockChecker } from '@modules/profiles';
import { PhotosService } from '@modules/photos';
import { ENTITLEMENT_SERVICE, type EntitlementService } from '@modules/subscriptions/entitlements';
import { USER_EVENTS, type UserLifecycleEvent } from '@modules/users/users.events';
import type { PageInfo } from '@shared/dtos/cursor-output.factory';
import { paginate } from '@shared/pagination/paginate';
import { LikePreview, LikesYouProfile, MatchModel } from './dtos/match.dto';
import type { LikesYouOutput } from './dtos/likes-you.output';
import type { MatchesOutput } from './dtos/matches.output';
import { LikesBlurService } from './services/likes-blur.service';
import { decodeLikesCursor, decodeMatchCursor, type LikesCursor, type MatchCursor } from './matches.cursor';
import {
  LIKES_YOU_PAGE_MAX,
  LIKES_YOU_PAGE_SIZE,
  LIKES_YOU_PREVIEW_COUNT,
  MATCH_EXPIRY,
  MATCHES_PAGE_MAX,
  MATCHES_PAGE_SIZE,
  MatchEndedReason,
  UNSEEN_MATCHES_MAX,
} from './matches.constants';
import {
  MATCH_EVENTS,
  MATCH_TOPICS,
  type MatchCreatedEvent,
  type MatchUnmatchedEvent,
} from './matches.events';
import { MatchError } from './matches.errors';

type Tx = Prisma.TransactionClient;

/** What `createIfMutual` found: the match, and whether this call made it. */
export interface MatchCreation {
  match: Match;
  created: boolean;
  secondSwiperId: string;
  firstSwiperId: string;
}

/** The pair in storage order (MAT-2). */
export function orderedPair(a: string, b: string): { low: string; high: string } {
  return a < b ? { low: a, high: b } : { low: b, high: a };
}

/** MAT-12: the viewer's own seen timestamp is still empty. */
function isNewFor(viewerId: string, match: Match): boolean {
  return (match.userLowId === viewerId ? match.seenByLowAt : match.seenByHighAt) === null;
}

/** MAT-64: one extend per match, before it is due. */
export function canExtend(match: Match, now = new Date()): boolean {
  return !match.unmatchedAt && !match.extendedAt && !!match.expiresAt && match.expiresAt > now;
}

/** Upper bound on one member's likes-you read; the count shown stops at 99+ anyway. */
const LIKERS_CAP = 1000;

interface LikerRow {
  swiper_id: string;
  is_super: boolean;
  is_priority: boolean;
  liked_at: Date;
}

/** SUB-39: super likes, then Platinum likes, then the rest. */
const likeRank = (r: LikerRow): number => (r.is_super ? 2 : r.is_priority ? 1 : 0);

/** The blurred likes-you view is one page. */
const NO_PAGES: PageInfo = { hasNextPage: false, hasPreviousPage: false, startCursor: null, endCursor: null };

/**
 * Matches (MAT-1..34). Creation is called by `swipes` inside the swipe
 * transaction; everything that must happen after commit is `announce`.
 */
@Injectable()
export class MatchesService implements OnModuleInit {
  private readonly logger = new Logger(MatchesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
    private readonly pubsub: PubSubService,
    private readonly profiles: ProfilesService,
    private readonly photos: PhotosService,
    private readonly blur: LikesBlurService,
    private readonly exclusions: DiscoveryExclusions,
    @Inject(BLOCK_CHECKER) private readonly blocks: BlockChecker,
    @Inject(ENTITLEMENT_SERVICE) private readonly entitlements: EntitlementService,
  ) {}

  onModuleInit() {
    // DIS-3: matched members, including ended matches (MAT-6), never come back in the deck.
    this.exclusions.register({
      excludedUserIds: async (viewerId) => {
        const rows = await this.prisma.match.findMany({
          where: { OR: [{ userLowId: viewerId }, { userHighId: viewerId }] },
          select: { userLowId: true, userHighId: true },
        });
        return rows.map((r) => (r.userLowId === viewerId ? r.userHighId : r.userLowId));
      },
    });
  }

  // ---- creation ----------------------------------------------------------

  /**
   * Called inside the swipe transaction after the swipe `swiperId → targetId`
   * (like or super like) is stored. Returns null when there is no reverse like,
   * the pair is blocked, or the pair's match already ended (MAT-6).
   *
   * The pair advisory lock serialises two simultaneous mutual likes, and the
   * insert is `ON CONFLICT DO NOTHING` followed by a select, so exactly one row
   * exists and both swipers get the same id (MAT-3, P5.3). A reverse like that
   * commits after the lock is taken is seen on the next statement because the
   * lock is held until the swipe transaction ends.
   */
  async createIfMutual(
    tx: Tx,
    swiperId: string,
    targetId: string,
    superLikeNow: boolean,
  ): Promise<MatchCreation | null> {
    const { low, high } = orderedPair(swiperId, targetId);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`match:${low}:${high}`}, 0))`;

    const reverse = await tx.$queryRaw<{ is_super: boolean }[]>`
      SELECT (action = 'SUPER_LIKE') AS is_super
      FROM swipes
      WHERE swiper_id = ${targetId}::uuid AND target_id = ${swiperId}::uuid AND action IN ('LIKE', 'SUPER_LIKE')
      LIMIT 1`;
    if (!reverse.length) return null;
    if ((await this.blocks.blockedAmong(swiperId, [targetId])).has(targetId)) return null;

    const isSuper = superLikeNow || reverse[0]!.is_super;
    const inserted = await tx.$queryRaw<Match[]>`
      INSERT INTO matches (id, user_low_id, user_high_id, is_super_like, seen_by_low_at, seen_by_high_at, expires_at)
      VALUES (
        gen_random_uuid(), ${low}::uuid, ${high}::uuid, ${isSuper},
        CASE WHEN ${low}::uuid = ${swiperId}::uuid THEN now() END,
        CASE WHEN ${high}::uuid = ${swiperId}::uuid THEN now() END,
        now() + ${MATCH_EXPIRY.windowMs} * interval '1 millisecond'
      )
      ON CONFLICT (user_low_id, user_high_id) DO NOTHING
      RETURNING id, user_low_id AS "userLowId", user_high_id AS "userHighId", created_at AS "createdAt",
        is_super_like AS "isSuperLike", unmatched_at AS "unmatchedAt", unmatched_by_id AS "unmatchedById",
        ended_reason AS "endedReason",
        seen_by_low_at AS "seenByLowAt", seen_by_high_at AS "seenByHighAt",
        expires_at AS "expiresAt", extended_at AS "extendedAt", extended_by_id AS "extendedById"`;
    const created = inserted.length > 0;
    const match = created
      ? inserted[0]!
      : await tx.match.findUnique({ where: { userLowId_userHighId: { userLowId: low, userHighId: high } } });
    if (!match || match.unmatchedAt) return null;
    return { match, created, secondSwiperId: swiperId, firstSwiperId: targetId };
  }

  /**
   * After the swipe transaction committed (MAT-5): the `match.created` event once
   * per match, and the realtime event to the member who liked first. The second
   * swiper gets the match in the swipe response instead.
   */
  async announce(creation: MatchCreation | null): Promise<void> {
    if (!creation?.created) return;
    const { match, firstSwiperId, secondSwiperId } = creation;
    const event: MatchCreatedEvent = {
      matchId: match.id,
      userLowId: match.userLowId,
      userHighId: match.userHighId,
      firstSwiperId,
      secondSwiperId,
      isSuperLike: match.isSuperLike,
      createdAt: match.createdAt,
      expiresAt: match.expiresAt,
    };
    this.events.emit(MATCH_EVENTS.created, event);
    const payload = await this.toOutput(firstSwiperId, match);
    if (payload)
      await this.pubsub.publish(MATCH_TOPICS.created, { recipientId: firstSwiperId, match: payload });
  }

  // ---- reads -------------------------------------------------------------

  /** MAT-10 payload for `viewerId`; null when the other member is not visible to them. */
  async toOutput(viewerId: string, match: Match): Promise<MatchModel | null> {
    return (await this.toOutputs(viewerId, [match]))[0] ?? null;
  }

  private async toOutputs(viewerId: string, rows: Match[]): Promise<MatchModel[]> {
    const otherOf = (m: Match) => (m.userLowId === viewerId ? m.userHighId : m.userLowId);
    const profiles = await this.profiles.publicProfiles(viewerId, rows.map(otherOf));
    const items: MatchModel[] = [];
    for (const m of rows) {
      const other = profiles.get(otherOf(m));
      if (other) {
        items.push({
          id: m.id,
          other,
          createdAt: m.createdAt,
          isSuperLike: m.isSuperLike,
          isNew: isNewFor(viewerId, m),
          expiresAt: m.expiresAt,
          canExtend: canExtend(m),
        });
      }
    }
    return items;
  }

  /** A match the viewer is in and that is still active, or `NOT_FOUND` (P3.4). */
  async activeMatch(viewerId: string, matchId: string): Promise<Match> {
    const match = await this.prisma.match.findFirst({
      where: { id: matchId, unmatchedAt: null, OR: [{ userLowId: viewerId }, { userHighId: viewerId }] },
    });
    if (!match) throw new MatchError(MatchErrorCode.NOT_FOUND);
    return match;
  }

  async matchOutput(viewerId: string, matchId: string): Promise<MatchModel> {
    const output = await this.toOutput(viewerId, await this.activeMatch(viewerId, matchId));
    if (!output) throw new MatchError(MatchErrorCode.NOT_FOUND);
    return output;
  }

  /** MAT-12: unseen active matches, newest first; the client replays the first 3 on app open. */
  async unseen(viewerId: string, first = UNSEEN_MATCHES_MAX): Promise<MatchModel[]> {
    const size = Math.min(Math.max(Math.trunc(first) || UNSEEN_MATCHES_MAX, 1), UNSEEN_MATCHES_MAX);
    const rows = await this.prisma.match.findMany({
      where: {
        unmatchedAt: null,
        OR: [
          { userLowId: viewerId, seenByLowAt: null },
          { userHighId: viewerId, seenByHighAt: null },
        ],
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: size,
    });
    return this.toOutputs(viewerId, rows);
  }

  /** MAT-12: idempotent; the first call sets the viewer's timestamp, later calls keep it. */
  async markSeen(viewerId: string, matchId: string): Promise<boolean> {
    const match = await this.activeMatch(viewerId, matchId);
    const isLow = match.userLowId === viewerId;
    await this.prisma.match.updateMany({
      where: { id: match.id, ...(isLow ? { seenByLowAt: null } : { seenByHighAt: null }) },
      data: isLow ? { seenByLowAt: new Date() } : { seenByHighAt: new Date() },
    });
    return true;
  }

  /** MAT-20..24: active matches, newest first, 30 per page. Suspended or blocked members drop out (MAT-23, MAT-24). */
  async list(viewerId: string, first = MATCHES_PAGE_SIZE, after?: string | null): Promise<MatchesOutput> {
    const size = Math.min(Math.max(Math.trunc(first) || MATCHES_PAGE_SIZE, 1), MATCHES_PAGE_MAX);
    const cursor = decodeMatchCursor(after);
    const rows = await this.prisma.match.findMany({
      where: {
        unmatchedAt: null,
        OR: [{ userLowId: viewerId }, { userHighId: viewerId }],
        ...(cursor
          ? {
              AND: [
                {
                  OR: [
                    { createdAt: { lt: cursor.createdAt } },
                    { createdAt: cursor.createdAt, id: { lt: cursor.id } },
                  ],
                },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: size + 1,
    });
    const { data, pageInfo } = paginate(rows, {
      first: size,
      after,
      cursorOf: (m): MatchCursor => ({ t: m.createdAt.toISOString(), id: m.id }),
    });
    return { data: await this.toOutputs(viewerId, data), pageInfo };
  }

  // ---- likes you ---------------------------------------------------------

  /** Members who liked the viewer, still unswiped, active, not blocked, not matched (MAT-25), super likes first then newest. */
  private likers(viewerId: string): Promise<LikerRow[]> {
    return this.prisma.$queryRaw<LikerRow[]>`
      SELECT s.swiper_id, (s.action = 'SUPER_LIKE') AS is_super, s.is_priority, s.created_at AS liked_at
      FROM swipes s
      JOIN users u ON u.id = s.swiper_id AND u.status = 'ACTIVE' AND u.deleted_at IS NULL
      WHERE s.target_id = ${viewerId}::uuid
        AND s.action IN ('LIKE', 'SUPER_LIKE')
        AND NOT EXISTS (SELECT 1 FROM swipes mine WHERE mine.swiper_id = ${viewerId}::uuid AND mine.target_id = s.swiper_id)
        AND NOT EXISTS (
          SELECT 1 FROM matches m
          WHERE m.user_low_id = LEAST(s.swiper_id, ${viewerId}::uuid) AND m.user_high_id = GREATEST(s.swiper_id, ${viewerId}::uuid)
        )
      ORDER BY (s.action = 'SUPER_LIKE') DESC, s.is_priority DESC, s.created_at DESC, s.swiper_id DESC
      LIMIT ${LIKERS_CAP}`;
  }

  /**
   * MAT-25..28. Free members get the count and up to 10 blurred tiles with no
   * identity; members with `LIKES_YOU` get real public profiles, paged.
   */
  async likesYou(
    viewerId: string,
    first = LIKES_YOU_PAGE_SIZE,
    after?: string | null,
  ): Promise<LikesYouOutput> {
    const unlocked = await this.entitlements.has(viewerId, PaidFeature.LIKES_YOU);
    const all = await this.likers(viewerId);
    const blocked = await this.blocks.blockedAmong(
      viewerId,
      all.map((r) => r.swiper_id),
    );
    const rows = all.filter((r) => !blocked.has(r.swiper_id));

    if (!unlocked) {
      const tiles = rows.slice(0, LIKES_YOU_PREVIEW_COUNT);
      const photos = await this.photos.visiblePhotos(tiles.map((r) => r.swiper_id));
      const previews: LikePreview[] = await Promise.all(
        tiles.map(async (r) => {
          const main = photos.get(r.swiper_id)?.[0];
          return {
            imageUrl: main
              ? await this.blur.previewUrl(r.swiper_id, {
                  id: main.id,
                  storageKey: main.storageKey,
                  bucket: main.bucket,
                })
              : null,
          };
        }),
      );
      return { count: rows.length, previews, profiles: [], pageInfo: NO_PAGES, unlocked: false };
    }

    const size = Math.min(Math.max(Math.trunc(first) || LIKES_YOU_PAGE_SIZE, 1), LIKES_YOU_PAGE_MAX);
    const cursor = decodeLikesCursor(after);
    const start = cursor
      ? rows.findIndex(
          (r) =>
            cursor.rank > likeRank(r) ||
            (cursor.rank === likeRank(r) &&
              (r.liked_at < cursor.likedAt ||
                (r.liked_at.getTime() === cursor.likedAt.getTime() && r.swiper_id < cursor.id))),
        )
      : 0;
    const { data: slice, pageInfo } = paginate(start < 0 ? [] : rows.slice(start, start + size + 1), {
      first: size,
      after,
      cursorOf: (r): LikesCursor => ({ s: likeRank(r), t: r.liked_at.toISOString(), id: r.swiper_id }),
    });
    const profiles = await this.profiles.publicProfiles(
      viewerId,
      slice.map((r) => r.swiper_id),
    );
    const items: LikesYouProfile[] = [];
    for (const r of slice) {
      const profile = profiles.get(r.swiper_id);
      if (profile) items.push({ profile, isSuperLike: r.is_super, likedAt: r.liked_at });
    }
    return { count: rows.length, previews: [], profiles: items, pageInfo, unlocked: true };
  }

  // ---- ending ------------------------------------------------------------

  /** MAT-30..32: silent unmatch. Either member; the match disappears for both and cannot be undone. */
  async unmatch(viewerId: string, matchId: string): Promise<boolean> {
    const match = await this.activeMatch(viewerId, matchId);
    return this.end(match, MatchEndedReason.UNMATCH, viewerId);
  }

  /** MAT-33: block, deletion and ban end every active match of the member with the same steps. */
  async endAllFor(userId: string, reason: MatchEndedReason, endedBy: string | null = null): Promise<number> {
    const matches = await this.prisma.match.findMany({
      where: { unmatchedAt: null, OR: [{ userLowId: userId }, { userHighId: userId }] },
    });
    let ended = 0;
    for (const match of matches) if (await this.end(match, reason, endedBy)) ended += 1;
    return ended;
  }

  /** SAF-4: ends the pair's active match, if any (block, report). Same steps and events as an unmatch. */
  async endBetween(a: string, b: string, reason: MatchEndedReason, endedBy: string | null): Promise<boolean> {
    const { low, high } = orderedPair(a, b);
    const match = await this.prisma.match.findFirst({
      where: { userLowId: low, userHighId: high, unmatchedAt: null },
    });
    return match ? this.end(match, reason, endedBy) : false;
  }

  /**
   * Conditional on still being active, so two racing unmatches emit one event.
   * `guard` narrows it further (the expiry passes "still due", MAT-62).
   */
  async end(
    match: Match,
    reason: MatchEndedReason,
    endedBy: string | null,
    guard: Prisma.MatchWhereInput = {},
  ): Promise<boolean> {
    const result = await this.prisma.match.updateMany({
      where: { ...guard, id: match.id, unmatchedAt: null },
      data: { unmatchedAt: new Date(), unmatchedById: endedBy, endedReason: reason },
    });
    if (!result.count) return false;
    const event: MatchUnmatchedEvent = {
      matchId: match.id,
      userLowId: match.userLowId,
      userHighId: match.userHighId,
      endedBy,
      reason,
    };
    this.events.emit(MATCH_EVENTS.unmatched, event);
    // Both members' open apps drop it; the event names neither reason nor actor (MAT-31).
    await Promise.all(
      [match.userLowId, match.userHighId].map((recipientId) =>
        this.pubsub.publish(MATCH_TOPICS.removed, { recipientId, matchId: match.id }),
      ),
    );
    return true;
  }

  @OnEvent(USER_EVENTS.deleted)
  async onUserDeleted({ userId }: UserLifecycleEvent): Promise<void> {
    await this.endForEvent(userId, MatchEndedReason.DELETED);
  }

  /** The purge repeats the end for anything the deletion missed; already-ended matches are untouched. */
  @OnEvent(USER_EVENTS.purged)
  async onUserPurged({ userId }: UserLifecycleEvent): Promise<void> {
    await this.endForEvent(userId, MatchEndedReason.DELETED);
  }

  private async endForEvent(userId: string, reason: MatchEndedReason): Promise<void> {
    try {
      await this.endAllFor(userId, reason);
    } catch (error) {
      this.logger.error(`Ending matches of ${userId} failed: ${(error as Error).message}`);
    }
  }
}
