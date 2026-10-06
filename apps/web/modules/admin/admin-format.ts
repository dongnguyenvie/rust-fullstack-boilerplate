/** Dates, enum labels and language names in the console, in the admin's UI language. `—` for a missing value. */
export function useAdminFormat() {
  const { t, te, locale } = useI18n();
  const dateTime = computed(() => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' }));
  const date = computed(() => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }));
  const languages = computed(() => new Intl.DisplayNames([locale.value], { type: 'language' }));

  return {
    formatDateTime: (value: string | null | undefined) => (value ? dateTime.value.format(new Date(value)) : '—'),
    formatDate: (value: string | null | undefined) => (value ? date.value.format(new Date(value)) : '—'),
    /** QA-13: `<prefix>.<value>` when the key exists, else the raw value (a value the console does not know yet). */
    formatEnum: (prefix: string, value: string | null | undefined) => {
      if (!value) return '—';
      return te(`${prefix}.${value}`) ? t(`${prefix}.${value}`) : value;
    },
    /** A language code (`en`, `VI`) as its name, e.g. "English". */
    formatLanguage: (code: string | null | undefined) => {
      if (!code) return '—';
      try {
        return languages.value.of(code.toLowerCase()) ?? code;
      } catch {
        return code;
      }
    },
  };
}
