import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { renderEmail } from '@repo/email';
import { QUEUE_NAMES } from '@queue/core';
import { MAIL_SENDER, type MailSender } from './mail-sender';
import type { MailJob } from './mail.types';

/** Renders and sends one queued mail. Throwing makes BullMQ retry with the queue's backoff. */
@Processor(QUEUE_NAMES.mail)
export class MailProcessor extends WorkerHost {
  private readonly logger = new Logger(MailProcessor.name);

  constructor(@Inject(MAIL_SENDER) private readonly sender: MailSender) {
    super();
  }

  async process(job: Job<MailJob>): Promise<void> {
    const { template, to, props } = job.data;
    const mail = await renderEmail(template, props as never);
    const { messageId } = await this.sender.send({ to, ...mail });
    this.logger.log(`${template} delivered id=${messageId}`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error): void {
    const label = job ? `${job.name} (${job.id})` : 'before it could be read';
    this.logger.error(`Mail job ${label} failed: ${error?.message ?? error}`, error?.stack);
  }

  /** An unhandled `error` on the worker would be fatal; a Redis blip must not take the API down. */
  @OnWorkerEvent('error')
  onError(error: Error): void {
    this.logger.error(`Mail worker error: ${error?.message ?? error}`);
  }
}
