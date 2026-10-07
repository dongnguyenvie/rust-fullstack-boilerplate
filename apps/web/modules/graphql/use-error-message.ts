import type { ApiFailure } from './graphql-errors';

/**
 * ENG-96 / ENG-97: the translated text for a failure. Tries `<ns>.errors.<CODE>`,
 * then the shared `errors.<CODE>`, then `errors.unknown`. Every extra is passed
 * through as a param; `retryAfterSeconds` reads as `seconds`, and `until` /
 * `purgeAt` are formatted as dates in the current locale.
 */
export function useErrorMessage(ns?: string) {
  const { t, te, locale } = useI18n();

  function keyFor(code: string): string {
    if (ns && te(`${ns}.errors.${code}`)) return `${ns}.errors.${code}`;
    return te(`errors.${code}`) ? `errors.${code}` : 'errors.unknown';
  }

  function formatDate(value: unknown): string {
    if (typeof value !== 'string') return '';
    const format = new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' });
    return format.format(new Date(value));
  }

  /** Takes a failure or a bare code; `null` in, `null` out. */
  function message(failure: ApiFailure | string, params?: Record<string, unknown>): string;
  function message(failure: ApiFailure | string | null | undefined, params?: Record<string, unknown>): string | null;
  function message(input: ApiFailure | string | null | undefined, params: Record<string, unknown> = {}): string | null {
    if (!input) return null;
    const failure = typeof input === 'string' ? { code: input, extras: {} } : input;
    const { extras } = failure;
    const primitives = Object.fromEntries(Object.entries(extras).filter(([, value]) => typeof value !== 'object' || value === null));
    return t(keyFor(failure.code), {
      ...primitives,
      attemptsLeft: extras.attemptsLeft ?? 0,
      seconds: extras.retryAfterSeconds ?? 60,
      until: formatDate(extras.until),
      purgeAt: formatDate(extras.purgeAt),
      ...params,
    });
  }

  return message;
}
