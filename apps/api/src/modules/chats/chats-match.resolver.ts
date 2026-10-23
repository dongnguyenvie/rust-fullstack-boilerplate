import { ID, Int, Parent, ResolveField, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import type { MemberPrincipal } from '@core/auth/principals';
import { MatchModel } from '@modules/matches';
import { SwipeMatch } from '@modules/swipes';
import { ChatsService } from './chats.service';
import { ConversationLifecycleService } from './services/conversation-lifecycle.service';
import { ChatMessage } from './dtos/chat.dto';

/** MAT-21: the conversation fields on a match list row and on "It's a match". Owned by chats. */
@Resolver(() => MatchModel)
export class ChatsMatchResolver {
  constructor(
    private readonly chats: ChatsService,
    private readonly lifecycle: ConversationLifecycleService,
  ) {}

  /** Null once the match has ended. */
  @ResolveField(() => ID, { nullable: true })
  conversationId(@CurrentUser() user: MemberPrincipal, @Parent() match: MatchModel): Promise<string | null> {
    return this.lifecycle.conversationForMatch(user.id, match.id);
  }

  /** Null for a new match with no message yet (MAT-20). */
  @ResolveField(() => ChatMessage, { nullable: true })
  async lastMessage(
    @CurrentUser() user: MemberPrincipal,
    @Parent() match: MatchModel,
  ): Promise<ChatMessage | null> {
    return (await this.chats.matchSummary(user.id, match.id)).lastMessage;
  }

  @ResolveField(() => Int)
  async unreadCount(@CurrentUser() user: MemberPrincipal, @Parent() match: MatchModel): Promise<number> {
    return (await this.chats.matchSummary(user.id, match.id)).unreadCount;
  }
}

/** MAT-10: "Send a message" on the swipe response opens this conversation. */
@Resolver(() => SwipeMatch)
export class ChatsSwipeMatchResolver {
  constructor(private readonly lifecycle: ConversationLifecycleService) {}

  @ResolveField(() => ID, { nullable: true })
  conversationId(@CurrentUser() user: MemberPrincipal, @Parent() match: SwipeMatch): Promise<string | null> {
    return this.lifecycle.conversationForMatch(user.id, match.matchId);
  }
}
