import { registerEnumType } from '@nestjs/graphql';

/** APP-15: what the requester is writing about. */
export enum SupportCategory {
  ACCOUNT = 'ACCOUNT',
  BILLING = 'BILLING',
  SAFETY = 'SAFETY',
  BUG = 'BUG',
  FEEDBACK = 'FEEDBACK',
  OTHER = 'OTHER',
}

export enum SupportRequestStatus {
  OPEN = 'OPEN',
  CLOSED = 'CLOSED',
}

registerEnumType(SupportCategory, { name: 'SupportCategory', description: 'Topic of a support request' });
registerEnumType(SupportRequestStatus, { name: 'SupportRequestStatus', description: 'Support request status' });

export const SUPPORT_MESSAGE_MAX = 4000;
export const SUPPORT_NOTE_MAX = 2000;

/** APP-18: 5 requests per member (or per IP when signed out) per day. */
export const SUPPORT_RATE_LIMIT = { max: 5, windowSeconds: 24 * 60 * 60 } as const;

export const SUPPORT_ERRORS = {
  emailRequired: 'EMAIL_REQUIRED',
  notFound: 'NOT_FOUND',
  alreadyClosed: 'ALREADY_CLOSED',
  invalidCursor: 'INVALID_CURSOR',
  noteRequired: 'NOTE_REQUIRED',
  noRecipient: 'NO_RECIPIENT',
  invalidAttachment: 'INVALID_ATTACHMENT',
} as const;
