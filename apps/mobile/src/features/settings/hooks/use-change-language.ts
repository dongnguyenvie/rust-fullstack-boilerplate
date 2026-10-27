import { Locale } from '@repo/core';
import { useClient } from 'urql';
import { setLocale } from '@/core/i18n';
import { reportError } from '@/core/observability';
import { usePending } from '@/core/graphql';
import { UpdateLocaleDocument } from '@/graphql';

/** APP-3, APP-4: switch at once and keep it on the device, then store it on the member (`updateLocale`). */
export function useChangeLanguage() {
  const client = useClient();
  const { pending, track } = usePending();
  const changeLanguage = (locale: Locale) =>
    track(async () => {
      await setLocale(locale);
      // Best effort: the device choice already applies; the server copy only drives push and email language.
      await client
        .mutation(UpdateLocaleDocument, { input: { locale: locale === Locale.VI ? 'VI' : 'EN' } })
        .toPromise()
        .catch((e) => reportError(e, 'settings.locale'));
    });
  return { changeLanguage, pending };
}
