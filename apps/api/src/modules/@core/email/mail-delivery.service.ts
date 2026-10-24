import { Inject, Injectable } from '@nestjs/common';
import { renderEmail } from '@repo/email';
import type { MailJob } from '@jobs/contracts';
import { MAIL_SENDER, type MailSender } from './mail-sender';

/**
 * Renders a queued mail and hands it to `MailSender`. Called by the `mail` and `support` job
 * handlers (ENG-485); throws on any failure so BullMQ retries with the lane's backoff.
 */
@Injectable()
export class MailDeliveryService {
  constructor(@Inject(MAIL_SENDER) private readonly sender: MailSender) {}

  /** Resolves with the provider's message id. */
  async deliver({ template, to, props }: MailJob): Promise<string> {
    const mail = await renderEmail(template, props as never);
    const { messageId } = await this.sender.send({ to, ...mail });
    return messageId;
  }
}
