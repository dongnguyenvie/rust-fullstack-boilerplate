/** Injection token for IEmailService — use this in @Inject() decorators. */
export const EMAIL_SERVICE = 'EMAIL_SERVICE';

/**
 * Minimal transactional email contract. Production implementations (SES,
 * SendGrid, …) must fulfil it; the default implementation logs to stdout.
 * Mail bodies render through React Email (`@repo/email`, template `otp-code`).
 */
export interface IEmailService {
  /**
   * Sends a one-time passcode to the given email address.
   * @param to - Recipient email
   * @param code - 6-digit OTP string
   * @param expiresInMinutes - How long until the code expires (used in email body)
   * @param locale - Template locale (`en` default)
   */
  sendOtp(to: string, code: string, expiresInMinutes: number, locale?: 'en' | 'vi'): Promise<void>;

  /**
   * ACC-47: tells the previous address that the account email changed
   * ("If this wasn't you, contact support"). No link, no code.
   */
  sendEmailChangedNotice(to: string, locale?: 'en' | 'vi'): Promise<void>;
}
