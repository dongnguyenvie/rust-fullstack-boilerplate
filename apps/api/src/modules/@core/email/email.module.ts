import { Global, Module } from '@nestjs/common';
import { MAIL_QUEUE } from './mail.jobs';
import { EmailService } from './email.service';
import { EMAIL_SERVICE } from './email.service.interface';
import { MailProcessor } from './mail.processor';
import { MAIL_SENDER } from './mail-sender';
import { SmtpMailSender } from './smtp-mail-sender';
import { registerQueue } from '@queue/core';

/**
 * EmailModule — IEmailService (EMAIL_SERVICE) enqueues on the `mail` queue;
 * MailProcessor renders and sends through MailSender (MAIL_SENDER, SMTP).
 * MAIL_SENDER is exported so other queue workers (support) deliver through the same transport.
 */
@Global()
@Module({
  imports: [registerQueue(MAIL_QUEUE)],
  providers: [
    { provide: EMAIL_SERVICE, useClass: EmailService },
    { provide: MAIL_SENDER, useClass: SmtpMailSender },
    MailProcessor,
  ],
  exports: [EMAIL_SERVICE, MAIL_SENDER],
})
export class EmailModule {}
