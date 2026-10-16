import { LegalDocumentDocument, type LegalDocumentType, type Locale } from '~/graphql';
import { apiRequest } from '~/core/graphql/api-request';

/**
 * WEB-10, WEB-12c: the published document of a type in a locale, or null when none is published.
 * Throws the `ApiFailure` on failure, for `useAsyncData` to hold as its error.
 */
export async function fetchLegalDocument(type: LegalDocumentType, locale: Locale) {
  const { data, failure } = await apiRequest(LegalDocumentDocument, { input: { type, locale } });
  if (failure) throw failure;
  return data.legalDocument.document ?? null;
}
