import * as Sentry from '@sentry/nestjs';
import { isExpectedError } from './sentry-scrub';

export interface ErrorContext {
  userId?: string | null;
  requestId?: string | null;
  operationName?: string | null;
  /** Logger context (class name) of a background failure: processor, cron, event listener, provider. */
  source?: string | null;
}

/** Sends one unexpected error to Sentry with the user id, request id and operation name only (ENG-2). No-op without a DSN. */
export function captureError(error: unknown, context: ErrorContext = {}): void {
  if (isExpectedError(error)) return;
  Sentry.withScope((scope) => {
    if (context.userId) scope.setUser({ id: context.userId });
    if (context.requestId) scope.setTag('request_id', context.requestId);
    if (context.operationName) scope.setTag('operationName', context.operationName);
    if (context.source) scope.setTag('source', context.source);
    Sentry.captureException(error);
  });
}

/** Logger contexts whose errors the request path already sent with request context (filter, Apollo plugin). */
const REPORTED_ON_REQUEST_PATH = new Set(['AllExceptionsFilter', 'ExceptionsHandler']);

/**
 * ENG-79: every `logger.error(...)` outside the request path reaches Sentry, so background failures
 * (BullMQ job handlers and schedules, `@OnEvent` listeners, provider adapters) do not stay in stdout.
 * The stack, when given, keeps grouping by code location rather than by message text.
 */
export function captureLoggedError(message: unknown, stack?: string, source?: string): void {
  if (source && REPORTED_ON_REQUEST_PATH.has(source)) return;
  if (message instanceof Error) {
    captureError(message, { source });
    return;
  }
  const text = typeof message === 'string' ? message : JSON.stringify(message);
  if (!stack) {
    Sentry.withScope((scope) => {
      if (source) scope.setTag('source', source);
      Sentry.captureMessage(text, 'error');
    });
    return;
  }
  const error = new Error(text);
  error.stack = stack;
  captureError(error, { source });
}
