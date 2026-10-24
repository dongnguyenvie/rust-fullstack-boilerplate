import { Global, Module } from '@nestjs/common';
import { EmailService } from './email.service';
import { EMAIL_SERVICE } from './email.service.interface';
import { MailDeliveryService } from './mail-delivery.service';
import { MAIL_SENDER } from './mail-sender';
import { SmtpMailSender } from './smtp-mail-sender';

/**
 * EmailModule — IEmailService (EMAIL_SERVICE) enqueues on the `mail` lane through `MailProducer`;
 * the `mail` and `support` job handlers render and send through `MailDeliveryService` and
 * MailSender (MAIL_SENDER, SMTP). MAIL_SENDER is exported for mail that does not go through the `mail` lane (marketing sends).
 */
@Global()
@Module({
  providers: [
    { provide: EMAIL_SERVICE, useClass: EmailService },
    { provide: MAIL_SENDER, useClass: SmtpMailSender },
    MailDeliveryService,
  ],
  exports: [EMAIL_SERVICE, MAIL_SENDER, MailDeliveryService],
})
export class EmailModule {}
