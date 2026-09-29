import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';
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
    const user = config.get<string>('SMTP_USER')?.trim();
    const port = Number(config.get<string>('SMTP_PORT') || 1025);
    this.from = config.get<string>('MAIL_FROM')?.trim() || 'Heart Flint <no-reply@heartflint.app>';
    this.transport = createTransport({
      host: config.get<string>('SMTP_HOST')?.trim() || 'localhost',
      port,
      // true = implicit TLS (port 465); false = plain, upgraded by STARTTLS when the server offers it.
      secure: config.get<string>('SMTP_SECURE') === 'true',
      auth: user ? { user, pass: config.get<string>('SMTP_PASS') ?? '' } : undefined,
    });
  }

  async send(mail: OutgoingMail): Promise<{ messageId: string }> {
    const info = await this.transport.sendMail({ ...mail, from: mail.from || this.from });
    // Id only: bodies can carry one-time codes.
    this.logger.log(`Mail sent id=${info.messageId}`);
    return { messageId: info.messageId };
  }
}
