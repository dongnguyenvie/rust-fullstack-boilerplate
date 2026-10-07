import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { AnalyticsEvent } from '@repo/core';
import { PrismaService } from '../../prisma/prisma.service';
import { AUTH_EVENTS, type SignedUpEvent } from '../../../auth/auth.events';
import { MATCH_EVENTS, type MatchCreatedEvent } from '../../../matches/matches.events';
import { MessageKind } from '../../../chats/chats.constants';
import { CHAT_EVENTS, type MessageSentEvent } from '../../../chats/chats.events';
import { SUBSCRIPTION_EVENTS, type SubscriptionEvent } from '../../../subscriptions/subscriptions.events';
import { USER_EVENTS, type UserLifecycleEvent } from '../../../users/users.events';
import { PosthogService } from './posthog.service';

/**
 * ENG-9: turns domain events into funnel events. Listeners run after the
 * originating commit and never throw into it (`suppressErrors` is on by default
 * in `@nestjs/event-emitter`, and the lookups here are best effort).
 */
@Injectable()
export class AnalyticsListener {
  constructor(
    private readonly posthog: PosthogService,
    private readonly prisma: PrismaService,
  ) {}

  @OnEvent(AUTH_EVENTS.signedUp)
  onSignedUp(event: SignedUpEvent): void {
    this.posthog.track(event.userId, AnalyticsEvent.SIGNED_UP, { method: event.method });
  }

  @OnEvent(USER_EVENTS.onboarded)
  async onOnboarded({ userId }: UserLifecycleEvent): Promise<void> {
    const [user, photoCount] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true } }),
      this.prisma.photo.count({ where: { userId, deletedAt: null } }),
    ]);
    this.posthog.track(userId, AnalyticsEvent.ONBOARDING_COMPLETED, {
      photo_count: photoCount,
      seconds_since_sign_up: user ? Math.max(0, Math.round((Date.now() - user.createdAt.getTime()) / 1000)) : 0,
    });
  }

  /** ENG-15: once per match, for both members. */
  @OnEvent(MATCH_EVENTS.created)
  onMatchCreated(event: MatchCreatedEvent): void {
    for (const userId of [event.userLowId, event.userHighId]) {
      this.posthog.track(userId, AnalyticsEvent.MATCH_CREATED, { is_super_like: event.isSuperLike });
    }
  }

  /** The sender of a conversation's first message; `first` is set by chats once per conversation. */
  @OnEvent(CHAT_EVENTS.messageSent)
  onMessageSent(event: MessageSentEvent): void {
    if (!event.first) return;
    this.posthog.track(event.senderId, AnalyticsEvent.FIRST_MESSAGE_SENT, {
      type: event.kind === MessageKind.PHOTO ? 'photo' : 'text',
    });
  }

  @OnEvent(SUBSCRIPTION_EVENTS.started)
  onSubscriptionStarted(event: SubscriptionEvent): void {
    this.posthog.track(event.userId, AnalyticsEvent.SUBSCRIPTION_STARTED, this.subscriptionProperties(event));
  }

  @OnEvent(SUBSCRIPTION_EVENTS.ended)
  onSubscriptionEnded(event: SubscriptionEvent): void {
    this.posthog.track(event.userId, AnalyticsEvent.SUBSCRIPTION_ENDED, this.subscriptionProperties(event));
  }

  @OnEvent(USER_EVENTS.deleted)
  onAccountDeleted({ userId }: UserLifecycleEvent): void {
    this.posthog.track(userId, AnalyticsEvent.ACCOUNT_DELETED, {});
  }

  private subscriptionProperties(event: SubscriptionEvent) {
    return { plan: event.plan, store: event.store ?? 'unknown', product_id: event.productId ?? 'unknown' };
  }
}
