import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ALL_QUEUES } from './contracts';
import { PRODUCERS } from './producers';

/** Every lane of `QUEUES`, exported so `JobSchedulesService` and the e2e harness reach each `Queue`. */
const LANES = BullModule.registerQueue(...ALL_QUEUES.map((name) => ({ name })));

/**
 * ENG-482: root of the background-work tree. Owns what every lane shares (the Redis connection and
 * the default retry policy), registers every lane of `QUEUES` and provides the producers.
 *
 * `@Global()`: any service injects a `<Lane>Producer` without importing this module (ENG-484).
 * Nothing here starts a worker; workers live in `processors/processors.module.ts` (ENG-487).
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
    LANES,
  ],
  providers: [...PRODUCERS],
  exports: [...PRODUCERS, LANES],
})
export class JobsModule {}
