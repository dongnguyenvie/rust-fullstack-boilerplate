import { Inject, Injectable } from '@nestjs/common';
import { dayjs, PaidFeature, SENT_LIKES_DAYS, SwipeAction, SwipeErrorCode } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { BLOCK_CHECKER, type BlockChecker, ProfilesService } from '@modules/profiles';
import { ENTITLEMENT_SERVICE, type EntitlementService } from '@core/entitlements/entitlement.port';
import { tryDecodeCursor } from '@shared/pagination/cursor';
import { paginate } from '@shared/pagination/paginate';
import { SentLike } from '../dtos/swipe.dto';
import type { SentLikesOutput } from '../dtos/sent-likes.output';
import { SENT_LIKES_PAGE_MAX, SENT_LIKES_PAGE_SIZE } from '../swipes.constants';
import { SwipeError } from '../swipes.errors';

/** Likes the member sent and that are still waiting for an answer (SUB-40), with the `SENT_LIKES` entitlement. */
@Injectable()
export class SentLikesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(BLOCK_CHECKER) private readonly blocks: BlockChecker,
    @Inject(ENTITLEMENT_SERVICE) private readonly entitlements: EntitlementService,
    private readonly profiles: ProfilesService,
  ) {}

  /** SUB-40: likes the member sent in the last 7 days that are still waiting for an answer. */
  async sentLikes(
    userId: string,
    first = SENT_LIKES_PAGE_SIZE,
    after?: string | null,
  ): Promise<SentLikesOutput> {
    if (!(await this.entitlements.has(userId, PaidFeature.SENT_LIKES))) {
      throw new SwipeError(SwipeErrorCode.ENTITLEMENT_REQUIRED, { entitlement: PaidFeature.SENT_LIKES });
    }
    const size = Math.min(Math.max(Math.trunc(first) || SENT_LIKES_PAGE_SIZE, 1), SENT_LIKES_PAGE_MAX);
    const cursor = decodeSentCursor(after);
    const since = dayjs().subtract(SENT_LIKES_DAYS, 'day').toDate();
    const rows = await this.prisma.$queryRaw<{ target_id: string; action: string; created_at: Date }[]>`
      SELECT s.target_id, s.action, s.created_at
      FROM swipes s
      JOIN users u ON u.id = s.target_id AND u.status = 'ACTIVE' AND u.deleted_at IS NULL
      WHERE s.swiper_id = ${userId}::uuid
        AND s.action IN ('LIKE', 'SUPER_LIKE')
        AND s.created_at >= ${since}
        AND NOT EXISTS (
          SELECT 1 FROM matches m
          WHERE m.user_low_id = LEAST(s.target_id, ${userId}::uuid) AND m.user_high_id = GREATEST(s.target_id, ${userId}::uuid)
        )
      ORDER BY s.created_at DESC, s.target_id DESC
      LIMIT 500`;
    const blocked = await this.blocks.blockedAmong(
      userId,
      rows.map((r) => r.target_id),
    );
    const visible = rows.filter((r) => !blocked.has(r.target_id));
    const start = cursor
      ? visible.findIndex(
          (r) =>
            r.created_at < cursor.at ||
            (r.created_at.getTime() === cursor.at.getTime() && r.target_id < cursor.id),
        )
      : 0;
    const { data: slice, pageInfo } = paginate(start < 0 ? [] : visible.slice(start, start + size + 1), {
      first: size,
      after,
      cursorOf: (r) => sentCursor(r.created_at, r.target_id),
    });
    const profiles = await this.profiles.publicProfiles(
      userId,
      slice.map((r) => r.target_id),
    );
    const items: SentLike[] = [];
    for (const r of slice) {
      const profile = profiles.get(r.target_id);
      if (profile)
        items.push({ profile, isSuperLike: r.action === SwipeAction.SUPER_LIKE, likedAt: r.created_at });
    }
    return { data: items, pageInfo };
  }
}

function sentCursor(at: Date, id: string): { t: string; id: string } {
  return { t: at.toISOString(), id };
}

/** A malformed cursor restarts the list. */
function decodeSentCursor(raw?: string | null): { at: Date; id: string } | null {
  const value = tryDecodeCursor<{ t: string; id: string }>(raw);
  const at = value?.t ? new Date(value.t) : null;
  return at && !Number.isNaN(at.getTime()) && typeof value?.id === 'string' ? { at, id: value.id } : null;
}
