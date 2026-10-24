import { Global, MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { PosthogService } from './analytics/posthog.service';
import { RequestIdMiddleware } from './request-id.middleware';
import { SentryApolloPlugin } from './sentry-apollo.plugin';

/**
 * Sentry error reporting (`instrument.ts` initialises it) and the PostHog client. Each domain module maps
 * its own events to funnel events in a `<module>-analytics.listener.ts` (ENG-42).
 */
@Global()
@Module({
  providers: [PosthogService, SentryApolloPlugin],
  exports: [PosthogService],
})
export class ObservabilityModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Express 5 path syntax: `{*splat}` is every route (a bare `*` makes Nest warn and convert it).
    consumer.apply(RequestIdMiddleware).forRoutes('{*splat}');
  }
}
