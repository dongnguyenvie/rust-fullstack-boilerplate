import { Inject, Injectable } from '@nestjs/common';
import { PaidFeature } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { BLOCK_CHECKER, ProfilesService, type BlockChecker } from '@modules/profiles';
import { LikePreview, LikesBlurService, PhotosService } from '@modules/photos';
import { ENTITLEMENT_SERVICE, type EntitlementService } from '@core/entitlements/entitlement.port';
import type { PageInfo } from '@shared/dtos/cursor-output.factory';
import { paginate } from '@shared/pagination/paginate';
import { LikesYouProfile } from '../dtos/match.dto';
import type { LikesYouOutput } from '../dtos/likes-you.output';
import { decodeLikesCursor, type LikesCursor } from '../matches.cursor';
import { LIKES_YOU_PAGE_MAX, LIKES_YOU_PAGE_SIZE, LIKES_YOU_PREVIEW_COUNT } from '../matches.constants';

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
 * Likes you (MAT-25..28): the count and blurred tiles for free members, real
 * public profiles, paged, with the `LIKES_YOU` entitlement.
 */
@Injectable()
export class LikesYouService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly photos: PhotosService,
    private readonly blur: LikesBlurService,
    @Inject(BLOCK_CHECKER) private readonly blocks: BlockChecker,
    @Inject(ENTITLEMENT_SERVICE) private readonly entitlements: EntitlementService,
    private readonly profiles: ProfilesService,
  ) {}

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
}
