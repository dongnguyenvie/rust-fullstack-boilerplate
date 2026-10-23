import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import type { Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { isUniqueViolation } from '@shared/utils/unique-violation.util';
import { MATCH_EVENTS, type MatchCreatedEvent, type MatchUnmatchedEvent } from '@modules/matches';

/**
 * One conversation per match (CHA-1..4): opened on `match.created` or on
 * demand (MAT-21), closed for both members when the match ends (CHA-24..26).
 */
@Injectable()
export class ConversationLifecycleService {
  // Logs keep the context of the service this was split from.
  private readonly logger = new Logger('ChatsService');

  constructor(private readonly prisma: PrismaService) {}

  /** CHA-1: the match's conversation with exactly its two members. Idempotent. */
  async openForMatch(
    tx: Prisma.TransactionClient,
    matchId: string,
    userIds: [string, string],
  ): Promise<{ id: string }> {
    const conversation = await tx.conversation.upsert({
      where: { matchId },
      create: { matchId },
      update: {},
      select: { id: true },
    });
    await tx.conversationMember.createMany({
      data: userIds.map((userId) => ({ conversationId: conversation.id, userId })),
      skipDuplicates: true,
    });
    return conversation;
  }

  /**
   * MAT-4: matches emits `match.created` after its transaction commits, so the
   * conversation follows right after. `conversationForMatch` opens it too if a
   * client asks before the listener ran.
   */
  @OnEvent(MATCH_EVENTS.created)
  async onMatchCreated({ matchId, userLowId, userHighId }: MatchCreatedEvent): Promise<void> {
    try {
      await this.openForMatch(this.prisma, matchId, [userLowId, userHighId]);
    } catch (error) {
      if (!isUniqueViolation(error))
        this.logger.error(`Opening the conversation of ${matchId} failed: ${(error as Error).message}`);
    }
  }

  /** CHA-24..26: unmatch, block, deletion and ban all end the match; the conversation closes for both. */
  @OnEvent(MATCH_EVENTS.unmatched)
  async onMatchUnmatched({ matchId }: MatchUnmatchedEvent): Promise<void> {
    try {
      await this.prisma.conversation.updateMany({
        where: { matchId, closedAt: null },
        data: { closedAt: new Date() },
      });
    } catch (error) {
      this.logger.error(`Closing the conversation of ${matchId} failed: ${(error as Error).message}`);
    }
  }

  /**
   * The open conversation of an active match `userId` is in, opened on demand
   * (MAT-21 `conversationId`); null when the match is ended or foreign.
   */
  async conversationForMatch(userId: string, matchId: string): Promise<string | null> {
    const existing = await this.prisma.conversation.findFirst({
      where: { matchId, members: { some: { userId } } },
      select: { id: true, closedAt: true },
    });
    if (existing) return existing.closedAt ? null : existing.id;
    const match = await this.prisma.match.findFirst({
      where: { id: matchId, unmatchedAt: null, OR: [{ userLowId: userId }, { userHighId: userId }] },
      select: { userLowId: true, userHighId: true },
    });
    if (!match) return null;
    try {
      return (await this.openForMatch(this.prisma, matchId, [match.userLowId, match.userHighId])).id;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      return (
        (await this.prisma.conversation.findUnique({ where: { matchId }, select: { id: true } }))?.id ?? null
      );
    }
  }
}
