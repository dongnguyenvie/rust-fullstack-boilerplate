import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { smsSandboxAddress } from '@repo/core';
import { EMAIL_SERVICE, type IEmailService } from '@core/email/email.service.interface';
import type { SmsProvider } from './sms.provider';

/** ACC-155: SMTP hosts that are a catch-all inbox (Mailpit, MailHog, a local relay), never a real mail provider. */
export function isCatchAllSmtpHost(host: string): boolean {
  const name = host.trim().toLowerCase();
  return (
    name === 'localhost' ||
    name === '127.0.0.1' ||
    name === '::1' ||
    name.includes('mailpit') ||
    name.includes('mailhog')
  );
}

/**
 * ACC-155: why `SMS_PROVIDER=email` must not boot here, or `null` when it may. The sandbox mails
 * sign-in codes to `<digits>@<SMS_EMAIL_DOMAIN>`, so it runs only off the live app (`APP_ENV`, not
 * `NODE_ENV`: a demo runs `NODE_ENV=production`) and only into a catch-all inbox.
 */
export function smsSandboxRefusal(appEnv: string, smtpHost: string): string | null {
  if (appEnv === 'production')
    return 'SMS_PROVIDER=email is a demo provider and is not allowed with APP_ENV=production';
  if (!isCatchAllSmtpHost(smtpHost))
    return `SMS_PROVIDER=email needs a catch-all SMTP inbox (localhost, 127.0.0.1 or a Mailpit / MailHog host), but SMTP_HOST=${smtpHost}: sign-in codes would leave the demo`;
  return null;
}

/**
 * Demo / staging only (ACC-155, `SMS_PROVIDER=email`): queues each SMS as the `sms-sandbox`
 * email to `<E.164 digits>@<SMS_EMAIL_DOMAIN>`, through the same mail queue and SMTP as the
 * email OTP, so a shared catch-all inbox (Mailpit) shows it. The module binds it only when
 * `smsSandboxRefusal` allows. Logs neither the body nor the number.
 */
@Injectable()
export class EmailSmsProvider implements SmsProvider {
  private readonly logger = new Logger(EmailSmsProvider.name);

  constructor(
    private readonly config: ConfigService,
    @Inject(EMAIL_SERVICE) private readonly email: IEmailService,
  ) {}

  async send(toE164: string, body: string, locale: 'en' | 'vi' = 'en'): Promise<string> {
    const to = smsSandboxAddress(toE164, this.config.get<string>('sms.emailDomain') ?? '');
    await this.email.send('sms-sandbox', to, { toE164, body, locale }, { highPriority: true });
    const id = `email-${Date.now()}`;
    this.logger.log(`sms_sent provider=email id=${id}`);
    return id;
  }
}
