import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { isLegalDocument, LegalDocumentView } from '@/features/legal';
import { routes } from '@/lib/routes';

/** Terms, Privacy or Community Guidelines in the app (APP-9); reachable signed in or out. */
export default function LegalDocumentScreen() {
  const { t } = useTranslation();
  const { document } = useLocalSearchParams<{ document: string }>();
  if (!isLegalDocument(document)) return <Redirect href={routes.root} />;
  return (
    <>
      <Stack.Screen options={{ title: t(`legal.titles.${document}`) }} />
      <LegalDocumentView document={document} />
    </>
  );
}
