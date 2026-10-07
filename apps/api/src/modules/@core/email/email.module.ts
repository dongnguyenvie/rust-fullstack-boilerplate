import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';
import { QUEUE_NAMES } from '@queue/core';
import { EmailService } from './email.service';
import { EMAIL_SERVICE } from './email.service.interface';
import { MailProcessor } from '@queue/mail/mail.processor';
import { MAIL_SENDER } from './mail-sender';
import { SmtpMailSender } from './smtp-mail-sender';

/**
 * EmailModule — IEmailService (EMAIL_SERVICE) enqueues on the `mail` queue;
 * MailProcessor renders and sends through MailSender (MAIL_SENDER, SMTP).
 * MAIL_SENDER is exported so other queue workers (support) deliver through the same transport.
 */
@Global()
@Module({
  imports: [BullModule.registerQueue({ name: QUEUE_NAMES.mail })],
  providers: [
    { provide: EMAIL_SERVICE, useClass: EmailService },
    { provide: MAIL_SENDER, useClass: SmtpMailSender },
    MailProcessor,
  ],
  exports: [EMAIL_SERVICE, MAIL_SENDER],
})
export class EmailModule {}
