import { useMutation } from 'villus';
import { ConfirmEmailChangeDocument, Locale, RequestEmailChangeDocument } from '~/graphql';
import { operationFailure, type ActionResult, type ApiFailure } from '~/core/graphql/graphql-errors';
import { computed } from 'vue';
import { useI18n } from '#imports';

/** ACC-47 / ACC-48 / ACC-101: `requestEmailChange` sends a code to the new address, `confirmEmailChange` applies it. */
export function useEmailChange() {
  const { locale } = useI18n();
  const request = useMutation(RequestEmailChangeDocument);
  const confirm = useMutation(ConfirmEmailChangeDocument);
  const busy = computed(() => request.isFetching.value || confirm.isFetching.value);

  /** Hands back when "Send a new code" is allowed. */
  async function requestCode(newEmail: string): Promise<ActionResult<string>> {
    const { data, error } = await request.execute({
      input: { newEmail, locale: locale.value === 'vi' ? Locale.VI : Locale.EN },
    });
    if (error || !data) return { data: null, failure: operationFailure(error) };
    return { data: data.requestEmailChange.request.resendAvailableAt, failure: null };
  }

  async function confirmCode(code: string): Promise<ApiFailure | null> {
    const { error } = await confirm.execute({ input: { code } });
    return error ? operationFailure(error) : null;
  }

  return { busy, requestCode, confirmCode };
}
