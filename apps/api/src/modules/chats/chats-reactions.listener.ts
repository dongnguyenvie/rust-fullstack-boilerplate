import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { MatchExpiryService } from '@modules/matches';
import { SafetyFlagsService } from '@modules/safety';
import {
  CHAT_EVENTS,
  type MessageSentEvent,
  type SentAnywayEvent,
  type SpamSuspectedEvent,
} from './chats.events';

/**
 * Lower modules' reactions to chat events (ENG-473): matches and safety sit below chats, so chats
 * calls them instead of them importing its events.
 */
@Injectable()
export class ChatsReactionsListener {
  constructor(
    private readonly matchExpiry: MatchExpiryService,
    private readonly safetyFlags: SafetyFlagsService,
  ) {}

  /** MAT-61: the first visible message keeps the match for good. */
  @OnEvent(CHAT_EVENTS.messageSent)
  onMessageSent(event: MessageSentEvent): Promise<void> {
    return this.matchExpiry.onMessageSent(event);
  }

  /** CHA-32: the spam check raises a `RATE_LIMITED` flag. */
  @OnEvent(CHAT_EVENTS.spamSuspected)
  onSpamSuspected(event: SpamSuspectedEvent): Promise<void> {
    return this.safetyFlags.onSpamSuspected(event);
  }

  /** CHA-65, CHA-66: "Send anyway" counts towards `OFFENSIVE_MESSAGES`. */
  @OnEvent(CHAT_EVENTS.sentAnyway)
  onSentAnyway(event: SentAnywayEvent): Promise<void> {
    return this.safetyFlags.onSentAnyway(event);
  }
}
