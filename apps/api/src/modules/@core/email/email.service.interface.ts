import type { EmailTemplateName, EmailTemplates } from '@repo/email';

/** Injection token for IEmailService — use this in @Inject() decorators. */
export const EMAIL_SERVICE = 'EMAIL_SERVICE';

export interface SendEmailOptions {
  /** BullMQ priority; 1 is served first. Defaults to normal. */
  highPriority?: boolean;
}

/**
 * Transactional email contract. Methods enqueue on the `mail` queue and
 * return; rendering and SMTP delivery happen in the worker with retries
 * (3 attempts, exponential backoff), so a slow SMTP server never blocks a
 * request. Bodies render through React Email (`@repo/email`).
 */
export interface IEmailService {
  /**
   * Queues a one-time passcode email (high priority).
   * @param to - Recipient email
   * @param code - 6-digit OTP string (never logged)
   * @param expiresInMinutes - How long until the code expires (used in email body)
   * @param locale - Template locale (`en` default)
   */
  sendOtp(to: string, code: string, expiresInMinutes: number, locale?: 'en' | 'vi'): Promise<void>;

  /**
   * ACC-47: tells the previous address that the account email changed
   * ("If this wasn't you, contact support"). No link, no code.
   */
  sendEmailChangedNotice(to: string, locale?: 'en' | 'vi'): Promise<void>;

  /** Queues any `@repo/email` template, e.g. the email-change code. */
  send<K extends EmailTemplateName>(
    template: K,
    to: string,
    props: EmailTemplates[K],
    options?: SendEmailOptions,
  ): Promise<void>;
}
