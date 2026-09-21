import * as Sentry from '@sentry/nestjs';
import { isExpectedError } from './sentry-scrub';

export interface ErrorContext {
  userId?: string | null;
  requestId?: string | null;
  operationName?: string | null;
}

/** Sends one unexpected error to Sentry with the user id, request id and operation name only (ENG-2). No-op without a DSN. */
export function captureError(error: unknown, context: ErrorContext = {}): void {
  if (isExpectedError(error)) return;
  Sentry.withScope((scope) => {
    if (context.userId) scope.setUser({ id: context.userId });
    if (context.requestId) scope.setTag('request_id', context.requestId);
    if (context.operationName) scope.setTag('operationName', context.operationName);
    Sentry.captureException(error);
  });
}
