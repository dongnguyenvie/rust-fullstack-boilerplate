import { Inject, Injectable } from '@nestjs/common';
import { ChatErrorCode } from '@repo/core';
import type { ConversationMember } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { BLOCK_CHECKER, type BlockChecker } from '@modules/profiles';
import { ChatError } from '../chats.errors';
import { OPEN_STATUSES } from '../utils/chats.util';

export interface Access {
  conversationId: string;
  matchId: string;
  me: ConversationMember;
  other: ConversationMember;
  lastMessageId: string | null;
}

/**
 * The reachability check every chat call goes through (CHA-29): the caller is
 * a member of an open conversation whose other member is visible and not a
 * blocked pair; anything else is `NOT_FOUND` whatever the cause.
 */
@Injectable()
export class ChatAccessService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(BLOCK_CHECKER) private readonly blocks: BlockChecker,
  ) {}

  /** Membership check for subscriptions; false instead of throwing. */
  async canAccess(userId: string, conversationId: string): Promise<boolean> {
    try {
      await this.access(userId, conversationId);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * CHA-29: the caller is a member of an open conversation, both members are
   * reachable and the pair is not blocked. Every refusal is `NOT_FOUND`.
   */
  async access(userId: string, conversationId: string): Promise<Access> {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { members: true },
    });
    const me = conversation?.members.find((m) => m.userId === userId);
    const other = conversation?.members.find((m) => m.userId !== userId);
    if (!conversation || conversation.closedAt || !me || !other) throw new ChatError(ChatErrorCode.NOT_FOUND);

    const [match, users, blocked] = await Promise.all([
      this.prisma.match.findUnique({ where: { id: conversation.matchId }, select: { unmatchedAt: true } }),
      this.prisma.user.count({
        where: { id: { in: [userId, other.userId] }, status: { in: OPEN_STATUSES } },
      }),
      this.blocks.blockedAmong(userId, [other.userId]),
    ]);
    if (!match || match.unmatchedAt || users !== 2 || blocked.has(other.userId)) {
      throw new ChatError(ChatErrorCode.NOT_FOUND);
    }
    return {
      conversationId: conversation.id,
      matchId: conversation.matchId,
      me,
      other,
      lastMessageId: conversation.lastMessageId,
    };
  }
}
