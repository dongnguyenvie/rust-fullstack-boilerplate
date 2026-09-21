import { Injectable, Logger, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AnalyticsEventName, AnalyticsEventProperties } from '@repo/core';
import { PostHog } from 'posthog-node';

const DEFAULT_HOST = 'https://eu.i.posthog.com';

/** ENG-9: server-side PostHog client. Disabled (every call a no-op) when `POSTHOG_KEY` is empty. */
@Injectable()
export class PosthogService implements OnApplicationShutdown {
  private readonly logger = new Logger(PosthogService.name);
  private readonly client: PostHog | null;
  private readonly environment: string;

  constructor(config: ConfigService) {
    const key = config.get<string>('POSTHOG_KEY')?.trim();
    this.environment = config.get<string>('appEnv') ?? 'development';
    this.client = key ? new PostHog(key, { host: config.get<string>('POSTHOG_HOST')?.trim() || DEFAULT_HOST }) : null;
    this.client?.on('error', (error) => this.logger.warn(`PostHog send failed: ${error}`));
  }

  /** `distinctId` is the member id (ENG-10). Properties are typed in the `@repo/core` catalog and carry no personal data. Never throws. */
  track<E extends AnalyticsEventName & keyof AnalyticsEventProperties>(
    distinctId: string,
    event: E,
    properties: AnalyticsEventProperties[E],
  ): void {
    if (!this.client) return;
    try {
      // posthog-node queues and sends in the background, so a provider outage never blocks a request (ENG-16).
      this.client.capture({ distinctId, event, properties: { ...properties, source: 'api', environment: this.environment } });
    } catch (error) {
      this.logger.warn(`PostHog capture of ${event} failed: ${error}`);
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.client?.shutdown().catch((error) => this.logger.warn(`PostHog flush failed: ${error}`));
  }
}
