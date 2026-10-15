import { useMutation } from 'villus';
import { Locale, UpdateLocaleDocument } from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';

/** APP-3 / WEB-12a: the account's language (`updateLocale`), which sets the language of emails and of the app on other devices. */
export function useAccountLocale() {
  const update = useMutation(UpdateLocaleDocument);

  async function saveLocale(code: string): Promise<ApiFailure | null> {
    const { error } = await update.execute({ input: { locale: code === 'vi' ? Locale.VI : Locale.EN } });
    return error ? operationFailure(error) : null;
  }

  return { saveLocale };
}
