import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { EmailTemplateName, EmailTemplates } from '@repo/email';
import type { Queue } from 'bullmq';
import { JOB_NAMES, QUEUE_NAMES } from '@queue/core';
import type { IEmailService, SendEmailOptions } from './email.service.interface';
import type { MailJob } from './mail.types';

/** Producer for the `mail` queue. Throws if Redis rejects the job, so callers know the mail was not queued. */
@Injectable()
export class EmailService implements IEmailService {
  constructor(@InjectQueue(QUEUE_NAMES.mail) private readonly queue: Queue<MailJob>) {}

  sendOtp(to: string, code: string, expiresInMinutes: number, locale: 'en' | 'vi' = 'en'): Promise<void> {
    return this.send('otp-code', to, { code, expiresInMinutes, locale }, { highPriority: true });
  }

  async send<K extends EmailTemplateName>(
    template: K,
    to: string,
    props: EmailTemplates[K],
    options: SendEmailOptions = {},
  ): Promise<void> {
    // `.invalid` is the placeholder of phone-only members and purged accounts: nobody to mail.
    if (to.endsWith('.invalid')) return;
    await this.queue.add(JOB_NAMES.mailSend, { template, to, props } as MailJob, {
      priority: options.highPriority ? 1 : undefined,
    });
  }

  async sendEmailChangedNotice(to: string, locale: 'en' | 'vi' = 'en'): Promise<void> {
    await this.send('email-changed-notice', to, { locale });
  }
}
