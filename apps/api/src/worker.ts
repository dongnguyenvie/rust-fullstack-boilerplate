// ENG-488: a process that runs every BullMQ worker and schedule, and serves no GraphQL or HTTP.
import './instrument';
import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ALL_QUEUES } from '@jobs/contracts';
import { CustomLogger } from '@core/logger/custom-logger';
import { WorkerModule } from './worker.module';

async function bootstrap() {
  const logger = new Logger('Worker');
  const app = await NestFactory.createApplicationContext(WorkerModule, { bufferLogs: true });
  app.useLogger(app.get(CustomLogger));

  const configService = app.get(ConfigService);

  // Without this Nest never runs `onApplicationShutdown` on SIGINT/SIGTERM, so
  // BullMQ workers and the Redis/Prisma connections would not close cleanly.
  app.enableShutdownHooks();

  // A graceful stop that cannot finish must still end the process: a BullMQ
  // worker waits on its active job against a closing Redis.
  const shutdownTimeoutMs = configService.getOrThrow<number>('shutdownTimeoutMs');
  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => {
      const timer = setTimeout(() => {
        logger.error(`Shutdown did not complete within ${shutdownTimeoutMs}ms of ${signal}; exiting`);
        process.exit(1);
      }, shutdownTimeoutMs);
      timer.unref();
    });
  }

  logger.log(`Worker ready on lanes: ${ALL_QUEUES.join(', ')} [${configService.get('nodeEnv')}]`);
}

bootstrap();
