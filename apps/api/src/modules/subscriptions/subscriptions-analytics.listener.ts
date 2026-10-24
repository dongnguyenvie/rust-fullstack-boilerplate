import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { AnalyticsEvent } from '@repo/core';
import { PosthogService } from '@core/observability/analytics/posthog.service';
import { SUBSCRIPTION_EVENTS, type SubscriptionEvent } from './subscriptions.events';

/**
 * ENG-42: maps this module's domain events to PostHog funnel events (ENG-9). Listeners run after
 * the originating commit and never throw into it (`suppressErrors` is on by default in
 * `@nestjs/event-emitter`, and the lookups here are best effort).
 */
@Injectable()
export class SubscriptionsAnalyticsListener {
  constructor(private readonly posthog: PosthogService) {}

  @OnEvent(SUBSCRIPTION_EVENTS.started)
  onSubscriptionStarted(event: SubscriptionEvent): void {
    this.posthog.track(event.userId, AnalyticsEvent.SUBSCRIPTION_STARTED, this.properties(event));
  }

  @OnEvent(SUBSCRIPTION_EVENTS.ended)
  onSubscriptionEnded(event: SubscriptionEvent): void {
    this.posthog.track(event.userId, AnalyticsEvent.SUBSCRIPTION_ENDED, this.properties(event));
  }

  private properties(event: SubscriptionEvent) {
    return { plan: event.plan, store: event.store ?? 'unknown', product_id: event.productId ?? 'unknown' };
  }
}
