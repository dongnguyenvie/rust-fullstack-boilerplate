import { useMutation } from 'villus';
import { ConfirmPhoneChangeDocument, Locale, RequestPhoneChangeDocument } from '~/graphql';
import { operationFailure, type ActionResult, type ApiFailure } from '~/core/graphql/graphql-errors';
import { computed } from 'vue';
import { useI18n } from '#imports';

/** ACC-156: `requestPhoneChange` texts a code to the new number, `confirmPhoneChange` applies it. */
export function usePhoneChange() {
  const { locale } = useI18n();
  const request = useMutation(RequestPhoneChangeDocument);
  const confirm = useMutation(ConfirmPhoneChangeDocument);
  const busy = computed(() => request.isFetching.value || confirm.isFetching.value);

  /** Hands back when "Send a new code" is allowed. */
  async function requestCode(newPhone: string, country: string): Promise<ActionResult<string>> {
    const { data, error } = await request.execute({
      input: {
        newPhone,
        country: country || undefined,
        locale: locale.value === 'vi' ? Locale.VI : Locale.EN,
      },
    });
    if (error || !data) return { data: null, failure: operationFailure(error) };
    return { data: data.requestPhoneChange.request.resendAvailableAt, failure: null };
  }

  async function confirmCode(code: string): Promise<ApiFailure | null> {
    const { error } = await confirm.execute({ input: { code } });
    return error ? operationFailure(error) : null;
  }

  return { busy, requestCode, confirmCode };
}
