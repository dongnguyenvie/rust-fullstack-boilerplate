import {
  AdminLegalDocumentDocument,
  LegalDocumentType,
  Locale,
  AdminPublishLegalDocumentDocument,
  type AdminLegalDocumentFieldsFragment,
  type AdminPublishLegalDocumentInput,
} from '~/graphql';
import { adminRequest, type AdminOperationError } from '~/modules/admin/admin-client';

export type LegalDocumentRow = AdminLegalDocumentFieldsFragment;

export const LEGAL_TYPES = [LegalDocumentType.TERMS, LegalDocumentType.PRIVACY, LegalDocumentType.COMMUNITY_GUIDELINES] as const;
export const LEGAL_LOCALES = [Locale.EN, Locale.VI] as const;

/** Publishing a new Terms or Privacy version makes every member accept again (APP-11). */
export const RECONSENT_TYPES: readonly LegalDocumentType[] = [LegalDocumentType.TERMS, LegalDocumentType.PRIVACY];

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
  const error = ref<AdminOperationError | null>(null);

  async function load() {
    const results = await Promise.all(
      LEGAL_TYPES.flatMap((type) =>
        LEGAL_LOCALES.map(async (locale) => ({ type, locale, result: await adminRequest(AdminLegalDocumentDocument, { input: { type, locale } }) })),
      ),
    );
    loading.value = false;
    error.value = results.find(({ result }) => result.error)?.result.error ?? null;
    const next: Record<string, LegalDocumentRow | null> = {};
    for (const { type, locale, result } of results) {
      const doc = result.error ? null : result.data.legalDocument.document;
      next[key(type, locale)] = doc && doc.locale === locale ? doc : null;
    }
    documents.value = next;
  }

  const current = (type: LegalDocumentType, locale: Locale) => documents.value[key(type, locale)] ?? null;

  async function publish(input: AdminPublishLegalDocumentInput) {
    publishing.value = true;
    const result = await adminRequest(AdminPublishLegalDocumentDocument, { input });
    publishing.value = false;
    error.value = result.error;
    if (result.error) return false;
    documents.value = { ...documents.value, [key(input.type, input.locale)]: result.data.adminPublishLegalDocument.document };
    return true;
  }

  return { loading, publishing, error, load, current, publish };
}
