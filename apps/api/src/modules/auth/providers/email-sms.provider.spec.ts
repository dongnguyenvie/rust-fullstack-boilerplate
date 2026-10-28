import { Logger } from '@nestjs/common';
import { createConfigFake } from '@test/index';
import type { IEmailService } from '@core/email/email.service.interface';
import { EmailSmsProvider, isCatchAllSmtpHost, smsSandboxRefusal } from './email-sms.provider';

describe('EmailSmsProvider (ACC-155)', () => {
  const email = { send: jest.fn(), sendOtp: jest.fn(), sendEmailChangedNotice: jest.fn() };
  const make = (values: Record<string, unknown> = {}) =>
    new EmailSmsProvider(createConfigFake(values), email as unknown as IEmailService);

  beforeEach(() => email.send.mockReset());

  it('queues the SMS as the sms-sandbox email to <E.164 digits>@phone.test by default', async () => {
    const body = '482913 is your Heart Flint code. It expires in 10 minutes.';
    await make().send('+84909123456', body, 'vi');
    expect(email.send).toHaveBeenCalledWith(
      'sms-sandbox',
      '84909123456@phone.test',
      { toE164: '+84909123456', body, locale: 'vi' },
      { highPriority: true },
    );
  });

  it('uses SMS_EMAIL_DOMAIN when set', async () => {
    await make({ 'sms.emailDomain': 'phone.dev' }).send('+84909123456', 'x');
    expect(email.send.mock.calls[0][1]).toBe('84909123456@phone.dev');
    expect(email.send.mock.calls[0][2]).toMatchObject({ locale: 'en' });
  });

  it('never logs the code or the number', async () => {
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    await make().send('+84909123456', '482913 is your code');
    const lines = log.mock.calls.map((c) => String(c[0])).join('\n');
    expect(lines).not.toContain('482913');
    expect(lines).not.toContain('909123456');
    log.mockRestore();
  });
});

describe('smsSandboxRefusal (ACC-155 boot guard)', () => {
  it('refuses APP_ENV=production', () => {
    expect(smsSandboxRefusal('production', 'localhost')).toContain('APP_ENV=production');
  });

  it('refuses an SMTP host that is not a catch-all', () => {
    expect(smsSandboxRefusal('staging', 'smtp.resend.com')).toContain('SMTP_HOST=smtp.resend.com');
    expect(smsSandboxRefusal('staging', 'email-smtp.eu-west-1.amazonaws.com')).not.toBeNull();
  });

  it('allows a demo with a Mailpit / MailHog / local SMTP', () => {
    for (const host of [
      'localhost',
      '127.0.0.1',
      'mailpit',
      'infrastructure-mailpit-mc4jys-mailpit-1',
      'MailHog',
    ])
      expect(smsSandboxRefusal('staging', host)).toBeNull();
    expect(isCatchAllSmtpHost('mail.example.com')).toBe(false);
  });
});
