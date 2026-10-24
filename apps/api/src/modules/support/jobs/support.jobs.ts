import type { EmailTemplates } from '@repo/email';

/** ENG-102, ENG-476: the `support` queue, its jobs and payloads; worker `./support.processor.ts`. */
export const SUPPORT_QUEUE = 'support';

export const SUPPORT_JOBS = {
  sendEmail: 'support.send-email',
} as const;

/** Payload of a `support.send-email` job. `props` is validated against the template by the producer. */
export type SupportMailJob = {
  [K in 'support-request-received' | 'support-request-reply']: {
    template: K;
    to: string;
    props: EmailTemplates[K];
  };
}['support-request-received' | 'support-request-reply'];

export type SupportJob = SupportMailJob;
