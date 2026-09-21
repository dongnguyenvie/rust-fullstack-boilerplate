import { Global, MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { AnalyticsListener } from './analytics/analytics.listener';
import { PosthogService } from './analytics/posthog.service';
import { RequestIdMiddleware } from './request-id.middleware';
import { SentryApolloPlugin } from './sentry-apollo.plugin';

/** Sentry error reporting (`instrument.ts` initialises it) and PostHog funnel events (engineering.md). */
@Global()
@Module({
  providers: [PosthogService, AnalyticsListener, SentryApolloPlugin],
  exports: [PosthogService],
})
export class ObservabilityModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
