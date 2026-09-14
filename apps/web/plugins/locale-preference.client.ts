import { LOCALE_COOKIE } from '~/composables/use-locale-preference';

/**
 * Re-applies the language saved by the switcher (see useLocalePreference).
 * Uses `$i18n` rather than the composable: useI18n() needs a component setup.
 */
export default defineNuxtPlugin(async () => {
  const i18n = useNuxtApp().$i18n;
  const saved = useCookie<string | null>(LOCALE_COOKIE).value;
  const match = i18n.locales.value.find((l) => l.code === saved);
  if (match && match.code !== i18n.locale.value) await i18n.setLocale(match.code);
});
