import { useQuery } from 'villus';
import { LegalDocumentType, LegalDocumentVersionsDocument, type ConsentInput } from '~/graphql';

/** The API's version for a document nobody has published yet (ACC-121). */
const UNPUBLISHED = '1';

/**
 * Current Terms / Privacy versions, fetched fresh each time: sent with every
 * sign-in (ACC-25, ACC-120) and with `acceptConsent`. Needs a component setup
 * (villus client injection); call `get()` later from handlers.
 */
export function useCurrentConsent() {
  const { execute } = useQuery({ query: LegalDocumentVersionsDocument, fetchOnMount: false });

  async function get(): Promise<ConsentInput> {
    const { data, error } = await execute();
    if (error) throw error;
    const find = (type: LegalDocumentType) =>
      data?.legalDocumentVersions.versions.find((v) => v.type === type)?.version ?? UNPUBLISHED;
    return { termsVersion: find(LegalDocumentType.TERMS), privacyVersion: find(LegalDocumentType.PRIVACY) };
  }

  return { get };
}
