import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisPubSub, type PubSubRedisOptions } from 'graphql-redis-subscriptions';
import Redis from 'ioredis';

/** The member a subscription event is for; carried in every payload so one topic serves all members. */
export interface RecipientPayload {
  recipientId: string;
}

/**
 * GraphQL subscription transport over Redis pub/sub, so an event published by
 * any API instance reaches the socket wherever the member is connected.
 *
 * Topics are plain strings (`match.created`). Payloads carry `recipientId`;
 * `forRecipient` is the per-member filter chats reuses for its own topics.
 */
@Injectable()
export class PubSubService implements OnModuleDestroy {
  private readonly logger = new Logger(PubSubService.name);
  private readonly publisher: Redis;
  private readonly subscriber: Redis;
  private readonly pubsub: RedisPubSub;
  // Pub/sub channels ignore the DB number, so apps sharing a Redis would hear each other without it.
  private readonly channelPrefix: string;

  constructor(config: ConfigService) {
    this.channelPrefix = config.get<string>('redis.keyPrefix') || '';
    const options = {
      host: config.get<string>('redis.host'),
      port: config.get<number>('redis.port'),
      password: config.get<string>('redis.password') || undefined,
      db: config.get<number>('redis.db'),
      retryStrategy: (times: number) => Math.min(times * 200, 5000),
    };
    this.publisher = new Redis(options);
    this.subscriber = new Redis(options);
    for (const client of [this.publisher, this.subscriber]) {
      client.on('error', (err) => this.logger.error(`Pub/sub Redis error: ${err.message}`));
    }
    // graphql-redis-subscriptions is typed against ioredis 5; the client API it calls is unchanged in 6.
    type Client = NonNullable<PubSubRedisOptions['publisher']>;
    this.pubsub = new RedisPubSub({
      publisher: this.publisher as unknown as Client,
      subscriber: this.subscriber as unknown as Client,
    });
  }

  /** Fire and forget: a realtime miss must never fail the request that caused it. */
  async publish<T extends RecipientPayload>(topic: string, payload: T): Promise<void> {
    try {
      await this.pubsub.publish(this.channelPrefix + topic, payload);
    } catch (error) {
      this.logger.warn(`Publish to ${topic} failed: ${(error as Error).message}`);
    }
  }

  asyncIterator<T>(topic: string | string[]): AsyncIterator<T> {
    const topics = (Array.isArray(topic) ? topic : [topic]).map((t) => this.channelPrefix + t);
    return this.pubsub.asyncIterableIterator<T>(topics) as AsyncIterator<T>;
  }

  async onModuleDestroy() {
    await this.pubsub.close();
  }
}

/**
 * `@Subscription` filter: deliver only to the signed-in member the event is for.
 * `context.req.user` is set by the resolver's guard when the subscription starts.
 */
export function forRecipient<T extends RecipientPayload>() {
  return (payload: T, _variables: unknown, context: { req?: { user?: { id?: string } } }): boolean =>
    Boolean(payload?.recipientId) && payload.recipientId === context?.req?.user?.id;
}
