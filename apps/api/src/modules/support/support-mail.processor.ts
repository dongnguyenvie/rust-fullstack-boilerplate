import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { renderEmail } from '@repo/email';
import { QUEUE_NAMES } from '@queue/core';
import { MAIL_SENDER, type MailSender } from '@core/email/mail-sender';
import type { SupportMailJob } from './support-mail.types';

/**
 * Renders a support mail and hands it to the shared `MailSender`. Throwing
 * makes BullMQ retry with the queue's backoff.
 */
@Processor(QUEUE_NAMES.support)
export class SupportMailProcessor extends WorkerHost {
  private readonly logger = new Logger(SupportMailProcessor.name);

  constructor(@Inject(MAIL_SENDER) private readonly sender: MailSender) {
    super();
  }

  async process(job: Job<SupportMailJob>): Promise<void> {
    const { template, to, props } = job.data;
    const mail = await renderEmail(template, props as never);
    const { messageId } = await this.sender.send({ to, ...mail });
    this.logger.log(`${template} delivered id=${messageId}`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error): void {
    const label = job ? `${job.name} (${job.id})` : 'before it could be read';
    this.logger.error(`Support mail job ${label} failed: ${error?.message ?? error}`, error?.stack);
  }

  /** An unhandled `error` on the worker would be fatal; a Redis blip must not take the API down. */
  @OnWorkerEvent('error')
  onError(error: Error): void {
    this.logger.error(`Support mail worker error: ${error?.message ?? error}`);
  }
}
