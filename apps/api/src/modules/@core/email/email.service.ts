import { Injectable } from '@nestjs/common';
import type { EmailTemplateName, EmailTemplates } from '@repo/email';
import { MailProducer } from '@jobs/producers';
import type { MailJob } from '@jobs/contracts';
import type { IEmailService, SendEmailOptions } from './email.service.interface';

/** Enqueues on the `mail` lane (ENG-484). Throws if Redis rejects the job, so callers know the mail was not queued. */
@Injectable()
export class EmailService implements IEmailService {
  constructor(private readonly mail: MailProducer) {}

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
    await this.mail.enqueueSend({ template, to, props } as MailJob, options.highPriority);
  }

  async sendEmailChangedNotice(to: string, locale: 'en' | 'vi' = 'en'): Promise<void> {
    await this.send('email-changed-notice', to, { locale });
  }
}
