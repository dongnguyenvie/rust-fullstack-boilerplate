import { LegalDocumentDocument, type LegalDocumentType, type Locale } from '~/graphql';
import { publicQuery } from '~/modules/marketing/public-api';

/** WEB-10, WEB-12c: the published document of a type in a locale, or null when none is published. Throws on failure. */
export async function fetchLegalDocument(type: LegalDocumentType, locale: Locale) {
  return (await publicQuery(LegalDocumentDocument, { input: { type, locale } })).legalDocument.document ?? null;
}
