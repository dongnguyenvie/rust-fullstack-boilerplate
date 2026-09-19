import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module';
import { ProfilesModule } from '../profiles/profiles.module';
import { ChatsMatchResolver, ChatsSwipeMatchResolver } from './chats-match.resolver';
import { ChatsRetentionCron } from './chats-retention.cron';
import { ChatsResolver } from './chats.resolver';
import { ChatsService } from './chats.service';
import { ChatLimitsService } from './services/chat-limits.service';
import { ChatRealtimeService } from './services/chat-realtime.service';

/**
 * Conversations, messages, read receipts, typing and unread counts (chat.md).
 * Opens a conversation on `match.created`, closes it on `match.unmatched`, and
 * adds `conversationId`, `lastMessage` and `unreadCount` to the match types.
 */
@Module({
  imports: [FilesModule, ProfilesModule],
  providers: [
    ChatsService,
    ChatsResolver,
    ChatsMatchResolver,
    ChatsSwipeMatchResolver,
    ChatLimitsService,
    ChatRealtimeService,
    ChatsRetentionCron,
  ],
  exports: [ChatsService],
})
export class ChatsModule {}
