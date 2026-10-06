import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';
import type { IAppConfig } from '../config/configuration';
import type { MailSender, OutgoingMail } from './mail-sender';

/**
 * SMTP transport. Dev points at Mailpit (localhost:1025); production points the
 * same variables at SES / Resend / Postmark SMTP, so no code changes.
 */
@Injectable()
export class SmtpMailSender implements MailSender {
  private readonly logger = new Logger(SmtpMailSender.name);
  private readonly transport: Transporter;
  private readonly from: string;

  constructor(config: ConfigService) {
    const smtp = config.getOrThrow<IAppConfig['mail']['smtp']>('mail.smtp');
    this.from = config.getOrThrow<string>('mail.from');
    this.transport = createTransport({
      host: smtp.host,
      port: smtp.port,
      // true = implicit TLS (port 465); false = plain, upgraded by STARTTLS when the server offers it.
      secure: smtp.secure,
      auth: smtp.user ? { user: smtp.user, pass: smtp.password } : undefined,
    });
  }

  async send(mail: OutgoingMail): Promise<{ messageId: string }> {
    const info = await this.transport.sendMail({ ...mail, from: mail.from || this.from });
    // Id only: bodies can carry one-time codes.
    this.logger.log(`Mail sent id=${info.messageId}`);
    return { messageId: info.messageId };
  }
}
