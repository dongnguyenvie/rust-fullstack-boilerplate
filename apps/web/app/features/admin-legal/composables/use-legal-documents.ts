import {
  AdminLegalDocumentDocument,
  LegalDocumentType,
  Locale,
  AdminPublishLegalDocumentDocument,
  type AdminLegalDocumentFieldsFragment,
  type AdminPublishLegalDocumentInput,
} from '~/graphql';
import { adminRequest } from '~/features/admin/admin-client';
import type { ApiFailure } from '~/core/graphql/graphql-errors';
import { LEGAL_LOCALES, LEGAL_TYPES } from '../legal-options';
import { ref } from 'vue';

export type LegalDocumentRow = AdminLegalDocumentFieldsFragment;

const key = (type: LegalDocumentType, locale: Locale) => `${type}:${locale}`;

/**
 * Current legal document per type and locale (APP-8, APP-8a). `legalDocument`
 * falls back to English, so a fallback answer counts as "not published" for
 * that locale.
 */
export function useLegalDocuments() {
  const documents = ref<Record<string, LegalDocumentRow | null>>({});
  const loading = ref(true);
  const publishing = ref(false);
  const failure = ref<ApiFailure | null>(null);

  async function refresh() {
    const results = await Promise.all(
      LEGAL_TYPES.flatMap((type) =>
        LEGAL_LOCALES.map(async (locale) => ({
          type,
          locale,
          result: await adminRequest(AdminLegalDocumentDocument, { input: { type, locale } }),
        })),
      ),
    );
    loading.value = false;
    failure.value = results.find(({ result }) => result.failure)?.result.failure ?? null;
    const next: Record<string, LegalDocumentRow | null> = {};
    for (const { type, locale, result } of results) {
      const doc = result.failure ? null : result.data.legalDocument.document;
      next[key(type, locale)] = doc && doc.locale === locale ? doc : null;
    }
    documents.value = next;
  }

  const current = (type: LegalDocumentType, locale: Locale) => documents.value[key(type, locale)] ?? null;

  async function publish(input: AdminPublishLegalDocumentInput): Promise<ApiFailure | null> {
    publishing.value = true;
    const result = await adminRequest(AdminPublishLegalDocumentDocument, { input });
    publishing.value = false;
    failure.value = result.failure;
    if (result.failure) return result.failure;
    documents.value = {
      ...documents.value,
      [key(input.type, input.locale)]: result.data.adminPublishLegalDocument.document,
    };
    return null;
  }

  return { loading, publishing, failure, refresh, current, publish };
}
