import type { EmailTemplateName, EmailTemplates } from '@repo/email';

/** Payload of a `mail.send` job. */
export type MailJob = {
  [K in EmailTemplateName]: { template: K; to: string; props: EmailTemplates[K] };
}[EmailTemplateName];
