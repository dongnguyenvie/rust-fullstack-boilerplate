import type { Ref } from 'vue';
import { failureMessage, type AuthFailure } from '../auth-errors';

/** The translated text for an auth failure, or `null` when there is none. */
export function useAuthFailureMessage(failure: Ref<AuthFailure | null>) {
  const { t, locale } = useI18n();
  return computed(() => {
    if (!failure.value) return null;
    const format = new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' });
    const { key, params } = failureMessage(failure.value, (iso) => format.format(new Date(iso)));
    return t(key, params);
  });
}
