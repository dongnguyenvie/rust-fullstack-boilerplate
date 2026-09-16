import { Injectable, Logger } from '@nestjs/common';
import { IEmailService } from './email.service.interface';

/**
 * OTP email stub — logs the code instead of sending it and keeps it in
 * `testOtpStore` for the test helper. It does not check NODE_ENV: whatever
 * binds it (`EmailModule`) gets a logger, not a mailer, in every environment.
 */
// Global in-memory store for test OTP codes (dev only)
export const testOtpStore = new Map<string, { code: string; timestamp: number }>();

@Injectable()
export class EmailService implements IEmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor() {}

  async sendOtp(to: string, code: string, expiresInMinutes: number, locale: 'en' | 'vi' = 'en'): Promise<void> {
    const border = '============================';
    this.logger.log(
      `\n${border}\n` +
        `[Email OTP Stub]\n` +
        `To:      ${to}\n` +
        `Code:    ${code}\n` +
        `Locale:  ${locale}\n` +
        `Expires: in ${expiresInMinutes} minute${expiresInMinutes !== 1 ? 's' : ''}\n` +
        `${border}`,
    );
    // Store for test helper access
    testOtpStore.set(to, { code, timestamp: Date.now() });
  }

  async sendEmailChangedNotice(to: string, locale: 'en' | 'vi' = 'en'): Promise<void> {
    this.logger.log(`[Email change notice stub] To: ${to} Locale: ${locale}`);
  }
}
