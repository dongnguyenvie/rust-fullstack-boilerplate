/** Dates in the console, in the admin's UI language. `—` for a missing value. */
export function useAdminFormat() {
  const { locale } = useI18n();
  const dateTime = computed(() => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' }));
  const date = computed(() => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }));

  return {
    formatDateTime: (value: string | null | undefined) => (value ? dateTime.value.format(new Date(value)) : '—'),
    formatDate: (value: string | null | undefined) => (value ? date.value.format(new Date(value)) : '—'),
  };
}
