import { useQuery } from 'urql';
import { LegalDocumentVersionsDocument } from '@/graphql';

/** APP-11: the current version of each legal document, for the re-consent screen; empty until it loads. */
export function useLegalVersions() {
  const [{ data }] = useQuery({ query: LegalDocumentVersionsDocument, requestPolicy: 'network-only' });
  return data?.legalDocumentVersions.versions ?? [];
}
