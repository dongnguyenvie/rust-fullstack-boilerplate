/**
 * `pnpm --filter api check:boot` (ENG-552): resolves the whole dependency graph of both composition
 * roots, `AppModule` (the API) and `WorkerModule` (ENG-488), the way `NestFactory.create` does, and
 * exits. A provider whose module does not import what it injects fails here, not at the first start.
 *
 * Nothing connects: the env is the e2e stub (`test/e2e/env.ts`), `compile()` builds every provider
 * but runs no lifecycle hook (no `$connect`, no Redis client, no BullMQ worker, no GraphQL schema),
 * and the two things that open sockets in a constructor, the BullMQ queues and the pub/sub Redis
 * clients, are replaced. So it needs no Postgres, Redis or Docker.
 */
import 'reflect-metadata';
import '../test/e2e/env';
import { getQueueToken } from '@nestjs/bullmq';
import { Logger, type Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';

async function compile(name: string, root: Type<unknown>) {
  const { ALL_QUEUES } = await import('@jobs/contracts');
  const { PubSubService } = await import('@core/graphql/pubsub.service');
  let builder = Test.createTestingModule({ imports: [root] })
    .overrideProvider(PubSubService)
    .useValue({});
  for (const queue of ALL_QUEUES)
    builder = builder.overrideProvider(getQueueToken(queue)).useValue({ name: queue });
  const start = Date.now();
  await builder.compile();
  console.log(`check:boot: ${name} resolves (${Date.now() - start} ms)`);
}

async function main() {
  // Nest logs every resolution failure itself; the thrown error below is enough.
  Logger.overrideLogger(['error']);
  const { AppModule } = await import('../src/app.module');
  const { WorkerModule } = await import('../src/worker.module');
  await compile('AppModule', AppModule);
  await compile('WorkerModule', WorkerModule);
}

main().then(
  // Providers hold timers and clients that were never started; exit instead of closing them.
  () => process.exit(0),
  (error: unknown) => {
    console.error(`check:boot: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  },
);
