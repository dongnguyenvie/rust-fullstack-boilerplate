import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FilesModule } from '../files/files.module';
import { ProfilesModule } from '../profiles/profiles.module';
import { ChatsMatchResolver, ChatsSwipeMatchResolver } from './chats-match.resolver';
import { ChatsRetentionCron } from './chats-retention.cron';
import { ChatsResolver } from './chats.resolver';
import { ChatsService } from './chats.service';
import {
  HttpOffensiveTextClassifier,
  OFFENSIVE_TEXT_CLASSIFIER,
  WordListClassifier,
} from './classifier/offensive-text.classifier';
import { ChatLimitsService } from './services/chat-limits.service';
import { GIF_PROVIDER, GiphyGifProvider, StubGifProvider } from './gifs/gif.provider';
import { ChatRealtimeService } from './services/chat-realtime.service';
import { GifsService } from './services/gifs.service';
import { IcebreakersService } from './services/icebreakers.service';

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
    IcebreakersService,
    GifsService,
    GiphyGifProvider,
    StubGifProvider,
    {
      // CHA-70: GIPHY with a server-side key; the stub serves placeholders in dev.
      provide: GIF_PROVIDER,
      inject: [ConfigService, GiphyGifProvider, StubGifProvider],
      useFactory: (config: ConfigService, giphy: GiphyGifProvider, stub: StubGifProvider) =>
        config.get<string>('GIPHY_API_KEY') ? giphy : stub,
    },
    WordListClassifier,
    HttpOffensiveTextClassifier,
    {
      // CHA-63: `wordlist` by default; `http` adds the scoring service at OFFENSIVE_TEXT_URL.
      provide: OFFENSIVE_TEXT_CLASSIFIER,
      inject: [ConfigService, WordListClassifier, HttpOffensiveTextClassifier],
      useFactory: (config: ConfigService, words: WordListClassifier, http: HttpOffensiveTextClassifier) =>
        config.get<string>('OFFENSIVE_TEXT_PROVIDER') === 'http' ? http : words,
    },
  ],
  exports: [ChatsService],
})
export class ChatsModule {}
