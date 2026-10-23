import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { AnalyticsEvent } from '@repo/core';
import { PosthogService } from '@core/observability/analytics/posthog.service';
import { MATCH_EVENTS, type MatchCreatedEvent } from './matches.events';

/**
 * ENG-42: maps this module's domain events to PostHog funnel events (ENG-9). Listeners run after
 * the originating commit and never throw into it (`suppressErrors` is on by default in
 * `@nestjs/event-emitter`, and the lookups here are best effort).
 */
@Injectable()
export class MatchesAnalyticsListener {
  constructor(private readonly posthog: PosthogService) {}

  /** ENG-15: once per match, for both members. */
  @OnEvent(MATCH_EVENTS.created)
  onMatchCreated(event: MatchCreatedEvent): void {
    for (const userId of [event.userLowId, event.userHighId]) {
      this.posthog.track(userId, AnalyticsEvent.MATCH_CREATED, { is_super_like: event.isSuperLike });
    }
  }
}
