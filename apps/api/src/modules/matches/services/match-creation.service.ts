import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Match, Prisma } from '@core/prisma/generated';
import { PubSubService } from '@core/graphql/pubsub.service';
import { BLOCK_CHECKER, type BlockChecker } from '@modules/profiles';
import { MATCH_EXPIRY } from '../matches.constants';
import { MATCH_EVENTS, MATCH_TOPICS, type MatchCreatedEvent } from '../matches.events';
import { MatchReaderService } from './match-reader.service';
import { orderedPair, type MatchCreation } from '../utils/matches.util';

type Tx = Prisma.TransactionClient;

/**
 * Match creation (MAT-1..5). `createIfMutual` is called by `swipes` inside the
 * swipe transaction, through `MatchesSwipeMatcher`; everything that must happen
 * after commit is `announce`.
 */
@Injectable()
export class MatchCreationService {
  constructor(
    private readonly events: EventEmitter2,
    private readonly pubsub: PubSubService,
    private readonly reader: MatchReaderService,
    @Inject(BLOCK_CHECKER) private readonly blocks: BlockChecker,
  ) {}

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
    const payload = await this.reader.toOutput(firstSwiperId, match);
    if (payload)
      await this.pubsub.publish(MATCH_TOPICS.created, { recipientId: firstSwiperId, match: payload });
  }
}
