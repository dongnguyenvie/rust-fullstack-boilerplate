import type { Client } from 'urql';
import type { ConsentInput } from '@/graphql/graphql';
import { LegalDocumentVersionsQuery } from './auth.graphql';

/** The API's version for a document nobody has published yet (app-config `UNPUBLISHED_LEGAL_VERSION`). */
const UNPUBLISHED = '1';

/** Current Terms / Privacy versions, sent with sign-in and `acceptConsent` (ACC-25, APP-10). */
export async function fetchCurrentConsent(client: Client): Promise<ConsentInput> {
  const { data } = await client.query(LegalDocumentVersionsQuery, {}, { requestPolicy: 'network-only' }).toPromise();
  const find = (type: 'TERMS' | 'PRIVACY') => data?.legalDocumentVersions.find((v) => v.type === type)?.version ?? UNPUBLISHED;
  return { termsVersion: find('TERMS'), privacyVersion: find('PRIVACY') };
}
