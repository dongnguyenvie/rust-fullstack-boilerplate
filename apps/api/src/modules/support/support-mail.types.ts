import type { EmailTemplates } from '@repo/email';

/** Payload of a `support.send-email` job. `props` is validated against the template by the producer. */
export type SupportMailJob = {
  [K in 'support-request-received' | 'support-request-reply']: { template: K; to: string; props: EmailTemplates[K] };
}['support-request-received' | 'support-request-reply'];
