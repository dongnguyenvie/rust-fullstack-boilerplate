import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';

/**
 * Root of the background-work tree.
 *
 * This file owns only what every queue shares — the Redis connection and the
 * default retry policy. Each module owns its queue (ENG-476): it declares the
 * queue, job names and payloads in `<module>/jobs/<queue>.jobs.ts`, registers
 * the queue with `registerQueue` and keeps the worker in
 * `<module>/jobs/<queue>.processor.ts`, so adding one never edits this file.
 *
 * `@Global()` plus re-exporting `BullModule` is what lets a producer in the
 * owning module do `@InjectQueue(<QUEUE>)` with the shared connection.
 */
@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.get<string>('redis.host') || 'localhost',
          port: config.get<number>('redis.port') || 6379,
          password: config.get<string>('redis.password') || undefined,
          db: config.get<number>('redis.queueDb') || 2,
          // BullMQ requirement for worker connections: without this, ioredis
          // throws after exhausting retries on any transient Redis hiccup
          // instead of blocking, which surfaces as lock-renewal failures.
          maxRetriesPerRequest: null,
          enableReadyCheck: false,
        },
        // BullMQ rejects ioredis `keyPrefix`; it namespaces queues with its own `prefix` (default `bull`).
        prefix: `${config.get<string>('redis.keyPrefix') || ''}bull`,
        defaultJobOptions: {
          removeOnComplete: true,
          removeOnFail: 100,
          attempts: 3,
          backoff: { type: 'exponential', delay: 1000 },
        },
      }),
    }),
  ],
  exports: [BullModule],
})
export class QueueModule {}
