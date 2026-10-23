import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { AnalyticsEvent, MessageKind } from '@repo/core';
import { PosthogService } from '@core/observability/analytics/posthog.service';
import { CHAT_EVENTS, type MessageSentEvent } from './chats.events';

/**
 * ENG-42: maps this module's domain events to PostHog funnel events (ENG-9). Listeners run after
 * the originating commit and never throw into it (`suppressErrors` is on by default in
 * `@nestjs/event-emitter`, and the lookups here are best effort).
 */
@Injectable()
export class ChatsAnalyticsListener {
  constructor(private readonly posthog: PosthogService) {}

  /** The sender of a conversation's first message; `first` is set by chats once per conversation. */
  @OnEvent(CHAT_EVENTS.messageSent)
  onMessageSent(event: MessageSentEvent): void {
    if (!event.first) return;
    this.posthog.track(event.senderId, AnalyticsEvent.FIRST_MESSAGE_SENT, {
      type: event.kind === MessageKind.PHOTO ? 'photo' : 'text',
    });
  }
}
