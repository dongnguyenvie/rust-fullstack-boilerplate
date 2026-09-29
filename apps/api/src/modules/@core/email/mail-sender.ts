/** Injection token for MailSender. */
export const MAIL_SENDER = 'MAIL_SENDER';

export interface OutgoingMail {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Overrides `MAIL_FROM` (marketing uses `MARKETING_MAIL_FROM`). */
  from?: string;
  /** Extra headers, e.g. List-Unsubscribe on marketing mail (MKT-14). */
  headers?: Record<string, string>;
}

/**
 * The one place a message leaves the process. Callers never use it directly
 * for user-triggered mail: they enqueue (`IEmailService`, `SupportMailService`)
 * and the queue worker calls `send`, so a failure is retried by BullMQ.
 */
export interface MailSender {
  /** Resolves with the provider's message id; throws on any delivery failure. */
  send(mail: OutgoingMail): Promise<{ messageId: string }>;
}
