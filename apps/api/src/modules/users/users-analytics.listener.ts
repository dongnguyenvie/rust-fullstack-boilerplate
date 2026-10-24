import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { AnalyticsEvent } from '@repo/core';
import { PosthogService } from '@core/observability/analytics/posthog.service';
import { PrismaService } from '@core/prisma/prisma.service';
import { USER_EVENTS, type UserLifecycleEvent } from './users.events';

/**
 * ENG-42: maps this module's domain events to PostHog funnel events (ENG-9). Listeners run after
 * the originating commit and never throw into it (`suppressErrors` is on by default in
 * `@nestjs/event-emitter`, and the lookups here are best effort).
 */
@Injectable()
export class UsersAnalyticsListener {
  constructor(
    private readonly posthog: PosthogService,
    private readonly prisma: PrismaService,
  ) {}

  @OnEvent(USER_EVENTS.onboarded)
  async onOnboarded({ userId }: UserLifecycleEvent): Promise<void> {
    const [user, photoCount] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true } }),
      this.prisma.photo.count({ where: { userId, deletedAt: null } }),
    ]);
    this.posthog.track(userId, AnalyticsEvent.ONBOARDING_COMPLETED, {
      photo_count: photoCount,
      seconds_since_sign_up: user
        ? Math.max(0, Math.round((Date.now() - user.createdAt.getTime()) / 1000))
        : 0,
    });
  }

  @OnEvent(USER_EVENTS.deleted)
  onAccountDeleted({ userId }: UserLifecycleEvent): void {
    this.posthog.track(userId, AnalyticsEvent.ACCOUNT_DELETED, {});
  }
}
