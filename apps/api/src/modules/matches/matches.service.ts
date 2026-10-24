import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import type { Match, Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { PubSubService } from '@core/graphql/pubsub.service';
import { DiscoveryExclusions } from '@modules/discovery';
import { USER_EVENTS, type UserLifecycleEvent } from '@modules/users';
import { MatchEndedReason } from './matches.constants';
import { MATCH_EVENTS, MATCH_TOPICS, type MatchUnmatchedEvent } from './matches.events';
import { MatchReaderService } from './services/match-reader.service';
import { orderedPair } from './utils/matches.util';

/**
 * Matches (MAT-1..34) once made: unmatch (MAT-30..32) and the ending that
 * block, report, deletion, ban and expiry share (MAT-33, SAF-4, MAT-62), and
 * the matched-members deck exclusion (DIS-3, MAT-6). Creation is
 * `MatchCreationService`, reads `MatchReaderService`, likes-you `LikesYouService`.
 */
@Injectable()
export class MatchesService implements OnModuleInit {
  private readonly logger = new Logger(MatchesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
    private readonly pubsub: PubSubService,
    private readonly exclusions: DiscoveryExclusions,
    private readonly reader: MatchReaderService,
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

  /** MAT-30..32: silent unmatch. Either member; the match disappears for both and cannot be undone. */
  async unmatch(viewerId: string, matchId: string): Promise<boolean> {
    const match = await this.reader.activeMatch(viewerId, matchId);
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
