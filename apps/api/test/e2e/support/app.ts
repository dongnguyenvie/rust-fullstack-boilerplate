import type { AddressInfo } from 'node:net';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../../src/app.module';
import { MAIL_SENDER } from '@core/email/mail-sender';
import { AllExceptionsFilter } from '@core/filters/http-exception.filter';
import { ErrorsInterceptor } from '@core/interceptors/errors.interceptor';
import { TransformResponseInterceptor } from '@core/interceptors/transform-response.interceptor';
import { PrismaService } from '@core/prisma/prisma.service';
import { S3Service } from '@core/s3/s3.service';
import type { Queue } from 'bullmq';
import { FakeS3 } from './fake-s3';
import { MailSink } from './mail-sink';
import { registeredQueueNames } from '@queue/core';

export interface E2eApp {
  app: INestApplication;
  prisma: PrismaService;
  mail: MailSink;
  s3: FakeS3;
  /** `http://127.0.0.1:<port>` of the listening app. */
  url: string;
  close(): Promise<void>;
}

/**
 * Boots the real `AppModule` on a random port against the e2e Postgres + Redis (ENG-450).
 * Only the three edges that leave the machine are replaced: mail, S3 and (via env) the
 * Rekognition / store providers, which run in their `stub` mode.
 */
export async function bootApp(): Promise<E2eApp> {
  const mail = new MailSink();
  const s3 = new FakeS3();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(MAIL_SENDER)
    .useValue(mail)
    .overrideProvider(S3Service)
    .useValue(s3)
    .compile();

  const app = moduleRef.createNestApplication<NestExpressApplication>({ logger: ['error', 'warn'] });
  // Same wiring as main.ts, minus helmet / swagger / compression.
  app.set('trust proxy', 1);
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      validationError: { target: false, value: false },
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(
    new ErrorsInterceptor(app.get(ConfigService)),
    new TransformResponseInterceptor(),
  );
  await app.listen(0, '127.0.0.1');

  const port = (app.getHttpServer().address() as AddressInfo).port;
  return {
    app,
    prisma: app.get(PrismaService),
    mail,
    s3,
    url: `http://127.0.0.1:${port}`,
    close: async () => {
      await drainQueues(app);
      await app.close();
    },
  };
}

/** Lets running BullMQ jobs finish so closing the app never cuts one off mid-transaction (delayed jobs are left). */
async function drainQueues(app: INestApplication) {
  const queues = registeredQueueNames().map((name) =>
    app.get<Queue>(getQueueToken(name), { strict: false }),
  );
  for (let attempt = 0; attempt < 50; attempt++) {
    const counts = await Promise.all(queues.map((queue) => queue.getJobCounts('active', 'waiting')));
    if (counts.every((c) => !c.active && !c.waiting)) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
