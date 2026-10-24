import type { EmailTemplateName, EmailTemplates } from '@repo/email';

/** ENG-102, ENG-476: the `mail` queue, its job and payload; worker `./mail.processor.ts`. */
export const MAIL_QUEUE = 'mail';

export const MAIL_JOBS = {
  send: 'mail.send',
} as const;

/** Payload of a `mail.send` job. */
export type MailJob = {
  [K in EmailTemplateName]: { template: K; to: string; props: EmailTemplates[K] };
}[EmailTemplateName];
