import { useMutation } from 'villus';
import { RequestEmailOtpDocument, RequestPhoneOtpDocument } from '~/graphql';
import { operationFailure, type ActionResult } from '~/core/graphql/graphql-errors';
import type { EmailChallenge, PhoneChallenge } from '../auth-types';
import { computed } from 'vue';
import { useI18n } from '#imports';

/** ACC-1, ACC-7, ACC-150: sends a sign-in code by email or SMS, first time or "Send a new code", in the UI locale. */
export function useOtpRequest() {
  const { locale } = useI18n();
  const email = useMutation(RequestEmailOtpDocument);
  const phone = useMutation(RequestPhoneOtpDocument);
  const pending = computed(() => email.isFetching.value || phone.isFetching.value);

  async function requestEmail(address: string): Promise<ActionResult<EmailChallenge>> {
    const { data, error } = await email.execute({ input: { email: address, locale: locale.value } });
    if (error || !data) return { data: null, failure: operationFailure(error) };
    return { data: { email: address, ...data.requestEmailOtp.challenge }, failure: null };
  }

  /** `country` (ISO code) reads a national number; an E.164 `number` does without it. */
  async function requestPhone(number: string, country: string): Promise<ActionResult<PhoneChallenge>> {
    const { data, error } = await phone.execute({
      input: { phone: number, country: country || undefined, locale: locale.value },
    });
    if (error || !data) return { data: null, failure: operationFailure(error) };
    return {
      data: { phone: number, country, e164: data.requestPhoneOtp.phone, ...data.requestPhoneOtp.challenge },
      failure: null,
    };
  }

  return { pending, requestEmail, requestPhone };
}
