import { useTranslation } from 'react-i18next';
import { useQuery } from 'urql';
import { LegalDocumentDocument } from '@/graphql';
import { readApiError } from '@/core/graphql';
import { LEGAL_TYPE, type LegalDocument } from '../documents';

/** APP-9, APP-13: the published document in the app language (English fallback); `document` null when none is published. */
export function useLegalDocument(document: LegalDocument) {
  const { i18n } = useTranslation();
  const [{ data, fetching, error }, refetch] = useQuery({
    query: LegalDocumentDocument,
    variables: { input: { type: LEGAL_TYPE[document], locale: i18n.language === 'vi' ? 'VI' : 'EN' } },
    requestPolicy: 'cache-first',
  });
  return {
    document: data?.legalDocument.document ?? null,
    loading: !data && fetching,
    error: !data && error ? readApiError(error) : null,
    reload: () => refetch({ requestPolicy: 'network-only' }),
  };
}
