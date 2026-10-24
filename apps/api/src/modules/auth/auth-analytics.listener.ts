import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { AnalyticsEvent } from '@repo/core';
import { PosthogService } from '@core/observability/analytics/posthog.service';
import { AUTH_EVENTS, type SignedUpEvent } from './auth.events';

/**
 * ENG-42: maps this module's domain events to PostHog funnel events (ENG-9). Listeners run after
 * the originating commit and never throw into it (`suppressErrors` is on by default in
 * `@nestjs/event-emitter`, and the lookups here are best effort).
 */
@Injectable()
export class AuthAnalyticsListener {
  constructor(private readonly posthog: PosthogService) {}

  @OnEvent(AUTH_EVENTS.signedUp)
  onSignedUp(event: SignedUpEvent): void {
    this.posthog.track(event.userId, AnalyticsEvent.SIGNED_UP, { method: event.method });
  }
}
