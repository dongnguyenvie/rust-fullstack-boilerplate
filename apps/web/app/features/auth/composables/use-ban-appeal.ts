import { useMutation } from 'villus';
import { SubmitBanAppealDocument } from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';
import { useI18n } from '#imports';

/** MOD-89: files the appeal with the single-use token the refused sign-in handed back. */
export function useBanAppeal() {
  const { locale } = useI18n();
  const { execute, isFetching } = useMutation(SubmitBanAppealDocument);

  async function submit(appealToken: string, message: string): Promise<ApiFailure | null> {
    const { error } = await execute({
      input: { appealToken, message, locale: locale.value === 'vi' ? 'vi' : 'en' },
    });
    return error ? operationFailure(error) : null;
  }

  return { pending: isFetching, submit };
}
