import { HttpException } from '@nestjs/common';
import type { ErrorEvent, EventHint } from '@sentry/nestjs';

const FILTERED = '[Filtered]';
const EMAIL = /[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]+/g;
const JWT = /eyJ[\w-]+\.[\w-]+\.[\w-]+/g;
const BEARER = /Bearer\s+[\w.~+/=-]+/gi;

function scrubText(text: string): string {
  return text.replace(JWT, FILTERED).replace(BEARER, `Bearer ${FILTERED}`).replace(EMAIL, FILTERED);
}

/**
 * Expected business refusals (4xx `HttpException`s: `LIKE_LIMIT_REACHED`,
 * `UNAUTHENTICATED`, `RATE_LIMITED`, `NOT_FOUND`, validation, ...) are not bugs (ENG-2).
 */
export function isExpectedError(error: unknown): boolean {
  return error instanceof HttpException && error.getStatus() < 500;
}

/**
 * ENG-2: `beforeSend`. Drops expected errors that an auto-instrumentation
 * captured, and keeps the user id and request id only: no headers, cookies,
 * bodies (which carry GraphQL `variables`), query strings, emails or tokens.
 */
export function scrubEvent(event: ErrorEvent, hint?: EventHint): ErrorEvent | null {
  if (isExpectedError(hint?.originalException)) return null;

  if (event.request) {
    event.request = { method: event.request.method, url: event.request.url?.split('?')[0] };
  }
  event.user = event.user?.id ? { id: String(event.user.id) } : undefined;
  event.contexts = { ...event.contexts, graphql: undefined };
  if (event.extra) event.extra = {};
  if (event.message) event.message = scrubText(event.message);
  for (const exception of event.exception?.values ?? []) {
    if (exception.value) exception.value = scrubText(exception.value);
  }
  for (const crumb of event.breadcrumbs ?? []) {
    crumb.data = undefined;
    if (crumb.message) crumb.message = scrubText(crumb.message);
  }
  return event;
}
