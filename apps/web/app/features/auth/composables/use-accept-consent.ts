import { useMutation } from 'villus';
import { AcceptConsentDocument } from '~/graphql';
import { reportError } from '~/core/analytics/report-error';
import {
  apiFailure,
  isApiFailure,
  operationFailure,
  WebErrorCode,
  type ApiFailure,
} from '~/core/graphql/graphql-errors';
import { useCurrentConsent } from './use-current-consent';

/** ACC-27: accepts the current Terms / Privacy versions, fetched fresh just before. */
export function useAcceptConsent() {
  const consent = useCurrentConsent();
  const { execute, isFetching } = useMutation(AcceptConsentDocument);

  async function accept(): Promise<ApiFailure | null> {
    try {
      const input = await consent.get().catch((error) => {
        throw operationFailure(error);
      });
      const { error } = await execute({ input });
      if (error) throw operationFailure(error);
      return null;
    } catch (error) {
      if (isApiFailure(error)) return error;
      reportError(error, 'auth.consent');
      return apiFailure(WebErrorCode.UNKNOWN);
    }
  }

  return { pending: isFetching, accept };
}
