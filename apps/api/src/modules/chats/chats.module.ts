import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChatsProcessor } from './jobs/chats.processor';
import { CHATS_QUEUE } from './jobs/chats.jobs';
import { FilesModule } from '@modules/files';
import { ProfilesModule } from '@modules/profiles';
import { ChatsCallsResolver } from './chats-calls.resolver';
import { ChatsMatchResolver, ChatsSwipeMatchResolver } from './chats-match.resolver';
import { ChatsRetentionCron } from './jobs/chats-retention.cron';
import { ChatsResolver } from './chats.resolver';
import { ChatsService } from './chats.service';
import {
  HttpOffensiveTextClassifier,
  OFFENSIVE_TEXT_CLASSIFIER,
  WordListClassifier,
} from './classifier/offensive-text.classifier';
import { ChatAccessService } from './services/chat-access.service';
import { ChatLimitsService } from './services/chat-limits.service';
import { ChatMediaService } from './services/chat-media.service';
import { ChatMessagesService } from './services/chat-messages.service';
import { ChatPresenceService } from './services/chat-presence.service';
import { ChatRetentionService } from './services/chat-retention.service';
import { ConversationLifecycleService } from './services/conversation-lifecycle.service';
import { GIF_PROVIDER, GiphyGifProvider, StubGifProvider } from './providers/gif.provider';
import { CallsService } from './services/calls.service';
import { ChatRealtimeService } from './services/chat-realtime.service';
import { GifsService } from './services/gifs.service';
import { IcebreakersService } from './services/icebreakers.service';
import { LiveKitVideoProvider, StubVideoProvider, VIDEO_PROVIDER } from './providers/video.provider';
import { ChatsAnalyticsListener } from './chats-analytics.listener';
import { ChatsReactionsListener } from './chats-reactions.listener';
import { MatchesModule } from '@modules/matches';
import { SafetyModule } from '@modules/safety';
import { registerQueue } from '@queue/core';

/**
 * Conversations, messages, read receipts, typing and unread counts (chat.md).
 * Opens a conversation on `match.created`, closes it on `match.unmatched`, and
 * adds `conversationId`, `lastMessage` and `unreadCount` to the match types.
 * Video calls between the two members (CHA-100..120) live here too.
 */
@Module({
  imports: [FilesModule, ProfilesModule, MatchesModule, SafetyModule, registerQueue(CHATS_QUEUE)],
  providers: [
    ChatsAnalyticsListener,
    ChatsReactionsListener,
    ChatsService,
    // Before CallsService: the `match.unmatched` listeners keep their registration order.
    ConversationLifecycleService,
    ChatAccessService,
    ChatMessagesService,
    ChatMediaService,
    ChatPresenceService,
    ChatRetentionService,
    ChatsResolver,
    ChatsMatchResolver,
    ChatsSwipeMatchResolver,
    ChatLimitsService,
    ChatRealtimeService,
    ChatsRetentionCron,
    IcebreakersService,
    GifsService,
    GiphyGifProvider,
    StubGifProvider,
    {
      // CHA-70: GIPHY with a server-side key; the stub serves placeholders in dev.
      provide: GIF_PROVIDER,
      inject: [ConfigService, GiphyGifProvider, StubGifProvider],
      useFactory: (config: ConfigService, giphy: GiphyGifProvider, stub: StubGifProvider) =>
        config.get<string>('chats.giphyApiKey') ? giphy : stub,
    },
    CallsService,
    ChatsCallsResolver,
    ChatsProcessor,
    LiveKitVideoProvider,
    StubVideoProvider,
    {
      // CHA-104, CHA-106: LiveKit when a server is configured; the stub runs the flow without media in dev.
      provide: VIDEO_PROVIDER,
      inject: [ConfigService, LiveKitVideoProvider, StubVideoProvider],
      useFactory: (config: ConfigService, livekit: LiveKitVideoProvider, stub: StubVideoProvider) =>
        config.get<string>('chats.livekit.url') ? livekit : stub,
    },
    WordListClassifier,
    HttpOffensiveTextClassifier,
    {
      // CHA-63: `wordlist` by default; `http` adds the scoring service at OFFENSIVE_TEXT_URL.
      provide: OFFENSIVE_TEXT_CLASSIFIER,
      inject: [ConfigService, WordListClassifier, HttpOffensiveTextClassifier],
      useFactory: (config: ConfigService, words: WordListClassifier, http: HttpOffensiveTextClassifier) =>
        config.get<string>('chats.offensiveText.provider') === 'http' ? http : words,
    },
  ],
  exports: [
    ChatsService,
    ConversationLifecycleService,
    ChatAccessService,
    ChatMessagesService,
    ChatMediaService,
    ChatPresenceService,
    ChatRetentionService,
    CallsService,
  ],
})
export class ChatsModule {}
