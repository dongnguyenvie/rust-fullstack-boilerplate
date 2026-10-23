import { Inject, Injectable } from '@nestjs/common';
import { ChatErrorCode, PhotoModerationStatus } from '@repo/core';
import type { ConversationMember, Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { BLOCK_CHECKER, type BlockChecker, ProfilesService } from '@modules/profiles';
import { CHAT_LIMITS } from './chats.constants';
import { ChatConversation, ChatMessage, Icebreaker } from './dtos/chat.dto';
import type { ConversationsOutput } from './dtos/conversations.output';
import type { MessagesOutput } from './dtos/messages.output';
import type { UnreadSummaryOutput } from './dtos/unread-summary.output';
import { ChatError } from './chats.errors';
import { tryDecodeCursor } from '@shared/pagination/cursor';
import { paginate } from '@shared/pagination/paginate';
import { ChatAccessService } from './services/chat-access.service';
import { ChatMessagesService } from './services/chat-messages.service';
import { ChatPresenceService } from './services/chat-presence.service';
import { OPEN_STATUSES, toChatMessage, videoCallSettings, VISIBLE_TO_RECIPIENT } from './utils/chats.util';
import { IcebreakersService } from './services/icebreakers.service';

interface UnreadRow {
  conversation_id: string;
  sender_id: string;
  unread: number;
}

/**
 * Reading chats: the conversation list (CHA-21..23), one conversation, its
 * history (CHA-15, CHA-23), icebreakers (CHA-50..54), unread counts (CHA-20)
 * and the match summary (MAT-21). Every call checks reachability first
 * (CHA-29, `ChatAccessService`).
 *
 * Also the entry point other modules call: `unreadSummary` and `isViewing`
 * (notifications), `resolvePhoto` (moderation); the last two delegate to
 * `ChatPresenceService` and `ChatMessagesService`.
 */
@Injectable()
export class ChatsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly profiles: ProfilesService,
    private readonly icebreakerCatalog: IcebreakersService,
    private readonly chatAccess: ChatAccessService,
    private readonly chatMessages: ChatMessagesService,
    private readonly presence: ChatPresenceService,
    @Inject(BLOCK_CHECKER) private readonly blocks: BlockChecker,
  ) {}

  /** MAT-21: last message and unread count of a match's conversation, as `userId` sees them. */
  async matchSummary(
    userId: string,
    matchId: string,
  ): Promise<{ lastMessage: ChatMessage | null; unreadCount: number }> {
    const conversation = await this.prisma.conversation.findFirst({
      where: { matchId, closedAt: null, members: { some: { userId } } },
      include: { members: true },
    });
    if (!conversation?.lastMessageId) return { lastMessage: null, unreadCount: 0 };
    const other = conversation.members.find((m) => m.userId !== userId);
    const [last, unread] = await Promise.all([
      this.prisma.message.findFirst({ where: { id: conversation.lastMessageId, deletedAt: null } }),
      this.unreadRows(userId, [conversation.id]),
    ]);
    return {
      lastMessage: last ? toChatMessage(last, userId, other?.lastReadMessageId ?? null) : null,
      unreadCount: unread.reduce((sum, r) => sum + r.unread, 0),
    };
  }

  /** NTF-2: whether `userId` has the conversation open right now (`ChatPresenceService.isViewing`). */
  isViewing(userId: string, conversationId: string): Promise<boolean> {
    return this.presence.isViewing(userId, conversationId);
  }

  /** CHA-8: screening result for a chat photo, called by moderation (`ChatMessagesService.resolvePhoto`). */
  resolvePhoto(messageId: string, approved: boolean): Promise<void> {
    return this.chatMessages.resolvePhoto(messageId, approved);
  }

  /** CHA-21..23: open conversations with at least one message, latest first. */
  async conversations(
    userId: string,
    first?: number | null,
    after?: string | null,
  ): Promise<ConversationsOutput> {
    const take = pageSize(first, CHAT_LIMITS.conversationsPageSize);
    const cursor = after ? decodeConversationCursor(after) : null;
    const rows = await this.prisma.conversation.findMany({
      where: {
        closedAt: null,
        lastMessageAt: { not: null },
        members: { some: { userId } },
        ...(cursor && {
          OR: [{ lastMessageAt: { lt: cursor.at } }, { lastMessageAt: cursor.at, id: { lt: cursor.id } }],
        }),
      },
      orderBy: [{ lastMessageAt: 'desc' }, { id: 'desc' }],
      take: take + 1,
      include: { members: true },
    });
    const { data: page, pageInfo } = paginate(rows, {
      first: take,
      after,
      cursorOf: (row) => ({ at: row.lastMessageAt!.toISOString(), id: row.id }),
    });
    return { data: await this.toConversations(userId, page), pageInfo };
  }

  /** One conversation for the chat screen header. */
  async conversation(userId: string, conversationId: string): Promise<ChatConversation> {
    await this.chatAccess.access(userId, conversationId);
    const row = await this.prisma.conversation.findUniqueOrThrow({
      where: { id: conversationId },
      include: { members: true },
    });
    const [conversation] = await this.toConversations(userId, [row]);
    if (!conversation) throw new ChatError(ChatErrorCode.NOT_FOUND);
    return conversation;
  }

  /**
   * CHA-23, CHA-15: newest first, 50 per page. `before` pages back in history;
   * `after` returns the oldest page newer than a known id (reconnect catch-up),
   * still newest first, with `hasPreviousPage` when more newer ones remain.
   */
  async messages(
    userId: string,
    conversationId: string,
    first?: number | null,
    before?: string | null,
    after?: string | null,
  ): Promise<MessagesOutput> {
    const access = await this.chatAccess.access(userId, conversationId);
    const take = pageSize(first, CHAT_LIMITS.messagesPageSize);
    const where: Prisma.MessageWhereInput = {
      conversationId,
      deletedAt: null,
      OR: [{ senderId: userId }, VISIBLE_TO_RECIPIENT],
      ...(before && { id: { lt: before } }),
      ...(after && { id: { gt: after } }),
    };
    const rows = await this.prisma.message.findMany({
      where,
      orderBy: { id: after ? 'asc' : 'desc' },
      take: take + 1,
    });
    const more = rows.length > take;
    const page = rows.slice(0, take);
    if (after) page.reverse();
    const data = page.map((m) => toChatMessage(m, userId, access.other.lastReadMessageId));
    return {
      data,
      pageInfo: {
        hasNextPage: after ? false : more,
        hasPreviousPage: after ? more : false,
        startCursor: data[0]?.id ?? null,
        endCursor: data[data.length - 1]?.id ?? null,
      },
    };
  }

  /** CHA-50..54: suggested openers while the conversation has no message yet. */
  async icebreakers(userId: string, conversationId: string, locale?: string | null): Promise<Icebreaker[]> {
    const access = await this.chatAccess.access(userId, conversationId);
    if (access.lastMessageId) return [];
    return this.icebreakerCatalog.suggest(access.conversationId, userId, access.other.userId, locale);
  }

  /** CHA-20: tab badges. */
  async unreadSummary(userId: string): Promise<UnreadSummaryOutput> {
    const rows = await this.visibleUnread(userId, await this.unreadRows(userId, null));
    return { conversations: rows.length, messages: rows.reduce((sum, r) => sum + r.unread, 0) };
  }

  private async toConversations(
    userId: string,
    rows: Prisma.ConversationGetPayload<{ include: { members: true } }>[],
  ): Promise<ChatConversation[]> {
    if (!rows.length) return [];
    const pairs = rows
      .map((row) => ({
        row,
        me: row.members.find((m) => m.userId === userId),
        other: row.members.find((m) => m.userId !== userId),
      }))
      .filter(
        (p): p is typeof p & { me: ConversationMember; other: ConversationMember } => !!p.me && !!p.other,
      );
    const otherIds = pairs.map((p) => p.other.userId);
    const lastIds = pairs.map((p) => p.row.lastMessageId).filter((id): id is string => !!id);

    const [ended, blocked, reachable, profiles, lastMessages, unread] = await Promise.all([
      this.prisma.match.findMany({
        where: { id: { in: pairs.map((p) => p.row.matchId) }, unmatchedAt: { not: null } },
        select: { id: true },
      }),
      this.blocks.blockedAmong(userId, otherIds),
      this.prisma.user.findMany({
        where: { id: { in: otherIds }, status: { in: OPEN_STATUSES } },
        select: { id: true },
      }),
      this.profiles.publicProfiles(userId, otherIds),
      this.prisma.message.findMany({ where: { id: { in: lastIds }, deletedAt: null } }),
      this.unreadRows(
        userId,
        pairs.map((p) => p.row.id),
      ),
    ]);
    const endedIds = new Set(ended.map((m) => m.id));
    const reachableIds = new Set(reachable.map((u) => u.id));
    const lastById = new Map(lastMessages.map((m) => [m.id, m]));
    const unreadById = new Map(unread.map((r) => [r.conversation_id, r.unread]));

    return pairs
      .filter(
        (p) =>
          !endedIds.has(p.row.matchId) && reachableIds.has(p.other.userId) && !blocked.has(p.other.userId),
      )
      .map(({ row, me, other }) => {
        const last = row.lastMessageId ? lastById.get(row.lastMessageId) : undefined;
        return {
          id: row.id,
          matchId: row.matchId,
          otherUserId: other.userId,
          other: profiles.get(other.userId) ?? null,
          lastMessage: last ? toChatMessage(last, userId, other.lastReadMessageId) : null,
          lastMessageAt: row.lastMessageAt,
          unreadCount: unreadById.get(row.id) ?? 0,
          otherLastReadMessageId: other.lastReadMessageId,
          videoCalls: videoCallSettings(me, other),
          createdAt: row.createdAt,
        };
      });
  }

  /**
   * CHA-20: unread messages from the other member per open conversation, the
   * sender still reachable. `conversationIds` null means all of the member's.
   */
  private unreadRows(userId: string, conversationIds: string[] | null): Promise<UnreadRow[]> {
    const scope = conversationIds;
    if (scope && !scope.length) return Promise.resolve([]);
    return this.prisma.$queryRawUnsafe<UnreadRow[]>(
      `SELECT m.conversation_id::text AS conversation_id, m.sender_id::text AS sender_id, count(*)::int AS unread
         FROM conversation_members me
         JOIN conversations c ON c.id = me.conversation_id AND c.closed_at IS NULL
         JOIN messages m ON m.conversation_id = me.conversation_id
         JOIN users u ON u.id = m.sender_id
        WHERE me.user_id = $1::uuid
          AND m.sender_id <> me.user_id
          AND m.deleted_at IS NULL
          AND m.unsent_at IS NULL
          AND (m.photo_status IS NULL OR m.photo_status = '${PhotoModerationStatus.APPROVED}')
          AND (me.last_read_message_id IS NULL OR m.id > me.last_read_message_id)
          AND u.status = ANY($2::text[])
          ${scope ? 'AND me.conversation_id = ANY($3::uuid[])' : ''}
        GROUP BY m.conversation_id, m.sender_id`,
      userId,
      OPEN_STATUSES,
      ...(scope ? [scope] : []),
    );
  }

  private async visibleUnread(userId: string, rows: UnreadRow[]): Promise<UnreadRow[]> {
    if (!rows.length) return rows;
    const blocked = await this.blocks.blockedAmong(
      userId,
      rows.map((r) => r.sender_id),
    );
    return rows.filter((r) => !blocked.has(r.sender_id));
  }
}

function pageSize(first: number | null | undefined, fallback: number): number {
  return Math.min(Math.max(first ?? fallback, 1), CHAT_LIMITS.pageSizeMax);
}

function decodeConversationCursor(cursor: string): { at: Date; id: string } {
  const value = tryDecodeCursor<{ at: string; id: string }>(cursor);
  const at = new Date(value?.at ?? '');
  if (typeof value?.id !== 'string' || Number.isNaN(at.getTime()) || !/^[0-9a-f-]{36}$/i.test(value.id)) {
    throw new ChatError(ChatErrorCode.NOT_FOUND);
  }
  return { at, id: value.id };
}
