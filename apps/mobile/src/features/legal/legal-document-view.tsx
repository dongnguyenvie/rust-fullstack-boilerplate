import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useQuery } from 'urql';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/lib/theme';
import { LEGAL_TYPE, type LegalDocument } from './documents';
import { formatDate } from '@/lib/format-date';
import { LegalDocumentDocument } from '@/graphql';
import { Markdown } from './markdown';

/** APP-9, APP-13: the API's document in the app language (English fallback), with its version and date. */
export function LegalDocumentView({ document }: { document: LegalDocument }) {
  const colors = useThemeColors();
  const { t, i18n } = useTranslation();
  const [{ data, fetching, error }, refetch] = useQuery({
    query: LegalDocumentDocument,
    variables: { input: { type: LEGAL_TYPE[document], locale: i18n.language === 'vi' ? 'VI' : 'EN' } },
  });
  const doc = data?.legalDocument.document;

  if (!data && fetching) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (!data && error) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-background px-8">
        <Text className="text-center text-muted-foreground">{t('legal.error')}</Text>
        <Button variant="outline" onPress={() => refetch({ requestPolicy: 'network-only' })}>
          <Text>{t('common.retry')}</Text>
        </Button>
      </View>
    );
  }
  if (!doc) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-8">
        <Text className="text-center text-muted-foreground">{t('legal.unpublished')}</Text>
      </View>
    );
  }
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" className="bg-background" contentContainerClassName="gap-4 p-5 pb-12">
      <Text className="text-xs text-muted-foreground">
        {t('legal.versionLine', { version: doc.version, date: formatDate(doc.publishedAt) })}
      </Text>
      <Markdown source={doc.content} />
    </ScrollView>
  );
}
