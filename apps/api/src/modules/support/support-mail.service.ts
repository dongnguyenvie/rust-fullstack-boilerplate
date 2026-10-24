import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { SUPPORT_JOBS, SUPPORT_QUEUE, type SupportJob, type SupportMailJob } from './jobs/support.jobs';

type Locale = 'en' | 'vi';

interface RequestMail {
  category: string;
  message: string;
  appVersion: string | null;
  platform: string | null;
  locale: string | null;
  /** Where the requester can be reached; null when only a user id is known and no account email was found. */
  requesterEmail: string | null;
}

/**
 * Producer for support mail. Every method enqueues and returns: the mutation
 * never waits on SMTP, and a Redis hiccup is logged rather than failing a
 * request that is already saved.
 */
@Injectable()
export class SupportMailService {
  private readonly logger = new Logger(SupportMailService.name);

  constructor(
    @InjectQueue(SUPPORT_QUEUE) private readonly queue: Queue<SupportJob>,
    private readonly config: ConfigService,
  ) {}

  /** Inbox copy for staff plus an acknowledgement for the requester. */
  async requestReceived(mail: RequestMail): Promise<void> {
    const inbox = this.config.get<string>('mail.supportInbox');
    const adminUrl = `${this.config.getOrThrow<string>('publicWebUrl')}/admin/support`;
    const jobs: SupportMailJob[] = [];
    if (inbox) {
      jobs.push({
        template: 'support-request-received',
        to: inbox,
        props: {
          audience: 'inbox',
          category: mail.category,
          message: mail.message,
          appVersion: mail.appVersion,
          platform: mail.platform,
          requestLocale: mail.locale,
          requesterEmail: mail.requesterEmail,
          adminUrl,
        },
      });
    } else {
      this.logger.warn('SUPPORT_INBOX_EMAIL is not set; support request not mailed to the inbox');
    }
    if (mail.requesterEmail) {
      jobs.push({
        template: 'support-request-received',
        to: mail.requesterEmail,
        props: {
          audience: 'member',
          category: mail.category,
          message: mail.message,
          locale: toLocale(mail.locale),
        },
      });
    }
    await this.enqueue(jobs);
  }

  async reply(to: string, note: string, originalMessage: string, locale: string | null): Promise<void> {
    await this.enqueue([
      { template: 'support-request-reply', to, props: { note, originalMessage, locale: toLocale(locale) } },
    ]);
  }

  private async enqueue(jobs: SupportMailJob[]): Promise<void> {
    if (!jobs.length) return;
    try {
      await this.queue.addBulk(jobs.map((data) => ({ name: SUPPORT_JOBS.sendEmail, data })));
    } catch (err) {
      this.logger.error(`Could not queue support mail: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}

function toLocale(value: string | null): Locale {
  return value === 'vi' ? 'vi' : 'en';
}
