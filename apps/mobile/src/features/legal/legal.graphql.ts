import { graphql } from '@/graphql';

export const LegalDocumentQuery = graphql(`
  query LegalDocument($type: LegalDocumentType!, $locale: LegalLocale!) {
    legalDocument(type: $type, locale: $locale) {
      id
      type
      locale
      version
      publishedAt
      content
    }
  }
`);

export const LegalVersionsQuery = graphql(`
  query LegalVersions {
    legalDocumentVersions {
      type
      version
      publishedAt
    }
  }
`);
